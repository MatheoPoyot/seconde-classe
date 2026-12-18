import { argon2, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parse } from 'node:querystring';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import express from 'express';
import pg from 'pg';
import qrcode from 'qrcode-generator';
import { envoyerCourriel, SITE_URL } from './courriel.js';
import sharp from 'sharp';
import {
  article, CATEGORIES, decrire, ETATS, libelleMotif, MOTIFS, MOTIFS_DECISION, MOTIFS_MEMBRE, NIVEAUX, PAR_PAGE, prixTexte,
  rechercheAlerte, criteres, urlPhoto, versRecherche,
} from './commun.js';

if (!process.env.DATABASE_URL) throw new Error('Définissez DATABASE_URL, par exemple postgres://seconde:motdepasse@localhost/seconde_classe');
const PROD = process.env.NODE_ENV === 'production';
// Les tables viennent de `npm run migrer` (migrations/), jamais du site lui-même.
export const db = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000,
  statement_timeout: 5000,
  idle_in_transaction_session_timeout: 10000,
});

const q = async (sql, args) => (await db.query(sql, args)).rows;
const un = async (sql, args) => (await q(sql, args))[0];
// Construit une requête paramétrée : r.$(valeur) renvoie « $n ».
const requete = () => { const args = []; return { args, $: (x) => (args.push(x), '$' + args.length) }; };

const norm = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const parmi = (x, liste) => (liste.includes(x) ? x : null);
// Retire les caractères de contrôle (l'octet nul ferait échouer PostgreSQL), garde tabulations et retours à la ligne.
const texte = (x, max = 100) => (typeof x === 'string' ? x.replace(/[\0-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '').trim().slice(0, max) : '');
const champ = (req, nom, max = 200) => texte(req.form.get(nom), max);
// Une adresse interne au site, jamais « //ailleurs.fr » ni de caractère de contrôle.
const sur = (s) => (typeof s === 'string' && /^\/(?![/\\])[^\0-\x1f\x7f]*$/.test(s) ? s : null);
const sha = (s) => createHash('sha256').update(s).digest('hex');
// Une seule adresse, sans rien qu'une messagerie lirait comme une liste ou un commentaire : « a@b.fr,1 » ou « x<a@b.fr> »
// partiraient vers a@b.fr sous un autre nom, hors de la limite d'e-mails par adresse.
const EMAIL = /^[^\s@,;:<>()[\]"\\]+@[^\s@,;:<>()[\]"\\]+\.[^\s@,;:<>()[\]"\\]+$/;
// Le prénom part dans l'e-mail d'activation, vers une adresse que tout le monde peut saisir : des lettres seulement,
// sans lien, chiffre ni retour à la ligne, pour que personne ne fasse envoyer sa publicité par le site.
const PRENOM = /^\p{L}[\p{L}\p{M} '’-]*$/u;
const erreurPrenom = (p) => (!p ? 'Indiquez votre prénom.'
  : PRENOM.test(p) ? null : 'Votre prénom ne peut contenir que des lettres, des espaces, des tirets et des apostrophes.');

const INFOS = new Map(Object.entries({
  alerte: ['Alerte créée. Les nouvelles annonces qui correspondent apparaîtront sous la cloche, en haut de la page.'],
  'alerte-modifiee': ['Alerte modifiée.'],
  'alertes-vues': ['Toutes les annonces de vos alertes sont marquées comme vues.'],
  'alertes-max': ['Vous suivez déjà 20 alertes. Supprimez-en une pour en créer une autre.', 'erreur'],
  publiee: ['Votre annonce est en ligne.'],
  modifiee: ['Votre annonce est modifiée.'],
  supprimee: ['Votre annonce est supprimée.'],
  signalement: ['Merci. Nous allons vérifier cette annonce.'],
  avis: ['Merci, votre avis est publié.'],
  profil: ['Votre profil est enregistré.'],
  'mdp-change': ['Votre mot de passe est changé. Vos autres appareils sont déconnectés.'],
  'email-envoye': ['Un lien de confirmation est parti vers la nouvelle adresse : elle remplacera l’ancienne une fois confirmée.'],
  'email-change': ['Votre adresse e-mail est changée.'],
  'deconnecte-partout': ['Vous êtes déconnecté de tous vos appareils.'],
  courriels: ['Vos préférences d’e-mails sont enregistrées.'],
  bienvenue: ['Votre compte est activé. Indiquez votre ville et l’établissement de vos enfants pour voir les annonces qui vous concernent.'],
  'compte-supprime': ['Votre compte est supprimé.'],
  rejoint: ['Établissement ajouté. Vous voyez maintenant les annonces de ses familles.'],
  'trop-etablissements': ['Vous suivez déjà 3 établissements. Retirez-en un pour en ajouter un autre.', 'erreur'],
  annuaire: ['L’annuaire de l’Éducation nationale ne répond pas. Réessayez dans un instant.', 'erreur'],
  trop: ['Vous avez fait trop d’envois en peu de temps. Réessayez dans quelques minutes.', 'erreur'],
  'signalement-membre': ['Merci. Nous allons examiner cette conversation.'],
  bloque: ['Ce membre est bloqué : il ne peut plus vous écrire ni vous contacter.'],
  debloque: ['Ce membre est débloqué.'],
  ferme: ['Vous ne pouvez plus écrire dans cette conversation.', 'erreur'],
  decision: ['Décision enregistrée. La personne concernée en voit le motif.'],
  injoignable: ['Vous ne pouvez pas contacter ce membre.', 'erreur'],
  explication: ['Expliquez la décision en quelques phrases : la personne concernée la lira.', 'erreur'],
  'soi-meme': ['Un modérateur ne prend pas de décision qui le concerne.', 'erreur'],
}));
const info = (req) => INFOS.get(req.query.info);

// ——— Limites de débit ———

// Une adresse IPv6 compte pour tout son /64 : un abonné en a des milliards à sa disposition.
export function reseau(ip = '') {
  if (!ip.includes(':') || ip.startsWith('::ffff:')) return ip;
  const [tete, queue] = ip.split('::');
  const debut = tete ? tete.split(':') : [];
  const fin = queue ? queue.split(':') : [];
  const groupes = queue === undefined ? debut : [...debut, ...Array(8 - debut.length - fin.length).fill('0'), ...fin];
  return groupes.slice(0, 4).map((g) => parseInt(g || '0', 16).toString(16)).join(':') + '::/64';
}

const MINUTE = 60e3;
const LIMITES = {
  connexionIp: [30, 15 * MINUTE], // échecs de connexion depuis un réseau
  connexionCompte: [10, 15 * MINUTE], // échecs de connexion sur un compte
  inscription: [20, 60 * MINUTE], // une école entière peut s'inscrire depuis son wifi
  message: [30, 10 * MINUTE],
  annonce: [20, 24 * 60 * MINUTE],
  signalement: [10, 60 * MINUTE],
  renvoi: [10, 60 * MINUTE], // demandes de lien (activation, mot de passe oublié) depuis un réseau
  courrielCompte: [3, 60 * MINUTE], // e-mails de compte vers une même adresse : personne ne s'en sert pour la bombarder
  annuaire: [120, 10 * MINUTE], // recherches d'établissements, suggestions en temps réel comprises (cache devant le service extérieur)
};
// shortcut: compteurs en mémoire, propres à un seul processus et remis à zéro au redémarrage ; passer à la base si plusieurs instances.
const compteurs = new Map();
const cleDe = (type, qui) => `${type}:${qui}`;
// Vrai si la limite est déjà atteinte.
function limite(type, qui) {
  const c = compteurs.get(cleDe(type, qui));
  return Boolean(c && Date.now() < c.fin && c.n >= LIMITES[type][0]);
}
function noter(type, qui) {
  const maintenant = Date.now();
  if (compteurs.size > 50_000) for (const [cle, c] of compteurs) if (maintenant >= c.fin) compteurs.delete(cle);
  const cle = cleDe(type, qui);
  const c = compteurs.get(cle);
  if (c && maintenant < c.fin) c.n++;
  else compteurs.set(cle, { n: 1, fin: maintenant + LIMITES[type][1] });
}
// Un essai de mot de passe est compté avant le calcul, puis décompté s'il est bon : comptés après, des essais envoyés
// en même temps passeraient tous sous la limite.
async function essayerMdp(mdp, stocke, cles) {
  for (const [type, qui] of cles) noter(type, qui);
  const correct = await verifierMdp(mdp, stocke);
  if (correct) for (const [type, qui] of cles) { const c = compteurs.get(cleDe(type, qui)); if (c) c.n--; }
  return correct;
}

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
    // « mes » : les établissements que je suis ; sinon le code UAI d'un établissement
    etab: p.etab === 'mes' || (typeof p.etab === 'string' && UAI.test(p.etab)) ? p.etab : '',
    page: Math.min(1000, Math.max(1, parseInt(p.page, 10) || 1)),
    // une alerte ouverte : ses annonces nouvelles portent un badge
    alerte: /^\d{1,9}$/.test(p.alerte ?? '') ? Number(p.alerte) : null,
  };
}

// Une annonce `a` masquée par la modération, ou dont le vendeur est suspendu : plus visible des autres membres.
const CACHEE = '(a.masquee_le IS NOT NULL OR EXISTS (SELECT 1 FROM utilisateurs v WHERE v.id = a.vendeur_id AND v.suspendu_le IS NOT NULL))';

// Les annonces vues par `moi` : distance à sa ville et favori en plus. Jamais la photo elle-même.
function annoncesSql(r, moi) {
  let km = 'NULL::numeric';
  if (moi?.lat != null) {
    const lat = r.$(moi.lat), lon = r.$(moi.lon);
    // sans coordonnées, pas de distance (least() ignorerait le NULL et donnerait 0 km)
    km = `CASE WHEN a.lat IS NOT NULL THEN round((6371 * acos(least(1, cos(radians(${lat})) * cos(radians(a.lat)) * cos(radians(a.lon) - radians(${lon}))
      + sin(radians(${lat})) * sin(radians(a.lat)))))::numeric) END`;
  }
  const favori = moi ? `EXISTS (SELECT 1 FROM favoris f WHERE f.annonce_id = a.id AND f.utilisateur_id = ${r.$(moi.id)})` : 'false';
  return `SELECT a.id, a.vendeur_id, a.titre, a.mode, a.prix, a.categorie, a.niveau, a.etat, a.description, a.ville,
      a.remise, a.statut, a.recherche, a.uai, a.cree_le, extract(epoch FROM a.photo_maj)::bigint AS photo_v, ${km} AS km, ${favori} AS favori,
      ${CACHEE} AS cachee
    FROM annonces a`;
}

function filtres(r, p, moi) {
  const w = [`a.statut <> 'terminee'`, 'NOT a.cachee'];
  for (const mot of norm(p.q).split(/\s+/).filter(Boolean)) w.push(`strpos(a.recherche, ${r.$(mot)}) > 0`);
  if (p.cat) w.push(`a.categorie = ${r.$(p.cat)}`);
  if (p.type !== 'tout') w.push(`a.mode = ${r.$(p.type)}`);
  if (p.niveau) w.push(`a.niveau = ANY(${r.$(voisins(p.niveau))})`);
  if (p.etats.length) w.push(`a.etat = ANY(${r.$(p.etats)})`);
  if (p.prixMax) w.push(`(a.mode = 'don' OR a.prix <= ${r.$(p.prixMax)})`);
  if (p.rayon !== 'tout' && moi?.lat != null) w.push(`a.km <= ${r.$(p.rayon)}`);
  if (p.favoris) w.push('a.favori');
  if (p.etab === 'mes') w.push(`a.uai IN (SELECT uai FROM membres_etablissements WHERE utilisateur_id = ${r.$(moi?.id ?? 0)})`);
  else if (p.etab) w.push(`a.uai = ${r.$(p.etab)}`);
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

// L'annuaire ouvert de l'Éducation nationale (data.education.gouv.fr). ANNUAIRE_URL ne sert qu'aux tests.
const ANNUAIRE = process.env.ANNUAIRE_URL
  ?? 'https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-annuaire-education/records';
const UAI = /^[0-9]{7}[A-Z]$/;
const MAX_ETABLISSEMENTS = 3;
// Un guillemet ou une barre oblique inverse ferait sortir le texte de la chaîne de la requête ODSQL.
const odsql = (s) => s.replace(/["\\]/g, ' ').trim();

// Renvoie au plus `limite` établissements ouverts, ou undefined si l'annuaire ne répond pas.
async function annuaire(condition, limite = 10) {
  try {
    const params = new URLSearchParams({
      where: `${condition} AND etat="OUVERT"`,
      select: 'identifiant_de_l_etablissement,nom_etablissement,type_etablissement,nom_commune,code_postal,latitude,longitude',
      order_by: 'nom_etablissement',
      limit: String(limite),
    });
    const reponse = await fetch(`${ANNUAIRE}?${params}`, { signal: AbortSignal.timeout(4000) });
    if (!reponse.ok) return undefined;
    return (await reponse.json()).results.map((e) => ({
      uai: e.identifiant_de_l_etablissement, nom: e.nom_etablissement, type: e.type_etablissement,
      commune: e.nom_commune, cp: e.code_postal ?? null, lat: e.latitude ?? null, lon: e.longitude ?? null,
    }));
  } catch {
    return undefined;
  }
}
// Un seul champ : chaque mot doit se trouver dans le nom ou la commune (ou le code postal, pour un nombre).
// L'annuaire complète le dernier mot et ignore les accents : « jules ver nant » trouve le Lycée Jules Verne de Nantes.
// Un cache de 10 minutes évite de rappeler l'annuaire à chaque lettre tapée.
// shortcut: cache en mémoire, propre à un processus ; suffisant tant que le site tourne en une seule instance.
const cacheAnnuaire = new Map();
async function chercherEtablissements(saisie) {
  const mots = norm(odsql(saisie)).split(/\s+/).filter((m) => m.length >= 2).slice(0, 6);
  if (!mots.length) return [];
  const cle = mots.join(' ');
  const deja = cacheAnnuaire.get(cle);
  if (deja && Date.now() - deja.le < 10 * MINUTE) return deja.trouves;
  const trouves = await annuaire(mots.map((m) => (/^\d+$/.test(m) ? `search(code_postal, "${m}")`
    : `(search(nom_etablissement, "${m}") OR search(nom_commune, "${m}"))`)).join(' AND '), 20);
  if (trouves) {
    if (cacheAnnuaire.size >= 500) cacheAnnuaire.delete(cacheAnnuaire.keys().next().value);
    cacheAnnuaire.set(cle, { le: Date.now(), trouves });
  }
  return trouves;
}

// D'abord les établissements où des familles sont déjà inscrites (le bouche-à-oreille), puis ceux de sa ville, puis par nom.
async function classerEtablissements(trouves, moi) {
  const familles = new Map((await q('SELECT uai, count(*)::int AS n FROM membres_etablissements WHERE uai = ANY($1) GROUP BY uai',
    [trouves.map((e) => e.uai)])).map((f) => [f.uai, f.n]));
  const suivis = new Set((await q('SELECT uai FROM membres_etablissements WHERE utilisateur_id = $1', [moi.id])).map((m) => m.uai));
  const ville = norm(moi.ville ?? '');
  const chezMoi = (e) => Number(Boolean(ville) && norm(e.commune) === ville);
  return trouves
    .map((e) => ({ uai: e.uai, nom: e.nom, type: e.type, commune: e.commune, cp: e.cp, familles: familles.get(e.uai) ?? 0, suivi: suivis.has(e.uai) }))
    .sort((a, b) => b.familles - a.familles || chezMoi(b) - chezMoi(a) || a.nom.localeCompare(b.nom, 'fr'))
    .slice(0, 8);
}

const mesEtablissements = (utilisateur) => q(`SELECT e.uai, e.nom, e.commune FROM membres_etablissements m
  JOIN etablissements e USING (uai) WHERE m.utilisateur_id = $1 ORDER BY e.nom`, [utilisateur]);

sharp.cache(false);
// Vérifie le contenu du fichier, puis le réencode : métadonnées (dont la position GPS) effacées, taille réduite.
async function lirePhoto(fichier) {
  if (!(fichier instanceof Blob) || fichier.size === 0) return null;
  if (fichier.size > 8e6) return { erreur: 'Choisissez une image de moins de 8 Mo.' };
  const donnees = Buffer.from(await fichier.arrayBuffer());
  const reconnue = (donnees[0] === 0xff && donnees[1] === 0xd8 && donnees[2] === 0xff)
    || donnees.subarray(0, 4).toString('hex') === '89504e47'
    || (donnees.toString('latin1', 0, 4) === 'RIFF' && donnees.toString('latin1', 8, 12) === 'WEBP');
  if (!reconnue) return { erreur: 'Choisissez une photo au format JPEG, PNG ou WebP.' };
  try {
    // limitInputPixels : une image de 20 000 × 20 000 pixels ne doit pas épuiser la mémoire du serveur
    const image = sharp(donnees, { limitInputPixels: 50e6 }).rotate().flatten({ background: '#ffffff' });
    const reduire = (cote, qualite) => image.clone()
      .resize(cote, cote, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: qualite, mozjpeg: true }).toBuffer();
    const [grande, mini] = await Promise.all([reduire(1600, 82), reduire(480, 78)]);
    return { grande, mini, type: 'image/jpeg' };
  } catch {
    return { erreur: 'Cette photo est illisible ou trop grande. Essayez avec une autre photo.' };
  }
}

// ——— Comptes et sessions ———

// Argon2id avec les paramètres recommandés par l'OWASP, rangés dans l'empreinte pour pouvoir les changer plus tard.
const argon2P = promisify(argon2);
const ARGON2 = { memory: 19456, passes: 2, parallelism: 1, tagLength: 32 };
const calculer = (mdp, sel, p) => argon2P('argon2id', { message: mdp, nonce: sel, ...p });
async function hacherMdp(mdp) {
  const sel = randomBytes(16);
  const { memory, passes, parallelism } = ARGON2;
  return `argon2id$m=${memory},t=${passes},p=${parallelism}$${sel.toString('hex')}$${(await calculer(mdp, sel, ARGON2)).toString('hex')}`;
}
async function verifierMdp(mdp, stocke) {
  const [, params, sel, empreinte] = stocke.split('$');
  const p = Object.fromEntries(params.split(',').map((x) => x.split('=')));
  const attendue = Buffer.from(empreinte, 'hex');
  const calculee = await calculer(mdp, Buffer.from(sel, 'hex'), {
    memory: Number(p.m), passes: Number(p.t), parallelism: Number(p.p), tagLength: attendue.length,
  });
  return timingSafeEqual(calculee, attendue);
}
// Calcul fait quand le compte n'existe pas : la réponse prend le même temps, on ne devine pas qui est inscrit.
const FACTICE = await hacherMdp('factice');

// ——— Front React (construit par `npm run build`) ———

const dist = new URL('dist/', import.meta.url);
let rendrePage, RESSOURCES;
try {
  ({ rendrePage } = await import(new URL('serveur/entree-serveur.js', dist)));
  const entree = JSON.parse(readFileSync(new URL('client/.vite/manifest.json', dist), 'utf8'))['front/entree-client.tsx'];
  RESSOURCES = {
    js: '/' + entree.file, css: (entree.css ?? []).map((f) => '/' + f),
    polices: (entree.assets ?? []).filter((f) => f.endsWith('.woff2')).map((f) => '/' + f),
  };
} catch (cause) {
  throw new Error('Le front n’est pas construit : lancez npm run build.', { cause });
}

const NOM_COOKIE = PROD ? '__Host-session' : 'session';
const optionsCookie = (req) => ({ httpOnly: true, sameSite: 'lax', secure: PROD || req.secure, path: '/' });
const jetonDe = (req) => req.headers.cookie?.split(/;\s*/).find((c) => c.startsWith(NOM_COOKIE + '='))?.slice(NOM_COOKIE.length + 1);

async function ouvrirSession(req, res, utilisateur) {
  const jeton = randomBytes(32).toString('base64url');
  await db.query('DELETE FROM sessions WHERE expire_le < now()');
  await db.query(`INSERT INTO sessions (jeton, utilisateur_id, expire_le) VALUES ($1, $2, now() + interval '30 days')`, [sha(jeton), utilisateur]);
  res.cookie(NOM_COOKIE, jeton, { ...optionsCookie(req), maxAge: 30 * 864e5 });
}

// ——— Liens envoyés par e-mail ———

const DUREES_JETON = { verification: '48 hours', mdp: '1 hour', email: '24 hours' };

// Un lien à usage unique : seule l'empreinte du jeton est gardée en base.
async function creerJeton(utilisateur, usage, donnee = null) {
  const jeton = randomBytes(32).toString('base64url');
  await db.query(`INSERT INTO jetons (empreinte, utilisateur_id, usage, donnee, expire_le) VALUES ($1, $2, $3, $4, now() + $5::interval)`,
    [sha(jeton), utilisateur, usage, donnee, DUREES_JETON[usage]]);
  return jeton;
}
const jetonValide = (jeton) => typeof jeton === 'string' && /^[\w-]{43}$/.test(jeton);
// Lire un lien encore valable, sans le consommer (la page qui l'affiche) ; le consommer, une seule fois (le bouton).
const lireJeton = (jeton, usage) => (jetonValide(jeton) ? un(`SELECT j.utilisateur_id, j.donnee FROM jetons j JOIN utilisateurs u ON u.id = j.utilisateur_id
  WHERE j.empreinte = $1 AND j.usage = $2 AND j.utilise_le IS NULL AND j.expire_le > now() AND u.supprime_le IS NULL`, [sha(jeton), usage]) : null);
const consommerJeton = (jeton, usage) => (jetonValide(jeton) ? un(`UPDATE jetons j SET utilise_le = now() FROM utilisateurs u
  WHERE u.id = j.utilisateur_id AND j.empreinte = $1 AND j.usage = $2 AND j.utilise_le IS NULL AND j.expire_le > now() AND u.supprime_le IS NULL
  RETURNING j.utilisateur_id, j.donnee`, [sha(jeton), usage]) : null);

// `mdp` (empreinte) : le lien d'une inscription active le compte avec le prénom et le mot de passe de cette inscription-là.
async function courrielVerification(u, mdp = null) {
  const jeton = await creerJeton(u.id, 'verification', mdp && JSON.stringify({ prenom: u.prenom, mdp }));
  return envoyerCourriel({
    a: u.email, sujet: 'Activez votre compte Seconde Classe', titre: `Bienvenue ${u.prenom} !`,
    lignes: ['Il ne reste qu’une étape : ouvrez ce lien pour activer votre compte. Il est valable 48 heures.'],
    bouton: { texte: 'Activer mon compte', lien: `${SITE_URL}/compte/verifier?jeton=${jeton}` },
    fin: ['Vous n’avez pas créé de compte ? Ignorez cet e-mail : sans clic, aucun compte n’est activé.'],
  });
}

// ——— Application ———

export const app = express();
app.set('trust proxy', 'loopback');
app.disable('x-powered-by');

app.use((req, res, next) => {
  // le nonce n'autorise que la feuille de style que Radix ajoute pour bloquer le défilement derrière une fenêtre
  res.locals.nonce = randomBytes(16).toString('base64');
  res.set({
    'Content-Security-Policy': `default-src 'self'; style-src 'self' 'nonce-${res.locals.nonce}'; img-src 'self' blob:; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'`,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  });
  next();
});
app.use('/static', express.static(fileURLToPath(new URL('public', import.meta.url)), { maxAge: '1d' }));
// fichiers du front : leur nom change à chaque build, ils peuvent rester un an en cache
app.use('/assets', express.static(fileURLToPath(new URL('client/assets', dist)), { immutable: true, maxAge: '1y', index: false }));

// Navigation sans rechargement (front/navigation.ts) : avec l'en-tête X-Navigation, une page répond par ses données en JSON
// (voir rendre()) et une redirection par son adresse, ancre comprise (un fetch qui suit une redirection la perdrait).
const enNavigation = (req) => req.get('x-navigation') === '1';
app.use((req, res, next) => {
  res.vary('X-Navigation');
  if (enNavigation(req)) {
    // lues une fois par le front : un cache qui ignore Vary ne servira jamais ces données à la place de la page
    res.set('Cache-Control', 'no-store');
    res.redirect = (a, b) => res.set('X-Navigation', '1').json({ redirection: typeof a === 'number' ? b : a });
  }
  next();
});

// Pour la surveillance du serveur : répond « ok » si la base répond.
app.get('/sante', async (req, res) => {
  await db.query('SELECT 1');
  res.type('text').send('ok');
});

app.use(async (req, res, next) => {
  const jeton = jetonDe(req);
  if (jeton) {
    req.moi = await un(`SELECT u.id, u.prenom, u.ville, u.lat, u.lon, u.moderateur,
        CASE WHEN u.moderateur THEN (SELECT count(*)::int FROM signalements WHERE traite_le IS NULL) END AS a_moderer,
        (SELECT count(*)::int FROM conversations c WHERE (c.acheteur_id = u.id AND c.non_lu_acheteur) OR (c.vendeur_id = u.id AND c.non_lu_vendeur)) AS non_lus,
        (SELECT count(*)::int FROM favoris f WHERE f.utilisateur_id = u.id) AS nb_favoris,
        (SELECT count(*)::int FROM membres_etablissements m WHERE m.utilisateur_id = u.id) AS nb_etablissements,
        ${NOUVEAUTES} AS nouveautes
      FROM sessions s JOIN utilisateurs u ON u.id = s.utilisateur_id
      WHERE s.jeton = $1 AND s.expire_le > now() AND u.suspendu_le IS NULL AND u.supprime_le IS NULL`, [sha(jeton)]);
  }
  // une page personnelle ne doit pas réapparaître avec le bouton Retour sur un ordinateur partagé
  if (req.moi) res.set('Cache-Control', 'no-store');
  next();
});

// Un envoi venu d'un autre site : Sec-Fetch-Site le dit, sinon on compare Origin à l'adresse du site.
function autreSite(req) {
  const site = req.headers['sec-fetch-site'];
  if (site) return site === 'cross-site' || site === 'same-site';
  const origine = req.headers.origin;
  if (!origine) return false;
  try {
    return new URL(origine).host !== req.headers.host;
  } catch {
    return true; // « null » ou illisible
  }
}

// Formulaires : refuse les envois d'un autre site, puis lit le corps (texte ou multipart).
// Seul le dépôt d'annonce, une fois connecté, peut envoyer une photo.
app.use(async (req, res, next) => {
  if (req.method !== 'POST') return next();
  if (autreSite(req)) return res.status(403).send('Requête refusée.');
  const max = req.path === '/donner' && req.moi ? 10e6 : 64e3;
  if (!(Number(req.headers['content-length']) <= max)) {
    return rendre(req, res, { ...erreur('Envoi trop volumineux', 'Ce que vous avez envoyé est trop lourd. Pour une photo, choisissez une image plus légère.'), statut: 413 });
  }
  try {
    req.form = await new Response(Readable.toWeb(req), { headers: { 'content-type': req.headers['content-type'] ?? '' } }).formData();
  } catch {
    return res.status(400).send('Formulaire illisible.');
  }
  next();
});

app.param('id', (req, res, next, id) => (/^\d{1,9}$/.test(id) ? next() : next('route')));
app.param('uai', (req, res, next, uai) => (UAI.test(uai) ? next() : next('route')));

// Adresse complète du site, pour les liens partagés et les aperçus (Nginx transmet Host et le protocole).
const origine = (req) => `${req.protocol}://${req.get('host')}`;

// Les annonces nouvelles des alertes actives de `u` (encore en ligne), pour la cloche de l'en-tête.
const NOUVEAUTES = `(SELECT count(DISTINCT ar.annonce_id)::int FROM alertes_resultats ar
  JOIN alertes al ON al.id = ar.alerte_id JOIN annonces a ON a.id = ar.annonce_id
  WHERE al.utilisateur_id = u.id AND al.active AND NOT ar.vu AND a.statut <> 'terminee' AND NOT ${CACHEE})`;

// Ce qu'une carte d'annonce montre : jamais le lieu de remise, l'établissement ni l'identifiant du vendeur.
const pourCarte = (a, moi) => ({
  id: a.id, titre: a.titre, mode: a.mode, prix: a.prix, categorie: a.categorie, niveau: a.niveau, etat: a.etat, ville: a.ville,
  statut: a.statut, cree_le: a.cree_le, photo_v: a.photo_v, km: a.km, favori: a.favori, mien: a.vendeur_id === moi?.id,
});

// Ce que le navigateur reçoit de `moi` : ni son identifiant, ni ses coordonnées.
const pourMoi = (moi) => moi && {
  prenom: moi.prenom, ville: moi.ville, situe: moi.lat != null,
  non_lus: moi.non_lus, nb_favoris: moi.nb_favoris, nb_etablissements: moi.nb_etablissements, nouveautes: moi.nouveautes,
  ...(moi.moderateur && { moderateur: true, a_moderer: moi.a_moderer }),
};

// Journal d'identification (LCEN) : qui publie quoi, depuis quelle adresse et quel port (Nginx transmet le port d'origine).
const tracer = (req, operation, objet, utilisateur = req.moi?.id) => db.query(
  'INSERT INTO journal_identification (utilisateur_id, operation, objet, ip, port) VALUES ($1, $2, $3, $4, $5)',
  [utilisateur ?? null, operation, objet, req.ip ?? null, Number(req.get('x-port-source')) || req.socket.remotePort || null]);

// Effacé au bout d'un an (LCEN) : le journal d'identification et ce que gardent les comptes clos. Et les sessions expirées.
export async function purger() {
  await db.query(`DELETE FROM journal_identification WHERE cree_le < now() - interval '1 year'`);
  await db.query(`DELETE FROM comptes_clos WHERE clos_le < now() - interval '1 year'`);
  await db.query(`DELETE FROM signalements WHERE traite_le < now() - interval '1 year'`);
  await db.query(`DELETE FROM alertes_resultats WHERE vu AND trouve_le < now() - interval '90 days'`);
  await db.query(`DELETE FROM jetons WHERE expire_le < now() - interval '7 days'`);
  // Un compte jamais activé au bout de 30 jours : l'adresse est peut-être celle d'un tiers, qui n'a rien demandé.
  // Il n'a rien pu publier ; sa ligne du journal part avec lui (une décision de modération le garderait).
  await db.query(`WITH vieux AS (SELECT u.id FROM utilisateurs u WHERE u.email_verifie_le IS NULL AND u.supprime_le IS NULL
      AND u.cree_le < now() - interval '30 days' AND NOT EXISTS (SELECT 1 FROM decisions d WHERE d.cible_id = u.id)),
    journal AS (DELETE FROM journal_identification WHERE utilisateur_id IN (SELECT id FROM vieux))
    DELETE FROM utilisateurs WHERE id IN (SELECT id FROM vieux)`);
  await db.query('DELETE FROM sessions WHERE expire_le < now()');
}

// L'adresse où contester une décision ou exercer ses droits (pages légales, motifs de modération).
const CONTACT = process.env.CONTACT_EMAIL || null;

// Deux membres dont l'un a bloqué l'autre ne peuvent plus s'écrire.
const bloques = async (a, b) => Boolean(await un(
  'SELECT 1 FROM blocages WHERE (bloqueur_id = $1 AND bloque_id = $2) OR (bloqueur_id = $2 AND bloque_id = $1)', [a, b]));

// `props` part aussi en JSON dans la page, lisible par tous : chaque route n'y met que ce que la page montre.
function rendre(req, res, { titre, courant, vue, props = {}, statut = 200, partage = {} }) {
  const apercu = {
    titre: titre ?? 'Seconde Classe',
    description: 'Les familles donnent ou revendent leurs fournitures scolaires près de chez vous. Vos fournitures méritent une seconde rentrée.',
    image: '/static/partage.png',
    ...partage,
  };
  apercu.image = origine(req) + apercu.image;
  const donnees = { vue, props, moi: pourMoi(req.moi), courant, maintenant: Date.now() };
  // `version` : le front d'une version précédente recharge la page entière pour prendre le nouveau
  if (enNavigation(req)) return res.status(statut).set('X-Navigation', '1').json({ ...donnees, titre, version: RESSOURCES.js });
  res.status(statut).type('html').send(rendrePage({ ...donnees, titre, apercu, nonce: res.locals.nonce, ressources: RESSOURCES }));
}
const erreur = (titre, texte) => ({ titre, vue: 'erreur', props: { titre, texte } });
const pasTrouve = (req, res) =>
  rendre(req, res, { ...erreur('Page introuvable', 'Cette page n’existe pas, ou l’annonce a été retirée.'), statut: 404 });

// Une requête faite par le front (fetch) demande du JSON ; un formulaire sans JavaScript attend une redirection.
const veutJson = (req) => Boolean(req.get('accept')?.includes('application/json'));

function connecte(req, res, next) {
  if (req.moi) return next();
  const suite = req.method === 'GET' ? req.originalUrl : sur(req.form?.get('retour')) ?? '/';
  const connexion = '/compte?suite=' + encodeURIComponent(suite);
  if (veutJson(req)) return res.status(401).json({ connexion });
  res.redirect(303, connexion);
}

// ——— Accueil ———

app.get('/', async (req, res) => {
  // la recherche vivait à la racine : les anciens liens (e-mails, favoris du navigateur) y mènent encore
  const qs = new URLSearchParams(req.query);
  qs.delete('info');
  if (qs.size) return res.redirect(301, `/annonces?${new URLSearchParams(req.query)}`);
  const r = requete();
  const annonces = await q(`SELECT a.* FROM (${annoncesSql(r, req.moi)}) a
    WHERE ${filtres(r, lireRecherche({}), req.moi).join(' AND ')} ORDER BY ${TRIS.recent} LIMIT 6`, r.args);
  rendre(req, res, { courant: 'accueil', vue: 'accueil', props: { annonces: annonces.map((a) => pourCarte(a, req.moi)), info: info(req) } });
});

// ——— Chercher ———

app.get('/annonces', async (req, res) => {
  const p = lireRecherche(req.query);
  // les favoris et les annonces d'une école ne se voient qu'une fois connecté
  if ((p.favoris || p.etab) && !req.moi) return connecte(req, res);
  const nomEtab = await nomEtablissement(p);
  // une alerte ouverte : ses annonces pas encore vues portent le badge « Nouveau », puis sont marquées vues
  let alerte = null, nouveaux = [];
  if (p.alerte && req.moi) {
    alerte = await un('SELECT id, texte, recherche FROM alertes WHERE id = $1 AND utilisateur_id = $2', [p.alerte, req.moi.id]);
    if (alerte) {
      nouveaux = (await q('UPDATE alertes_resultats SET vu = true WHERE alerte_id = $1 AND NOT vu RETURNING annonce_id', [alerte.id])).map((x) => x.annonce_id);
      req.moi.nouveautes = (await un(`SELECT ${NOUVEAUTES} AS n FROM utilisateurs u WHERE u.id = $1`, [req.moi.id])).n;
    }
  }
  const r = requete();
  const annonces = await q(`SELECT a.*, count(*) OVER ()::int AS total FROM (${annoncesSql(r, req.moi)}) a
    WHERE ${filtres(r, p, req.moi).join(' AND ')} ORDER BY ${TRIS[p.tri]} LIMIT ${PAR_PAGE} OFFSET ${(p.page - 1) * PAR_PAGE}`, r.args);
  rendre(req, res, {
    courant: 'chercher', vue: 'chercher',
    props: {
      p, annonces: annonces.map((a) => pourCarte(a, req.moi)), total: annonces[0]?.total ?? 0, info: info(req), nomEtab, nouveaux,
      alerte: alerte && { id: alerte.id, texte: alerte.texte, modifiee: rechercheAlerte(p) !== alerte.recherche },
      creerAlerte: await proposerAlerte(req, p, nomEtab),
    },
  });
});

app.get('/annonces/:id', async (req, res) => {
  const moi = req.moi;
  const r = requete();
  const a = await un(`SELECT a.*, u.prenom AS vendeur_prenom, extract(year FROM u.cree_le)::int AS vendeur_depuis,
      (SELECT round(avg(note), 1) FROM avis WHERE cible_id = u.id) AS vendeur_note,
      (SELECT count(*)::int FROM avis WHERE cible_id = u.id) AS vendeur_avis,
      ${moi ? `(SELECT c.id FROM conversations c WHERE c.annonce_id = a.id AND c.acheteur_id = ${r.$(moi.id)})` : 'NULL'} AS conv_id,
      e.nom AS etab_nom, e.commune AS etab_commune
    FROM (${annoncesSql(r, moi)}) a JOIN utilisateurs u ON u.id = a.vendeur_id LEFT JOIN etablissements e ON e.uai = a.uai
    WHERE a.id = ${r.$(req.params.id)}`, r.args);
  // masquée par la modération : seuls le vendeur et les modérateurs la voient encore
  if (!a || (a.cachee && a.vendeur_id !== moi?.id && !moi?.moderateur)) return pasTrouve(req, res);
  const r2 = requete();
  const similaires = await q(`SELECT * FROM (${annoncesSql(r2, moi)}) a WHERE a.categorie = ${r2.$(a.categorie)}
    AND a.id <> ${r2.$(a.id)} AND a.statut <> 'terminee' AND NOT a.cachee ORDER BY a.cree_le DESC LIMIT 4`, r2.args);
  const detail = {
    ...pourCarte(a, moi), description: a.description, conv_id: a.conv_id, cachee: a.cachee,
    vendeur_prenom: a.vendeur_prenom, vendeur_depuis: a.vendeur_depuis, vendeur_note: a.vendeur_note, vendeur_avis: a.vendeur_avis,
    // le lieu de remise et l'école ne vont qu'aux membres connectés
    ...(moi && { remise: a.remise, uai: a.uai, etab_nom: a.etab_nom, etab_commune: a.etab_commune }),
  };
  rendre(req, res, {
    titre: a.titre, courant: 'chercher', vue: 'annonce',
    props: {
      a: detail, similaires: similaires.map((s) => pourCarte(s, moi)), info: info(req),
      // « Me prévenir des annonces semblables » : même catégorie, même niveau
      semblables: a.vendeur_id === moi?.id ? null : await proposerAlerte(req, lireRecherche({ cat: a.categorie, niveau: a.niveau }), null),
    },
    // l'aperçu d'un lien partagé ne montre ni l'école ni le lieu de remise
    partage: {
      description: `${prixTexte(a.mode, a.prix)} · ${a.ville}. ${a.description.slice(0, 150)}`,
      ...(a.photo_v && { image: urlPhoto(a, 'mini') }),
    },
  });
});

app.get('/annonces/:id/photo', async (req, res) => {
  const mini = req.query.taille === 'mini';
  const p = await un(`SELECT CASE WHEN $2 THEN coalesce(a.photo_mini, a.photo) ELSE a.photo END AS donnees, a.photo_type, a.vendeur_id, ${CACHEE} AS cachee
    FROM annonces a WHERE a.id = $1 AND a.photo IS NOT NULL`, [req.params.id, mini]);
  // comme l'annonce : masquée, sa photo ne va plus qu'au vendeur et aux modérateurs
  if (!p || (p.cachee && p.vendeur_id !== req.moi?.id && !req.moi?.moderateur)) return res.sendStatus(404);
  // l'adresse change avec la photo (?v=…), elle peut donc rester en cache (sauf masquée)
  res.set('Cache-Control', p.cachee ? 'private, no-store' : 'public, max-age=31536000, immutable').type(p.photo_type).send(p.donnees);
});

app.post('/annonces/:id/favori', connecte, async (req, res) => {
  const args = [req.moi.id, req.params.id];
  const retire = await db.query('DELETE FROM favoris WHERE utilisateur_id = $1 AND annonce_id = $2', args);
  const ajoute = !retire.rowCount
    && (await db.query('INSERT INTO favoris SELECT $1, id FROM annonces WHERE id = $2 AND vendeur_id <> $1 ON CONFLICT DO NOTHING', args)).rowCount > 0;
  if (veutJson(req)) {
    const { n } = await un('SELECT count(*)::int AS n FROM favoris WHERE utilisateur_id = $1', [req.moi.id]);
    return res.json({ favori: ajoute, nb_favoris: n });
  }
  res.redirect(303, `${sur(req.form.get('retour')) ?? '/'}#a-${req.params.id}`);
});

// Prévenir le destinataire d'un nouveau message, après la réponse (la page ne l'attend pas). Seulement si la conversation
// est toujours non lue pour lui, au plus une fois par heure et par conversation, s'il le veut bien, et jamais entre membres
// qui se sont bloqués. L'e-mail ne contient pas le message : seulement qui a écrit, et un lien.
async function notifierMessage(conversation, auteur) {
  try {
    const c = await un(`UPDATE conversations c SET
        notifie_acheteur_le = CASE WHEN c.vendeur_id = $2 THEN now() ELSE c.notifie_acheteur_le END,
        notifie_vendeur_le = CASE WHEN c.acheteur_id = $2 THEN now() ELSE c.notifie_vendeur_le END
      FROM utilisateurs d, utilisateurs auteur
      WHERE c.id = $1 AND auteur.id = $2 AND d.id = CASE WHEN c.acheteur_id = $2 THEN c.vendeur_id ELSE c.acheteur_id END
        AND CASE WHEN c.acheteur_id = $2 THEN c.non_lu_vendeur ELSE c.non_lu_acheteur END
        AND coalesce(CASE WHEN c.acheteur_id = $2 THEN c.notifie_vendeur_le ELSE c.notifie_acheteur_le END, '-infinity') < now() - interval '1 hour'
        AND d.courriel_messages AND d.email IS NOT NULL AND d.email_verifie_le IS NOT NULL AND d.suspendu_le IS NULL
        AND NOT EXISTS (SELECT 1 FROM blocages b WHERE (b.bloqueur_id = d.id AND b.bloque_id = $2) OR (b.bloqueur_id = $2 AND b.bloque_id = d.id))
      RETURNING d.email, d.cle_courriels, auteur.prenom AS auteur,
        coalesce((SELECT titre FROM annonces WHERE id = c.annonce_id), c.titre_annonce) AS titre`, [conversation, auteur]);
    if (!c) return;
    await envoyerCourriel({
      a: c.email, sujet: `${c.auteur} vous a écrit sur Seconde Classe`, titre: `${c.auteur} vous a écrit`,
      lignes: [`${c.auteur} vous a envoyé un message à propos de « ${c.titre ?? 'une annonce'} ».`],
      bouton: { texte: 'Lire le message', lien: `${SITE_URL}/messages/${conversation}` },
      fin: ['Répondez depuis le site : ne donnez ni votre adresse ni votre numéro, et ne payez jamais à l’avance.'],
      desabonnement: `${SITE_URL}/courriels/${c.cle_courriels}?type=messages`,
    });
  } catch (e) {
    console.error('Notification de message :', e);
  }
}

const envoyer = (conversation, auteur, contenu) => db.query(`WITH m AS (
    INSERT INTO messages (conversation_id, auteur_id, texte) VALUES ($1, $2, $3)
  )
  UPDATE conversations SET maj_le = now(),
    non_lu_vendeur = non_lu_vendeur OR acheteur_id = $2,
    non_lu_acheteur = non_lu_acheteur OR vendeur_id = $2
  WHERE id = $1`, [conversation, auteur, contenu]);

app.post('/annonces/:id/contacter', connecte, async (req, res) => {
  const a = await un(`SELECT a.id, a.vendeur_id, a.titre FROM annonces a JOIN utilisateurs v ON v.id = a.vendeur_id
    WHERE a.id = $1 AND a.statut <> 'terminee' AND a.vendeur_id <> $2 AND a.masquee_le IS NULL AND v.suspendu_le IS NULL`, [req.params.id, req.moi.id]);
  if (!a) return pasTrouve(req, res);
  const contenu = champ(req, 'texte', 2000);
  if (!contenu) return res.redirect(303, `/annonces/${a.id}`);
  if (await bloques(req.moi.id, a.vendeur_id)) return res.redirect(303, `/annonces/${a.id}?info=injoignable`);
  if (limite('message', req.moi.id)) return res.redirect(303, `/annonces/${a.id}?info=trop`);
  noter('message', req.moi.id); // compté avant d'attendre la base : des envois simultanés ne passent pas tous
  const { id } = await un(`INSERT INTO conversations (annonce_id, acheteur_id, vendeur_id, titre_annonce) VALUES ($1, $2, $3, $4)
    ON CONFLICT (annonce_id, acheteur_id) DO UPDATE SET maj_le = now() RETURNING id`, [a.id, req.moi.id, a.vendeur_id, a.titre]);
  await envoyer(id, req.moi.id, contenu);
  await tracer(req, 'message', `conversation:${id}`);
  res.redirect(303, `/messages/${id}#fin`);
  await notifierMessage(id, req.moi.id);
});

// Signaler une annonce : ouvert aux visiteurs (LCEN, DSA art. 16). Un visiteur explique le problème, donne son nom
// et son e-mail, et déclare agir de bonne foi ; un membre choisit un motif, les précisions sont facultatives.
const annonceSignalable = (req) => un(`SELECT a.id, a.vendeur_id, a.titre, a.description FROM annonces a
  JOIN utilisateurs v ON v.id = a.vendeur_id WHERE a.id = $1 AND a.masquee_le IS NULL AND v.suspendu_le IS NULL`, [req.params.id]);
const pageSignaler = (req, res, a, v = {}, erreurs = {}, statut = 200) => rendre(req, res, {
  titre: 'Signaler une annonce', statut, vue: 'signaler', props: { a: { id: a.id, titre: a.titre }, motifs: MOTIFS, v, erreurs },
});

app.get('/annonces/:id/signaler', async (req, res) => {
  const a = await annonceSignalable(req);
  if (!a) return pasTrouve(req, res);
  pageSignaler(req, res, a);
});

app.post('/annonces/:id/signaler', async (req, res) => {
  const a = await annonceSignalable(req);
  if (!a) return pasTrouve(req, res);
  if (a.vendeur_id === req.moi?.id) return res.redirect(303, `/annonces/${a.id}`);
  const v = { motif: champ(req, 'motif', 20), texte: champ(req, 'texte', 1000), nom: champ(req, 'nom', 80), email: champ(req, 'email').toLowerCase(),
    bonne_foi: req.form.get('bonne_foi') === 'oui' };
  const motif = parmi(v.motif, MOTIFS.map(([id]) => id));
  const qui = req.moi?.id ?? reseau(req.ip);
  if (limite('signalement', qui)) {
    if (req.moi) return res.redirect(303, `/annonces/${a.id}?info=trop`);
    return pageSignaler(req, res, a, v, { general: 'Trop de signalements depuis votre connexion. Réessayez dans une heure.' }, 429);
  }
  if (req.moi && !motif) return res.redirect(303, `/annonces/${a.id}`);
  if (!req.moi) {
    const e = {};
    if (!motif) e.motif = 'Choisissez un motif.';
    if (v.texte.length < 10) e.texte = 'Expliquez en quelques mots pourquoi cette annonce pose problème.';
    if (!v.nom) e.nom = 'Indiquez votre nom.';
    if (!EMAIL.test(v.email)) e.email = 'Indiquez une adresse e-mail valide, pour que nous puissions vous répondre.';
    if (!v.bonne_foi) e.bonne_foi = 'Cochez cette case pour envoyer le signalement.';
    if (Object.keys(e).length) return pageSignaler(req, res, a, v, e, 400);
  }
  noter('signalement', qui);
  const { rows } = await db.query(`INSERT INTO signalements (type, annonce_id, cible_id, auteur_id, motif, texte, contact, extrait)
    VALUES ('annonce', $1, $2, $3, $4, $5, $6, $7) ON CONFLICT (annonce_id, auteur_id) DO NOTHING RETURNING id`,
  [a.id, a.vendeur_id, req.moi?.id ?? null, motif, v.texte, req.moi ? null : `${v.nom} <${v.email}>`, `${a.titre}\n\n${a.description}`]);
  if (rows.length) await tracer(req, 'signalement', `signalement:${rows[0].id}`);
  res.redirect(303, `/annonces/${a.id}?info=signalement`);
  // accusé de réception pour un visiteur (DSA, art. 16) ; un membre le voit sur la page
  if (!req.moi && rows.length && !limite('courrielCompte', v.email)) {
    noter('courrielCompte', v.email);
    await envoyerCourriel({
      // sans le nom tapé : l'adresse n'est pas vérifiée, personne ne doit pouvoir lui faire écrire ce qu'il veut
      a: v.email, sujet: 'Votre signalement est bien reçu', titre: 'Bonjour,',
      lignes: [`Nous avons bien reçu votre signalement de l’annonce « ${a.titre} ». Nous l’examinons, et vous écrirons quand une décision sera prise.`],
      fin: ['Merci de nous aider à garder Seconde Classe sûr pour les familles.'],
    });
  }
});

app.post('/annonces/:id/statut', connecte, async (req, res) => {
  const statut = parmi(req.form.get('statut'), ['active', 'reservee', 'terminee']);
  if (statut) await db.query('UPDATE annonces SET statut = $1 WHERE id = $2 AND vendeur_id = $3', [statut, req.params.id, req.moi.id]);
  // depuis une conversation, le vendeur y reste (seule une adresse de conversation est acceptée)
  const retour = req.form.get('retour');
  res.redirect(303, /^\/messages\/\d+$/.test(retour ?? '') ? retour : '/donner/mes');
});

app.post('/annonces/:id/supprimer', connecte, async (req, res) => {
  const { rowCount } = await db.query('DELETE FROM annonces WHERE id = $1 AND vendeur_id = $2', [req.params.id, req.moi.id]);
  res.redirect(303, rowCount ? '/donner/mes?info=supprimee' : '/donner/mes');
});

// ——— Alertes ———

const MAX_ALERTES = 20;

const nomEtablissement = async (p) => (p.etab && p.etab !== 'mes' ? (await un('SELECT nom FROM etablissements WHERE uai = $1', [p.etab]))?.nom ?? null : null);

// Ce que montre un bouton « Créer une alerte » : la recherche, le nom proposé, les critères, et l'alerte si elle existe déjà.
async function proposerAlerte(req, p, nomEtab) {
  const recherche = rechercheAlerte(p);
  const existante = req.moi ? await un('SELECT id FROM alertes WHERE utilisateur_id = $1 AND recherche = $2', [req.moi.id, recherche]) : null;
  return { recherche, nom: decrire(p, nomEtab), criteres: criteres(p, nomEtab), existante: existante?.id ?? null };
}

const avecInfo = (adresse, code) => {
  const [chemin, ancre] = adresse.split('#');
  return `${chemin}${chemin.includes('?') ? '&' : '?'}info=${code}${ancre ? `#${ancre}` : ''}`;
};

// Créer une alerte (une même recherche n'est suivie qu'une fois). Répond en JSON au front, sinon redirige.
app.post('/alertes', connecte, async (req, res) => {
  const p = lireRecherche(parse(String(req.form.get('recherche') ?? '')));
  const recherche = rechercheAlerte(p);
  const retour = sur(req.form.get('retour')) ?? `/annonces?${recherche}`;
  const existante = await un('SELECT id, texte FROM alertes WHERE utilisateur_id = $1 AND recherche = $2', [req.moi.id, recherche]);
  let alerte = existante;
  if (!alerte) {
    const { n } = await un('SELECT count(*)::int AS n FROM alertes WHERE utilisateur_id = $1', [req.moi.id]);
    if (n >= MAX_ALERTES) {
      return veutJson(req) ? res.status(409).json({ erreur: INFOS.get('alertes-max')[0] }) : res.redirect(303, avecInfo(retour, 'alertes-max'));
    }
    const nom = champ(req, 'nom', 80) || decrire(p, await nomEtablissement(p));
    alerte = await un(`INSERT INTO alertes (utilisateur_id, recherche, texte) VALUES ($1, $2, $3)
      ON CONFLICT (utilisateur_id, recherche) DO UPDATE SET texte = alertes.texte RETURNING id, texte`, [req.moi.id, recherche, nom]);
  }
  if (veutJson(req)) return res.json({ alerte, existait: Boolean(existante) });
  res.redirect(303, avecInfo(retour, 'alerte'));
});

app.get('/alertes', connecte, async (req, res) => {
  const moi = req.moi;
  const alertes = await q('SELECT id, recherche, texte, active FROM alertes WHERE utilisateur_id = $1 ORDER BY id DESC', [moi.id]);
  // pour chaque alerte, ses annonces nouvelles encore en ligne : leur nombre, et les 4 plus récentes en cartes
  const r = requete();
  const nouvelles = await q(`SELECT * FROM (SELECT ar.alerte_id, a.*, count(*) OVER (PARTITION BY ar.alerte_id)::int AS nb,
        row_number() OVER (PARTITION BY ar.alerte_id ORDER BY a.cree_le DESC, a.id DESC) AS rang
      FROM alertes_resultats ar JOIN alertes al ON al.id = ar.alerte_id JOIN (${annoncesSql(r, moi)}) a ON a.id = ar.annonce_id
      WHERE al.utilisateur_id = ${r.$(moi.id)} AND NOT ar.vu AND a.statut <> 'terminee' AND NOT a.cachee) x WHERE rang <= 4`, r.args);
  const lues = alertes.map((al) => ({ ...al, p: lireRecherche(parse(al.recherche)) }));
  const uais = lues.map((al) => al.p.etab).filter((e) => e && e !== 'mes');
  const noms = new Map((await q('SELECT uai, nom FROM etablissements WHERE uai = ANY($1)', [uais])).map((e) => [e.uai, e.nom]));
  // une alerte toute prête pour chaque établissement suivi qui n'en a pas encore
  const suggestions = [];
  for (const e of await mesEtablissements(moi.id)) {
    const recherche = rechercheAlerte(lireRecherche({ etab: e.uai }));
    if (!alertes.some((al) => al.recherche === recherche)) suggestions.push({ recherche, nom: e.nom, criteres: [e.nom], existante: null });
  }
  rendre(req, res, {
    titre: 'Mes alertes', courant: 'alertes', vue: 'alertes',
    props: {
      max: MAX_ALERTES, suggestions, info: info(req),
      alertes: lues.map((al) => {
        const siennes = nouvelles.filter((a) => a.alerte_id === al.id);
        return {
          id: al.id, texte: al.texte, active: al.active, criteres: criteres(al.p, noms.get(al.p.etab)),
          lien: `/annonces?${al.recherche ? `${al.recherche}&` : ''}alerte=${al.id}`, nb: siennes[0]?.nb ?? 0, annonces: siennes.map((a) => pourCarte(a, moi)),
        };
      }),
    },
  });
});

// L'ancienne adresse d'une alerte mène à ses annonces.
app.get('/alertes/:id', connecte, async (req, res) => {
  const alerte = await un('SELECT id, recherche FROM alertes WHERE id = $1 AND utilisateur_id = $2', [req.params.id, req.moi.id]);
  if (!alerte) return pasTrouve(req, res);
  res.redirect(303, `/annonces?${alerte.recherche ? `${alerte.recherche}&` : ''}alerte=${alerte.id}`);
});

app.post('/alertes/vues', connecte, async (req, res) => {
  await db.query('UPDATE alertes_resultats SET vu = true WHERE NOT vu AND alerte_id IN (SELECT id FROM alertes WHERE utilisateur_id = $1)', [req.moi.id]);
  res.redirect(303, '/alertes?info=alertes-vues');
});

// Renommer, mettre en pause ou reprendre, changer les critères, supprimer : toujours sur ses propres alertes.
app.post('/alertes/:id/renommer', connecte, async (req, res) => {
  const nom = champ(req, 'nom', 80);
  if (nom) await db.query('UPDATE alertes SET texte = $1 WHERE id = $2 AND utilisateur_id = $3', [nom, req.params.id, req.moi.id]);
  res.redirect(303, `/alertes?info=alerte-modifiee#alerte-${req.params.id}`);
});

app.post('/alertes/:id/pause', connecte, async (req, res) => {
  await db.query('UPDATE alertes SET active = NOT active WHERE id = $1 AND utilisateur_id = $2', [req.params.id, req.moi.id]);
  res.redirect(303, `/alertes?info=alerte-modifiee#alerte-${req.params.id}`);
});

app.post('/alertes/:id/criteres', connecte, async (req, res) => {
  const alerte = await un('SELECT id FROM alertes WHERE id = $1 AND utilisateur_id = $2', [req.params.id, req.moi.id]);
  if (!alerte) return pasTrouve(req, res);
  const recherche = rechercheAlerte(lireRecherche(parse(String(req.form.get('recherche') ?? ''))));
  // une autre alerte suit déjà ces critères : on garde celle-là
  const autre = await un('SELECT id FROM alertes WHERE utilisateur_id = $1 AND recherche = $2 AND id <> $3', [req.moi.id, recherche, alerte.id]);
  if (!autre) await db.query('UPDATE alertes SET recherche = $1 WHERE id = $2', [recherche, alerte.id]);
  res.redirect(303, `/alertes?info=alerte-modifiee#alerte-${autre?.id ?? alerte.id}`);
});

app.post('/alertes/:id/supprimer', connecte, async (req, res) => {
  await db.query('DELETE FROM alertes WHERE id = $1 AND utilisateur_id = $2', [req.params.id, req.moi.id]);
  res.redirect(303, '/alertes');
});

// Le récapitulatif quotidien des alertes (minuteur systemd à 18 h, ou npm run recapitulatif) : un e-mail par membre avec
// les annonces jamais envoyées, pas encore vues et toujours en ligne, puis marquées envoyées. Rien s'il n'y a rien de nouveau.
export async function envoyerRecapitulatifs() {
  const lignes = await q(`SELECT u.id AS uid, u.email, u.prenom, u.cle_courriels, al.texte AS alerte, a.id, a.titre, a.mode, a.prix, a.ville
    FROM alertes_resultats ar JOIN alertes al ON al.id = ar.alerte_id JOIN utilisateurs u ON u.id = al.utilisateur_id
      JOIN annonces a ON a.id = ar.annonce_id
    WHERE NOT ar.envoye AND NOT ar.vu AND al.active AND u.courriel_alertes AND u.email IS NOT NULL AND u.email_verifie_le IS NOT NULL
      AND u.suspendu_le IS NULL AND a.statut <> 'terminee' AND NOT ${CACHEE}
    ORDER BY u.id, a.cree_le DESC`);
  const parMembre = Map.groupBy(lignes, (l) => l.uid);
  let envois = 0;
  for (const [uid, siennes] of parMembre) {
    const annonces = [...new Map(siennes.map((l) => [l.id, l])).values()]; // une annonce trouvée par deux alertes n'apparaît qu'une fois
    const n = annonces.length, u = siennes[0];
    const ok = await envoyerCourriel({
      a: u.email, sujet: n > 1 ? `${n} nouvelles annonces pour vos alertes` : '1 nouvelle annonce pour vos alertes',
      titre: `Bonjour ${u.prenom},`,
      lignes: [n > 1 ? `${n} nouvelles annonces correspondent à vos alertes :` : 'Une nouvelle annonce correspond à vos alertes :'],
      liste: annonces.slice(0, 10).map((a) => ({
        texte: a.titre, detail: `${prixTexte(a.mode, a.prix)} · ${a.ville} · alerte « ${a.alerte} »`, lien: `${SITE_URL}/annonces/${a.id}`,
      })),
      ...(n > 10 && { fin: [`Et ${n - 10} autre${n - 10 > 1 ? 's' : ''} sur le site.`] }),
      bouton: { texte: 'Voir mes alertes', lien: `${SITE_URL}/alertes` },
      desabonnement: `${SITE_URL}/courriels/${u.cle_courriels}?type=alertes`,
    });
    if (!ok) continue; // on réessaiera au prochain récapitulatif
    await db.query(`UPDATE alertes_resultats SET envoye = true WHERE NOT envoye AND annonce_id = ANY($2)
      AND alerte_id IN (SELECT id FROM alertes WHERE utilisateur_id = $1)`, [uid, annonces.map((a) => a.id)]);
    envois++;
  }
  return envois;
}

// Une annonce publiée ou modifiée : les alertes actives des autres membres auxquelles elle correspond la reçoivent.
// Mêmes critères que la recherche (filtres), vus par le propriétaire de l'alerte : sa ville pour la distance, ses établissements.
// shortcut: une requête par alerte active à chaque dépôt ; regrouper si le site dépasse quelques milliers d'alertes.
async function rapprocher(annonceId) {
  const alertes = await q(`SELECT al.id, al.recherche, u.id AS uid, u.lat, u.lon FROM alertes al JOIN utilisateurs u ON u.id = al.utilisateur_id
    WHERE al.active AND u.suspendu_le IS NULL AND u.supprime_le IS NULL AND u.id <> (SELECT vendeur_id FROM annonces WHERE id = $1)`, [annonceId]);
  for (const al of alertes) {
    const proprietaire = { id: al.uid, lat: al.lat, lon: al.lon };
    const r = requete();
    const w = [...filtres(r, lireRecherche(parse(al.recherche)), proprietaire), `a.id = ${r.$(annonceId)}`];
    await db.query(`INSERT INTO alertes_resultats (alerte_id, annonce_id) SELECT ${r.$(al.id)}, a.id FROM (${annoncesSql(r, proprietaire)}) a
      WHERE ${w.join(' AND ')} ON CONFLICT DO NOTHING`, r.args);
  }
}

// ——— Donner ———

async function pageDonner(req, res, f, erreurs, statut = 200, photoPerdue = false, etablissements) {
  const { n } = await un('SELECT count(*)::int AS n FROM annonces WHERE vendeur_id = $1', [req.moi.id]);
  etablissements ??= await mesEtablissements(req.moi.id);
  const champs = ['mode', 'prix', 'titre', 'categorie', 'niveau', 'etat', 'description', 'ville', 'remise', 'uai'];
  const formulaire = { id: f.id ?? null, photo_v: f.photo_v ?? null, ...Object.fromEntries(champs.map((c) => [c, f[c] ?? ''])) };
  rendre(req, res, {
    titre: 'Donner', courant: 'donner', statut, vue: 'donner',
    props: { f: formulaire, erreurs, nbMes: n, photoPerdue, etablissements },
  });
}

app.get('/donner', connecte, async (req, res) => {
  if (req.query.modifier === undefined) {
    // une nouvelle annonce s'adresse d'abord aux familles du premier établissement suivi
    const etablissements = await mesEtablissements(req.moi.id);
    return pageDonner(req, res, { ville: req.moi.ville ?? '', uai: etablissements[0]?.uai ?? '' }, {}, 200, false, etablissements);
  }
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
    uai: champ(req, 'uai', 8),
  };
  const etablissements = await mesEtablissements(req.moi.id);
  const trop = () => pageDonner(req, res, f, { general: 'Vous avez déposé beaucoup d’annonces aujourd’hui. Réessayez demain.' }, 429, false, etablissements);
  if (f.id) {
    const existe = await un('SELECT extract(epoch FROM photo_maj)::bigint AS photo_v FROM annonces WHERE id = $1 AND vendeur_id = $2', [f.id, req.moi.id]);
    if (!existe) return pasTrouve(req, res);
    f.photo_v = existe.photo_v;
  } else if (limite('annonce', req.moi.id)) {
    return trop();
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
  if (f.uai && !etablissements.some((et) => et.uai === f.uai)) e.uai = 'Choisissez un des établissements que vous suivez.';
  const photo = await lirePhoto(req.form.get('photo'));
  if (photo?.erreur) e.photo = photo.erreur;
  const lieu = f.ville ? await geocoder(f.ville) : null;
  if (!f.ville) e.ville = 'Indiquez une ville.';
  else if (lieu === null) e.ville = 'Nous ne trouvons pas cette ville. Vérifiez son orthographe.';
  if (Object.keys(e).length) return pageDonner(req, res, f, e, 400, Boolean(photo && !photo.erreur), etablissements);

  const ville = lieu?.nom ?? f.ville; // service des communes injoignable : on garde la ville telle quelle, sans distance
  // le texte cherché est celui de l'annonce, sans le nom de sa catégorie : « trousse » ne trouve pas un cartable de « Cartables et trousses »
  const valeurs = [
    req.moi.id, f.titre, f.mode, f.mode === 'vente' ? prix : null, f.categorie, f.niveau, f.etat, f.description,
    ville, lieu?.lat ?? null, lieu?.lon ?? null, f.remise, norm([f.titre, f.description, ville, f.niveau].join(' ')),
    photo?.grande ?? null, photo?.mini ?? null, photo?.type ?? null, f.uai || null,
  ];
  if (f.id) {
    await db.query(`UPDATE annonces SET titre = $2, mode = $3, prix = $4, categorie = $5, niveau = $6, etat = $7, description = $8,
        ville = $9, lat = $10, lon = $11, remise = $12, recherche = $13,
        photo = coalesce($14, photo), photo_mini = CASE WHEN $14::bytea IS NULL THEN photo_mini ELSE $15 END,
        photo_type = coalesce($16, photo_type), photo_maj = CASE WHEN $14::bytea IS NULL THEN photo_maj ELSE now() END, uai = $17
      WHERE id = $18 AND vendeur_id = $1`, [...valeurs, f.id]);
    await tracer(req, 'modification', `annonce:${f.id}`);
    await rapprocher(f.id);
  } else {
    // revérifié au moment d'enregistrer (la photo et la ville ont pris du temps) : des dépôts simultanés ne passent pas tous
    if (limite('annonce', req.moi.id)) return trop();
    noter('annonce', req.moi.id);
    const { id } = await un(`INSERT INTO annonces (vendeur_id, titre, mode, prix, categorie, niveau, etat, description, ville, lat, lon, remise,
        recherche, photo, photo_mini, photo_type, photo_maj, uai)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16,
        CASE WHEN $14::bytea IS NULL THEN NULL ELSE now() END, $17) RETURNING id`, valeurs);
    await tracer(req, 'annonce', `annonce:${id}`);
    await rapprocher(id);
  }
  res.redirect(303, `/donner/mes?info=${f.id ? 'modifiee' : 'publiee'}`);
});

app.get('/donner/mes', connecte, async (req, res) => {
  // une annonce masquée montre à son auteur le motif de la décision (DSA, art. 17)
  const annonces = await q(`SELECT a.id, a.titre, a.mode, a.prix, a.statut, a.categorie, extract(epoch FROM a.photo_maj)::bigint AS photo_v,
      d.motif AS masquee_motif, d.explication AS masquee_explication, d.cree_le AS masquee_le
    FROM annonces a LEFT JOIN LATERAL (SELECT motif, explication, cree_le FROM decisions
      WHERE annonce_id = a.id AND action = 'masquer' ORDER BY cree_le DESC LIMIT 1) d ON a.masquee_le IS NOT NULL
    WHERE a.vendeur_id = $1 ORDER BY a.cree_le DESC`, [req.moi.id]);
  for (const a of annonces) if (a.masquee_motif) a.masquee_motif = libelleMotif(a.masquee_motif);
  rendre(req, res, {
    titre: 'Mes annonces', courant: 'donner', vue: 'mesAnnonces',
    props: { annonces, supprimer: Number(req.query.supprimer), info: info(req), contact: CONTACT },
  });
});

// ——— Messages ———

app.get(['/messages', '/messages/:id'], connecte, async (req, res) => {
  const moi = req.moi.id;
  const conversations = await q(`SELECT c.id, a.id AS annonce_id, coalesce(a.titre, c.titre_annonce) AS titre, a.mode, a.prix,
      a.statut, a.vendeur_id = $1 AS je_vends, c.maj_le, d.texte AS dernier, d.auteur_id = $1 AS dernier_de_moi,
      extract(epoch FROM a.photo_maj)::bigint AS photo_v, o.prenom AS avec, o.supprime_le IS NOT NULL AS avec_supprime,
      CASE WHEN c.acheteur_id = $1 THEN c.non_lu_acheteur ELSE c.non_lu_vendeur END AS non_lu,
      EXISTS (SELECT 1 FROM blocages b WHERE b.bloqueur_id = $1 AND b.bloque_id = o.id) AS je_bloque,
      -- fermée : l'autre m'a bloqué, est suspendu ou a supprimé son compte (sans dire lequel)
      (o.supprime_le IS NOT NULL OR o.suspendu_le IS NOT NULL
        OR EXISTS (SELECT 1 FROM blocages b WHERE b.bloqueur_id = o.id AND b.bloque_id = $1)) AS fermee,
      EXISTS (SELECT 1 FROM signalements s WHERE s.conversation_id = c.id AND s.auteur_id = $1 AND s.type = 'membre') AS signale
    FROM conversations c LEFT JOIN annonces a ON a.id = c.annonce_id
      JOIN utilisateurs o ON o.id = CASE WHEN c.acheteur_id = $1 THEN c.vendeur_id ELSE c.acheteur_id END
      -- le dernier message, pour l'aperçu dans la liste
      LEFT JOIN LATERAL (SELECT m.texte, m.auteur_id FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) d ON true
    WHERE $1 IN (c.acheteur_id, c.vendeur_id) ORDER BY non_lu DESC, c.maj_le DESC`, [moi]);
  // /messages montre la liste seule (« Choisissez une conversation » sur grand écran) : rien n'est lu tant qu'on n'ouvre rien
  const conv = req.params.id ? conversations.find((c) => c.id === Number(req.params.id)) : null;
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
    titre: 'Messages', courant: 'messages', vue: 'messages',
    props: {
      conversations, conv: conv ?? null, peutNoter, monAvis: monAvis ?? null, info: info(req), ouverte: Boolean(req.params.id),
      motifs: MOTIFS_MEMBRE,
      // qui a écrit quoi, sans les identifiants des membres
      msgs: msgs.map((m) => ({ de_moi: m.auteur_id === moi, texte: m.texte, cree_le: m.cree_le })),
      erreurMessage: req.query.info === 'vide' ? 'Écrivez votre message.' : undefined,
    },
  });
});

// Une conversation de `moi`, avec l'autre personne (null si ce n'est pas la sienne).
const maConversation = (req) => un(`SELECT c.id, o.id AS autre, o.suspendu_le IS NOT NULL OR o.supprime_le IS NOT NULL AS partie
  FROM conversations c JOIN utilisateurs o ON o.id = CASE WHEN c.acheteur_id = $2 THEN c.vendeur_id ELSE c.acheteur_id END
  WHERE c.id = $1 AND $2 IN (c.acheteur_id, c.vendeur_id)`, [req.params.id, req.moi.id]);

app.post('/messages/:id', connecte, async (req, res) => {
  const conv = await maConversation(req);
  if (!conv) return pasTrouve(req, res);
  const contenu = champ(req, 'texte', 2000);
  if (!contenu) return res.redirect(303, `/messages/${conv.id}?info=vide#fin`);
  if (conv.partie || await bloques(req.moi.id, conv.autre)) return res.redirect(303, `/messages/${conv.id}?info=ferme#fin`);
  if (limite('message', req.moi.id)) return res.redirect(303, `/messages/${conv.id}?info=trop#fin`);
  noter('message', req.moi.id);
  await envoyer(conv.id, req.moi.id, contenu);
  await tracer(req, 'message', `conversation:${conv.id}`);
  res.redirect(303, `/messages/${conv.id}#fin`);
  await notifierMessage(conv.id, req.moi.id);
});

app.post('/messages/:id/bloquer', connecte, async (req, res) => {
  const conv = await maConversation(req);
  if (!conv) return pasTrouve(req, res);
  await db.query('INSERT INTO blocages (bloqueur_id, bloque_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [req.moi.id, conv.autre]);
  res.redirect(303, `/messages/${conv.id}?info=bloque`);
});

app.post('/messages/:id/debloquer', connecte, async (req, res) => {
  const conv = await maConversation(req);
  if (!conv) return pasTrouve(req, res);
  await db.query('DELETE FROM blocages WHERE bloqueur_id = $1 AND bloque_id = $2', [req.moi.id, conv.autre]);
  res.redirect(303, `/messages/${conv.id}?info=debloque`);
});

// Signaler un membre depuis une conversation : les derniers messages sont copiés pour la modération.
app.post('/messages/:id/signaler', connecte, async (req, res) => {
  const conv = await maConversation(req);
  if (!conv) return pasTrouve(req, res);
  const motif = parmi(req.form.get('motif'), MOTIFS_MEMBRE.map(([id]) => id));
  if (!motif) return res.redirect(303, `/messages/${conv.id}`);
  if (limite('signalement', req.moi.id)) return res.redirect(303, `/messages/${conv.id}?info=trop`);
  noter('signalement', req.moi.id);
  const derniers = await q(`SELECT u.prenom, m.texte, m.cree_le FROM messages m JOIN utilisateurs u ON u.id = m.auteur_id
    WHERE m.conversation_id = $1 ORDER BY m.id DESC LIMIT 20`, [conv.id]);
  const extrait = derniers.reverse().map((m) => `${m.prenom} (${m.cree_le.toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' })}) : ${m.texte}`).join('\n');
  const { rows } = await db.query(`INSERT INTO signalements (type, cible_id, conversation_id, auteur_id, motif, texte, extrait)
    VALUES ('membre', $1, $2, $3, $4, $5, $6) ON CONFLICT (conversation_id, auteur_id) WHERE type = 'membre' DO NOTHING RETURNING id`,
  [conv.autre, conv.id, req.moi.id, motif, champ(req, 'texte', 1000), extrait]);
  if (rows.length) await tracer(req, 'signalement', `signalement:${rows[0].id}`);
  res.redirect(303, `/messages/${conv.id}?info=signalement-membre`);
});

app.post('/messages/:id/avis', connecte, async (req, res) => {
  const note = Number(req.form.get('note'));
  if ([1, 2, 3, 4, 5].includes(note)) {
    const avis = await un(`INSERT INTO avis (conversation_id, auteur_id, cible_id, note, texte)
      SELECT c.id, $2, CASE WHEN c.acheteur_id = $2 THEN c.vendeur_id ELSE c.acheteur_id END, $3, $4
      FROM conversations c WHERE c.id = $1 AND $2 IN (c.acheteur_id, c.vendeur_id)
        AND EXISTS (SELECT 1 FROM messages m WHERE m.conversation_id = c.id AND m.auteur_id = $2)
        AND EXISTS (SELECT 1 FROM messages m WHERE m.conversation_id = c.id AND m.auteur_id <> $2)
      ON CONFLICT (conversation_id, auteur_id) DO UPDATE SET note = excluded.note, texte = excluded.texte, cree_le = now()
      RETURNING id`, [req.params.id, req.moi.id, note, champ(req, 'texte', 500)]);
    if (avis) {
      await tracer(req, 'avis', `avis:${avis.id}`);
      return res.redirect(303, `/messages/${req.params.id}?info=avis`);
    }
  }
  res.redirect(303, `/messages/${req.params.id}`);
});

// ——— Compte ———

const pageConnexion = (req, res, { inscription = false, v: valeurs = {}, erreurs = {}, suite, statut = 200, nonVerifie = false }) =>
  rendre(req, res, {
    titre: inscription ? 'Créer un compte' : 'Se connecter', courant: 'compte', statut, vue: 'connexion',
    props: { inscription, v: valeurs, erreurs, suite, nonVerifie, info: info(req) },
  });

async function pageCompte(req, res, valeurs, erreurs, statut = 200, annuaireTrouve = {}) {
  const moi = req.moi;
  const etablissements = await mesEtablissements(moi.id);
  const { n: nbAlertes } = await un('SELECT count(*)::int AS n FROM alertes WHERE utilisateur_id = $1', [moi.id]);
  const { email, courriel_messages, courriel_alertes } = await un('SELECT email, courriel_messages, courriel_alertes FROM utilisateurs WHERE id = $1', [moi.id]);
  const avis = await q(`SELECT a.note, a.texte, u.prenom AS auteur FROM avis a JOIN utilisateurs u ON u.id = a.auteur_id
    WHERE a.cible_id = $1 ORDER BY a.cree_le DESC LIMIT 50`, [moi.id]);
  const { recherche, trouves } = annuaireTrouve;
  rendre(req, res, {
    titre: 'Mon compte', courant: 'compte', statut, vue: 'compte',
    props: {
      v: valeurs, erreurs, avis, info: info(req), etablissements, recherche,
      alertes: { nb: nbAlertes, nouveautes: moi.nouveautes },
      trouves,
      // son adresse et ses préférences d'e-mails : visibles de lui seul, sur sa propre page
      email, courriels: { messages: courriel_messages, alertes: courriel_alertes },
    },
  });
}

app.get('/compte', async (req, res) => {
  const suite = sur(req.query.suite) ?? '/';
  if (!req.moi) return pageConnexion(req, res, { inscription: req.query.inscription === '1', suite });
  // recherche d'un établissement sans JavaScript (avec JavaScript, les suggestions arrivent pendant la frappe)
  const recherche = texte(req.query.etab, 80);
  let trouves;
  if (odsql(recherche).length >= 3) {
    if (limite('annuaire', req.moi.id)) trouves = undefined;
    else {
      noter('annuaire', req.moi.id);
      trouves = await chercherEtablissements(recherche);
      if (trouves) trouves = await classerEtablissements(trouves, req.moi);
    }
    trouves ??= null; // null : l'annuaire n'a pas répondu
  }
  return pageCompte(req, res, { prenom: req.moi.prenom, ville: req.moi.ville ?? '' }, {}, 200, { recherche, trouves });
});

// ——— Établissements ———

// Suggestions pendant la frappe, pour « Mes établissements ». Le serveur interroge l'annuaire à la place du navigateur.
app.get('/etablissements/suggestions', connecte, async (req, res) => {
  const saisie = texte(req.query.q, 80);
  if (odsql(saisie).length < 3) return res.json({ etablissements: [] });
  if (limite('annuaire', req.moi.id)) return res.status(429).json({ erreur: 'Vous avez fait beaucoup de recherches. Réessayez dans quelques minutes.' });
  noter('annuaire', req.moi.id);
  const trouves = await chercherEtablissements(saisie);
  if (!trouves) return res.status(502).json({ erreur: 'L’annuaire de l’Éducation nationale ne répond pas. Réessayez dans un instant.' });
  res.json({ etablissements: await classerEtablissements(trouves, req.moi) });
});

app.get('/etablissements/:uai', async (req, res) => {
  const moi = req.moi;
  const e = await un(`SELECT e.*,
      (SELECT count(*)::int FROM membres_etablissements m WHERE m.uai = e.uai) AS familles,
      (SELECT count(*)::int FROM annonces a WHERE a.uai = e.uai AND a.statut <> 'terminee' AND NOT ${CACHEE}) AS en_cours,
      EXISTS (SELECT 1 FROM membres_etablissements m WHERE m.uai = e.uai AND m.utilisateur_id = $2) AS membre
    FROM etablissements e WHERE e.uai = $1`, [req.params.uai, moi?.id ?? 0]);
  if (!e) return pasTrouve(req, res);
  let annonces = [];
  if (moi) {
    // les annonces d'une école ne se montrent qu'aux membres connectés
    const r = requete();
    annonces = await q(`SELECT * FROM (${annoncesSql(r, moi)}) a WHERE a.uai = ${r.$(e.uai)} AND a.statut <> 'terminee' AND NOT a.cachee
      ORDER BY a.cree_le DESC LIMIT 8`, r.args);
  }
  rendre(req, res, {
    titre: e.nom, vue: 'etablissement',
    props: {
      e: { uai: e.uai, nom: e.nom, type: e.type, commune: e.commune, familles: e.familles, en_cours: e.en_cours, membre: e.membre },
      annonces: annonces.map((a) => pourCarte(a, moi)), adresse: origine(req), info: info(req),
      alerte: moi && e.membre ? await proposerAlerte(req, lireRecherche({ etab: e.uai }), e.nom) : null,
    },
    partage: {
      titre: `Les familles ${article(e.nom)}${e.nom} sur Seconde Classe`,
      description: `${e.familles} famille${e.familles > 1 ? 's' : ''} ${article(e.nom)}${e.nom} (${e.commune}) donnent et revendent leurs fournitures scolaires. Rejoignez-les.`,
    },
  });
});

// Les cases noires d'un QR code, en chemin SVG : calculées ici, la bibliothèque ne part pas dans le navigateur.
function qr(texte) {
  const code = qrcode(0, 'M');
  code.addData(texte);
  code.make();
  const n = code.getModuleCount();
  let d = '';
  for (let l = 0; l < n; l++) for (let c = 0; c < n; c++) if (code.isDark(l, c)) d += `M${c} ${l}h1v1h-1z`;
  return { n, d };
}

app.get('/etablissements/:uai/affiche', async (req, res) => {
  const e = await un('SELECT uai, nom, commune FROM etablissements WHERE uai = $1', [req.params.uai]);
  if (!e) return pasTrouve(req, res);
  rendre(req, res, { titre: `Affiche : ${e.nom}`, vue: 'affiche', props: { e, adresse: origine(req), qr: qr(`${origine(req)}/etablissements/${e.uai}`) } });
});

app.post('/etablissements/:uai/rejoindre', connecte, async (req, res) => {
  const { uai } = req.params;
  const retour = sur(req.form.get('retour')) ?? `/etablissements/${uai}`;
  const vers = (code) => `${retour}${retour.includes('?') ? '&' : '?'}info=${code}`;
  const deja = await un('SELECT count(*)::int AS n, bool_or(uai = $2) AS membre FROM membres_etablissements WHERE utilisateur_id = $1', [req.moi.id, uai]);
  if (deja.membre) return res.redirect(303, retour);
  if (deja.n >= MAX_ETABLISSEMENTS) return res.redirect(303, vers('trop-etablissements'));
  // les informations viennent toujours de l'annuaire, jamais du formulaire
  const trouves = await annuaire(`identifiant_de_l_etablissement="${uai}"`);
  if (trouves?.length) {
    const t = trouves[0];
    await db.query(`INSERT INTO etablissements (uai, nom, type, commune, lat, lon) VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (uai) DO UPDATE SET nom = excluded.nom, type = excluded.type, commune = excluded.commune,
        lat = excluded.lat, lon = excluded.lon, maj_le = now()`, [t.uai, t.nom, t.type, t.commune, t.lat, t.lon]);
  } else if (!(await un('SELECT 1 FROM etablissements WHERE uai = $1', [uai]))) {
    // annuaire muet : on réessaiera ; établissement inconnu de l'annuaire : il n'existe pas
    return trouves ? pasTrouve(req, res) : res.redirect(303, vers('annuaire'));
  }
  await db.query('INSERT INTO membres_etablissements (utilisateur_id, uai) VALUES ($1, $2) ON CONFLICT DO NOTHING', [req.moi.id, uai]);
  res.redirect(303, vers('rejoint'));
});

app.post('/etablissements/:uai/quitter', connecte, async (req, res) => {
  await db.query('DELETE FROM membres_etablissements WHERE utilisateur_id = $1 AND uai = $2', [req.moi.id, req.params.uai]);
  // ses annonces ne s'adressent plus à cette école
  await db.query('UPDATE annonces SET uai = NULL WHERE vendeur_id = $1 AND uai = $2', [req.moi.id, req.params.uai]);
  res.redirect(303, '/compte');
});

app.post('/compte/inscription', async (req, res) => {
  const valeurs = { prenom: champ(req, 'prenom', 40), email: champ(req, 'email').toLowerCase(), majeur: req.form.get('majeur') === 'oui' };
  const mdp = String(req.form.get('mdp') ?? '');
  const suite = sur(req.form.get('suite')) ?? '/';
  const ip = reseau(req.ip);
  if (limite('inscription', ip)) {
    return pageConnexion(req, res, { inscription: true, v: valeurs, suite, statut: 429, erreurs: { general: 'Trop d’inscriptions depuis votre connexion. Réessayez dans une heure.' } });
  }
  noter('inscription', ip);
  const erreurs = {};
  if (erreurPrenom(valeurs.prenom)) erreurs.prenom = erreurPrenom(valeurs.prenom);
  if (!EMAIL.test(valeurs.email)) erreurs.email = 'Indiquez une adresse e-mail valide.';
  if (mdp.length < 8 || mdp.length > 200) erreurs.mdp = 'Indiquez un mot de passe de 8 à 200 caractères.';
  if (!valeurs.majeur) erreurs.majeur = 'Seuls les adultes peuvent créer un compte. Un parent peut publier pour son enfant.';
  if (Object.keys(erreurs).length) return pageConnexion(req, res, { inscription: true, v: valeurs, erreurs, suite, statut: 400 });
  // Nouvelle adresse : compte créé, à activer par le lien reçu. Adresse connue : son titulaire est prévenu, rien n'est créé.
  // La réponse est la même dans les deux cas : on ne devine pas qui est inscrit.
  const empreinte = await hacherMdp(mdp);
  const u = await un(`INSERT INTO utilisateurs (prenom, email, mdp, majeur_declare_le) VALUES ($1, $2, $3, now())
    ON CONFLICT (email) DO NOTHING RETURNING id, prenom, email`, [valeurs.prenom, valeurs.email, empreinte]);
  if (u) {
    await tracer(req, 'inscription', `compte:${u.id}`, u.id);
    await courrielVerification(u, empreinte);
    noter('courrielCompte', u.email);
  } else {
    await prevenirAdresseConnue(req, valeurs, empreinte);
  }
  pageBoite(req, res, valeurs.email);
});

// Quelqu'un s'inscrit avec une adresse déjà connue : son titulaire reçoit un nouveau lien (compte pas encore activé)
// ou un avertissement (compte actif).
async function prevenirAdresseConnue(req, { email, prenom }, empreinte) {
  const u = await un('SELECT id, prenom, email, email_verifie_le FROM utilisateurs WHERE email = $1', [email]);
  if (!u || limite('courrielCompte', email)) return;
  noter('courrielCompte', email);
  if (!u.email_verifie_le) {
    // Jamais activé : cette inscription remplace la précédente. Sinon le premier venu choisirait le mot de passe
    // du compte que le vrai titulaire de l'adresse activera plus tard.
    await db.query('UPDATE utilisateurs SET prenom = $2, mdp = $3, majeur_declare_le = now(), cree_le = now() WHERE id = $1 AND email_verifie_le IS NULL',
      [u.id, prenom, empreinte]);
    await tracer(req, 'inscription', `compte:${u.id}`, u.id);
    return courrielVerification({ ...u, prenom }, empreinte);
  }
  await envoyerCourriel({
    a: email, sujet: 'Votre adresse est déjà inscrite sur Seconde Classe', titre: `Bonjour ${u.prenom},`,
    lignes: ['Quelqu’un, peut-être vous, a voulu créer un compte Seconde Classe avec cette adresse. Elle en a déjà un : aucun nouveau compte n’a été créé.'],
    bouton: { texte: 'Me connecter', lien: `${SITE_URL}/compte` },
    fin: [`Mot de passe oublié ? Choisissez-en un nouveau : ${SITE_URL}/compte/oubli`, 'Ce n’était pas vous ? Vous pouvez ignorer cet e-mail.'],
  });
}

// « Ouvrez le lien que nous venons d'envoyer » : la même page après une inscription, un renvoi, une adresse inconnue.
const pageBoite = (req, res, email) => rendre(req, res, { titre: 'Vérifiez votre boîte', courant: 'compte', vue: 'liens', props: { mode: 'boite', email } });

app.post('/compte/verification/renvoyer', async (req, res) => {
  const email = champ(req, 'email').toLowerCase();
  if (limite('renvoi', reseau(req.ip))) return pageBoite(req, res, email);
  noter('renvoi', reseau(req.ip));
  const u = await un('SELECT id, prenom, email FROM utilisateurs WHERE email = $1 AND email_verifie_le IS NULL', [email]);
  if (u && !limite('courrielCompte', email)) {
    noter('courrielCompte', email);
    await courrielVerification(u);
  }
  pageBoite(req, res, email);
});

// Le lien de l'e-mail mène à une page avec un bouton : une messagerie qui ouvre les liens d'elle-même ne l'active pas.
app.get('/compte/verifier', async (req, res) => {
  const valable = Boolean(await lireJeton(req.query.jeton, 'verification'));
  rendre(req, res, { titre: 'Activer mon compte', courant: 'compte', vue: 'liens', props: { mode: 'verifier', jeton: valable ? req.query.jeton : null } });
});

app.post('/compte/verifier', async (req, res) => {
  const j = await consommerJeton(req.form.get('jeton'), 'verification');
  if (!j) return rendre(req, res, { titre: 'Activer mon compte', courant: 'compte', statut: 400, vue: 'liens', props: { mode: 'verifier', jeton: null } });
  // le prénom et le mot de passe de l'inscription d'où vient ce lien, tant que le compte n'est pas activé
  const { prenom = null, mdp = null } = j.donnee ? JSON.parse(j.donnee) : {};
  await db.query(`UPDATE utilisateurs SET email_verifie_le = coalesce(email_verifie_le, now()),
      prenom = CASE WHEN email_verifie_le IS NULL THEN coalesce($2, prenom) ELSE prenom END,
      mdp = CASE WHEN email_verifie_le IS NULL THEN coalesce($3, mdp) ELSE mdp END WHERE id = $1`, [j.utilisateur_id, prenom, mdp]);
  // les liens des autres inscriptions faites avec cette adresse ne servent plus
  await db.query(`UPDATE jetons SET utilise_le = now() WHERE utilisateur_id = $1 AND usage = 'verification' AND utilise_le IS NULL`, [j.utilisateur_id]);
  await ouvrirSession(req, res, j.utilisateur_id);
  res.redirect(303, '/compte?info=bienvenue');
});

app.post('/compte/connexion', async (req, res) => {
  const valeurs = { email: champ(req, 'email').toLowerCase() };
  const suite = sur(req.form.get('suite')) ?? '/';
  const ip = reseau(req.ip);
  const u = await un('SELECT id, mdp, suspendu_le, email_verifie_le FROM utilisateurs WHERE email = $1', [valeurs.email]);
  // la limite est vérifiée juste avant l'essai, sans attente entre les deux
  if (limite('connexionIp', ip) || limite('connexionCompte', valeurs.email)) {
    return pageConnexion(req, res, { v: valeurs, suite, statut: 429, erreurs: { general: 'Trop de tentatives. Réessayez dans un quart d’heure.' } });
  }
  // une réussite sur un autre compte ne remet jamais ces compteurs à zéro
  const correct = await essayerMdp(String(req.form.get('mdp') ?? ''), u?.mdp ?? FACTICE, [['connexionIp', ip], ['connexionCompte', valeurs.email]]);
  if (!u || !correct) {
    return pageConnexion(req, res, { v: valeurs, suite, statut: 401, erreurs: { general: 'Adresse e-mail ou mot de passe incorrect.' } });
  }
  compteurs.delete(cleDe('connexionCompte', valeurs.email));
  if (u.suspendu_le) {
    // le motif ne se montre qu'à qui connaît le mot de passe
    const d = await un(`SELECT motif, explication FROM decisions WHERE cible_id = $1 AND action = 'suspendre' ORDER BY cree_le DESC LIMIT 1`, [u.id]);
    const depuis = u.suspendu_le.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });
    const general = `Votre compte est suspendu depuis le ${depuis}. Motif : ${libelleMotif(d?.motif ?? 'conditions')}. ${d?.explication ?? ''}`
      + (CONTACT ? ` Pour contester cette décision, écrivez à ${CONTACT}.` : '');
    return pageConnexion(req, res, { v: valeurs, suite, statut: 403, erreurs: { general } });
  }
  if (!u.email_verifie_le) {
    // seulement après le bon mot de passe : on ne devine pas qui est inscrit
    return pageConnexion(req, res, { v: valeurs, suite, statut: 403, nonVerifie: true,
      erreurs: { general: 'Votre adresse n’est pas encore vérifiée. Ouvrez le lien reçu par e-mail pour activer votre compte.' } });
  }
  await ouvrirSession(req, res, u.id);
  res.redirect(303, suite);
});

app.post('/compte/deconnexion', async (req, res) => {
  const jeton = jetonDe(req);
  if (jeton) await db.query('DELETE FROM sessions WHERE jeton = $1', [sha(jeton)]);
  // le brouillon de Donner (sessionStorage) ne reste pas pour la personne qui se connectera ensuite sur ce téléphone
  res.set('Clear-Site-Data', '"storage"').clearCookie(NOM_COOKIE, optionsCookie(req)).redirect(303, '/');
});

app.post('/compte/profil', connecte, async (req, res) => {
  const valeurs = { prenom: champ(req, 'prenom', 40), ville: champ(req, 'ville', 80) };
  const erreurs = {};
  if (erreurPrenom(valeurs.prenom)) erreurs.prenom = erreurPrenom(valeurs.prenom);
  const lieu = valeurs.ville ? await geocoder(valeurs.ville) : null;
  if (valeurs.ville && lieu === null) erreurs.ville = 'Nous ne trouvons pas cette ville. Vérifiez son orthographe.';
  if (Object.keys(erreurs).length) return pageCompte(req, res, valeurs, erreurs, 400);
  await db.query('UPDATE utilisateurs SET prenom = $1, ville = $2, lat = $3, lon = $4 WHERE id = $5',
    [valeurs.prenom, lieu?.nom ?? (valeurs.ville || null), lieu?.lat ?? null, lieu?.lon ?? null, req.moi.id]);
  res.redirect(303, '/compte?info=profil');
});

// ——— Mot de passe et adresse ———

const pageLien = (req, res, titre, props, statut = 200) => rendre(req, res, { titre, courant: 'compte', statut, vue: 'liens', props });
const masquer = (email) => email.replace(/^(.).*(@.*)$/, '$1***$2');
const mdpValide = (mdp) => mdp.length >= 8 && mdp.length <= 200;

// Nouveau mot de passe : les autres appareils sont déconnectés (sauf la session `garder`), les liens « mot de passe oublié »
// et « nouvelle adresse » encore valables sont annulés (qui connaissait l'ancien mot de passe a pu les demander),
// et un e-mail prévient le titulaire.
async function changerMotDePasse(id, mdp, garder = null) {
  const u = await un('UPDATE utilisateurs SET mdp = $2 WHERE id = $1 RETURNING prenom, email', [id, await hacherMdp(mdp)]);
  await db.query('DELETE FROM sessions WHERE utilisateur_id = $1 AND jeton IS DISTINCT FROM $2', [id, garder]);
  await db.query(`UPDATE jetons SET utilise_le = now() WHERE utilisateur_id = $1 AND usage IN ('mdp', 'email') AND utilise_le IS NULL`, [id]);
  await envoyerCourriel({
    a: u.email, sujet: 'Votre mot de passe a été changé', titre: `Bonjour ${u.prenom},`,
    lignes: ['Le mot de passe de votre compte Seconde Classe vient d’être changé, et vos autres appareils ont été déconnectés.'],
    fin: [`Ce n’était pas vous ? Choisissez tout de suite un nouveau mot de passe : ${SITE_URL}/compte/oubli${CONTACT ? ` (et prévenez-nous : ${CONTACT})` : ''}.`],
  });
}

app.get('/compte/oubli', (req, res) => pageLien(req, res, 'Mot de passe oublié', { mode: 'oubli' }));

// Toujours la même réponse : on ne devine pas qui est inscrit.
app.post('/compte/oubli', async (req, res) => {
  const email = champ(req, 'email').toLowerCase();
  const ip = reseau(req.ip);
  if (!limite('renvoi', ip)) {
    noter('renvoi', ip);
    const u = await un('SELECT id, prenom, email FROM utilisateurs WHERE email = $1', [email]);
    if (u && !limite('courrielCompte', email)) {
      noter('courrielCompte', email);
      const jeton = await creerJeton(u.id, 'mdp');
      await envoyerCourriel({
        a: u.email, sujet: 'Choisir un nouveau mot de passe', titre: `Bonjour ${u.prenom},`,
        lignes: ['Vous avez demandé à choisir un nouveau mot de passe pour Seconde Classe. Ce lien est valable une heure.'],
        bouton: { texte: 'Choisir un nouveau mot de passe', lien: `${SITE_URL}/compte/nouveau-mot-de-passe?jeton=${jeton}` },
        fin: ['Vous n’avez rien demandé ? Ignorez cet e-mail : votre mot de passe ne change pas.'],
      });
    }
  }
  pageLien(req, res, 'Mot de passe oublié', { mode: 'oubli', envoye: true, email });
});

app.get('/compte/nouveau-mot-de-passe', async (req, res) => {
  const valable = Boolean(await lireJeton(req.query.jeton, 'mdp'));
  pageLien(req, res, 'Nouveau mot de passe', { mode: 'nouveauMdp', jeton: valable ? req.query.jeton : null });
});

app.post('/compte/nouveau-mot-de-passe', async (req, res) => {
  const jeton = String(req.form.get('jeton') ?? '');
  const mdp = String(req.form.get('mdp') ?? '');
  if (!mdpValide(mdp)) {
    const valable = Boolean(await lireJeton(jeton, 'mdp'));
    return pageLien(req, res, 'Nouveau mot de passe',
      { mode: 'nouveauMdp', jeton: valable ? jeton : null, erreurs: { mdp: 'Indiquez un mot de passe de 8 à 200 caractères.' } }, 400);
  }
  const j = await consommerJeton(jeton, 'mdp');
  if (!j) return pageLien(req, res, 'Nouveau mot de passe', { mode: 'nouveauMdp', jeton: null }, 400);
  await changerMotDePasse(j.utilisateur_id, mdp);
  // ouvrir le lien prouve qu'on possède l'adresse
  const u = await un('UPDATE utilisateurs SET email_verifie_le = coalesce(email_verifie_le, now()) WHERE id = $1 RETURNING suspendu_le', [j.utilisateur_id]);
  if (!u.suspendu_le) await ouvrirSession(req, res, j.utilisateur_id);
  res.redirect(303, '/compte?info=mdp-change');
});

// Depuis Mon compte : l'ancien mot de passe est exigé (même compteur d'essais que la connexion).
async function verifierMdpActuel(req, res, champMdp, cleErreur) {
  const u = await un('SELECT email, mdp, prenom FROM utilisateurs WHERE id = $1', [req.moi.id]);
  const valeurs = { prenom: req.moi.prenom, ville: req.moi.ville ?? '' };
  if (limite('connexionCompte', u.email)) {
    await pageCompte(req, res, valeurs, { [cleErreur]: 'Trop de tentatives. Réessayez dans un quart d’heure.' }, 429);
    return null;
  }
  if (!(await essayerMdp(String(req.form.get(champMdp) ?? ''), u.mdp, [['connexionCompte', u.email]]))) {
    await pageCompte(req, res, valeurs, { [cleErreur]: 'Mot de passe incorrect.' }, 400);
    return null;
  }
  return { ...u, valeurs };
}

app.post('/compte/mot-de-passe', connecte, async (req, res) => {
  const u = await verifierMdpActuel(req, res, 'actuel', 'mdpActuel');
  if (!u) return;
  const nouveau = String(req.form.get('nouveau') ?? '');
  if (!mdpValide(nouveau)) return pageCompte(req, res, u.valeurs, { mdpNouveau: 'Indiquez un mot de passe de 8 à 200 caractères.' }, 400);
  await changerMotDePasse(req.moi.id, nouveau, sha(jetonDe(req)));
  res.redirect(303, '/compte?info=mdp-change#securite');
});

// Changer d'adresse : un lien part vers la nouvelle (elle ne remplace l'ancienne qu'au clic), un avertissement vers l'ancienne.
app.post('/compte/email', connecte, async (req, res) => {
  const u = await verifierMdpActuel(req, res, 'mdp', 'mdpEmail');
  if (!u) return;
  const nouvelle = champ(req, 'email').toLowerCase();
  if (!EMAIL.test(nouvelle)) return pageCompte(req, res, u.valeurs, { emailNouveau: 'Indiquez une adresse e-mail valide.' }, 400);
  if (nouvelle === u.email) return pageCompte(req, res, u.valeurs, { emailNouveau: 'C’est déjà l’adresse de votre compte.' }, 400);
  if (!limite('courrielCompte', nouvelle)) {
    noter('courrielCompte', nouvelle);
    const jeton = await creerJeton(req.moi.id, 'email', nouvelle);
    await envoyerCourriel({
      a: nouvelle, sujet: 'Confirmez votre nouvelle adresse', titre: `Bonjour ${u.prenom},`,
      lignes: ['Pour que cette adresse devienne celle de votre compte Seconde Classe, confirmez-la avec ce lien, valable 24 heures.'],
      bouton: { texte: 'Confirmer cette adresse', lien: `${SITE_URL}/compte/confirmer-email?jeton=${jeton}` },
      fin: ['Vous n’avez rien demandé ? Ignorez cet e-mail.'],
    });
    await envoyerCourriel({
      a: u.email, sujet: 'Changement d’adresse demandé', titre: `Bonjour ${u.prenom},`,
      lignes: [`Une demande de changement d’adresse vers ${masquer(nouvelle)} a été faite pour votre compte Seconde Classe. Votre adresse ne changera que si le lien envoyé à la nouvelle adresse est ouvert.`],
      fin: [`Ce n’était pas vous ? Changez votre mot de passe : ${SITE_URL}/compte/oubli`],
    });
  }
  res.redirect(303, '/compte?info=email-envoye#securite');
});

app.get('/compte/confirmer-email', async (req, res) => {
  const j = await lireJeton(req.query.jeton, 'email');
  pageLien(req, res, 'Nouvelle adresse e-mail', { mode: 'confirmerEmail', jeton: j ? req.query.jeton : null, email: j?.donnee });
});

app.post('/compte/confirmer-email', async (req, res) => {
  const j = await consommerJeton(req.form.get('jeton'), 'email');
  if (!j) return pageLien(req, res, 'Nouvelle adresse e-mail', { mode: 'confirmerEmail', jeton: null }, 400);
  const deja = erreur('Adresse déjà utilisée', 'Cette adresse est déjà celle d’un autre compte. Votre adresse n’a pas changé.');
  try {
    const fait = await un(`UPDATE utilisateurs SET email = $2, email_verifie_le = now()
      WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM utilisateurs WHERE email = $2) RETURNING id`, [j.utilisateur_id, j.donnee]);
    if (!fait) return rendre(req, res, { ...deja, statut: 409 });
  } catch (e) {
    if (e.code === '23505') return rendre(req, res, { ...deja, statut: 409 }); // l'adresse a été prise entre-temps
    throw e;
  }
  await db.query(`UPDATE jetons SET utilise_le = now() WHERE utilisateur_id = $1 AND usage = 'email' AND utilise_le IS NULL`, [j.utilisateur_id]);
  res.redirect(303, '/compte?info=email-change');
});

// Préférences : les e-mails de nouveaux messages et le récapitulatif des alertes (ceux du compte et de la modération partent toujours).
app.post('/compte/courriels', connecte, async (req, res) => {
  await db.query('UPDATE utilisateurs SET courriel_messages = $2, courriel_alertes = $3 WHERE id = $1',
    [req.moi.id, req.form.get('messages') === 'oui', req.form.get('alertes') === 'oui']);
  res.redirect(303, '/compte?info=courriels#courriels');
});

// Se désabonner depuis un e-mail, sans se connecter : la clé du lien suffit. La page demande une confirmation (bouton) ;
// le désabonnement « en un clic » des messageries (RFC 8058) arrive directement en POST.
const TYPES_COURRIELS = { messages: 'courriel_messages', alertes: 'courriel_alertes' };
const CLE_COURRIELS = /^[0-9a-f]{32}$/;
app.get('/courriels/:cle', async (req, res) => {
  const type = parmi(req.query.type, Object.keys(TYPES_COURRIELS));
  if (!CLE_COURRIELS.test(req.params.cle) || !type) return pasTrouve(req, res);
  pageLien(req, res, 'Ne plus recevoir ces e-mails', { mode: 'desabonnement', cle: req.params.cle, type, fait: false });
});
app.post('/courriels/:cle', async (req, res) => {
  const type = parmi(req.query.type, Object.keys(TYPES_COURRIELS));
  if (!CLE_COURRIELS.test(req.params.cle) || !type) return pasTrouve(req, res);
  const fait = await un(`UPDATE utilisateurs SET ${TYPES_COURRIELS[type]} = false WHERE cle_courriels = $1 RETURNING id`, [req.params.cle]);
  if (!fait) return pasTrouve(req, res);
  pageLien(req, res, 'Ne plus recevoir ces e-mails', { mode: 'desabonnement', cle: req.params.cle, type, fait: true });
});

app.post('/compte/deconnexion-partout', connecte, async (req, res) => {
  await db.query('DELETE FROM sessions WHERE utilisateur_id = $1', [req.moi.id]);
  res.set('Clear-Site-Data', '"storage"').clearCookie(NOM_COOKIE, optionsCookie(req)).redirect(303, '/compte?info=deconnecte-partout');
});

// Action définitive : on redemande le mot de passe, au cas où la session serait restée ouverte.
app.post('/compte/supprimer', connecte, async (req, res) => {
  const u = await un('SELECT email, mdp FROM utilisateurs WHERE id = $1', [req.moi.id]);
  const valeurs = { prenom: req.moi.prenom, ville: req.moi.ville ?? '' };
  if (limite('connexionCompte', u.email)) {
    return pageCompte(req, res, valeurs, { mdpSuppression: 'Trop de tentatives. Réessayez dans un quart d’heure.' }, 429);
  }
  if (!(await essayerMdp(String(req.form.get('mdp') ?? ''), u.mdp, [['connexionCompte', u.email]]))) {
    return pageCompte(req, res, valeurs, { mdpSuppression: 'Mot de passe incorrect.' }, 400);
  }
  await anonymiser(req.moi.id);
  res.set('Clear-Site-Data', '"storage"').clearCookie(NOM_COOKIE, optionsCookie(req)).redirect(303, '/?info=compte-supprime');
});

// Exécute `travail(client)` dans une transaction : tout ou rien.
async function transaction(travail) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const resultat = await travail(client);
    await client.query('COMMIT');
    return resultat;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

// Supprimer un compte : ses annonces et ses données personnelles partent ; ses messages restent chez l'autre personne,
// signés « Membre supprimé ». Le prénom et l'e-mail sont gardés un an à part (données d'identification, LCEN).
function anonymiser(id) {
  return transaction(async (client) => {
    await client.query('INSERT INTO comptes_clos (utilisateur_id, prenom, email) SELECT id, prenom, email FROM utilisateurs WHERE id = $1', [id]);
    for (const table of ['annonces WHERE vendeur_id', 'sessions WHERE utilisateur_id', 'favoris WHERE utilisateur_id',
      'alertes WHERE utilisateur_id', 'membres_etablissements WHERE utilisateur_id', 'jetons WHERE utilisateur_id']) {
      await client.query(`DELETE FROM ${table} = $1`, [id]);
    }
    await client.query('DELETE FROM blocages WHERE $1 IN (bloqueur_id, bloque_id)', [id]);
    await client.query(`UPDATE utilisateurs SET prenom = 'Membre supprimé', email = NULL, mdp = NULL, ville = NULL, lat = NULL, lon = NULL,
      moderateur = false, supprime_le = now() WHERE id = $1`, [id]);
  });
}

// Droit d'accès et de portabilité (RGPD) : tout ce que le site garde sur soi, en JSON.
app.get('/compte/export', connecte, async (req, res) => {
  const id = req.moi.id;
  const donnees = {
    exporte_le: new Date(),
    compte: await un(`SELECT prenom, email, email_verifie_le, ville, cree_le, majeur_declare_le, courriel_messages, courriel_alertes
      FROM utilisateurs WHERE id = $1`, [id]),
    etablissements: await q(`SELECT e.uai, e.nom, e.commune FROM membres_etablissements m JOIN etablissements e USING (uai)
      WHERE m.utilisateur_id = $1`, [id]),
    annonces: (await q(`SELECT id, titre, mode, prix, categorie, niveau, etat, description, ville, remise, statut, uai, cree_le, masquee_le,
        extract(epoch FROM photo_maj)::bigint AS photo_v FROM annonces WHERE vendeur_id = $1 ORDER BY id`, [id]))
      .map(({ photo_v, ...a }) => ({ ...a, photo: photo_v ? origine(req) + urlPhoto({ id: a.id, photo_v }) : null })),
    favoris: await q('SELECT a.id, a.titre FROM favoris f JOIN annonces a ON a.id = f.annonce_id WHERE f.utilisateur_id = $1', [id]),
    alertes: await q('SELECT texte, recherche, active, cree_le FROM alertes WHERE utilisateur_id = $1 ORDER BY id', [id]),
    conversations: await q(`SELECT coalesce(a.titre, c.titre_annonce) AS annonce, o.prenom AS avec,
        json_agg(json_build_object('de_moi', m.auteur_id = $1, 'texte', m.texte, 'date', m.cree_le) ORDER BY m.id) AS messages
      FROM conversations c LEFT JOIN annonces a ON a.id = c.annonce_id
        JOIN utilisateurs o ON o.id = CASE WHEN c.acheteur_id = $1 THEN c.vendeur_id ELSE c.acheteur_id END
        JOIN messages m ON m.conversation_id = c.id
      WHERE $1 IN (c.acheteur_id, c.vendeur_id) GROUP BY c.id, a.titre, o.prenom ORDER BY c.id`, [id]),
    avis_donnes: await q('SELECT note, texte, cree_le FROM avis WHERE auteur_id = $1 ORDER BY id', [id]),
    avis_recus: await q('SELECT note, texte, cree_le FROM avis WHERE cible_id = $1 ORDER BY id', [id]),
    blocages: await q('SELECT u.prenom, b.cree_le FROM blocages b JOIN utilisateurs u ON u.id = b.bloque_id WHERE b.bloqueur_id = $1', [id]),
    signalements_faits: await q('SELECT type, motif, texte, cree_le, traite_le FROM signalements WHERE auteur_id = $1 ORDER BY id', [id]),
    decisions_de_moderation: await q('SELECT action, motif, explication, titre, cree_le FROM decisions WHERE cible_id = $1 ORDER BY id', [id]),
    journal_identification: await q('SELECT operation, objet, host(ip) AS ip, port, cree_le FROM journal_identification WHERE utilisateur_id = $1 ORDER BY id', [id]),
  };
  res.attachment('seconde-classe-mes-donnees.json').type('json').send(JSON.stringify(donnees, null, 2));
});

// ——— Pages légales ———

const LEGAL = { 'mentions-legales': 'Mentions légales', conditions: 'Conditions d’utilisation', confidentialite: 'Politique de confidentialité' };
app.get(['/mentions-legales', '/conditions', '/confidentialite'], (req, res) => {
  const page = req.path.slice(1);
  rendre(req, res, { titre: LEGAL[page], vue: 'legal', props: { page, contact: CONTACT } });
});

// ——— Modération ———

// Réservée aux modérateurs (npm run moderateur) ; les autres voient une page introuvable.
const moderation = (req, res, next) => (req.moi?.moderateur ? next() : pasTrouve(req, res));

app.get('/moderation', moderation, async (req, res) => {
  const journal = req.query.vue === 'journal';
  let groupes = [], decisions = [];
  if (!journal) {
    const sig = await q(`SELECT s.id, s.type, s.motif, s.texte, s.extrait, s.contact, s.cree_le, s.annonce_id, s.cible_id,
        coalesce(au.prenom, 'Visiteur') AS auteur, ci.prenom AS cible, ci.suspendu_le IS NOT NULL AS cible_suspendue,
        a.titre AS annonce_titre, a.masquee_le IS NOT NULL AS annonce_masquee
      FROM signalements s LEFT JOIN utilisateurs au ON au.id = s.auteur_id LEFT JOIN utilisateurs ci ON ci.id = s.cible_id
        LEFT JOIN annonces a ON a.id = s.annonce_id
      WHERE s.traite_le IS NULL ORDER BY s.cree_le`);
    // un groupe par annonce signalée, ou par membre signalé
    const parCle = new Map();
    for (const s of sig) {
      const cle = s.type === 'annonce' && s.annonce_id ? `annonce:${s.annonce_id}` : `membre:${s.cible_id}`;
      if (!parCle.has(cle)) {
        parCle.set(cle, {
          cle, type: cle.split(':')[0], cible: s.cible, cible_suspendue: s.cible_suspendue,
          annonce: s.annonce_id && cle.startsWith('annonce') ? { id: s.annonce_id, titre: s.annonce_titre, masquee: s.annonce_masquee } : null,
          signalements: [],
        });
      }
      parCle.get(cle).signalements.push({
        id: s.id, motif: libelleMotif(s.motif), texte: s.texte, extrait: s.extrait, auteur: s.auteur, contact: s.contact, cree_le: s.cree_le,
      });
    }
    groupes = [...parCle.values()];
  } else {
    decisions = await q(`SELECT d.id, d.action, d.motif, d.explication, d.titre, d.cree_le, d.annonce_id, m.prenom AS moderateur, c.prenom AS cible,
        (d.action = 'masquer' AND a.masquee_le IS NOT NULL) AS annonce_masquee, (d.action = 'suspendre' AND c.suspendu_le IS NOT NULL) AS cible_suspendue
      FROM decisions d LEFT JOIN utilisateurs m ON m.id = d.moderateur_id LEFT JOIN utilisateurs c ON c.id = d.cible_id
        LEFT JOIN annonces a ON a.id = d.annonce_id
      ORDER BY d.cree_le DESC LIMIT 200`);
    for (const d of decisions) d.motif = libelleMotif(d.motif);
  }
  rendre(req, res, {
    titre: 'Modération', vue: 'moderation',
    props: { journal, groupes, decisions, motifs: MOTIFS_DECISION, info: info(req) },
  });
});

app.post('/moderation/decisions', moderation, async (req, res) => {
  const [type, id] = String(req.form.get('cle') ?? '').split(':');
  const n = Number(id);
  const action = parmi(req.form.get('action'), type === 'annonce' ? ['masquer', 'suspendre', 'classer'] : ['suspendre', 'classer']);
  if (!action || !['annonce', 'membre'].includes(type) || !/^\d{1,9}$/.test(id)) return res.redirect(303, '/moderation');
  const motif = parmi(req.form.get('motif'), MOTIFS_DECISION.map(([m]) => m)) ?? 'conditions';
  const explication = champ(req, 'explication', 2000);
  if (action !== 'classer' && explication.length < 10) return res.redirect(303, '/moderation?info=explication');
  const annonce = type === 'annonce' ? await un('SELECT id, vendeur_id, titre FROM annonces WHERE id = $1', [n]) : null;
  if (type === 'annonce' && !annonce) return pasTrouve(req, res);
  if (type === 'membre' && !(await un('SELECT 1 FROM utilisateurs WHERE id = $1', [n]))) return pasTrouve(req, res);
  const cible = annonce?.vendeur_id ?? n;
  if (cible === req.moi.id) return res.redirect(303, '/moderation?info=soi-meme');
  await transaction(async (c) => {
    if (action === 'masquer') await c.query('UPDATE annonces SET masquee_le = now() WHERE id = $1', [annonce.id]);
    if (action === 'suspendre') {
      await c.query('UPDATE utilisateurs SET suspendu_le = now() WHERE id = $1 AND supprime_le IS NULL', [cible]);
      await c.query('DELETE FROM sessions WHERE utilisateur_id = $1', [cible]);
    }
    const { rows: [d] } = await c.query(`INSERT INTO decisions (moderateur_id, action, cible_id, annonce_id, titre, motif, explication)
      VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`, [req.moi.id, action, cible, annonce?.id ?? null, annonce?.titre ?? null, motif, explication]);
    // la décision clôt tous les signalements en attente du groupe
    const { rows: clos } = await c.query(`UPDATE signalements s SET traite_le = now(), decision_id = $1 WHERE traite_le IS NULL AND `
      + (annonce ? `type = 'annonce' AND annonce_id = $2` : `cible_id = $2 AND (type = 'membre' OR annonce_id IS NULL)`)
      + ` RETURNING s.cree_le, s.contact, (SELECT email FROM utilisateurs WHERE id = s.auteur_id) AS email`, [d.id, n]);
    return clos;
  }).then(async (clos) => {
    res.redirect(303, '/moderation?info=decision');
    const quoi = annonce ? `l’annonce « ${annonce.titre} »` : 'un membre';
    if (action !== 'classer') await prevenirDecision(cible, action, motif, explication, annonce?.titre);
    for (const s of clos) {
      const email = s.email ?? s.contact?.match(/<([^>]+)>$/)?.[1];
      if (!email) continue;
      await envoyerCourriel({
        a: email, sujet: 'Votre signalement a été examiné', titre: 'Votre signalement a été examiné',
        lignes: [`Vous nous avez signalé ${quoi} le ${s.cree_le.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' })}.`,
          action === 'classer' ? 'Après examen, nous n’avons pas pris de mesure : le contenu ne nous a pas semblé contraire à la loi ni aux conditions d’utilisation.'
            : action === 'masquer' ? 'Après examen, l’annonce a été retirée du site.' : 'Après examen, le compte de ce membre a été suspendu.'],
        fin: ['Merci de nous aider à garder Seconde Classe sûr pour les familles.'],
      });
    }
  });
});

// La personne concernée par une décision la reçoit par e-mail (DSA, art. 17) : utile surtout si son compte est suspendu,
// puisqu'elle ne peut plus se connecter pour la lire.
async function prevenirDecision(cible, action, motif, explication, titre) {
  const u = await un('SELECT prenom, email FROM utilisateurs WHERE id = $1 AND email IS NOT NULL', [cible]);
  if (!u) return;
  const textes = {
    masquer: ['Une de vos annonces a été retirée', `Votre annonce « ${titre} » a été retirée de Seconde Classe : les autres membres ne la voient plus.`],
    suspendre: ['Votre compte est suspendu', 'Votre compte Seconde Classe est suspendu : vous ne pouvez plus vous connecter, et vos annonces ne sont plus visibles.'],
    retablir_annonce: ['Votre annonce est de nouveau en ligne', `Après un nouvel examen, votre annonce « ${titre} » est de nouveau visible.`],
    retablir_compte: ['Votre compte est rétabli', 'Après un nouvel examen, votre compte Seconde Classe est rétabli : vous pouvez de nouveau vous connecter.'],
  };
  const [sujet, phrase] = textes[action];
  const sanction = action === 'masquer' || action === 'suspendre';
  await envoyerCourriel({
    a: u.email, sujet, titre: `Bonjour ${u.prenom},`,
    lignes: [phrase, ...(sanction ? [`Motif : ${libelleMotif(motif)}.`] : []), explication],
    ...(sanction && { fin: [CONTACT ? `Vous pouvez contester cette décision en écrivant à ${CONTACT}.` : 'Vous pouvez contester cette décision en écrivant à l’équipe du site.'] }),
  });
}

// Annuler une décision encore en vigueur : l'annonce redevient visible, ou le compte est rétabli.
app.post('/moderation/decisions/:id/annuler', moderation, async (req, res) => {
  const d = await un('SELECT id, action, cible_id, annonce_id, titre FROM decisions WHERE id = $1', [req.params.id]);
  if (!d || !['masquer', 'suspendre'].includes(d.action)) return pasTrouve(req, res);
  if (d.cible_id === req.moi.id) return res.redirect(303, '/moderation?vue=journal&info=soi-meme');
  const explication = champ(req, 'explication', 2000) || 'Après un nouvel examen, la décision est annulée.';
  await transaction(async (c) => {
    if (d.action === 'masquer') await c.query('UPDATE annonces SET masquee_le = NULL WHERE id = $1', [d.annonce_id]);
    else await c.query('UPDATE utilisateurs SET suspendu_le = NULL WHERE id = $1', [d.cible_id]);
    await c.query(`INSERT INTO decisions (moderateur_id, action, cible_id, annonce_id, titre, motif, explication)
      VALUES ($1, $2, $3, $4, $5, 'conditions', $6)`, [req.moi.id, d.action === 'masquer' ? 'retablir_annonce' : 'retablir_compte', d.cible_id, d.annonce_id, d.titre, explication]);
  });
  res.redirect(303, '/moderation?vue=journal&info=decision');
  await prevenirDecision(d.cible_id, d.action === 'masquer' ? 'retablir_annonce' : 'retablir_compte', 'conditions', explication, d.titre);
});

app.use(pasTrouve);
app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  rendre(req, res, { ...erreur('Une erreur est survenue', 'Réessayez dans un instant.'), statut: 500 });
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  const serveur = app.listen(port, '127.0.0.1', () => console.log(`Seconde Classe : http://localhost:${port}`));
  serveur.headersTimeout = 15_000;
  serveur.requestTimeout = 60_000;
  // une fois au démarrage, puis chaque jour
  const purge = () => purger().catch((e) => console.error('Purge :', e));
  purge();
  setInterval(purge, 24 * 60 * MINUTE).unref();
  // Arrêt propre (redémarrage, mise à jour) : on finit les requêtes en cours, puis on ferme la base.
  process.on('SIGTERM', () => {
    serveur.close(() => db.end().then(() => process.exit(0)));
    setTimeout(() => process.exit(1), 10_000).unref();
  });
}
