import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { parse } from 'node:querystring';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import express from 'express';
import pg from 'pg';
import * as v from './vues.js';
import { CATEGORIES, ETATS, MOTIFS, NIVEAUX, PAR_PAGE } from './vues.js';

if (!process.env.DATABASE_URL) throw new Error('Définissez DATABASE_URL, par exemple postgres://seconde:motdepasse@localhost/seconde_classe');
export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
await db.query(await readFile(new URL('schema.sql', import.meta.url), 'utf8'));

const q = async (sql, args) => (await db.query(sql, args)).rows;
const un = async (sql, args) => (await q(sql, args))[0];
// Construit une requête paramétrée : r.$(valeur) renvoie « $n ».
const requete = () => { const args = []; return { args, $: (x) => (args.push(x), '$' + args.length) }; };

const norm = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const parmi = (x, liste) => (liste.includes(x) ? x : null);
const texte = (x, max = 100) => (typeof x === 'string' ? x.trim().slice(0, max) : '');
const champ = (req, nom, max = 200) => texte(req.form.get(nom), max);
// Une adresse interne au site, jamais « //ailleurs.fr ».
const sur = (s) => (typeof s === 'string' && /^\/(?![/\\])/.test(s) ? s : null);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const scryptP = promisify(scrypt);

const INFOS = new Map(Object.entries({
  alerte: ['Alerte enregistrée. Retrouvez-la dans votre compte.'],
  publiee: ['Votre annonce est en ligne.'],
  modifiee: ['Votre annonce est modifiée.'],
  supprimee: ['Votre annonce est supprimée.'],
  signalement: ['Merci. Nous allons vérifier cette annonce.'],
  avis: ['Merci, votre avis est publié.'],
  profil: ['Votre profil est enregistré.'],
  bienvenue: ['Votre compte est créé. Indiquez votre ville pour voir les annonces autour de vous.'],
  'compte-supprime': ['Votre compte est supprimé.'],
}));
const info = (req) => INFOS.get(req.query.info);

// ——— Annonces et recherche ———

const CYCLES = { Collège: ['6e', '5e', '4e', '3e'], Lycée: ['Seconde', 'Première', 'Terminale'] };
// « Collège » trouve aussi la 6e ; « 6e » trouve aussi ce qui est noté « Collège ».
const voisins = (n) => (CYCLES[n] ? [n, ...CYCLES[n]] : [n, ...Object.keys(CYCLES).filter((c) => CYCLES[c].includes(n))]);

export function lireRecherche(p) {
  const prixMax = texte(p.prix_max).replace(',', '.');
  return {
    q: texte(p.q),
    rayon: parmi(p.rayon, ['5', '10', '25']) ?? 'tout',
    cat: parmi(p.cat, CATEGORIES.map((c) => c.id)) ?? '',
    type: parmi(p.type, ['don', 'vente']) ?? 'tout',
    niveau: parmi(p.niveau, NIVEAUX) ?? '',
    etats: [p.etat ?? []].flat().filter((e) => ETATS.includes(e)),
    prixMax: prixMax && Number(prixMax) >= 0 && Number.isFinite(Number(prixMax)) ? String(Number(prixMax)) : '',
    tri: parmi(p.tri, ['prix', 'proche']) ?? 'recent',
    favoris: p.favoris === '1',
    page: Math.min(1000, Math.max(1, parseInt(p.page, 10) || 1)),
  };
}

// Les annonces vues par `moi` : distance à sa ville et favori en plus. Jamais la photo elle-même.
function annoncesSql(r, moi) {
  let km = 'NULL::numeric';
  if (moi?.lat != null) {
    const lat = r.$(moi.lat), lon = r.$(moi.lon);
    km = `round((6371 * acos(least(1, cos(radians(${lat})) * cos(radians(a.lat)) * cos(radians(a.lon) - radians(${lon}))
      + sin(radians(${lat})) * sin(radians(a.lat)))))::numeric)`;
  }
  const favori = moi ? `EXISTS (SELECT 1 FROM favoris f WHERE f.annonce_id = a.id AND f.utilisateur_id = ${r.$(moi.id)})` : 'false';
  return `SELECT a.id, a.vendeur_id, a.titre, a.mode, a.prix, a.categorie, a.niveau, a.etat, a.description, a.ville,
      a.remise, a.statut, a.recherche, a.cree_le, extract(epoch FROM a.photo_maj)::bigint AS photo_v, ${km} AS km, ${favori} AS favori
    FROM annonces a`;
}

function filtres(r, p, moi) {
  const w = [`a.statut <> 'terminee'`];
  for (const mot of norm(p.q).split(/\s+/).filter(Boolean)) w.push(`strpos(a.recherche, ${r.$(mot)}) > 0`);
  if (p.cat) w.push(`a.categorie = ${r.$(p.cat)}`);
  if (p.type !== 'tout') w.push(`a.mode = ${r.$(p.type)}`);
  if (p.niveau) w.push(`a.niveau = ANY(${r.$(voisins(p.niveau))})`);
  if (p.etats.length) w.push(`a.etat = ANY(${r.$(p.etats)})`);
  if (p.prixMax) w.push(`(a.mode = 'don' OR a.prix <= ${r.$(p.prixMax)})`);
  if (p.rayon !== 'tout' && moi?.lat != null) w.push(`a.km <= ${r.$(p.rayon)}`);
  if (p.favoris) w.push('a.favori');
  return w;
}

const TRIS = {
  recent: 'a.cree_le DESC, a.id DESC',
  prix: 'a.prix ASC NULLS FIRST, a.cree_le DESC, a.id DESC',
  proche: 'a.km ASC NULLS LAST, a.cree_le DESC, a.id DESC',
};

// Renvoie { nom, lat, lon }, null si la commune n'existe pas, undefined si le service ne répond pas.
async function geocoder(ville) {
  try {
    const params = new URLSearchParams({ nom: ville, fields: 'nom,centre', boost: 'population', limit: '1' });
    const reponse = await fetch(`https://geo.api.gouv.fr/communes?${params}`, { signal: AbortSignal.timeout(3000) });
    if (!reponse.ok) return undefined;
    const [c] = await reponse.json();
    return c ? { nom: c.nom, lat: c.centre?.coordinates[1] ?? null, lon: c.centre?.coordinates[0] ?? null } : null;
  } catch {
    return undefined;
  }
}

// Vérifie le contenu du fichier, pas son nom ni le type annoncé par le navigateur.
async function lirePhoto(fichier) {
  if (!(fichier instanceof Blob) || fichier.size === 0) return null;
  if (fichier.size > 8e6) return { erreur: 'Choisissez une image de moins de 8 Mo.' };
  const donnees = Buffer.from(await fichier.arrayBuffer());
  const type = donnees[0] === 0xff && donnees[1] === 0xd8 && donnees[2] === 0xff ? 'image/jpeg'
    : donnees.subarray(0, 4).toString('hex') === '89504e47' ? 'image/png'
    : donnees.toString('latin1', 0, 4) === 'RIFF' && donnees.toString('latin1', 8, 12) === 'WEBP' ? 'image/webp'
    : null;
  return type ? { donnees, type } : { erreur: 'Choisissez une photo au format JPEG, PNG ou WebP.' };
}

// ——— Comptes et sessions ———

async function hacherMdp(mdp) {
  const sel = randomBytes(16);
  return `${sel.toString('hex')}:${(await scryptP(mdp, sel, 64)).toString('hex')}`;
}
async function verifierMdp(mdp, stocke) {
  const [sel, empreinte] = stocke.split(':');
  return timingSafeEqual(await scryptP(mdp, Buffer.from(sel, 'hex'), 64), Buffer.from(empreinte, 'hex'));
}

async function ouvrirSession(req, res, utilisateur) {
  const jeton = randomBytes(32).toString('base64url');
  await db.query('DELETE FROM sessions WHERE expire_le < now()');
  await db.query(`INSERT INTO sessions (jeton, utilisateur_id, expire_le) VALUES ($1, $2, now() + interval '30 days')`, [sha(jeton), utilisateur]);
  res.cookie('session', jeton, { httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: 30 * 864e5 });
}

// shortcut: compteur en mémoire, remis à zéro au redémarrage et propre à un seul processus ; passer à la base si plusieurs instances.
const essais = new Map();
const QUART_HEURE = 15 * 60e3;
const bloque = (ip) => { const e = essais.get(ip); return Boolean(e && Date.now() - e.depuis < QUART_HEURE && e.n >= 10); };
function echec(ip) {
  if (essais.size > 1e4) essais.clear();
  const e = essais.get(ip);
  if (!e || Date.now() - e.depuis > QUART_HEURE) essais.set(ip, { n: 1, depuis: Date.now() });
  else e.n++;
}

// ——— Application ———

export const app = express();
app.set('trust proxy', 'loopback');
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.set({
    'Content-Security-Policy': "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
  });
  next();
});
app.use('/static', express.static(fileURLToPath(new URL('public', import.meta.url)), { maxAge: '1d' }));

app.use(async (req, res, next) => {
  const jeton = req.headers.cookie?.match(/(?:^|;\s*)session=([^;]+)/)?.[1];
  if (jeton) {
    req.moi = await un(`SELECT u.id, u.prenom, u.ville, u.lat, u.lon,
        (SELECT count(*)::int FROM conversations c WHERE (c.acheteur_id = u.id AND c.non_lu_acheteur) OR (c.vendeur_id = u.id AND c.non_lu_vendeur)) AS non_lus,
        (SELECT count(*)::int FROM favoris f WHERE f.utilisateur_id = u.id) AS nb_favoris
      FROM sessions s JOIN utilisateurs u ON u.id = s.utilisateur_id WHERE s.jeton = $1 AND s.expire_le > now()`, [sha(jeton)]);
  }
  next();
});

// Formulaires : refuse les envois venus d'un autre site, puis lit le corps (texte ou multipart).
app.use(async (req, res, next) => {
  if (req.method !== 'POST') return next();
  if (['cross-site', 'same-site'].includes(req.headers['sec-fetch-site'])) return res.status(403).send('Requête refusée.');
  if (!(Number(req.headers['content-length']) <= 10e6)) return res.status(413).send('Envoi trop volumineux.');
  try {
    req.form = await new Response(Readable.toWeb(req), { headers: { 'content-type': req.headers['content-type'] ?? '' } }).formData();
  } catch {
    return res.status(400).send('Formulaire illisible.');
  }
  next();
});

app.param('id', (req, res, next, id) => (/^\d{1,9}$/.test(id) ? next() : next('route')));

const rendre = (req, res, { titre, courant, contenu, statut = 200 }) =>
  res.status(statut).type('html').send(String(v.page({ titre, moi: req.moi, courant, contenu })));
const pasTrouve = (req, res) =>
  rendre(req, res, { titre: 'Page introuvable', statut: 404, contenu: v.erreur('Page introuvable', 'Cette page n’existe pas, ou l’annonce a été retirée.') });

function connecte(req, res, next) {
  if (req.moi) return next();
  const suite = req.method === 'GET' ? req.originalUrl : sur(req.form?.get('retour')) ?? '/';
  res.redirect(303, '/compte?suite=' + encodeURIComponent(suite));
}

// ——— Chercher ———

app.get('/', async (req, res) => {
  const p = lireRecherche(req.query);
  if (p.favoris && !req.moi) return connecte(req, res);
  const r = requete();
  const annonces = await q(`SELECT a.*, count(*) OVER ()::int AS total FROM (${annoncesSql(r, req.moi)}) a
    WHERE ${filtres(r, p, req.moi).join(' AND ')} ORDER BY ${TRIS[p.tri]} LIMIT ${PAR_PAGE} OFFSET ${(p.page - 1) * PAR_PAGE}`, r.args);
  rendre(req, res, { courant: 'chercher', contenu: v.chercher({ p, moi: req.moi, annonces, total: annonces[0]?.total ?? 0, info: info(req) }) });
});

app.get('/annonces/:id', async (req, res) => {
  const moi = req.moi;
  const r = requete();
  const a = await un(`SELECT a.*, u.prenom AS vendeur_prenom, extract(year FROM u.cree_le)::int AS vendeur_depuis,
      (SELECT round(avg(note), 1) FROM avis WHERE cible_id = u.id) AS vendeur_note,
      (SELECT count(*)::int FROM avis WHERE cible_id = u.id) AS vendeur_avis,
      ${moi ? `(SELECT c.id FROM conversations c WHERE c.annonce_id = a.id AND c.acheteur_id = ${r.$(moi.id)})` : 'NULL'} AS conv_id
    FROM (${annoncesSql(r, moi)}) a JOIN utilisateurs u ON u.id = a.vendeur_id WHERE a.id = ${r.$(req.params.id)}`, r.args);
  if (!a) return pasTrouve(req, res);
  const r2 = requete();
  const similaires = await q(`SELECT * FROM (${annoncesSql(r2, moi)}) a WHERE a.categorie = ${r2.$(a.categorie)}
    AND a.id <> ${r2.$(a.id)} AND a.statut <> 'terminee' ORDER BY a.cree_le DESC LIMIT 4`, r2.args);
  rendre(req, res, { titre: a.titre, courant: 'chercher', contenu: v.annonce({ a, moi, similaires, info: info(req) }) });
});

app.get('/annonces/:id/photo', async (req, res) => {
  const p = await un('SELECT photo, photo_type FROM annonces WHERE id = $1 AND photo IS NOT NULL', [req.params.id]);
  if (!p) return res.sendStatus(404);
  // l'adresse change avec la photo (?v=…), elle peut donc rester en cache
  res.set('Cache-Control', 'public, max-age=31536000, immutable').type(p.photo_type).send(p.photo);
});

app.post('/annonces/:id/favori', connecte, async (req, res) => {
  const args = [req.moi.id, req.params.id];
  const retire = await db.query('DELETE FROM favoris WHERE utilisateur_id = $1 AND annonce_id = $2', args);
  if (!retire.rowCount) {
    await db.query('INSERT INTO favoris SELECT $1, id FROM annonces WHERE id = $2 AND vendeur_id <> $1 ON CONFLICT DO NOTHING', args);
  }
  res.redirect(303, `${sur(req.form.get('retour')) ?? '/'}#a-${req.params.id}`);
});

const envoyer = (conversation, auteur, contenu) => db.query(`WITH m AS (
    INSERT INTO messages (conversation_id, auteur_id, texte) VALUES ($1, $2, $3)
  )
  UPDATE conversations SET maj_le = now(),
    non_lu_vendeur = non_lu_vendeur OR acheteur_id = $2,
    non_lu_acheteur = non_lu_acheteur OR vendeur_id = $2
  WHERE id = $1`, [conversation, auteur, contenu]);

app.post('/annonces/:id/contacter', connecte, async (req, res) => {
  const a = await un(`SELECT id, vendeur_id FROM annonces WHERE id = $1 AND statut <> 'terminee' AND vendeur_id <> $2`, [req.params.id, req.moi.id]);
  if (!a) return pasTrouve(req, res);
  const contenu = champ(req, 'texte', 2000);
  if (!contenu) return res.redirect(303, `/annonces/${a.id}`);
  const { id } = await un(`INSERT INTO conversations (annonce_id, acheteur_id, vendeur_id) VALUES ($1, $2, $3)
    ON CONFLICT (annonce_id, acheteur_id) DO UPDATE SET maj_le = now() RETURNING id`, [a.id, req.moi.id, a.vendeur_id]);
  await envoyer(id, req.moi.id, contenu);
  res.redirect(303, `/messages/${id}#fin`);
});

app.post('/annonces/:id/signaler', connecte, async (req, res) => {
  const motif = parmi(req.form.get('motif'), MOTIFS.map(([id]) => id));
  if (motif) {
    await db.query(`INSERT INTO signalements (annonce_id, auteur_id, motif)
      SELECT id, $2, $3 FROM annonces WHERE id = $1 AND vendeur_id <> $2 ON CONFLICT DO NOTHING`, [req.params.id, req.moi.id, motif]);
  }
  res.redirect(303, `/annonces/${req.params.id}${motif ? '?info=signalement' : ''}`);
});

app.post('/annonces/:id/statut', connecte, async (req, res) => {
  const statut = parmi(req.form.get('statut'), ['active', 'reservee', 'terminee']);
  if (statut) await db.query('UPDATE annonces SET statut = $1 WHERE id = $2 AND vendeur_id = $3', [statut, req.params.id, req.moi.id]);
  res.redirect(303, '/donner/mes');
});

app.post('/annonces/:id/supprimer', connecte, async (req, res) => {
  const { rowCount } = await db.query('DELETE FROM annonces WHERE id = $1 AND vendeur_id = $2', [req.params.id, req.moi.id]);
  res.redirect(303, rowCount ? '/donner/mes?info=supprimee' : '/donner/mes');
});

// ——— Alertes ———

app.post('/alertes', connecte, async (req, res) => {
  const p = lireRecherche(parse(String(req.form.get('recherche') ?? '')));
  const recherche = v.versRecherche({ ...p, page: 1, tri: 'recent', favoris: false });
  await db.query(`INSERT INTO alertes (utilisateur_id, recherche, texte)
    SELECT $1, $2, $3 WHERE (SELECT count(*) FROM alertes WHERE utilisateur_id = $1) < 20`, [req.moi.id, recherche, v.decrire(p)]);
  res.redirect(303, `/?${recherche ? recherche + '&' : ''}info=alerte`);
});

app.get('/alertes/:id', connecte, async (req, res) => {
  const alerte = await un('UPDATE alertes SET vu_le = now() WHERE id = $1 AND utilisateur_id = $2 RETURNING recherche', [req.params.id, req.moi.id]);
  if (!alerte) return pasTrouve(req, res);
  res.redirect(303, alerte.recherche ? '/?' + alerte.recherche : '/');
});

app.post('/alertes/:id/supprimer', connecte, async (req, res) => {
  await db.query('DELETE FROM alertes WHERE id = $1 AND utilisateur_id = $2', [req.params.id, req.moi.id]);
  res.redirect(303, '/compte');
});

// ——— Donner ———

async function pageDonner(req, res, f, erreurs, statut = 200, photoPerdue = false) {
  const { n } = await un('SELECT count(*)::int AS n FROM annonces WHERE vendeur_id = $1', [req.moi.id]);
  rendre(req, res, { titre: 'Donner', courant: 'donner', statut, contenu: v.donner({ f, erreurs, nbMes: n, photoPerdue }) });
}

app.get('/donner', connecte, async (req, res) => {
  if (req.query.modifier === undefined) return pageDonner(req, res, { ville: req.moi.ville ?? '' }, {});
  const r = requete();
  const f = await un(`SELECT * FROM (${annoncesSql(r, null)}) a WHERE a.id = ${r.$(Number(req.query.modifier) || 0)} AND a.vendeur_id = ${r.$(req.moi.id)}`, r.args);
  if (!f) return pasTrouve(req, res);
  return pageDonner(req, res, { ...f, prix: f.prix == null ? '' : String(Number(f.prix)) }, {});
});

app.post('/donner', connecte, async (req, res) => {
  const f = {
    id: Number(champ(req, 'id')) || null,
    mode: champ(req, 'mode'), prix: champ(req, 'prix', 20), titre: champ(req, 'titre', 70),
    categorie: champ(req, 'categorie'), niveau: champ(req, 'niveau'), etat: champ(req, 'etat'),
    description: champ(req, 'description', 2000), ville: champ(req, 'ville', 80), remise: champ(req, 'remise'),
  };
  if (f.id) {
    const existe = await un('SELECT extract(epoch FROM photo_maj)::bigint AS photo_v FROM annonces WHERE id = $1 AND vendeur_id = $2', [f.id, req.moi.id]);
    if (!existe) return pasTrouve(req, res);
    f.photo_v = existe.photo_v;
  }
  const e = {};
  const prix = Math.round(Number(f.prix.replace(',', '.')) * 100) / 100;
  if (!['don', 'vente'].includes(f.mode)) e.mode = 'Choisissez de donner ou de revendre cet objet.';
  if (f.mode === 'vente' && !(prix > 0 && prix < 10000)) e.prix = 'Indiquez un prix supérieur à 0 € et inférieur à 10 000 €.';
  if (f.titre.length < 5) e.titre = 'Indiquez un titre d’au moins 5 caractères.';
  if (!parmi(f.categorie, CATEGORIES.map((c) => c.id))) e.categorie = 'Choisissez une catégorie.';
  if (!parmi(f.niveau, NIVEAUX)) e.niveau = 'Choisissez un niveau.';
  if (!parmi(f.etat, ETATS)) e.etat = 'Choisissez un état.';
  if (!f.description) e.description = 'Décrivez l’objet.';
  if (!f.remise) e.remise = 'Indiquez un lieu de remise.';
  const photo = await lirePhoto(req.form.get('photo'));
  if (photo?.erreur) e.photo = photo.erreur;
  const lieu = f.ville ? await geocoder(f.ville) : null;
  if (!f.ville) e.ville = 'Indiquez une ville.';
  else if (lieu === null) e.ville = 'Nous ne trouvons pas cette ville. Vérifiez son orthographe.';
  if (Object.keys(e).length) return pageDonner(req, res, f, e, 400, Boolean(photo && !photo.erreur));

  const ville = lieu?.nom ?? f.ville; // service des communes injoignable : on garde la ville telle quelle, sans distance
  const categorie = CATEGORIES.find((c) => c.id === f.categorie).nom;
  const valeurs = [
    req.moi.id, f.titre, f.mode, f.mode === 'vente' ? prix : null, f.categorie, f.niveau, f.etat, f.description,
    ville, lieu?.lat ?? null, lieu?.lon ?? null, f.remise, norm([f.titre, f.description, ville, f.niveau, categorie].join(' ')),
    photo?.donnees ?? null, photo?.type ?? null,
  ];
  if (f.id) {
    await db.query(`UPDATE annonces SET titre = $2, mode = $3, prix = $4, categorie = $5, niveau = $6, etat = $7, description = $8,
        ville = $9, lat = $10, lon = $11, remise = $12, recherche = $13,
        photo = coalesce($14, photo), photo_type = coalesce($15, photo_type),
        photo_maj = CASE WHEN $14::bytea IS NULL THEN photo_maj ELSE now() END
      WHERE id = $16 AND vendeur_id = $1`, [...valeurs, f.id]);
  } else {
    await db.query(`INSERT INTO annonces (vendeur_id, titre, mode, prix, categorie, niveau, etat, description, ville, lat, lon, remise,
        recherche, photo, photo_type, photo_maj)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, CASE WHEN $14::bytea IS NULL THEN NULL ELSE now() END)`, valeurs);
  }
  res.redirect(303, `/donner/mes?info=${f.id ? 'modifiee' : 'publiee'}`);
});

app.get('/donner/mes', connecte, async (req, res) => {
  const annonces = await q(`SELECT id, titre, mode, prix, statut FROM annonces WHERE vendeur_id = $1 ORDER BY cree_le DESC`, [req.moi.id]);
  rendre(req, res, {
    titre: 'Mes annonces', courant: 'donner',
    contenu: v.mesAnnonces({ annonces, supprimer: Number(req.query.supprimer), info: info(req) }),
  });
});

// ——— Messages ———

app.get(['/messages', '/messages/:id'], connecte, async (req, res) => {
  const moi = req.moi.id;
  const conversations = await q(`SELECT c.id, c.annonce_id, a.titre, a.mode, a.prix,
      CASE WHEN c.acheteur_id = $1 THEN v.prenom ELSE ach.prenom END AS avec,
      CASE WHEN c.acheteur_id = $1 THEN c.non_lu_acheteur ELSE c.non_lu_vendeur END AS non_lu
    FROM conversations c LEFT JOIN annonces a ON a.id = c.annonce_id
      JOIN utilisateurs v ON v.id = c.vendeur_id JOIN utilisateurs ach ON ach.id = c.acheteur_id
    WHERE $1 IN (c.acheteur_id, c.vendeur_id) ORDER BY c.maj_le DESC`, [moi]);
  const conv = req.params.id ? conversations.find((c) => c.id === Number(req.params.id)) : conversations[0];
  if (req.params.id && !conv) return pasTrouve(req, res);
  let msgs = [], monAvis, peutNoter = false;
  if (conv) {
    if (conv.non_lu) {
      await db.query(`UPDATE conversations SET non_lu_acheteur = non_lu_acheteur AND acheteur_id <> $2,
        non_lu_vendeur = non_lu_vendeur AND vendeur_id <> $2 WHERE id = $1`, [conv.id, moi]);
      conv.non_lu = false;
      req.moi.non_lus--;
    }
    msgs = await q('SELECT auteur_id, texte, cree_le FROM messages WHERE conversation_id = $1 ORDER BY id', [conv.id]);
    // on ne note quelqu'un qu'après un vrai échange
    peutNoter = msgs.some((m) => m.auteur_id === moi) && msgs.some((m) => m.auteur_id !== moi);
    monAvis = await un('SELECT note, texte FROM avis WHERE conversation_id = $1 AND auteur_id = $2', [conv.id, moi]);
  }
  rendre(req, res, {
    titre: 'Messages', courant: 'messages',
    contenu: v.messages({
      conversations, conv, msgs, moi: req.moi, info: info(req), peutNoter, monAvis,
      erreurMessage: req.query.info === 'vide' ? 'Écrivez votre message.' : undefined,
    }),
  });
});

app.post('/messages/:id', connecte, async (req, res) => {
  const conv = await un('SELECT id FROM conversations WHERE id = $1 AND $2 IN (acheteur_id, vendeur_id)', [req.params.id, req.moi.id]);
  if (!conv) return pasTrouve(req, res);
  const contenu = champ(req, 'texte', 2000);
  if (!contenu) return res.redirect(303, `/messages/${conv.id}?info=vide#fin`);
  await envoyer(conv.id, req.moi.id, contenu);
  res.redirect(303, `/messages/${conv.id}#fin`);
});

app.post('/messages/:id/avis', connecte, async (req, res) => {
  const note = Number(req.form.get('note'));
  if ([1, 2, 3, 4, 5].includes(note)) {
    await db.query(`INSERT INTO avis (conversation_id, auteur_id, cible_id, note, texte)
      SELECT c.id, $2, CASE WHEN c.acheteur_id = $2 THEN c.vendeur_id ELSE c.acheteur_id END, $3, $4
      FROM conversations c WHERE c.id = $1 AND $2 IN (c.acheteur_id, c.vendeur_id)
        AND EXISTS (SELECT 1 FROM messages m WHERE m.conversation_id = c.id AND m.auteur_id = $2)
        AND EXISTS (SELECT 1 FROM messages m WHERE m.conversation_id = c.id AND m.auteur_id <> $2)
      ON CONFLICT (conversation_id, auteur_id) DO UPDATE SET note = excluded.note, texte = excluded.texte, cree_le = now()`,
    [req.params.id, req.moi.id, note, champ(req, 'texte', 500)]);
  }
  res.redirect(303, `/messages/${req.params.id}?info=avis`);
});

// ——— Compte ———

const pageConnexion = (req, res, { inscription, v: valeurs, erreurs, suite, statut = 200 }) =>
  rendre(req, res, { titre: inscription ? 'Créer un compte' : 'Se connecter', courant: 'compte', statut, contenu: v.connexion({ inscription, v: valeurs, erreurs, suite }) });

async function pageCompte(req, res, valeurs, erreurs, statut = 200) {
  const moi = req.moi;
  const alertes = await q('SELECT id, recherche, texte, vu_le FROM alertes WHERE utilisateur_id = $1 ORDER BY id', [moi.id]);
  for (const al of alertes) {
    const r = requete();
    const w = [...filtres(r, lireRecherche(parse(al.recherche)), moi), `a.cree_le > ${r.$(al.vu_le)}`, `a.vendeur_id <> ${r.$(moi.id)}`];
    al.nouvelles = (await un(`SELECT count(*)::int AS n FROM (${annoncesSql(r, moi)}) a WHERE ${w.join(' AND ')}`, r.args)).n;
  }
  const avis = await q(`SELECT a.note, a.texte, u.prenom AS auteur FROM avis a JOIN utilisateurs u ON u.id = a.auteur_id
    WHERE a.cible_id = $1 ORDER BY a.cree_le DESC LIMIT 50`, [moi.id]);
  rendre(req, res, { titre: 'Mon compte', courant: 'compte', statut, contenu: v.compte({ v: valeurs, erreurs, alertes, avis, info: info(req) }) });
}

app.get('/compte', (req, res) => {
  const suite = sur(req.query.suite) ?? '/';
  if (!req.moi) return pageConnexion(req, res, { inscription: req.query.inscription === '1', suite });
  return pageCompte(req, res, { prenom: req.moi.prenom, ville: req.moi.ville ?? '' }, {});
});

app.post('/compte/inscription', async (req, res) => {
  const valeurs = { prenom: champ(req, 'prenom', 40), email: champ(req, 'email').toLowerCase() };
  const mdp = String(req.form.get('mdp') ?? '');
  const suite = sur(req.form.get('suite')) ?? '/';
  const erreurs = {};
  if (!valeurs.prenom) erreurs.prenom = 'Indiquez votre prénom.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valeurs.email)) erreurs.email = 'Indiquez une adresse e-mail valide.';
  if (mdp.length < 8 || mdp.length > 200) erreurs.mdp = 'Indiquez un mot de passe de 8 à 200 caractères.';
  let u = null;
  if (!Object.keys(erreurs).length) {
    u = await un(`INSERT INTO utilisateurs (prenom, email, mdp) VALUES ($1, $2, $3)
      ON CONFLICT (email) DO NOTHING RETURNING id`, [valeurs.prenom, valeurs.email, await hacherMdp(mdp)]);
    if (!u) erreurs.email = 'Un compte existe déjà avec cette adresse. Connectez-vous.';
  }
  if (!u) return pageConnexion(req, res, { inscription: true, v: valeurs, erreurs, suite, statut: 400 });
  await ouvrirSession(req, res, u.id);
  res.redirect(303, suite === '/' ? '/compte?info=bienvenue' : suite);
});

app.post('/compte/connexion', async (req, res) => {
  const valeurs = { email: champ(req, 'email').toLowerCase() };
  const suite = sur(req.form.get('suite')) ?? '/';
  if (bloque(req.ip)) {
    return pageConnexion(req, res, { v: valeurs, suite, statut: 429, erreurs: { general: 'Trop de tentatives. Réessayez dans un quart d’heure.' } });
  }
  const u = await un('SELECT id, mdp FROM utilisateurs WHERE email = $1', [valeurs.email]);
  if (!u || !(await verifierMdp(String(req.form.get('mdp') ?? ''), u.mdp))) {
    echec(req.ip);
    return pageConnexion(req, res, { v: valeurs, suite, statut: 401, erreurs: { general: 'Adresse e-mail ou mot de passe incorrect.' } });
  }
  essais.delete(req.ip);
  await ouvrirSession(req, res, u.id);
  res.redirect(303, suite);
});

app.post('/compte/deconnexion', async (req, res) => {
  const jeton = req.headers.cookie?.match(/(?:^|;\s*)session=([^;]+)/)?.[1];
  if (jeton) await db.query('DELETE FROM sessions WHERE jeton = $1', [sha(jeton)]);
  res.clearCookie('session').redirect(303, '/');
});

app.post('/compte/profil', connecte, async (req, res) => {
  const valeurs = { prenom: champ(req, 'prenom', 40), ville: champ(req, 'ville', 80) };
  const erreurs = {};
  if (!valeurs.prenom) erreurs.prenom = 'Indiquez votre prénom.';
  const lieu = valeurs.ville ? await geocoder(valeurs.ville) : null;
  if (valeurs.ville && lieu === null) erreurs.ville = 'Nous ne trouvons pas cette ville. Vérifiez son orthographe.';
  if (Object.keys(erreurs).length) return pageCompte(req, res, valeurs, erreurs, 400);
  await db.query('UPDATE utilisateurs SET prenom = $1, ville = $2, lat = $3, lon = $4 WHERE id = $5',
    [valeurs.prenom, lieu?.nom ?? (valeurs.ville || null), lieu?.lat ?? null, lieu?.lon ?? null, req.moi.id]);
  res.redirect(303, '/compte?info=profil');
});

app.post('/compte/supprimer', connecte, async (req, res) => {
  await db.query('DELETE FROM utilisateurs WHERE id = $1', [req.moi.id]);
  res.clearCookie('session').redirect(303, '/?info=compte-supprime');
});

app.use(pasTrouve);
app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  rendre(req, res, { titre: 'Erreur', statut: 500, contenu: v.erreur('Une erreur est survenue', 'Réessayez dans un instant.') });
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '127.0.0.1', () => console.log(`Seconde Classe : http://localhost:${port}`));
}
