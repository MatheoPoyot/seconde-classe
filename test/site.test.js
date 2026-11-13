// npm test, avec TEST_DATABASE_URL vers une base jetable dont le nom finit par _test (elle est vidée).
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import pg from 'pg';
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
  await c.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  await c.end();
  process.env.DATABASE_URL = url;
  const { app, db } = await import('../server.js');
  const serveur = app.listen(0, '127.0.0.1');
  await new Promise((ok) => serveur.once('listening', ok));
  after(() => { serveur.close(); return db.end(); });

  const visiteur = () => {
    let cookie = '';
    return async (chemin, corps, entetes = {}) => {
      const r = await fetch(`http://127.0.0.1:${serveur.address().port}${chemin}`, {
        method: corps ? 'POST' : 'GET', body: corps, headers: { cookie, ...entetes }, redirect: 'manual',
      });
      cookie = r.headers.get('set-cookie')?.split(';')[0] ?? cookie;
      return { statut: r.status, lieu: r.headers.get('location'), type: r.headers.get('content-type'), page: await r.text() };
    };
  };
  const form = (o) => new URLSearchParams(o);
  const compter = async (table) => (await db.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

  test('parcours complet', async () => {
    const ines = visiteur(), noe = visiteur(), lou = visiteur(), anonyme = visiteur();
    let r = await anonyme('/');
    assert.equal(r.statut, 200);
    assert.match(r.page, /Une seconde rentrée/);
    assert.match(r.page, /0 annonce</);

    // comptes
    r = await ines('/compte/inscription', form({ prenom: 'Inès', email: 'ines@exemple.fr', mdp: 'motdepasse1', suite: '/' }));
    assert.equal(r.lieu, '/compte?info=bienvenue');
    r = await ines('/compte/profil', form({ prenom: 'Inès', ville: 'Nantes' }));
    assert.equal(r.lieu, '/compte?info=profil');
    r = await anonyme('/compte/inscription', form({ prenom: 'Bis', email: 'INES@exemple.fr', mdp: 'motdepasse1' }));
    assert.equal(r.statut, 400);
    assert.match(r.page, /Un compte existe déjà/);
    await noe('/compte/inscription', form({ prenom: 'Noé', email: 'noe@exemple.fr', mdp: 'motdepasse2' }));
    await lou('/compte/inscription', form({ prenom: 'Lou', email: 'lou@exemple.fr', mdp: 'motdepasse3' }));

    // déposer : refusé puis accepté
    r = await anonyme('/donner');
    assert.equal(r.lieu, '/compte?suite=%2Fdonner');
    r = await ines('/donner', form({ titre: 'abc' }));
    assert.equal(r.statut, 400);
    assert.match(r.page, /Choisissez de donner ou de revendre/);
    assert.match(r.page, /au moins 5 caractères/);
    const vente = new FormData();
    for (const [k, v] of Object.entries({ mode: 'vente', prix: '12', titre: 'Calculatrice collège', categorie: 'calculatrices', niveau: 'Collège',
      etat: 'Très bon état', description: 'Avec <b>couvercle</b>.', ville: 'Nantes', remise: 'Sortie du collège' })) vente.append(k, v);
    vente.append('photo', new Blob([PNG], { type: 'image/png' }), 'photo.png');
    r = await ines('/donner', vente);
    assert.equal(r.lieu, '/donner/mes?info=publiee');
    r = await ines('/donner', form({ mode: 'don', prix: '99', titre: 'Manuel de maths de 5e', categorie: 'livres', niveau: '5e',
      etat: 'Bon état', description: 'Toutes les pages.', ville: 'Nantes', remise: 'Sortie du collège' }));
    assert.equal(r.lieu, '/donner/mes?info=publiee');
    const ids = Object.fromEntries((await db.query('SELECT titre, id, prix FROM annonces')).rows.map((a) => [a.titre, a]));
    const calc = ids['Calculatrice collège'].id, manuel = ids['Manuel de maths de 5e'].id;
    assert.equal(ids['Manuel de maths de 5e'].prix, null, 'un don n’a jamais de prix');

    // la photo
    r = await anonyme(`/annonces/${calc}/photo`);
    assert.equal(r.statut, 200);
    assert.equal(r.type, 'image/png');
    assert.equal((await anonyme(`/annonces/${manuel}/photo`)).statut, 404);
    const faux = new FormData();
    faux.append('photo', new Blob(['<svg onload=alert(1)>'], { type: 'image/png' }), 'x.png');
    r = await ines('/donner', faux);
    assert.match(r.page, /JPEG, PNG ou WebP/);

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

    // favoris
    r = await noe(`/annonces/${calc}/favori`, form({ retour: '/?q=calc' }));
    assert.equal(r.lieu, `/?q=calc#a-${calc}`);
    await ines(`/annonces/${calc}/favori`, form({ retour: '/' }));
    assert.equal(await compter('favoris'), 1, 'on ne met pas sa propre annonce en favori');
    r = await noe('/?favoris=1');
    assert.match(r.page, /Mes favoris \(1\)/);
    assert.match(r.page, /Calculatrice collège/);
    assert.doesNotMatch(r.page, /Manuel de maths/);
    r = await anonyme('/?favoris=1');
    assert.match(r.lieu, /^\/compte\?suite=/);
    r = await noe(`/annonces/${calc}/favori`, form({ retour: '//ailleurs.fr' }));
    assert.equal(r.lieu, `/#a-${calc}`, 'pas de redirection vers un autre site');

    // messages
    r = await noe(`/annonces/${calc}/contacter`, form({ texte: 'Bonjour, toujours disponible ?' }));
    assert.match(r.lieu, /^\/messages\/\d+#fin$/);
    const conv = r.lieu.match(/\d+/)[0];
    assert.match((await ines('/')).page, /Messages, 1 non lu/);
    assert.match((await ines(`/messages/${conv}`)).page, /toujours disponible/);
    assert.doesNotMatch((await ines('/')).page, /non lu/);
    assert.equal((await lou(`/messages/${conv}`)).statut, 404);
    assert.equal((await lou(`/messages/${conv}`, form({ texte: 'intrus' }))).statut, 404);
    assert.match((await noe(`/annonces/${calc}`)).page, /Voir la conversation avec Inès/);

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

    // sécurité
    r = await ines(`/annonces/${manuel}/supprimer`, form({}), { 'sec-fetch-site': 'cross-site' });
    assert.equal(r.statut, 403);
    r = await anonyme('/compte/connexion', form({ email: 'ines@exemple.fr', mdp: 'mauvais' }));
    assert.equal(r.statut, 401);
    r = await anonyme('/compte/connexion', form({ email: 'INES@exemple.fr', mdp: 'motdepasse1', suite: '//ailleurs.fr' }));
    assert.equal(r.lieu, '/');
    assert.equal((await anonyme('/annonces/abc')).statut, 404);

    // supprimer son compte efface ses annonces et ses conversations
    await ines('/compte/supprimer', form({}));
    assert.equal(await compter('annonces'), 0);
    assert.equal(await compter('conversations'), 0);
  });
}
