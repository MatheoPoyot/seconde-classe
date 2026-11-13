// npm test, avec TEST_DATABASE_URL vers une base jetable dont le nom finit par _test (elle est vidée).
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import pg from 'pg';
import sharp from 'sharp';
import { prix } from '../vues.js';

test('prix : « À donner », montant à la française, jamais un faux don', () => {
  assert.match(String(prix('vente', 12)), />12\s€</);
  assert.match(String(prix('vente', '12.50')), />12,50\s€</);
  assert.match(String(prix('don', 12)), />À donner</);
  for (const m of [0, -5, null, '', 'abc', Infinity]) assert.match(String(prix('vente', m)), /Prix à préciser/, String(m));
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
  const { app, db, reseau } = await import('../server.js');
  const { migrer } = await import('../migrer.js');
  await migrer(db);
  const serveur = app.listen(0, '127.0.0.1');
  await new Promise((ok) => serveur.once('listening', ok));
  const adresse = `http://127.0.0.1:${serveur.address().port}`;
  after(() => { serveur.close(); return db.end(); });

  const visiteur = () => {
    let cookie = '';
    return async (chemin, corps, entetes = {}) => {
      const r = await fetch(adresse + chemin, { method: corps ? 'POST' : 'GET', body: corps, headers: { cookie, ...entetes }, redirect: 'manual' });
      cookie = r.headers.get('set-cookie')?.split(';')[0] ?? cookie;
      return { statut: r.status, lieu: r.headers.get('location'), type: r.headers.get('content-type'), page: await r.text() };
    };
  };
  const form = (o) => new URLSearchParams(o);
  const inscrire = (qui, prenom, email, mdp) => qui('/compte/inscription', form({ prenom, email, mdp, majeur: 'oui' }));
  const compter = async (table) => (await db.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;
  const octets = async (chemin) => Buffer.from(await (await fetch(adresse + chemin)).arrayBuffer());

  test('migrations : rejouées sans effet', async () => {
    await migrer(db);
    assert.equal(await compter('migrations.jouees'), 2);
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
    assert.match(r.page, /0 annonce</);
    assert.match((await anonyme('/sante')).page, /^ok$/);

    // comptes : adultes seulement
    r = await anonyme('/compte/inscription', form({ prenom: 'Lina', email: 'lina@exemple.fr', mdp: 'motdepasse4' }));
    assert.equal(r.statut, 400);
    assert.match(r.page, /Seuls les adultes/);
    r = await inscrire(ines, 'Inès', 'ines@exemple.fr', 'motdepasse1');
    assert.equal(r.lieu, '/compte?info=bienvenue');
    r = await ines('/compte/profil', form({ prenom: 'Inès', ville: 'Nantes' }));
    assert.equal(r.lieu, '/compte?info=profil');
    r = await inscrire(anonyme, 'Bis', 'INES@exemple.fr', 'motdepasse1');
    assert.equal(r.statut, 400);
    assert.match(r.page, /Un compte existe déjà/);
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
    await trouve('/?q=CALCULATRICE', ['Calculatrice collège', '12\\s€'], ['Manuel de maths']);
    await trouve('/?q=college+couvercle', ['Calculatrice collège'], ['Manuel de maths']);
    await trouve('/?type=don', ['Manuel de maths', 'À donner'], ['Calculatrice collège']);
    await trouve('/?niveau=Coll%C3%A8ge', ['Manuel de maths', 'Calculatrice collège'], []);
    await trouve('/?prix_max=5', ['Manuel de maths'], ['Calculatrice collège']);
    await trouve('/?cat=livres', ['Manuel de maths'], ['Calculatrice collège']);
    r = await anonyme(`/annonces/${calc}`);
    assert.match(r.page, /Avec &lt;b&gt;couvercle&lt;\/b&gt;\./);
    assert.match(r.page, /Pas encore d’avis/);
    // le lieu de remise n'est montré qu'aux membres connectés
    assert.doesNotMatch(r.page, /Sortie du collège/);
    assert.match(r.page, /pour voir le lieu de remise/);
    assert.match((await noe(`/annonces/${calc}`)).page, /Sortie du collège/);

    // favoris
    r = await noe(`/annonces/${calc}/favori`, form({ retour: '/?q=calc' }));
    assert.equal(r.lieu, `/?q=calc#a-${calc}`);
    await ines(`/annonces/${calc}/favori`, form({ retour: '/' }));
    assert.equal(await compter('favoris'), 1, 'on ne met pas sa propre annonce en favori');
    r = await noe('/?favoris=1');
    assert.match(r.page, /Mes favoris \(1\)/);
    assert.match(r.page, /Calculatrice collège/);
    assert.doesNotMatch(r.page, /Manuel de maths/);
    assert.equal(r.statut, 200);
    r = await anonyme('/?favoris=1');
    assert.match(r.lieu, /^\/compte\?suite=/);
    r = await noe(`/annonces/${calc}/favori`, form({ retour: '//ailleurs.fr' }));
    assert.equal(r.lieu, `/#a-${calc}`, 'pas de redirection vers un autre site');

    // messages
    r = await noe(`/annonces/${calc}/contacter`, form({ texte: 'Bonjour, toujours disponible ?' }));
    assert.match(r.lieu, /^\/messages\/\d+#fin$/);
    const conv = r.lieu.match(/\d+/)[0];
    assert.match((await ines('/')).page, /Messages, 1 non lu/);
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
    r = await noe('/alertes', form({ recherche: 'q=cahier', retour: '/' }));
    assert.equal(r.lieu, '/?q=cahier&info=alerte');
    await ines('/donner', form({ mode: 'don', titre: 'Lot de cahiers neufs', categorie: 'cahiers', niveau: 'Primaire',
      etat: 'Neuf', description: 'Dix cahiers.', ville: 'Nantes', remise: 'École' }));
    assert.match((await noe('/compte')).page, /1 nouvelle/);

    // vendu : sort de la recherche
    await ines(`/annonces/${calc}/statut`, form({ statut: 'terminee' }));
    assert.doesNotMatch((await anonyme('/')).page, /Calculatrice collège/);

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

    // supprimer son compte : mot de passe exigé, puis annonces et conversations effacées
    r = await ines('/compte/supprimer', form({ mdp: 'mauvais' }));
    assert.equal(r.statut, 400);
    assert.match(r.page, /Mot de passe incorrect/);
    assert.equal(await compter('annonces'), 3);
    r = await ines('/compte/supprimer', form({ mdp: 'motdepasse1' }));
    assert.equal(r.lieu, '/?info=compte-supprime');
    assert.equal(await compter('annonces'), 0);
    assert.equal(await compter('conversations'), 0);
  });
}
