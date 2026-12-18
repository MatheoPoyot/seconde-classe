// npm test, avec TEST_DATABASE_URL vers une base jetable dont le nom finit par _test (elle est vidée).
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import pg from 'pg';
import sharp from 'sharp';
import { article, prixTexte, risques } from '../commun.js';

test('prix : « À donner », montant à la française, jamais un faux don', () => {
  assert.equal(prixTexte('vente', 12), '12\u00a0€');
  assert.equal(prixTexte('vente', '12.50'), '12,50\u00a0€');
  assert.equal(prixTexte('vente', 1500), '1\u00a0500\u00a0€', 'mêmes espaces côté serveur et navigateur');
  assert.equal(prixTexte('don', 12), 'À donner');
  for (const m of [0, -5, null, '', 'abc', Infinity]) assert.equal(prixTexte('vente', m), 'Prix à préciser', String(m));
});

test('messages : avertissement sur les numéros, e-mails, moyens de paiement et liens', () => {
  assert.deepEqual(risques('Appelez-moi au 06 12 34 56 78'), ['un numéro de téléphone']);
  assert.deepEqual(risques('+33 6 12 34 56 78 ou noe@exemple.fr'), ['un numéro de téléphone', 'une adresse e-mail']);
  assert.deepEqual(risques('Payez par PayPal : https://paypal.me/x'), ['un moyen de paiement', 'un lien']);
  assert.deepEqual(risques('Bonjour, à jeudi 16 h ? Le manuel fait 12 €.'), []);
});

const url = process.env.TEST_DATABASE_URL;
if (!url) {
  test('parcours complet', { skip: 'définissez TEST_DATABASE_URL' }, () => {});
} else {
  assert.match(new URL(url).pathname, /_test$/, 'TEST_DATABASE_URL doit viser une base dont le nom finit par _test : elle est vidée');
  const c = new pg.Client(url);
  await c.connect();
  await c.query('DROP SCHEMA IF EXISTS migrations CASCADE; DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  await c.end();
  process.env.DATABASE_URL = url;
  // Faux annuaire de l'Éducation nationale : le test ne dépend pas d'un service extérieur.
  const { createServer } = await import('node:http');
  const ecole = (uai, nom, type, commune) => ({ identifiant_de_l_etablissement: uai, nom_etablissement: nom, type_etablissement: type, nom_commune: commune, latitude: 47.2, longitude: -1.55 });
  const ECOLES = [ecole('0440022K', 'Lycée Jules Verne', 'Lycée', 'Nantes'), ecole('0440001A', 'Collège Anne de Bretagne', 'Collège', 'Nantes'),
    ecole('0440002B', 'École Sainte-Anne', 'Ecole', 'Nantes'), ecole('0440003C', 'Collège Victor Hugo', 'Collège', 'Nantes')];
  const sansAccent = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  let appelsAnnuaire = 0;
  const annuaire = createServer((req, res) => {
    appelsAnnuaire++;
    const where = new URL(req.url, 'http://x').searchParams.get('where') ?? '';
    const uai = where.match(/identifiant_de_l_etablissement="(\w+)"/)?.[1];
    // chaque mot cherché dans le nom ou la commune, complété comme le fait l'annuaire (« ver » trouve Verne)
    const mots = [...where.matchAll(/search\(nom_etablissement, "([^"]*)"\)/g)].map((m) => m[1]);
    if (mots.includes('panne')) { res.statusCode = 500; return res.end(); }
    const correspond = (e) => mots.length > 0 && mots.every((m) => sansAccent(`${e.nom_etablissement} ${e.nom_commune}`).split(/[\s-]+/).some((w) => w.startsWith(m)));
    const results = ECOLES.filter((e) => (uai ? e.identifiant_de_l_etablissement === uai : correspond(e)));
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ total_count: results.length, results }));
  }).listen(0, '127.0.0.1');
  await new Promise((ok) => annuaire.once('listening', ok));
  process.env.ANNUAIRE_URL = `http://127.0.0.1:${annuaire.address().port}/records`;
  after(() => annuaire.close());
  const { app, db, reseau } = await import('../server.js');
  const { envoyes } = await import('../courriel.js');
  const { migrer } = await import('../migrer.js');
  await migrer(db);
  const serveur = app.listen(0, '127.0.0.1');
  await new Promise((ok) => serveur.once('listening', ok));
  const adresse = `http://127.0.0.1:${serveur.address().port}`;
  after(() => { serveur.close(); return db.end(); });

  // Chaque visiteur a sa propre adresse, transmise comme le fait Nginx : les limites par réseau valent par famille.
  let reseaux = 0;
  const visiteur = () => {
    let cookie = '';
    const ip = `198.51.100.${++reseaux}`;
    return async (chemin, corps, entetes = {}) => {
      const r = await fetch(adresse + chemin, { method: corps ? 'POST' : 'GET', body: corps, headers: { cookie, 'x-forwarded-for': ip, ...entetes }, redirect: 'manual' });
      cookie = r.headers.get('set-cookie')?.split(';')[0] ?? cookie;
      return { statut: r.status, lieu: r.headers.get('location'), type: r.headers.get('content-type'), page: await r.text(), cookie };
    };
  };
  const form = (o) => new URLSearchParams(o);
  // Le lien d'un e-mail envoyé à `email` depuis `depuis` (indice dans `envoyes`), réduit à son chemin.
  const lienRecu = (email, chemin, depuis = 0) => {
    const m = envoyes.slice(depuis).reverse().find((e) => e.a === email.toLowerCase() && e.texte.includes(chemin));
    return m && new URL(m.texte.match(new RegExp(`https?://\\S*${chemin}\\S*`))[0]).href.replace(/^https?:\/\/[^/]+/, '');
  };
  // S'inscrire, puis activer le compte par le lien reçu : la session s'ouvre à ce moment-là.
  const inscrire = async (qui, prenom, email, mdp) => {
    const depuis = envoyes.length;
    const r = await qui('/compte/inscription', form({ prenom, email, mdp, majeur: 'oui' }));
    const lien = lienRecu(email, '/compte/verifier', depuis);
    return lien ? qui('/compte/verifier', form({ jeton: new URL(lien, 'http://x').searchParams.get('jeton') })) : r;
  };
  const compter = async (table) => (await db.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;
  const compterOu = async (table, ou, args) => (await db.query(`SELECT count(*)::int AS n FROM ${table} WHERE ${ou}`, args)).rows[0].n;
  const octets = async (chemin) => Buffer.from(await (await fetch(adresse + chemin)).arrayBuffer());

  test('migrations : rejouées sans effet', async () => {
    await migrer(db);
    assert.equal(await compter('migrations.jouees'), 7);
  });

  test('une adresse IPv6 compte pour tout son /64', () => {
    assert.equal(reseau('2001:db8:1:2:3:4:5:6'), reseau('2001:db8:1:2::9'));
    assert.notEqual(reseau('2001:db8:1:2::1'), reseau('2001:db8:1:3::1'));
    assert.equal(reseau('203.0.113.7'), '203.0.113.7');
  });

  test('parcours complet', async () => {
    const ines = visiteur(), noe = visiteur(), lou = visiteur(), anonyme = visiteur();
    let r = await anonyme('/');
    assert.equal(r.statut, 200);
    assert.match(r.page, /Une seconde rentrée/);
    assert.match(r.page, /Ni livraison ni paiement en ligne/);
    assert.match((await anonyme('/annonces')).page, /0 annonce</);
    // la recherche a quitté la racine : les anciens liens y mènent encore
    r = await anonyme('/?q=calculatrice&cat=calculatrices');
    assert.equal(r.statut, 301);
    assert.equal(r.lieu, '/annonces?q=calculatrice&cat=calculatrices');
    assert.equal((await anonyme('/?info=compte-supprime')).statut, 200);
    assert.match((await anonyme('/sante')).page, /^ok$/);

    // comptes : adultes seulement
    r = await anonyme('/compte/inscription', form({ prenom: 'Lina', email: 'lina@exemple.fr', mdp: 'motdepasse4' }));
    assert.equal(r.statut, 400);
    assert.match(r.page, /Seuls les adultes/);
    r = await inscrire(ines, 'Inès', 'ines@exemple.fr', 'motdepasse1');
    assert.equal(r.lieu, '/compte?info=bienvenue');
    r = await ines('/compte/profil', form({ prenom: 'Inès', ville: 'Nantes' }));
    assert.equal(r.lieu, '/compte?info=profil');
    // une adresse déjà inscrite : la même réponse, et son titulaire est prévenu
    const avant = envoyes.length;
    r = await anonyme('/compte/inscription', form({ prenom: 'Bis', email: 'INES@exemple.fr', mdp: 'motdepasse1', majeur: 'oui' }));
    assert.equal(r.statut, 200);
    assert.match(r.page, /Nous venons d’envoyer un lien à ines@exemple.fr/);
    assert.deepEqual(envoyes.slice(avant).map((e) => [e.a, e.sujet]), [['ines@exemple.fr', 'Votre adresse est déjà inscrite sur Seconde Classe']]);
    assert.equal(await compterOu('utilisateurs', `prenom = 'Bis'`), 0);
    await inscrire(noe, 'Noé', 'noe@exemple.fr', 'motdepasse2');
    await inscrire(lou, 'Lou', 'lou@exemple.fr', 'motdepasse3');
    assert.match((await db.query(`SELECT mdp FROM utilisateurs WHERE email = 'noe@exemple.fr'`)).rows[0].mdp, /^argon2id\$/);

    // déposer : refusé puis accepté, avec une photo pleine de métadonnées
    r = await anonyme('/donner');
    assert.equal(r.lieu, '/compte?suite=%2Fdonner');
    r = await ines('/donner', form({ titre: 'abc' }));
    assert.equal(r.statut, 400);
    assert.match(r.page, /Choisissez de donner ou de revendre/);
    assert.match(r.page, /au moins 5 caractères/);
    const photo = await sharp({ create: { width: 2000, height: 1500, channels: 3, background: '#1e3fae' } })
      .jpeg().withExif({ IFD0: { Copyright: 'GPS 47.2382 -1.5603' } }).toBuffer();
    assert.ok((await sharp(photo).metadata()).exif, 'la photo de test doit avoir des métadonnées');
    const vente = new FormData();
    for (const [k, val] of Object.entries({ mode: 'vente', prix: '12', titre: 'Calculatrice collège', categorie: 'calculatrices', niveau: 'Collège',
      etat: 'Très bon état', description: 'Avec <b>couvercle</b>.', ville: 'Nantes', remise: 'Sortie du collège' })) vente.append(k, val);
    vente.append('photo', new Blob([photo], { type: 'image/jpeg' }), 'photo.jpg');
    r = await ines('/donner', vente);
    assert.equal(r.lieu, '/donner/mes?info=publiee');
    r = await ines('/donner', form({ mode: 'don', prix: '99', titre: 'Manuel de maths de 5e', categorie: 'livres', niveau: '5e',
      etat: 'Bon état', description: 'Toutes les pages.', ville: 'Nantes', remise: 'Sortie du collège' }));
    assert.equal(r.lieu, '/donner/mes?info=publiee');
    const ids = Object.fromEntries((await db.query('SELECT titre, id, prix FROM annonces')).rows.map((a) => [a.titre, a]));
    const calc = ids['Calculatrice collège'].id, manuel = ids['Manuel de maths de 5e'].id;
    assert.equal(ids['Manuel de maths de 5e'].prix, null, 'un don n’a jamais de prix');

    // la photo ressort réduite, sans métadonnées, et en miniature pour les cartes
    const grande = await sharp(await octets(`/annonces/${calc}/photo`)).metadata();
    assert.equal(grande.width, 1600);
    assert.equal(grande.exif, undefined);
    assert.equal((await sharp(await octets(`/annonces/${calc}/photo?taille=mini`)).metadata()).width, 480);
    assert.ok(!(await octets(`/annonces/${calc}/photo`)).includes('47.2382'));
    assert.equal((await anonyme(`/annonces/${manuel}/photo`)).statut, 404);
    const faux = new FormData();
    faux.append('photo', new Blob(['<svg onload=alert(1)>'], { type: 'image/png' }), 'x.png');
    assert.match((await ines('/donner', faux)).page, /JPEG, PNG ou WebP/);

    // chercher
    const trouve = async (chemin, oui, non) => {
      const p = (await anonyme(chemin)).page;
      for (const t of oui) assert.match(p, new RegExp(t), `${chemin} devrait montrer ${t}`);
      for (const t of non) assert.doesNotMatch(p, new RegExp(t), `${chemin} ne devrait pas montrer ${t}`);
    };
    await trouve('/annonces?q=CALCULATRICE', ['Calculatrice collège', '12\\s€'], ['Manuel de maths']);
    await trouve('/annonces?q=college+couvercle', ['Calculatrice collège'], ['Manuel de maths']);
    // le nom de la catégorie (« Manuels et livres ») n'est pas du texte de l'annonce
    await trouve('/annonces?q=livres', [], ['Manuel de maths']);
    await trouve('/annonces?type=don', ['Manuel de maths', 'À donner'], ['Calculatrice collège']);
    await trouve('/annonces?niveau=Coll%C3%A8ge', ['Manuel de maths', 'Calculatrice collège'], []);
    await trouve('/annonces?prix_max=5', ['Manuel de maths'], ['Calculatrice collège']);
    await trouve('/annonces?cat=livres', ['Manuel de maths'], ['Calculatrice collège']);
    // une annonce dont la ville n'a pas pu être localisée n'a pas de distance
    await db.query('UPDATE annonces SET lat = NULL, lon = NULL WHERE id = $1', [manuel]);
    assert.doesNotMatch((await ines('/annonces?cat=livres')).page, /moins d’1 km/);
    r = await anonyme(`/annonces/${calc}`);
    assert.match(r.page, /Avec &lt;b&gt;couvercle&lt;\/b&gt;\./);
    assert.match(r.page, /Pas encore d’avis/);
    // le lieu de remise n'est montré qu'aux membres connectés
    assert.doesNotMatch(r.page, /Sortie du collège/);
    assert.match(r.page, /pour voir le lieu de remise/);
    assert.match((await noe(`/annonces/${calc}`)).page, /Sortie du collège/);
    // les données envoyées au navigateur ne contiennent ni identifiant de membre ni coordonnées
    for (const chemin of ['/', '/annonces', `/annonces/${calc}`]) assert.doesNotMatch((await noe(chemin)).page, /vendeur_id|auteur_id|"lat"|"lon"|email/, chemin);

    // favoris
    r = await noe(`/annonces/${calc}/favori`, form({ retour: '/annonces?q=calc' }));
    assert.equal(r.lieu, `/annonces?q=calc#a-${calc}`);
    await ines(`/annonces/${calc}/favori`, form({ retour: '/' }));
    assert.equal(await compter('favoris'), 1, 'on ne met pas sa propre annonce en favori');
    r = await noe('/annonces?favoris=1');
    assert.match(r.page, /Mes favoris \(1\)/);
    assert.match(r.page, /Calculatrice collège/);
    assert.doesNotMatch(r.page, /Manuel de maths/);
    assert.equal(r.statut, 200);
    r = await anonyme('/annonces?favoris=1');
    assert.match(r.lieu, /^\/compte\?suite=/);
    r = await noe(`/annonces/${calc}/favori`, form({ retour: '//ailleurs.fr' }));
    assert.equal(r.lieu, `/#a-${calc}`, 'pas de redirection vers un autre site');
    // depuis le front (fetch), la réponse est du JSON : la page ne se recharge pas
    const json = { accept: 'application/json' };
    r = await noe(`/annonces/${manuel}/favori`, form({}), json);
    assert.deepEqual(JSON.parse(r.page), { favori: true, nb_favoris: 1 });
    assert.deepEqual(JSON.parse((await noe(`/annonces/${manuel}/favori`, form({}), json)).page), { favori: false, nb_favoris: 0 });
    r = await anonyme(`/annonces/${manuel}/favori`, form({ retour: '/annonces?q=manuel' }), json);
    assert.equal(r.statut, 401);
    assert.deepEqual(JSON.parse(r.page), { connexion: '/compte?suite=%2Fannonces%3Fq%3Dmanuel' });

    // messages
    r = await noe(`/annonces/${calc}/contacter`, form({ texte: 'Bonjour, toujours disponible ?' }));
    assert.match(r.lieu, /^\/messages\/\d+#fin$/);
    const conv = r.lieu.match(/\d+/)[0];
    assert.match((await ines('/')).page, /Messages 1 non lu/);
    r = await ines(`/messages/${conv}`);
    assert.match(r.page, /toujours disponible/);
    assert.doesNotMatch((await ines('/')).page, /non lu/);
    assert.equal((await lou(`/messages/${conv}`)).statut, 404);
    assert.equal((await lou(`/messages/${conv}`, form({ texte: 'intrus' }))).statut, 404);
    assert.match((await noe(`/annonces/${calc}`)).page, /Voir la conversation avec Inès/);
    // l'octet nul ne fait plus planter PostgreSQL
    r = await noe(`/messages/${conv}`, form({ texte: 'Je passe\u0000 jeudi' }));
    assert.equal(r.statut, 303);
    assert.equal((await db.query('SELECT texte FROM messages ORDER BY id DESC LIMIT 1')).rows[0].texte, 'Je passe jeudi');

    // un avis seulement après un vrai échange
    await noe(`/messages/${conv}/avis`, form({ note: '1', texte: 'Trop tôt' }));
    assert.equal(await compter('avis'), 0);
    await ines(`/messages/${conv}`, form({ texte: 'Oui, jeudi à 16 h ?' }));
    await noe(`/messages/${conv}/avis`, form({ note: '5', texte: 'Remise rapide.' }));
    assert.match((await anonyme(`/annonces/${calc}`)).page, /5 sur 5 · 1 avis/);
    assert.match((await ines('/compte')).page, /Remise rapide\./);

    // seule la vendeuse touche à son annonce
    await noe(`/annonces/${calc}/statut`, form({ statut: 'terminee' }));
    await noe(`/annonces/${calc}/supprimer`, form({}));
    assert.equal((await db.query('SELECT statut FROM annonces WHERE id = $1', [calc])).rows[0]?.statut, 'active');
    assert.equal((await noe(`/donner?modifier=${calc}`)).statut, 404);
    r = await noe('/donner', form({ id: calc, mode: 'don', titre: 'Volée !', categorie: 'livres', niveau: '5e', etat: 'Neuf', description: 'x', ville: 'Nantes', remise: 'x' }));
    assert.equal(r.statut, 404);

    // signalement, alerte
    r = await noe(`/annonces/${calc}/signaler`, form({ motif: 'arnaque' }));
    assert.equal(r.lieu, `/annonces/${calc}?info=signalement`);
    assert.equal(await compter('signalements'), 1);
    r = await noe('/alertes', form({ recherche: 'q=cahier', retour: '/annonces?q=cahier' }));
    assert.equal(r.lieu, '/annonces?q=cahier&info=alerte');
    await ines('/donner', form({ mode: 'don', titre: 'Lot de cahiers neufs', categorie: 'cahiers', niveau: 'Primaire',
      etat: 'Neuf', description: 'Dix cahiers.', ville: 'Nantes', remise: 'École' }));
    assert.match((await noe('/alertes')).page, /1 nouvelle annonce/);

    // la liste des messages montre le dernier message ; la vendeuse réserve depuis la conversation et y reste
    assert.match((await noe('/messages')).page, /Vous : Je passe jeudi|Oui, jeudi à 16 h \?/);
    // /messages seul n'ouvre ni ne lit aucune conversation : seule l'ouverture la marque lue
    await noe(`/messages/${conv}`, form({ texte: 'Encore une question.' }));
    r = await ines('/messages');
    assert.match(r.page, /Choisissez une conversation/);
    assert.match(r.page, /Non lu/, 'toujours non lue : rien n’a été ouvert');
    await ines(`/messages/${conv}`);
    assert.doesNotMatch((await ines('/messages')).page, /Non lu/);
    r = await ines(`/annonces/${calc}/statut`, form({ statut: 'reservee', retour: `/messages/${conv}` }));
    assert.equal(r.lieu, `/messages/${conv}`);
    r = await ines(`/annonces/${calc}/statut`, form({ statut: 'reservee', retour: 'https://ailleurs.fr/messages/1' }));
    assert.equal(r.lieu, '/donner/mes');
    assert.match((await noe(`/messages/${conv}`)).page, /Réservé/);

    // vendu : sort de la recherche
    await ines(`/annonces/${calc}/statut`, form({ statut: 'terminee' }));
    assert.doesNotMatch((await anonyme('/annonces')).page, /Calculatrice collège/);

    // envois venus d'un autre site, envois trop lourds
    r = await ines(`/annonces/${manuel}/supprimer`, form({}), { 'sec-fetch-site': 'cross-site' });
    assert.equal(r.statut, 403);
    r = await ines(`/annonces/${manuel}/supprimer`, form({}), { origin: 'https://ailleurs.fr' });
    assert.equal(r.statut, 403);
    assert.equal(await compter('annonces'), 3);
    r = await noe(`/messages/${conv}`, form({ texte: 'x'.repeat(70_000) }));
    assert.equal(r.statut, 413);
    r = await ines(`/annonces/${manuel}/favori`, form({ retour: '/' }), { origin: adresse });
    assert.equal(r.statut, 303, 'le site lui-même reste accepté');

    // connexion
    r = await anonyme('/compte/connexion', form({ email: 'ines@exemple.fr', mdp: 'mauvais' }));
    assert.equal(r.statut, 401);
    r = await anonyme('/compte/connexion', form({ email: 'INES@exemple.fr', mdp: 'motdepasse1', suite: '//ailleurs.fr' }));
    assert.equal(r.lieu, '/');
    assert.equal((await anonyme('/annonces/abc')).statut, 404);
    // une réussite sur son propre compte ne remet pas à zéro les essais sur celui de Noé
    for (let i = 0; i < 9; i++) await visiteur()('/compte/connexion', form({ email: 'noe@exemple.fr', mdp: 'essai' + i }));
    assert.equal((await visiteur()('/compte/connexion', form({ email: 'lou@exemple.fr', mdp: 'motdepasse3' }))).statut, 303);
    assert.equal((await visiteur()('/compte/connexion', form({ email: 'noe@exemple.fr', mdp: 'essai9' }))).statut, 401);
    r = await visiteur()('/compte/connexion', form({ email: 'noe@exemple.fr', mdp: 'motdepasse2' }));
    assert.equal(r.statut, 429, 'compte bloqué un quart d’heure, même avec le bon mot de passe');

    // supprimer son compte : mot de passe exigé ; ses annonces partent, la conversation reste chez Noé, anonymisée
    r = await ines('/compte/supprimer', form({ mdp: 'mauvais' }));
    assert.equal(r.statut, 400);
    assert.match(r.page, /Mot de passe incorrect/);
    assert.equal(await compter('annonces'), 3);
    r = await ines('/compte/supprimer', form({ mdp: 'motdepasse1' }));
    assert.equal(r.lieu, '/?info=compte-supprime');
    assert.equal(await compter('annonces'), 0);
    assert.equal(await compter('conversations'), 1);
    r = await noe(`/messages/${conv}`);
    assert.match(r.page, /Membre supprimé/);
    assert.match(r.page, /Oui, jeudi à 16 h \?/, 'Noé garde les messages reçus');
    assert.match(r.page, /Calculatrice collège \(annonce retirée\)/, 'le titre de l’annonce reste dans la conversation');
    assert.match(r.page, /Ce membre a supprimé son compte/);
    assert.equal((await noe(`/messages/${conv}`, form({ texte: 'Allô ?' }))).lieu, `/messages/${conv}?info=ferme#fin`);
    const u = (await db.query(`SELECT email, mdp, ville FROM utilisateurs WHERE prenom = 'Membre supprimé'`)).rows;
    assert.deepEqual(u, [{ email: null, mdp: null, ville: null }]);
    assert.equal((await db.query('SELECT email FROM comptes_clos')).rows[0].email, 'ines@exemple.fr', 'gardé un an à part');
    assert.equal((await anonyme('/compte/connexion', form({ email: 'ines@exemple.fr', mdp: 'motdepasse1' }))).statut, 401);
    assert.equal((await inscrire(visiteur(), 'Inès', 'ines@exemple.fr', 'motdepasse1')).statut, 303, 'l’adresse est libre à nouveau');
  });

  test('établissements et bouche-à-oreille', async () => {
    const zoe = visiteur(), ali = visiteur(), sam = visiteur(), anonyme = visiteur();
    await inscrire(zoe, 'Zoé', 'zoe@exemple.fr', 'motdepasse5');
    await inscrire(ali, 'Ali', 'ali@exemple.fr', 'motdepasse6');
    await inscrire(sam, 'Sam', 'sam@exemple.fr', 'motdepasse7');

    // chercher son établissement dans l'annuaire, puis l'ajouter
    let r = await zoe('/compte?etab=jules+ver+nantes');
    assert.match(r.page, /Lycée Jules Verne/);
    assert.match(r.page, /etablissements\/0440022K\/rejoindre/);
    assert.match((await zoe('/compte?etab=panne')).page, /ne répond pas/);
    r = await zoe('/etablissements/0440022K/rejoindre', form({ retour: '/compte' }));
    assert.equal(r.lieu, '/compte?info=rejoint');
    await ali('/etablissements/0440022K/rejoindre', form({}));

    // suggestions pendant la frappe : 3 lettres au moins, plusieurs mots, celles où des familles sont inscrites d'abord
    const suggestions = async (qui, saisie) => JSON.parse((await qui(`/etablissements/suggestions?q=${encodeURIComponent(saisie)}`, undefined, { accept: 'application/json' })).page);
    assert.deepEqual(await suggestions(sam, 'ju'), { etablissements: [] });
    let s = (await suggestions(sam, 'coll nant')).etablissements;
    assert.deepEqual(s.map((e) => e.nom), ['Collège Anne de Bretagne', 'Collège Victor Hugo']);
    s = (await suggestions(sam, 'nantes')).etablissements;
    assert.equal(s[0].nom, 'Lycée Jules Verne', 'les établissements où des familles sont inscrites d’abord');
    assert.equal(s[0].familles, 2);
    assert.equal((await suggestions(zoe, 'jules nantes')).etablissements[0].suivi, true);
    const appels = appelsAnnuaire;
    await suggestions(sam, 'Coll  NANT');
    assert.equal(appelsAnnuaire, appels, 'la même recherche sort du cache, sans rappeler l’annuaire');
    r = await anonyme('/etablissements/suggestions?q=nantes', undefined, { accept: 'application/json' });
    assert.equal(r.statut, 401);
    assert.match((await zoe('/compte')).page, /Lycée Jules Verne \(Nantes\)/);
    // trois établissements au plus, et jamais un code inventé
    for (const uai of ['0440001A', '0440002B']) await zoe(`/etablissements/${uai}/rejoindre`, form({}));
    r = await zoe('/etablissements/0440003C/rejoindre', form({ retour: '/compte' }));
    assert.equal(r.lieu, '/compte?info=trop-etablissements');
    assert.equal((await sam('/etablissements/9999999Z/rejoindre', form({}))).statut, 404);
    assert.equal((await sam('/etablissements/pas-un-uai')).statut, 404);

    // au dépôt, l'annonce s'adresse à un établissement que l'on suit, jamais à un autre
    r = await zoe('/donner');
    assert.match(r.page, /Pour les familles de/);
    const depot = { mode: 'don', titre: 'Calculatrice graphique', categorie: 'calculatrices', niveau: 'Lycée', etat: 'Bon état',
      description: 'Avec sa housse.', ville: 'Nantes', remise: 'Devant le lycée' };
    r = await sam('/donner', form({ ...depot, uai: '0440022K' }));
    assert.match(r.page, /un des établissements que vous suivez/);
    r = await zoe('/donner', form({ ...depot, uai: '0440022K' }));
    assert.equal(r.lieu, '/donner/mes?info=publiee');
    await zoe('/donner', form({ ...depot, titre: 'Règle de 30 cm', uai: '' }));
    const annonce = (await db.query(`SELECT id FROM annonces WHERE titre = 'Calculatrice graphique'`)).rows[0].id;
    assert.equal((await db.query('SELECT uai FROM annonces WHERE id = $1', [annonce])).rows[0].uai, '0440022K');

    // filtre « Mes établissements », réservé aux membres connectés
    r = await ali('/annonces?etab=mes');
    assert.match(r.page, /Mes établissements : 1 annonce</);
    assert.match(r.page, /Calculatrice graphique/);
    assert.doesNotMatch(r.page, /Règle de 30 cm/);
    assert.match((await ali('/annonces?etab=0440022K')).page, /Lycée Jules Verne : 1 annonce</);
    assert.match((await anonyme('/annonces?etab=mes')).lieu, /^\/compte\?suite=/);
    assert.match((await ali(`/annonces/${annonce}`)).page, /Pour les familles du <a[^>]*>Lycée Jules Verne/);
    // ni dans la page ni dans ses données d'hydratation : l'école d'une annonce reste entre membres
    r = await anonyme(`/annonces/${annonce}`);
    assert.doesNotMatch(r.page, /Pour les familles|0440022K|Jules Verne|Devant le lycée/);
    assert.match(r.page, /<script type="application\/json" id="hydratation">/);

    // la page de l'établissement : invitation pour les visiteurs, annonces et partage pour les membres
    r = await anonyme('/etablissements/0440022K');
    assert.equal(r.statut, 200);
    assert.match(r.page, /2 familles inscrites/);
    assert.match(r.page, /Créer un compte/);
    assert.doesNotMatch(r.page, /Calculatrice graphique/);
    assert.match(r.page, /property="og:title" content="Les familles du Lycée Jules Verne sur Seconde Classe"/);
    assert.match(r.page, /property="og:image" content="http:\/\/127\.0\.0\.1:\d+\/static\/partage\.png"/);
    r = await ali('/etablissements/0440022K');
    assert.match(r.page, /Calculatrice graphique/);
    assert.match(r.page, /Inviter d’autres familles/);
    assert.match(r.page, /wa\.me/);
    assert.match((await sam('/etablissements/0440022K')).page, /Ajouter à mes établissements/);
    r = await anonyme('/etablissements/0440022K/affiche');
    assert.match(r.page, /<svg class="qr /);
    assert.equal((await anonyme('/static/partage.png')).statut, 200);
    assert.match(r.page, /Les familles du Lycée Jules Verne \(Nantes\)/);
    assert.deepEqual(['Lycée Jules Verne', 'Ecole élémentaire publique Jules Verne', 'Cité scolaire Victor Hugo', 'Saint-Joseph'].map(article), ['du ', 'de l’', 'de la ', 'de ']);

    // quitter un établissement : ses annonces ne s'adressent plus à lui
    await zoe('/etablissements/0440022K/quitter', form({}));
    assert.equal((await db.query('SELECT uai FROM annonces WHERE id = $1', [annonce])).rows[0].uai, null);
    assert.match((await ali('/annonces?etab=mes')).page, /Mes établissements : 0 annonce</);
  });

  test('messagerie sûre et modération', async () => {
    const eva = visiteur(), max = visiteur(), anonyme = visiteur();
    await inscrire(eva, 'Éva', 'eva@exemple.fr', 'motdepasse8');
    await inscrire(max, 'Max', 'max@exemple.fr', 'motdepasse9');
    const deposer = (qui, titre) => qui('/donner', form({ mode: 'don', titre, categorie: 'arts', niveau: 'Primaire', etat: 'Bon état',
      description: 'Complet.', ville: 'Nantes', remise: 'Devant la médiathèque' }));
    await deposer(eva, 'Boîte de peinture');
    await deposer(eva, 'Flûte à bec');
    const ids = Object.fromEntries((await db.query(`SELECT titre, id FROM annonces WHERE titre IN ('Boîte de peinture', 'Flûte à bec')`)).rows.map((a) => [a.titre, a.id]));
    const peinture = ids['Boîte de peinture'], flute = ids['Flûte à bec'];
    let r = await max(`/annonces/${peinture}/contacter`, form({ texte: 'Bonjour ! Mon numéro : 06 12 34 56 78' }));
    const conv = r.lieu.match(/\d+/)[0];
    assert.match((await eva(`/messages/${conv}`)).page, /Ce message contient un numéro de téléphone/);

    // bloquer : plus de messages dans un sens comme dans l'autre, ni de nouveau contact
    assert.equal((await eva(`/messages/${conv}/bloquer`, form({}))).lieu, `/messages/${conv}?info=bloque`);
    assert.equal((await max(`/messages/${conv}`, form({ texte: 'Allô ?' }))).lieu, `/messages/${conv}?info=ferme#fin`);
    assert.equal((await eva(`/messages/${conv}`, form({ texte: 'Non.' }))).lieu, `/messages/${conv}?info=ferme#fin`);
    assert.equal((await max(`/annonces/${flute}/contacter`, form({ texte: 'Et la flûte ?' }))).lieu, `/annonces/${flute}?info=injoignable`);
    assert.match((await max(`/messages/${conv}`)).page, /Vous ne pouvez plus écrire dans cette conversation/);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM messages WHERE conversation_id = $1', [conv])).rows[0].n, 1);
    await eva(`/messages/${conv}/debloquer`, form({}));
    assert.equal((await max(`/messages/${conv}`, form({ texte: 'Toujours libre ?' }))).lieu, `/messages/${conv}#fin`);

    // signaler un membre : les derniers messages sont copiés pour la modération, une seule fois par conversation
    r = await eva(`/messages/${conv}/signaler`, form({ motif: 'harcelement', texte: 'Insistant.' }));
    assert.equal(r.lieu, `/messages/${conv}?info=signalement-membre`);
    await eva(`/messages/${conv}/signaler`, form({ motif: 'autre' }));
    const sig = (await db.query(`SELECT type, motif, texte, extrait FROM signalements WHERE conversation_id = $1`, [conv])).rows;
    assert.equal(sig.length, 1);
    assert.equal(sig[0].motif, 'harcelement');
    assert.match(sig[0].extrait, /Max \(.*\) : Toujours libre \?/);
    assert.equal((await anonyme(`/messages/${conv}/signaler`, form({ motif: 'autre' }))).lieu, '/compte?suite=%2F');

    // un visiteur peut signaler une annonce : explication, nom, e-mail et bonne foi exigés (DSA)
    assert.match((await anonyme(`/annonces/${flute}`)).page, new RegExp(`href="/annonces/${flute}/signaler"`));
    r = await anonyme(`/annonces/${flute}/signaler`, form({ motif: 'arnaque', texte: 'court' }));
    assert.equal(r.statut, 400);
    for (const t of ['Expliquez en quelques mots', 'Indiquez votre nom', 'adresse e-mail valide', 'Cochez cette case']) assert.match(r.page, new RegExp(t));
    r = await anonyme(`/annonces/${flute}/signaler`, form({ motif: 'arnaque', texte: 'Demande un paiement à l’avance.', nom: 'Paul Martin', email: 'paul@exemple.fr', bonne_foi: 'oui' }));
    assert.equal(r.lieu, `/annonces/${flute}?info=signalement`);
    const visiteurSig = (await db.query('SELECT auteur_id, contact, extrait FROM signalements WHERE annonce_id = $1', [flute])).rows[0];
    assert.deepEqual([visiteurSig.auteur_id, visiteurSig.contact], [null, 'Paul Martin <paul@exemple.fr>']);
    assert.match(visiteurSig.extrait, /^Flûte à bec/);
    assert.equal((await eva(`/annonces/${flute}/signaler`, form({ motif: 'arnaque' }))).lieu, `/annonces/${flute}`, 'pas sa propre annonce');

    // la modération : réservée aux modérateurs, nommés en ligne de commande
    const mod = visiteur();
    await inscrire(mod, 'Modo', 'modo@exemple.fr', 'motdepasse0');
    assert.equal((await mod('/moderation')).statut, 404);
    const { execFileSync } = await import('node:child_process');
    execFileSync(process.execPath, ['moderateur.js', 'MODO@exemple.fr'], { env: { ...process.env, DATABASE_URL: url } });
    r = await mod('/moderation');
    assert.equal(r.statut, 200);
    assert.match(r.page, /Flûte à bec/);
    assert.match(r.page, /Paul Martin &lt;paul@exemple.fr&gt;/);
    assert.match(r.page, /Insistant\./);
    assert.equal((await eva('/moderation')).statut, 404);
    assert.equal((await anonyme('/moderation')).statut, 404, 'un visiteur ne sait même pas que la page existe');
    assert.equal((await eva('/moderation/decisions', form({ cle: `annonce:${flute}`, action: 'masquer' }))).statut, 404);

    // masquer une annonce : explication obligatoire, l'annonce disparaît, son autrice voit le motif
    r = await mod('/moderation/decisions', form({ cle: `annonce:${flute}`, action: 'masquer', motif: 'arnaque' }));
    assert.equal(r.lieu, '/moderation?info=explication');
    r = await mod('/moderation/decisions', form({ cle: `annonce:${flute}`, action: 'masquer', motif: 'arnaque', explication: 'Demander un paiement à l’avance est interdit (article 4 des conditions).' }));
    assert.equal(r.lieu, '/moderation?info=decision');
    assert.equal((await anonyme(`/annonces/${flute}`)).statut, 404);
    assert.doesNotMatch((await anonyme('/annonces?q=flute')).page, /Flûte à bec/);
    r = await eva('/donner/mes');
    assert.match(r.page, /Retirée par la modération/);
    assert.match(r.page, /Demander un paiement à l’avance est interdit/);
    assert.equal((await eva(`/annonces/${flute}`)).statut, 200, 'son autrice la voit encore');
    assert.equal(await compterOu('signalements', 'traite_le IS NULL AND annonce_id = $1', [flute]), 0);

    // suspendre un membre : déconnecté, ne peut plus se connecter, voit le motif après le bon mot de passe
    assert.equal((await mod('/moderation/decisions', form({ cle: `membre:${(await db.query(`SELECT id FROM utilisateurs WHERE email = 'modo@exemple.fr'`)).rows[0].id}`, action: 'suspendre', explication: 'Pour voir.' }))).lieu, '/moderation?info=soi-meme');
    const idMax = (await db.query(`SELECT id FROM utilisateurs WHERE email = 'max@exemple.fr'`)).rows[0].id;
    await mod('/moderation/decisions', form({ cle: `membre:${idMax}`, action: 'suspendre', motif: 'harcelement', explication: 'Messages insistants malgré un refus.' }));
    assert.match((await max('/messages')).lieu, /^\/compte\?suite=/);
    assert.equal((await visiteur()('/compte/connexion', form({ email: 'max@exemple.fr', mdp: 'faux' }))).statut, 401);
    r = await visiteur()('/compte/connexion', form({ email: 'max@exemple.fr', mdp: 'motdepasse9' }));
    assert.equal(r.statut, 403);
    assert.match(r.page, /Votre compte est suspendu depuis le .*Messages insistants malgré un refus\./);
    assert.match((await eva(`/messages/${conv}`)).page, /Vous ne pouvez plus écrire dans cette conversation/);

    // le journal garde chaque décision ; une décision en vigueur peut être annulée
    r = await mod('/moderation?vue=journal');
    assert.match(r.page, /Annonce masquée/);
    assert.match(r.page, /Compte suspendu/);
    const masquage = (await db.query(`SELECT id FROM decisions WHERE action = 'masquer'`)).rows[0].id;
    await mod(`/moderation/decisions/${masquage}/annuler`, form({}));
    assert.equal((await anonyme(`/annonces/${flute}`)).statut, 200);
    assert.deepEqual((await db.query('SELECT action FROM decisions ORDER BY id')).rows.map((d) => d.action), ['masquer', 'suspendre', 'retablir_annonce']);
    assert.doesNotMatch((await mod('/moderation')).page, /Flûte à bec|Insistant\./, 'les deux dossiers sont traités');

    // journal d'identification : chaque publication garde son adresse et son port, un an au plus
    const ops = (await db.query(`SELECT DISTINCT operation FROM journal_identification WHERE ip IS NOT NULL AND port IS NOT NULL`)).rows.map((o) => o.operation).sort();
    assert.deepEqual(ops, ['annonce', 'avis', 'inscription', 'message', 'signalement']);
    await db.query(`INSERT INTO journal_identification (operation, ip, cree_le) VALUES ('vieux', '203.0.113.7', now() - interval '13 months')`);
    await db.query(`UPDATE comptes_clos SET clos_le = now() - interval '13 months'`);
    await db.query(`UPDATE signalements SET traite_le = now() - interval '13 months' WHERE annonce_id = $1`, [flute]);
    const { purger } = await import('../server.js');
    await purger();
    assert.equal(await compterOu('journal_identification', `operation = 'vieux'`), 0);
    assert.equal(await compter('comptes_clos'), 0);
    assert.equal(await compterOu('signalements', 'annonce_id = $1', [flute]), 0, 'signalements traités depuis plus d’un an');
    assert.ok(await compter('journal_identification') > 0, 'les entrées récentes restent');

    // pages légales, et export des données (RGPD)
    for (const [chemin, titre] of [['/mentions-legales', 'Mentions légales'], ['/conditions', 'Objets et contenus interdits'], ['/confidentialite', 'Vos droits']]) {
      r = await anonyme(chemin);
      assert.equal(r.statut, 200, chemin);
      assert.match(r.page, new RegExp(titre));
    }
    const exp = await fetch(`${adresse}/compte/export`, { headers: { cookie: (await eva('/compte')).cookie } });
    assert.match(exp.headers.get('content-disposition'), /attachment; filename="seconde-classe-mes-donnees.json"/);
    const json = await exp.json();
    assert.equal(json.compte.email, 'eva@exemple.fr');
    assert.deepEqual(json.annonces.map((a) => a.titre).sort(), ['Boîte de peinture', 'Flûte à bec']);
    assert.ok(json.conversations[0].messages.some((m) => !m.de_moi && m.texte === 'Toujours libre ?'));
    assert.ok(json.journal_identification.some((j) => j.operation === 'inscription' && j.ip));
    assert.doesNotMatch(JSON.stringify(json), /max@exemple\.fr|modo@exemple\.fr/, 'jamais l’adresse des autres');
    assert.equal((await anonyme('/compte/export')).statut, 303);
  });

  test('e-mails : inscription vérifiée', async () => {
    const tom = visiteur();
    const depuis = envoyes.length;
    let r = await tom('/compte/inscription', form({ prenom: 'Tom', email: 'Tom@Exemple.fr', mdp: 'motdepasse1', majeur: 'oui' }));
    assert.match(r.page, /Nous venons d’envoyer un lien à tom@exemple.fr/);
    const verification = envoyes.slice(depuis).find((e) => e.a === 'tom@exemple.fr');
    assert.equal(verification.sujet, 'Activez votre compte Seconde Classe');
    assert.match(verification.html, /Bienvenue Tom !/);
    // pas de session avant le lien, ni avec le bon mot de passe
    assert.match((await tom('/compte')).page, /Se connecter/);
    r = await tom('/compte/connexion', form({ email: 'tom@exemple.fr', mdp: 'motdepasse1' }));
    assert.equal(r.statut, 403);
    assert.match(r.page, /pas encore vérifiée/);
    assert.match(r.page, /Renvoyer le lien d’activation/);
    // le lien affiche un bouton ; le bouton active une fois, connecte, puis le lien ne sert plus
    const jeton = new URL(lienRecu('tom@exemple.fr', '/compte/verifier', depuis), 'http://x').searchParams.get('jeton');
    assert.match((await tom(`/compte/verifier?jeton=${jeton}`)).page, /Activer mon compte/);
    assert.match((await tom('/compte')).page, /Se connecter/, 'ouvrir le lien n’active rien');
    r = await tom('/compte/verifier', form({ jeton }));
    assert.equal(r.lieu, '/compte?info=bienvenue');
    assert.match((await tom('/compte')).page, /Bonjour Tom !/);
    assert.equal((await visiteur()('/compte/verifier', form({ jeton }))).statut, 400);
    assert.match((await visiteur()(`/compte/verifier?jeton=${jeton}`)).page, /déjà servi, ou il a expiré/);
    // renvoyer le lien : même réponse pour une adresse inconnue ; 3 e-mails par heure au plus vers une adresse
    await visiteur()('/compte/inscription', form({ prenom: 'Uma', email: 'uma@exemple.fr', mdp: 'motdepasse1', majeur: 'oui' }));
    for (let i = 0; i < 4; i++) {
      r = await visiteur()('/compte/verification/renvoyer', form({ email: 'uma@exemple.fr' }));
      assert.match(r.page, /Nous venons d’envoyer un lien à uma@exemple.fr/);
    }
    assert.equal(envoyes.filter((e) => e.a === 'uma@exemple.fr').length, 3);
    assert.match((await visiteur()('/compte/verification/renvoyer', form({ email: 'personne@exemple.fr' }))).page, /Nous venons d’envoyer un lien à personne@exemple.fr/);
    assert.equal(envoyes.filter((e) => e.a === 'personne@exemple.fr').length, 0);
    // un lien expiré ne sert plus
    await db.query(`UPDATE jetons SET expire_le = now() - interval '1 minute' WHERE utilisateur_id = (SELECT id FROM utilisateurs WHERE email = 'uma@exemple.fr')`);
    assert.match((await visiteur()(lienRecu('uma@exemple.fr', '/compte/verifier'))).page, /déjà servi, ou il a expiré/);
  });

  test('avant la bêta : le prénom ne fait pas passer de publicité dans l’e-mail d’activation', async () => {
    const depuis = envoyes.length;
    for (const prenom of ['Gagnez 500 € sur https://arnaque.fr', 'Lou\nVisitez arnaque point fr']) {
      const r = await visiteur()('/compte/inscription', form({ prenom, email: 'pub@exemple.fr', mdp: 'motdepasse1', majeur: 'oui' }));
      assert.equal(r.statut, 400, prenom);
      assert.match(r.page, /que des lettres, des espaces/);
    }
    assert.equal(envoyes.length, depuis, 'aucun e-mail envoyé');
    assert.equal(await compterOu('utilisateurs', 'email = $1', ['pub@exemple.fr']), 0);
    // prénoms composés, avec apostrophe ou accents : acceptés, à l'inscription comme dans le profil
    const jp = visiteur();
    await inscrire(jp, 'Jean-Pierre', 'jp@exemple.fr', 'motdepasse1');
    assert.equal((await jp('/compte/profil', form({ prenom: 'D’Artagnan Inès', ville: '' }))).lieu, '/compte?info=profil');
    assert.equal((await jp('/compte/profil', form({ prenom: 'www.arnaque.fr', ville: '' }))).statut, 400);
  });

  test('e-mails : mot de passe et adresse', async () => {
    const vic = visiteur(), vicAilleurs = visiteur(), anonyme = visiteur();
    await inscrire(vic, 'Vic', 'vic@exemple.fr', 'motdepasse1');
    await vicAilleurs('/compte/connexion', form({ email: 'vic@exemple.fr', mdp: 'motdepasse1' }));
    const jetonDe = (lien) => new URL(lien, 'http://x').searchParams.get('jeton');

    // mot de passe oublié : même réponse pour une adresse inconnue
    let depuis = envoyes.length;
    let r = await anonyme('/compte/oubli', form({ email: 'personne@exemple.fr' }));
    assert.match(r.page, /Si un compte existe pour personne@exemple.fr/);
    r = await anonyme('/compte/oubli', form({ email: 'VIC@exemple.fr' }));
    assert.match(r.page, /Si un compte existe pour vic@exemple.fr/);
    assert.deepEqual(envoyes.slice(depuis).map((e) => [e.a, e.sujet]), [['vic@exemple.fr', 'Choisir un nouveau mot de passe']]);
    const jeton = jetonDe(lienRecu('vic@exemple.fr', '/compte/nouveau-mot-de-passe', depuis));
    assert.match((await anonyme(`/compte/nouveau-mot-de-passe?jeton=${jeton}`)).page, /Choisissez votre nouveau mot de passe/);
    r = await anonyme('/compte/nouveau-mot-de-passe', form({ jeton, mdp: 'court' }));
    assert.equal(r.statut, 400);
    assert.match(r.page, /8 à 200 caractères/);
    depuis = envoyes.length;
    r = await anonyme('/compte/nouveau-mot-de-passe', form({ jeton, mdp: 'nouveaumdp1' }));
    assert.equal(r.lieu, '/compte?info=mdp-change');
    assert.match((await anonyme('/compte')).page, /Bonjour Vic !/, 'connecté par le lien');
    assert.match((await vic('/compte')).page, /Se connecter/, 'les autres appareils sont déconnectés');
    assert.equal(envoyes.slice(depuis)[0].sujet, 'Votre mot de passe a été changé');
    assert.equal((await visiteur()('/compte/connexion', form({ email: 'vic@exemple.fr', mdp: 'motdepasse1' }))).statut, 401);
    assert.equal((await visiteur()('/compte/nouveau-mot-de-passe', form({ jeton, mdp: 'autremdp12' }))).statut, 400, 'le lien ne sert qu’une fois');

    // changer de mot de passe depuis Mon compte : l'ancien est exigé, cette session reste ouverte
    const vic2 = anonyme;
    await vicAilleurs('/compte/connexion', form({ email: 'vic@exemple.fr', mdp: 'nouveaumdp1' }));
    r = await vic2('/compte/mot-de-passe', form({ actuel: 'faux', nouveau: 'troisieme1' }));
    assert.equal(r.statut, 400);
    assert.match(r.page, /Mot de passe incorrect/);
    r = await vic2('/compte/mot-de-passe', form({ actuel: 'nouveaumdp1', nouveau: 'troisieme1' }));
    assert.equal(r.lieu, '/compte?info=mdp-change#securite');
    assert.match((await vic2('/compte')).page, /Bonjour Vic !/);
    assert.match((await vicAilleurs('/compte')).page, /Se connecter/);

    // changer d'adresse : rien ne change avant le clic, l'ancienne adresse est prévenue
    depuis = envoyes.length;
    r = await vic2('/compte/email', form({ email: 'victor@exemple.fr', mdp: 'troisieme1' }));
    assert.equal(r.lieu, '/compte?info=email-envoye#securite');
    assert.equal(await compterOu('utilisateurs', `email = 'vic@exemple.fr'`), 1);
    const avertissement = envoyes.slice(depuis).find((e) => e.a === 'vic@exemple.fr');
    assert.match(avertissement.texte, /v\*\*\*@exemple\.fr/);
    const lien = lienRecu('victor@exemple.fr', '/compte/confirmer-email', depuis);
    assert.match((await anonyme(lien)).page, /Confirmez que victor@exemple.fr/);
    r = await visiteur()('/compte/confirmer-email', form({ jeton: jetonDe(lien) }));
    assert.equal(r.lieu, '/compte?info=email-change');
    assert.equal((await visiteur()('/compte/connexion', form({ email: 'victor@exemple.fr', mdp: 'troisieme1' }))).statut, 303);
    // une adresse déjà prise par un autre compte n'est pas volée
    depuis = envoyes.length;
    await vic2('/compte/email', form({ email: 'zelie@exemple.fr', mdp: 'troisieme1' }));
    await inscrire(visiteur(), 'Zélie', 'zelie@exemple.fr', 'motdepasse1');
    r = await visiteur()('/compte/confirmer-email', form({ jeton: jetonDe(lienRecu('zelie@exemple.fr', '/compte/confirmer-email', depuis)) }));
    assert.equal(r.statut, 409);

    // se déconnecter de tous les appareils
    await vicAilleurs('/compte/connexion', form({ email: 'victor@exemple.fr', mdp: 'troisieme1' }));
    r = await vic2('/compte/deconnexion-partout', form({}));
    assert.equal(r.lieu, '/compte?info=deconnecte-partout');
    assert.match((await vicAilleurs('/compte')).page, /Se connecter/);
    assert.match((await vic2(r.lieu)).page, /Vous êtes déconnecté de tous vos appareils/);
  });

  test('e-mails : notifications', async () => {
    const ana = visiteur(), ben = visiteur(), mod = visiteur(), anonyme = visiteur();
    await inscrire(ana, 'Ana', 'ana@exemple.fr', 'motdepasse1');
    await inscrire(ben, 'Ben', 'ben@exemple.fr', 'motdepasse1');
    await inscrire(mod, 'Mona', 'mona@exemple.fr', 'motdepasse1');
    await db.query(`UPDATE utilisateurs SET moderateur = true WHERE email = 'mona@exemple.fr'`);
    // les e-mails partent après la réponse : on les attend un instant
    const attendre = async (condition) => { for (let i = 0; i < 100 && !condition(); i++) await new Promise((ok) => setTimeout(ok, 20)); return condition(); };
    const pour = (email) => envoyes.filter((e) => e.a === email);
    const deposer = (titre) => ana('/donner', form({ mode: 'don', titre, categorie: 'tenues', niveau: 'Primaire', etat: 'Bon état',
      description: 'Taille 8 ans.', ville: 'Nantes', remise: 'Devant l’école' }));
    await deposer('Blouse de peinture');
    const blouse = (await db.query(`SELECT id FROM annonces WHERE titre = 'Blouse de peinture'`)).rows[0].id;

    // un nouveau message : un e-mail, sans le texte du message, au plus un par heure et par conversation
    let r = await ben(`/annonces/${blouse}/contacter`, form({ texte: 'Bonjour, toujours disponible ? Mon code secret 1234' }));
    const conv = r.lieu.match(/\d+/)[0];
    assert.ok(await attendre(() => pour('ana@exemple.fr').some((e) => e.sujet === 'Ben vous a écrit sur Seconde Classe')));
    const notif = pour('ana@exemple.fr').find((e) => e.sujet === 'Ben vous a écrit sur Seconde Classe');
    assert.match(notif.texte, new RegExp(`/messages/${conv}`));
    assert.doesNotMatch(notif.texte + notif.html, /code secret/, 'jamais le contenu du message');
    await ben(`/messages/${conv}`, form({ texte: 'Je peux passer demain.' }));
    await new Promise((ok) => setTimeout(ok, 100));
    assert.equal(pour('ana@exemple.fr').filter((e) => e.sujet.includes('vous a écrit')).length, 1);
    // une heure plus tard, et toujours non lu : un nouvel e-mail
    await db.query(`UPDATE conversations SET notifie_vendeur_le = now() - interval '2 hours' WHERE id = $1`, [conv]);
    await ben(`/messages/${conv}`, form({ texte: 'Toujours là ?' }));
    assert.ok(await attendre(() => pour('ana@exemple.fr').filter((e) => e.sujet.includes('vous a écrit')).length === 2));

    // se désabonner depuis l'e-mail : la page demande confirmation, la messagerie le fait en un clic
    const desabonnement = new URL(notif.desabonnement).pathname + new URL(notif.desabonnement).search;
    assert.match((await anonyme(desabonnement)).page, /Ne plus les recevoir/);
    assert.equal((await db.query(`SELECT courriel_messages FROM utilisateurs WHERE email = 'ana@exemple.fr'`)).rows[0].courriel_messages, true);
    r = await anonyme(desabonnement, 'List-Unsubscribe=One-Click', { 'content-type': 'application/x-www-form-urlencoded' });
    assert.match(r.page, /C’est fait/);
    await db.query(`UPDATE conversations SET notifie_vendeur_le = NULL WHERE id = $1`, [conv]);
    await ben(`/messages/${conv}`, form({ texte: 'Allô ?' }));
    await new Promise((ok) => setTimeout(ok, 100));
    assert.equal(pour('ana@exemple.fr').filter((e) => e.sujet.includes('vous a écrit')).length, 2);
    assert.equal((await anonyme('/courriels/0123456789abcdef0123456789abcdef?type=messages', form({}))).statut, 404);

    // le récapitulatif quotidien : un e-mail regroupé, jamais deux fois la même annonce, rien s'il n'y a rien
    await ben('/alertes', form({ recherche: 'cat=tenues' }));
    await deposer('Tenue de sport 8 ans');
    await deposer('Blouse bleue');
    const { envoyerRecapitulatifs } = await import('../server.js');
    assert.ok(await envoyerRecapitulatifs() >= 1);
    const recap = pour('ben@exemple.fr').find((e) => e.sujet === '2 nouvelles annonces pour vos alertes');
    assert.match(recap.texte, /Tenue de sport 8 ans/);
    assert.match(recap.texte, /Blouse bleue/);
    assert.doesNotMatch(recap.texte, /Blouse de peinture/, 'déposée avant l’alerte');
    assert.match(recap.desabonnement, /type=alertes/);
    const recapsBen = () => pour('ben@exemple.fr').filter((e) => e.sujet.includes('pour vos alertes')).length;
    await envoyerRecapitulatifs();
    assert.equal(recapsBen(), 1, 'rien de nouveau : rien');
    await ben('/compte/courriels', form({ messages: 'oui' }));
    await deposer('Short de sport');
    await envoyerRecapitulatifs();
    assert.equal(recapsBen(), 1, 'récapitulatif désactivé');

    // modération : accusé de réception au visiteur, puis la décision à l'autrice et au visiteur
    await anonyme(`/annonces/${blouse}/signaler`, form({ motif: 'interdit', texte: 'Annonce de démonstration interdite.', nom: 'Lou Blanc', email: 'lou.blanc@exemple.fr', bonne_foi: 'oui' }));
    assert.ok(await attendre(() => pour('lou.blanc@exemple.fr').some((e) => e.sujet === 'Votre signalement est bien reçu')));
    r = await mod('/moderation/decisions', form({ cle: `annonce:${blouse}`, action: 'masquer', motif: 'interdit', explication: 'Objet hors du périmètre des fournitures scolaires.' }));
    assert.equal(r.lieu, '/moderation?info=decision');
    assert.ok(await attendre(() => pour('ana@exemple.fr').some((e) => e.sujet === 'Une de vos annonces a été retirée')));
    const retrait = pour('ana@exemple.fr').find((e) => e.sujet === 'Une de vos annonces a été retirée');
    assert.match(retrait.texte, /Motif : Objet interdit ou dangereux\./);
    assert.match(retrait.texte, /Objet hors du périmètre/);
    assert.ok(await attendre(() => pour('lou.blanc@exemple.fr').some((e) => /l’annonce a été retirée du site/.test(e.texte))));
  });

  test('alertes', async () => {
    const pia = visiteur(), leo = visiteur();
    await inscrire(pia, 'Pia', 'pia@exemple.fr', 'motdepasse1');
    await inscrire(leo, 'Léo', 'leo@exemple.fr', 'motdepasse2');
    const json = { accept: 'application/json' };
    const creer = (recherche, nom) => pia('/alertes', form({ recherche, ...(nom && { nom }) }), json);

    // créer depuis le front : une même recherche n'est suivie qu'une fois
    let r = await creer('cat=calculatrices&niveau=Lyc%C3%A9e&page=3&tri=prix');
    const { alerte } = JSON.parse(r.page);
    assert.equal(alerte.texte, 'Calculatrices, Lycée');
    r = await creer('niveau=Lyc%C3%A9e&cat=calculatrices', 'Autre nom');
    assert.deepEqual(JSON.parse(r.page), { alerte, existait: true });
    assert.equal(await compterOu('alertes', `recherche = 'cat=calculatrices&niveau=Lyc%C3%A9e'`), 1);

    // 20 alertes au plus, avec un vrai message
    const idPia = (await db.query(`SELECT id FROM utilisateurs WHERE email = 'pia@exemple.fr'`)).rows[0].id;
    await db.query(`INSERT INTO alertes (utilisateur_id, recherche, texte) SELECT $1, 'q=essai' || n, 'Essai' FROM generate_series(1, 19) n`, [idPia]);
    r = await creer('cat=livres');
    assert.equal(r.statut, 409);
    assert.match(JSON.parse(r.page).erreur, /déjà 20 alertes/);
    assert.equal((await pia('/alertes', form({ recherche: 'cat=livres', retour: '/annonces?cat=livres' }))).lieu, '/annonces?cat=livres&info=alertes-max');
    await db.query(`DELETE FROM alertes WHERE utilisateur_id = $1 AND recherche LIKE 'q=essai%'`, [idPia]);

    // une annonce publiée par un autre membre, et qui correspond, arrive dans l'alerte ; pas les autres
    const deposer = (qui, titre, categorie, niveau) => qui('/donner', form({ mode: 'don', titre, categorie, niveau, etat: 'Bon état',
      description: 'Bon état général.', ville: 'Nantes', remise: 'Devant le lycée' }));
    await deposer(leo, 'Calculatrice graphique Numworks', 'calculatrices', 'Terminale');
    await deposer(leo, 'Dictionnaire de latin', 'livres', 'Lycée');
    await deposer(pia, 'Calculatrice Casio de Pia', 'calculatrices', 'Lycée');
    const resultats = (await db.query(`SELECT a.titre FROM alertes_resultats ar JOIN annonces a ON a.id = ar.annonce_id WHERE ar.alerte_id = $1`, [alerte.id])).rows;
    assert.deepEqual(resultats.map((x) => x.titre), ['Calculatrice graphique Numworks'], '« Lycée » trouve aussi la Terminale ; jamais sa propre annonce');

    // la cloche, la page Mes alertes, puis le badge « Nouveau » à l'ouverture
    assert.match((await pia('/')).page, /aria-label="Alertes, 1 nouvelle annonce"/);
    r = await pia('/alertes');
    assert.match(r.page, /Calculatrices, Lycée/);
    assert.match(r.page, /Calculatrice graphique Numworks/);
    r = await pia(`/annonces?cat=calculatrices&niveau=Lyc%C3%A9e&alerte=${alerte.id}`);
    assert.match(r.page, />Nouveau</);
    assert.match(r.page, /1 nouvelle annonce depuis votre dernière visite/);
    assert.doesNotMatch(r.page, /aria-label="Alertes, 1 nouvelle annonce"/, 'la cloche se vide une fois l’alerte ouverte');
    assert.doesNotMatch((await pia(`/annonces?cat=calculatrices&niveau=Lyc%C3%A9e&alerte=${alerte.id}`)).page, />Nouveau</);
    assert.equal((await leo(`/annonces?alerte=${alerte.id}`)).statut, 200, 'l’alerte d’une autre ne s’ouvre pas');
    assert.doesNotMatch((await leo(`/annonces?alerte=${alerte.id}`)).page, /Alerte ouverte/);

    // en pause : plus rien n'arrive ; reprendre, renommer, changer les critères, supprimer
    assert.equal((await pia(`/alertes/${alerte.id}/pause`, form({}))).lieu, `/alertes?info=alerte-modifiee#alerte-${alerte.id}`);
    await deposer(leo, 'Calculatrice TI-83', 'calculatrices', 'Seconde');
    assert.equal(await compterOu('alertes_resultats', 'alerte_id = $1', [alerte.id]), 1);
    assert.match((await pia('/alertes')).page, /En pause/);
    await pia(`/alertes/${alerte.id}/pause`, form({}));
    await pia(`/alertes/${alerte.id}/renommer`, form({ nom: 'Calculatrices du lycée' }));
    await pia(`/alertes/${alerte.id}/criteres`, form({ recherche: 'cat=calculatrices' }));
    assert.deepEqual((await db.query('SELECT texte, recherche, active FROM alertes WHERE id = $1', [alerte.id])).rows[0],
      { texte: 'Calculatrices du lycée', recherche: 'cat=calculatrices', active: true });
    assert.match((await pia(`/annonces?cat=calculatrices&niveau=Lyc%C3%A9e&alerte=${alerte.id}`)).page, /Enregistrer ces critères/);

    // depuis une annonce : « Me prévenir des annonces semblables » ; depuis un établissement suivi : ses annonces
    const dico = (await db.query(`SELECT id FROM annonces WHERE titre = 'Dictionnaire de latin'`)).rows[0].id;
    assert.match((await pia(`/annonces/${dico}`)).page, /Me prévenir des annonces semblables/);
    assert.match((await pia(`/annonces/${dico}`)).page, /name="recherche" value="cat=livres&amp;niveau=Lyc%C3%A9e"/);

    // purge : les résultats vus depuis plus de 90 jours
    await db.query(`UPDATE alertes_resultats SET vu = true, trouve_le = now() - interval '100 days' WHERE alerte_id = $1`, [alerte.id]);
    const { purger } = await import('../server.js');
    await purger();
    assert.equal(await compterOu('alertes_resultats', 'alerte_id = $1', [alerte.id]), 0);
    assert.equal((await pia(`/alertes/${alerte.id}/supprimer`, form({}))).lieu, '/alertes');
    assert.equal(await compterOu('alertes', 'id = $1', [alerte.id]), 0);
  });

  const jetonDuLien = (lien) => new URL(lien, 'http://x').searchParams.get('jeton');

  test('revue : inscription, une adresse jamais activée ne garde pas le mot de passe du premier venu', async () => {
    const pirate = visiteur(), clea = visiteur();
    // quelqu'un inscrit l'adresse de Cléa avec son propre mot de passe, sans pouvoir l'activer
    let depuis = envoyes.length;
    await pirate('/compte/inscription', form({ prenom: 'Pirate', email: 'clea@exemple.fr', mdp: 'motdepassepirate', majeur: 'oui' }));
    const lienPirate = lienRecu('clea@exemple.fr', '/compte/verifier', depuis);
    // Cléa s'inscrit ensuite : le lien qu'elle reçoit active le compte avec son prénom et son mot de passe à elle
    depuis = envoyes.length;
    await clea('/compte/inscription', form({ prenom: 'Cléa', email: 'clea@exemple.fr', mdp: 'motdepasseclea1', majeur: 'oui' }));
    const lienClea = lienRecu('clea@exemple.fr', '/compte/verifier', depuis);
    assert.match(envoyes.at(-1).html, /Bienvenue Cléa !/);
    const r = await clea('/compte/verifier', form({ jeton: jetonDuLien(lienClea) }));
    assert.equal(r.lieu, '/compte?info=bienvenue');
    assert.match((await clea('/compte')).page, /Bonjour Cléa !/);
    assert.equal((await pirate('/compte/connexion', form({ email: 'clea@exemple.fr', mdp: 'motdepassepirate' }))).statut, 401, 'le mot de passe du premier venu ne marche pas');
    assert.equal((await visiteur()('/compte/connexion', form({ email: 'clea@exemple.fr', mdp: 'motdepasseclea1' }))).statut, 303);
    // l'ancien lien ne sert plus, et une inscription de plus ne touche pas à un compte activé
    assert.equal((await pirate('/compte/verifier', form({ jeton: jetonDuLien(lienPirate) }))).statut, 400);
    await pirate('/compte/inscription', form({ prenom: 'Pirate', email: 'clea@exemple.fr', mdp: 'motdepassepirate', majeur: 'oui' }));
    assert.equal((await pirate('/compte/connexion', form({ email: 'clea@exemple.fr', mdp: 'motdepassepirate' }))).statut, 401);
    // une adresse déguisée (liste, commentaire, nom) partirait vers la même boîte sous un autre nom : refusée
    for (const email of ['clea@exemple.fr,1', 'clea@exemple.fr;x', 'x<clea@exemple.fr>', 'clea@exemple.fr(1)', '"clea"@exemple.fr']) {
      assert.equal((await visiteur()('/compte/inscription', form({ prenom: 'Pirate', email, mdp: 'motdepassepirate', majeur: 'oui' }))).statut, 400, email);
    }
  });

  test('revue : un nouveau mot de passe annule un changement d’adresse en attente', async () => {
    const yan = visiteur(), voleur = visiteur();
    await inscrire(yan, 'Yan', 'yan@exemple.fr', 'motdepasse1');
    // quelqu'un qui connaît le mot de passe demande à changer l'adresse ; Yan, prévenu, choisit un nouveau mot de passe
    await voleur('/compte/connexion', form({ email: 'yan@exemple.fr', mdp: 'motdepasse1' }));
    let depuis = envoyes.length;
    await voleur('/compte/email', form({ email: 'voleur@exemple.fr', mdp: 'motdepasse1' }));
    const lien = lienRecu('voleur@exemple.fr', '/compte/confirmer-email', depuis);
    depuis = envoyes.length;
    await yan('/compte/oubli', form({ email: 'yan@exemple.fr' }));
    const jeton = jetonDuLien(lienRecu('yan@exemple.fr', '/compte/nouveau-mot-de-passe', depuis));
    assert.equal((await yan('/compte/nouveau-mot-de-passe', form({ jeton, mdp: 'nouveaumdp1' }))).lieu, '/compte?info=mdp-change');
    const r = await voleur('/compte/confirmer-email', form({ jeton: jetonDuLien(lien) }));
    assert.equal(r.statut, 400, 'le lien de changement d’adresse ne sert plus');
    assert.equal(await compterOu('utilisateurs', `email = 'yan@exemple.fr'`), 1);
  });

  test('revue : les envois simultanés ne passent pas sous les limites', async () => {
    const wil = visiteur(), force = visiteur();
    await inscrire(wil, 'Wil', 'wil@exemple.fr', 'motdepasse1');
    const essais = await Promise.all(Array.from({ length: 25 }, (_, i) => force('/compte/connexion', form({ email: 'wil@exemple.fr', mdp: `essai${i}` }))));
    assert.equal(essais.filter((r) => r.statut === 401).length, 10, '10 essais par compte, même envoyés en même temps');
    assert.equal(essais.filter((r) => r.statut === 429).length, 15);
    // une connexion réussie n'entame pas la limite
    for (let i = 0; i < 12; i++) assert.equal((await visiteur()('/compte/connexion', form({ email: 'ines@exemple.fr', mdp: 'motdepasse1' }))).statut, 303);
    // les messages aussi : 30 en 10 minutes, même envoyés en même temps
    const xav = visiteur();
    await inscrire(xav, 'Xav', 'xav@exemple.fr', 'motdepasse1');
    await wil('/donner', form({ mode: 'don', titre: 'Compas de Wil', categorie: 'geometrie', niveau: '6e', etat: 'Bon état', description: 'Complet.', ville: 'Nantes', remise: 'Devant le collège' }));
    const compas = (await db.query(`SELECT id FROM annonces WHERE titre = 'Compas de Wil'`)).rows[0].id;
    const conv = (await xav(`/annonces/${compas}/contacter`, form({ texte: 'Bonjour !' }))).lieu.match(/\d+/)[0];
    await Promise.all(Array.from({ length: 40 }, (_, i) => xav(`/messages/${conv}`, form({ texte: `Message ${i}` }))));
    assert.equal(await compterOu('messages', 'conversation_id = $1', [conv]), 30);
  });

  test('revue : modération, la photo masquée, la cloche et les comptes jamais activés', async () => {
    const gus = visiteur(), rose = visiteur(), mod = visiteur(), anonyme = visiteur();
    await inscrire(gus, 'Gus', 'gus@exemple.fr', 'motdepasse1');
    await inscrire(rose, 'Rose', 'rose@exemple.fr', 'motdepasse1');
    await inscrire(mod, 'Odile', 'odile@exemple.fr', 'motdepasse1');
    await db.query(`UPDATE utilisateurs SET moderateur = true WHERE email = 'odile@exemple.fr'`);
    await rose('/alertes', form({ recherche: 'cat=cartables' }));
    const depot = new FormData();
    for (const [k, val] of Object.entries({ mode: 'don', titre: 'Trousse de Gus', categorie: 'cartables', niveau: 'Primaire', etat: 'Bon état',
      description: 'Rouge.', ville: 'Nantes', remise: 'Devant l’école' })) depot.append(k, val);
    depot.append('photo', new Blob([await sharp({ create: { width: 40, height: 40, channels: 3, background: '#bb0000' } }).jpeg().toBuffer()], { type: 'image/jpeg' }), 'p.jpg');
    await gus('/donner', depot);
    const { id: trousse, vendeur_id: idGus } = (await db.query(`SELECT id, vendeur_id FROM annonces WHERE titre = 'Trousse de Gus'`)).rows[0];
    assert.equal((await anonyme(`/annonces/${trousse}/photo`)).statut, 200);
    assert.match((await rose('/')).page, /aria-label="Alertes, 1 nouvelle annonce"/);

    // une annonce masquée : sa photo n'est plus servie qu'à son auteur et à la modération
    await mod('/moderation/decisions', form({ cle: `annonce:${trousse}`, action: 'masquer', motif: 'contenu', explication: 'Photo sans rapport avec une fourniture.' }));
    assert.equal((await anonyme(`/annonces/${trousse}/photo`)).statut, 404);
    assert.equal((await rose(`/annonces/${trousse}/photo?taille=mini`)).statut, 404);
    assert.equal((await gus(`/annonces/${trousse}/photo`)).statut, 200);
    assert.equal((await mod(`/annonces/${trousse}/photo`)).statut, 200);
    const decision = (await db.query(`SELECT id FROM decisions WHERE annonce_id = $1 AND action = 'masquer'`, [trousse])).rows[0].id;
    await mod(`/moderation/decisions/${decision}/annuler`, form({}));
    assert.match((await rose('/')).page, /aria-label="Alertes, 1 nouvelle annonce"/);

    // vendeur suspendu : ses annonces ne comptent plus sous la cloche, ne partent pas dans le récapitulatif, et leur photo non plus
    await mod('/moderation/decisions', form({ cle: `membre:${idGus}`, action: 'suspendre', motif: 'conditions', explication: 'Compte suspendu pour le test.' }));
    assert.doesNotMatch((await rose('/')).page, /aria-label="Alertes, 1 nouvelle annonce"/);
    assert.equal((await anonyme(`/annonces/${trousse}/photo`)).statut, 404);
    const depuis = envoyes.length;
    const { envoyerRecapitulatifs, purger } = await import('../server.js');
    await envoyerRecapitulatifs();
    assert.equal(envoyes.slice(depuis).filter((e) => e.a === 'rose@exemple.fr').length, 0);

    // une décision sur un membre qui n'existe pas : page introuvable, pas une erreur
    assert.equal((await mod('/moderation/decisions', form({ cle: 'membre:99999999', action: 'suspendre', explication: 'Membre inconnu, pour voir.' }))).statut, 404);
    assert.equal((await mod('/moderation/decisions', form({ cle: 'membre:99999999999', action: 'classer' }))).lieu, '/moderation');

    // l'accusé de réception d'un signalement ne reprend pas le nom tapé par le visiteur (il part vers une adresse non vérifiée)
    const dico = (await db.query(`SELECT id FROM annonces WHERE titre = 'Dictionnaire de latin'`)).rows[0].id;
    await anonyme(`/annonces/${dico}/signaler`, form({ motif: 'autre', texte: 'Une explication assez longue.', nom: 'Gagnez sur arnaque.example', email: 'tiers@exemple.fr', bonne_foi: 'oui' }));
    for (let i = 0; i < 100 && !envoyes.some((e) => e.a === 'tiers@exemple.fr'); i++) await new Promise((ok) => setTimeout(ok, 20));
    const accuse = envoyes.find((e) => e.a === 'tiers@exemple.fr');
    assert.doesNotMatch(accuse.texte + accuse.html, /arnaque\.example/);

    // purge : un compte jamais activé est effacé au bout de 30 jours, avec sa ligne du journal ; pas un compte activé
    await visiteur()('/compte/inscription', form({ prenom: 'Fantôme', email: 'fantome@exemple.fr', mdp: 'motdepasse1', majeur: 'oui' }));
    await db.query(`UPDATE utilisateurs SET cree_le = now() - interval '31 days' WHERE email IN ('fantome@exemple.fr', 'rose@exemple.fr')`);
    await purger();
    assert.equal(await compterOu('utilisateurs', `email = 'fantome@exemple.fr'`), 0);
    assert.equal(await compterOu('utilisateurs', `email = 'rose@exemple.fr'`), 1);
  });

  test('navigation sans rechargement : pages et redirections en JSON', async () => {
    const yael = visiteur(), anonyme = visiteur();
    const nav = { 'x-navigation': '1' };
    const json = (r) => (assert.match(r.type, /json/), JSON.parse(r.page));
    // une page : ses données seules, les mêmes que pour l'hydratation
    let d = json(await anonyme('/', undefined, nav));
    assert.equal(d.vue, 'accueil');
    assert.ok(!d.moi, 'visiteur');
    assert.match(d.version, /^\/assets\/entree-client-[\w-]+\.js$/);
    assert.equal(d.nonce, undefined);
    assert.doesNotMatch(JSON.stringify(d), /@/, 'aucune adresse e-mail');
    // le cache du navigateur ne confond pas la page et ses données
    for (const entetes of [nav, {}]) assert.match((await fetch(adresse + '/', { headers: entetes })).headers.get('vary'), /X-Navigation/i);
    // une page inconnue, une page réservée aux membres
    let r = await anonyme('/nulle-part', undefined, nav);
    assert.equal(r.statut, 404);
    assert.equal(json(r).vue, 'erreur');
    assert.deepEqual(json(await anonyme('/messages', undefined, nav)), { redirection: '/compte?suite=%2Fmessages' });

    // une action : l'adresse où aller, ancre comprise ; une erreur de saisie : la page, avec son code
    await inscrire(yael, 'Yaël', 'yael@exemple.fr', 'motdepasse1');
    assert.deepEqual(json(await yael('/compte/profil', form({ prenom: 'Yaël', ville: '' }), nav)), { redirection: '/compte?info=profil' });
    r = await yael('/compte/profil', form({ prenom: '', ville: '' }), nav);
    assert.equal(r.statut, 400);
    d = json(r);
    assert.equal(d.vue, 'compte');
    assert.equal(d.props.erreurs.prenom, 'Indiquez votre prénom.');
    assert.equal(d.moi.prenom, 'Yaël');
    const { alerte } = json(await yael('/alertes', form({ recherche: 'q=compas' }), { accept: 'application/json' }));
    assert.deepEqual(json(await yael(`/alertes/${alerte.id}/pause`, form({}), nav)), { redirection: `/alertes?info=alerte-modifiee#alerte-${alerte.id}` });
    // sans l'en-tête, rien ne change : redirection classique
    assert.equal((await yael(`/alertes/${alerte.id}/pause`, form({}))).lieu, `/alertes?info=alerte-modifiee#alerte-${alerte.id}`);
  });

  test('revue du lot 5 : navigation, cache, session, redirections et envois', async () => {
    const lou = visiteur(), tom = visiteur(), anonyme = visiteur();
    const nav = { 'x-navigation': '1' };
    const json = (r) => (assert.match(r.type, /json/), JSON.parse(r.page));
    const entetes = async (chemin, e = {}, corps) => (await fetch(adresse + chemin, { method: corps ? 'POST' : 'GET', body: corps, headers: e, redirect: 'manual' })).headers;
    await inscrire(lou, 'Lou', 'lou.lot5@exemple.fr', 'motdepasse1');
    const { cookie } = await inscrire(tom, 'Tom', 'tom.lot5@exemple.fr', 'motdepasse1');

    // les données ne restent dans aucun cache, pour un visiteur comme pour un membre ; la page d'un visiteur garde son cache
    let e = await entetes('/', nav);
    assert.equal(e.get('cache-control'), 'no-store');
    assert.equal(e.get('x-navigation'), '1', 'le front reconnaît la réponse à cet en-tête');
    assert.equal(e.get('x-content-type-options'), 'nosniff');
    assert.match(e.get('content-security-policy'), /default-src 'self'/);
    assert.equal((await entetes('/')).get('cache-control'), null);
    assert.equal((await entetes('/messages', nav)).get('cache-control'), 'no-store', 'une redirection aussi');
    for (const x of [{ cookie, ...nav }, { cookie }]) assert.equal((await entetes('/compte', x)).get('cache-control'), 'no-store');

    // un dépôt avec photo (multipart) : la redirection en JSON ; trop lourd : la page d'erreur, avec son code
    const depot = new FormData();
    for (const [k, val] of Object.entries({ mode: 'don', titre: 'Compas de Lou', categorie: 'arts', niveau: 'Primaire', etat: 'Bon état',
      description: 'Complet.', ville: 'Nantes', remise: 'Devant l’école' })) depot.append(k, val);
    depot.append('photo', new Blob([await sharp({ create: { width: 40, height: 40, channels: 3, background: '#00bb00' } }).jpeg().toBuffer()], { type: 'image/jpeg' }), 'p.jpg');
    assert.deepEqual(json(await lou('/donner', depot, nav)), { redirection: '/donner/mes?info=publiee' });
    const compas = (await db.query(`SELECT id FROM annonces WHERE titre = 'Compas de Lou'`)).rows[0].id;
    let r = await lou('/compte/profil', form({ prenom: 'Lou', ville: 'x'.repeat(70000) }), nav);
    assert.equal(r.statut, 413);
    assert.equal(json(r).vue, 'erreur');

    // les données reçues sont celles de la page, rien de plus : ni e-mail ni identifiant du vendeur
    const d = json(await tom(`/annonces/${compas}`, undefined, nav));
    const page = JSON.parse((await tom(`/annonces/${compas}`)).page.match(/<script type="application\/json" id="hydratation">(.*?)<\/script>/s)[1]);
    assert.deepEqual(d.props, page.props);
    assert.deepEqual(d.moi, page.moi);
    assert.deepEqual(Object.keys(d).sort(), ['courant', 'maintenant', 'moi', 'props', 'titre', 'version', 'vue']);
    assert.doesNotMatch(JSON.stringify(d), /@|vendeur_id|"mdp"|"lat"/);

    // un envoi venu d'un autre site reste refusé, sans données
    r = await tom('/compte/profil', form({ prenom: 'Pirate', ville: '' }), { ...nav, 'sec-fetch-site': 'cross-site' });
    assert.equal(r.statut, 403);
    assert.doesNotMatch(r.type, /json/);

    // session expirée pendant la visite : l'envoi mène à la connexion, sans rien enregistrer
    assert.deepEqual(json(await anonyme('/compte/profil', form({ prenom: 'Personne', ville: '' }), nav)), { redirection: '/compte?suite=%2F' });
    assert.deepEqual(json(await anonyme(`/annonces/${compas}/contacter`, form({ texte: 'Bonjour', retour: `/annonces/${compas}` }), nav)),
      { redirection: `/compte?suite=${encodeURIComponent(`/annonces/${compas}`)}` });

    // connexion : l'erreur revient en page, le succès en redirection avec la session ; jamais vers un autre site
    r = await anonyme('/compte/connexion', form({ email: 'tom.lot5@exemple.fr', mdp: 'mauvais', suite: '/messages' }), nav);
    assert.equal(r.statut, 401);
    assert.equal(json(r).vue, 'connexion');
    assert.doesNotMatch(r.page, /mauvais/, 'le mot de passe saisi ne revient pas');
    for (const suite of ['//pirate.example', 'https://pirate.example/', '/\\pirate.example', 'javascript:alert(1)']) {
      const v = visiteur();
      assert.deepEqual(json(await v('/compte/connexion', form({ email: 'tom.lot5@exemple.fr', mdp: 'motdepasse1', suite }), nav)), { redirection: '/' }, suite);
    }
    r = await anonyme('/compte/connexion', form({ email: 'tom.lot5@exemple.fr', mdp: 'motdepasse1', suite: '/messages' }), nav);
    assert.deepEqual(json(r), { redirection: '/messages' });
    assert.equal(json(await anonyme('/messages', undefined, nav)).vue, 'messages', 'la session est ouverte');
    // déconnexion : le cookie part avec la redirection
    e = await entetes('/compte/deconnexion', { cookie: r.cookie, ...nav }, form({}));
    assert.match(e.get('set-cookie'), /^session=;/);
    assert.deepEqual(json(await anonyme('/messages', undefined, nav)), { redirection: '/compte?suite=%2Fmessages' });
  });
}
