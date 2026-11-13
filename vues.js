// Gabarits HTML, repris de la maquette « Seconde Classe » et de son design system (classes sc-*).
// `html` échappe tout ce qu'on lui passe, sauf ce qu'il a lui-même produit.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
class Brut { constructor(s) { this.s = s; } toString() { return this.s; } }
const echap = (x) => x == null || x === false ? ''
  : x instanceof Brut ? x.s
  : Array.isArray(x) ? x.map(echap).join('')
  : String(x).replace(/[&<>"']/g, (c) => ESC[c]);
export const html = (bouts, ...vals) => new Brut(bouts.reduce((acc, b, i) => acc + echap(vals[i - 1]) + b));
const attributs = (o) => new Brut(Object.entries(o)
  .filter(([, v]) => v != null && v !== false && v !== '')
  .map(([k, v]) => v === true ? ` ${k}` : ` ${k}="${echap(v)}"`).join(''));
const actif = (oui, valeur = 'page') => oui ? new Brut(` aria-current="${valeur}"`) : '';
const coche = (oui) => oui ? new Brut(' checked') : '';

export const CATEGORIES = [
  { id: 'cahiers', nom: 'Cahiers et papeterie' },
  { id: 'livres', nom: 'Manuels et livres' },
  { id: 'calculatrices', nom: 'Calculatrices' },
  { id: 'cartables', nom: 'Cartables et trousses' },
  { id: 'geometrie', nom: 'Géométrie' },
  { id: 'arts', nom: 'Arts et musique' },
  { id: 'tenues', nom: 'Blouses et sport' },
];
export const NIVEAUX = ['Primaire', 'Collège', '6e', '5e', '4e', '3e', 'Lycée', 'Seconde', 'Première', 'Terminale'];
export const ETATS = ['Neuf', 'Très bon état', 'Bon état', 'État correct'];
export const MOTIFS = [['interdit', 'Objet interdit ou dangereux'], ['arnaque', 'Arnaque'], ['contenu', 'Contenu inapproprié'], ['autre', 'Autre']];
export const PAR_PAGE = 48;

const ICONES = {
  chercher: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4.5 4.5',
  donner: 'M4 11h16v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM3 7h18v4H3zM12 7v14M12 7S10.5 3 8 3a2 2 0 0 0 0 4zM12 7s1.5-4 4-4a2 2 0 0 1 0 4z',
  message: 'M4 5h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9l-5 4v-4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  compte: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c1-4 4-6 8-6s7 2 8 6',
  coeur: 'M12 20s-7.5-4.6-9-9.3C2 7.3 4.2 5 6.9 5c2 0 3.7 1.1 5.1 3 1.4-1.9 3.1-3 5.1-3 2.7 0 4.9 2.3 3.9 5.7C19.5 15.4 12 20 12 20z',
  retour: 'M15 6l-6 6 6 6',
  drapeau: 'M5 21V4h13l-2.5 4 2.5 4H5',
  photo: 'M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',
  tout: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  cahiers: 'M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM9 3v18M12 8h4M12 12h4',
  livres: 'M12 6.5C10.5 5 8 4 4 4v15c4 0 6.5 1 8 2.5 1.5-1.5 4-2.5 8-2.5V4c-4 0-6.5 1-8 2.5zM12 6.5v15',
  calculatrices: 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM8 5h8v4H8zM8.5 13h.01M12 13h.01M15.5 13h.01M8.5 17h.01M12 17h.01M15.5 17h.01',
  cartables: 'M5 9h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zM9 9V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v3M4 13h16M11 13v2h2v-2',
  geometrie: 'M12 3v3M12 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM10.8 9.6 6 21M13.2 9.6 18 21M7.7 16.5c2.8 1.2 5.8 1.2 8.6 0',
  arts: 'M12 3a9 9 0 1 0 0 18c1.2 0 2-.8 2-1.8 0-.5-.2-.9-.5-1.3-.3-.4-.5-.8-.5-1.2 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8zM7.5 11.5h.01M10 7.5h.01M14.5 7.5h.01M17 11h.01',
  tenues: 'M8 3 3 6l2 4 2-1v12h10V9l2 1 2-4-5-3c-.5 1.5-2 2.5-4 2.5S8.5 4.5 8 3z',
};
const icone = (nom, taille = 22) => html`<svg width="${taille}" height="${taille}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONES[nom]}"></path></svg>`;

// Dates relatives, à l'heure de Paris.
const jour = (d) => d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' }); // AAAA-MM-JJ
export const quand = (d, avecHeure = false) => {
  const n = Math.round((Date.parse(jour(new Date())) - Date.parse(jour(d))) / 864e5);
  const j = n <= 0 ? 'aujourd’hui' : n === 1 ? 'hier' : n < 7 ? `il y a ${n} jours`
    : 'le ' + d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' });
  if (!avecHeure) return j;
  return `${j[0].toUpperCase()}${j.slice(1)}, ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' })}`;
};

// ——— Composants du design system ———

const btn = (variante = 'secondaire') => `corps sc-bouton sc-bouton-${variante}`;

export const etiquette = (texte, ton = 'neutre') => html`<span class="etiquette sc-etiquette sc-etiquette-${ton}">${texte}</span>`;

export const prix = (mode, montant) => {
  if (mode === 'don') return etiquette('À donner', 'don');
  const valeur = Number(montant);
  // une vente au montant invalide ne doit jamais passer pour un don
  if (!(valeur > 0 && Number.isFinite(valeur))) return html`<span class="legende sc-prix-absent">Prix à préciser</span>`;
  const texte = new Intl.NumberFormat('fr-FR', {
    style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(valeur) ? 0 : 2, maximumFractionDigits: 2,
  }).format(valeur);
  return html`<span class="prix sc-prix">${texte}</span>`;
};

export const message = (texte, ton = 'confirmation') =>
  html`<p class="corps sc-message sc-message-${ton}" role="${ton === 'erreur' ? 'alert' : 'status'}">${texte}</p>`;

export const champ = ({ label, aide, erreur, multiligne, value, id, classe, ...reste }) => {
  id ??= 'c-' + reste.name;
  const note = erreur || aide;
  const a = attributs({
    ...reste, id, class: 'corps sc-champ-saisie',
    'aria-invalid': erreur ? 'true' : null, 'aria-describedby': note ? id + '-note' : null,
  });
  return html`<div class="sc-champ${classe ? ' ' + classe : ''}">
    <label class="corps sc-champ-label" for="${id}">${label}</label>
    ${multiligne ? html`<textarea${a}>${value}</textarea>` : html`<input${a} value="${value ?? ''}">`}
    ${note && html`<p id="${id}-note" class="legende ${erreur ? 'sc-champ-erreur' : 'sc-champ-aide'}">${note}</p>`}
  </div>`;
};

export const selecteur = ({ label, options, value, erreur, id, classe, ...reste }) => {
  id ??= 'c-' + reste.name;
  return html`<div class="sc-champ${classe ? ' ' + classe : ''}">
    <label class="corps sc-champ-label" for="${id}">${label}</label>
    <select${attributs({ ...reste, id, class: 'corps sc-champ-saisie', 'aria-invalid': erreur ? 'true' : null, 'aria-describedby': erreur ? id + '-note' : null })}>
      ${options.map(([v, t]) => html`<option value="${v}"${String(v) === String(value ?? '') ? new Brut(' selected') : ''}>${t}</option>`)}
    </select>
    ${erreur && html`<p id="${id}-note" class="legende sc-champ-erreur">${erreur}</p>`}
  </div>`;
};

const erreurSimple = (texte) => texte && html`<p class="legende sc-champ-erreur">${texte}</p>`;

const boutonFavori = (a, retour) => html`<form method="post" action="/annonces/${a.id}/favori">
  <input type="hidden" name="retour" value="${retour}">
  <button class="favori" type="submit" aria-pressed="${a.favori ? 'true' : 'false'}" aria-label="${(a.favori ? 'Retirer des favoris : ' : 'Ajouter aux favoris : ') + a.titre}">${icone('coeur')}</button>
</form>`;

const urlPhoto = (a, taille) => `/annonces/${a.id}/photo?v=${a.photo_v}${taille ? `&taille=${taille}` : ''}`;

export const carte = (a, moi, retour) => html`<div class="bloc-carte" id="a-${a.id}">
  <a class="sc-carte" href="/annonces/${a.id}">
    ${a.photo_v ? html`<img class="sc-carte-photo" src="${urlPhoto(a, 'mini')}" alt="" loading="lazy">` : html`<div class="sc-carte-photo sc-carte-vide"></div>`}
    <div class="sc-carte-corps">
      <h3 class="corps sc-carte-titre">${a.titre}</h3>
      ${prix(a.mode, a.prix)}
      <p class="legende sc-carte-details">${[a.ville, a.niveau, quand(a.cree_le)].join(' · ')}</p>
    </div>
  </a>
  ${!a.photo_v && html`<div class="dessin">${icone(a.categorie, 88)}</div>`}
  ${a.statut === 'reservee' && html`<div class="sur-photo">${etiquette('Réservé')}</div>`}
  ${a.vendeur_id !== moi?.id && boutonFavori(a, retour)}
</div>`;

// ——— Mise en page ———

export const page = ({ titre, moi, courant, contenu }) => {
  const nonLus = moi?.non_lus ?? 0;
  return html`<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titre ? titre + ' · Seconde Classe' : 'Seconde Classe'}</title>
<link rel="stylesheet" href="/static/ds/tokens.css">
<link rel="stylesheet" href="/static/ds/bundle.css">
<link rel="stylesheet" href="/static/app.css">
<script src="/static/app.js" defer></script>
</head>
<body>
<div class="app">
  <header class="sc-entete">
    <a class="marque sc-marque" href="/">Seconde Classe</a>
    <nav class="nav-principale" aria-label="Navigation principale">
      <a class="corps onglet" href="/"${actif(courant === 'chercher')}>${icone('chercher')}Chercher</a>
      <a class="corps onglet" href="/donner"${actif(courant === 'donner')}>${icone('donner')}Donner</a>
    </nav>
    <div class="nav-utile">
      <a class="corps utile" href="/messages"${actif(courant === 'messages')} aria-label="${nonLus ? `Messages, ${nonLus} non lu${nonLus > 1 ? 's' : ''}` : 'Messages'}">
        ${icone('message')}<span class="libelle">Messages</span>${nonLus > 0 && html`<span class="pastille" aria-hidden="true">${nonLus}</span>`}
      </a>
      <a class="corps utile" href="/compte"${actif(courant === 'compte')}>${icone('compte')}<span class="libelle">Compte</span></a>
    </div>
  </header>
  <main>${contenu}</main>
  <footer class="pied">
    <p class="marque">Seconde Classe</p>
    <p class="corps">Vos fournitures méritent une seconde rentrée.</p>
  </footer>
</div>
</body>
</html>`;
};

export const erreur = (titre, texte) => html`<div class="page page-mini">
  <h1 class="titre">${titre}</h1>
  <p class="corps">${texte}</p>
  <a class="corps lien" href="/">Retour aux annonces</a>
</div>`;

// ——— Chercher ———

// Paramètres d'URL d'une recherche, sans les valeurs par défaut.
export const versRecherche = (p) => {
  const u = new URLSearchParams();
  if (p.q) u.set('q', p.q);
  if (p.rayon !== 'tout') u.set('rayon', p.rayon);
  if (p.cat) u.set('cat', p.cat);
  if (p.type !== 'tout') u.set('type', p.type);
  if (p.niveau) u.set('niveau', p.niveau);
  for (const e of p.etats) u.append('etat', e);
  if (p.prixMax) u.set('prix_max', p.prixMax);
  if (p.tri !== 'recent') u.set('tri', p.tri);
  if (p.favoris) u.set('favoris', '1');
  if (p.page > 1) u.set('page', p.page);
  return u.toString();
};

export const decrire = (p) => [
  p.q, CATEGORIES.find((c) => c.id === p.cat)?.nom, p.niveau,
  p.type === 'don' && 'À donner', p.type === 'vente' && 'En vente', ...p.etats,
  p.prixMax && `${p.prixMax} € maximum`, p.rayon !== 'tout' && `à ${p.rayon} km`,
].filter(Boolean).join(', ') || 'Toutes les nouvelles annonces';

export const chercher = ({ p, moi, annonces, total, info }) => {
  const lien = (changements) => { const qs = versRecherche({ ...p, page: 1, ...changements }); return qs ? '/?' + qs : '/'; };
  const retour = lien({ page: p.page });
  const situe = moi?.lat != null;
  const nbFiltres = (p.type !== 'tout') + Boolean(p.niveau) + p.etats.length + Boolean(p.prixMax);
  const pages = Math.ceil(total / PAR_PAGE);
  return html`<section class="accueil"><div>
    <h1 class="display">Une seconde rentrée</h1>
    <p class="corps">Cherchez parmi les fournitures que les familles donnent ou revendent près de chez vous.</p>
  </div></section>
  <div class="page recherche">
    <form class="barre-recherche" id="recherche" action="/" method="get" role="search">
      ${champ({ label: 'Que cherchez-vous ?', name: 'q', type: 'search', placeholder: 'Calculatrice, manuel de 5e…', maxlength: 100, value: p.q, classe: 'barre-q' })}
      ${situe && selecteur({ label: `Autour de ${moi.ville}`, name: 'rayon', value: p.rayon, classe: 'barre-rayon',
        options: [['5', 'À 5 km'], ['10', 'À 10 km'], ['25', 'À 25 km'], ['tout', 'Partout']] })}
      ${p.cat && html`<input type="hidden" name="cat" value="${p.cat}">`}
      ${p.favoris && html`<input type="hidden" name="favoris" value="1">`}
      <button class="${btn('principal')}" type="submit">Chercher</button>
    </form>

    <nav class="puces" aria-label="Catégories">
      ${[{ id: '', nom: 'Tout' }, ...CATEGORIES].map((c) =>
        html`<a class="corps puce" href="${lien({ cat: c.id })}"${actif(p.cat === c.id, 'true')}>${icone(c.id || 'tout', 20)}${c.nom}</a>`)}
    </nav>

    <div class="pile">
      <div class="entete-resultats">
        <h2 class="sous-titre">${p.favoris ? 'Favoris : ' : ''}${total} annonce${total > 1 ? 's' : ''}</h2>
        <a class="${btn()}" href="${lien({ favoris: !p.favoris })}"${actif(p.favoris, 'true')}>${moi ? `Mes favoris (${moi.nb_favoris})` : 'Mes favoris'}</a>
        <form method="post" action="/alertes">
          <input type="hidden" name="recherche" value="${versRecherche({ ...p, page: 1, tri: 'recent', favoris: false })}">
          <input type="hidden" name="retour" value="${retour}">
          <button class="${btn()}" type="submit">Créer une alerte</button>
        </form>
        ${selecteur({ label: 'Trier par', name: 'tri', value: p.tri, form: 'recherche',
          options: [['recent', 'Les plus récentes'], ['prix', 'Prix croissant'], ...(situe ? [['proche', 'Les plus proches']] : [])] })}
      </div>
      ${info && message(...info)}
      <div class="colonnes">
        <details class="filtres" open>
          <summary class="${btn()}">Filtres${nbFiltres ? ` (${nbFiltres})` : ''}</summary>
          <div class="panneau pile">
            <fieldset>
              <legend class="corps gras">Type d’annonce</legend>
              ${[['tout', 'Toutes'], ['don', 'À donner'], ['vente', 'En vente']].map(([id, nom]) =>
                html`<label class="corps coche"><input type="radio" name="type" value="${id}" form="recherche"${coche(p.type === id)}>${nom}</label>`)}
            </fieldset>
            ${selecteur({ label: 'Niveau', name: 'niveau', value: p.niveau, form: 'recherche', options: [['', 'Tous les niveaux'], ...NIVEAUX.map((n) => [n, n])] })}
            <fieldset>
              <legend class="corps gras">État</legend>
              ${ETATS.map((e) => html`<label class="corps coche"><input type="checkbox" name="etat" value="${e}" form="recherche"${coche(p.etats.includes(e))}>${e}</label>`)}
            </fieldset>
            ${champ({ label: 'Prix maximum', name: 'prix_max', type: 'number', min: 0, step: 'any', form: 'recherche', aide: 'En euros. Les dons restent affichés.', value: p.prixMax })}
            <div class="rangee">
              <button class="${btn()}" type="submit" form="recherche">Appliquer</button>
              <a class="corps lien" href="/">Effacer les filtres</a>
            </div>
          </div>
        </details>

        <section class="principal pile" aria-label="Annonces">
          ${annonces.length > 0
            ? html`<div class="grille">${annonces.map((a) => carte(a, moi, retour))}</div>`
            : html`<div class="vide sc-carte-vide">
                <h3 class="sous-titre">Aucune annonce pour cette recherche</h3>
                <p class="corps">Élargissez vos filtres, ou créez une alerte : les nouveaux objets apparaîtront dans votre compte.</p>
                <a class="corps lien" href="/">Effacer les filtres</a>
              </div>`}
          ${pages > 1 && html`<nav class="rangee" aria-label="Pages">
            ${p.page > 1 && html`<a class="${btn()}" href="${lien({ page: p.page - 1 })}">Page précédente</a>`}
            <span class="legende discret">Page ${p.page} sur ${pages}</span>
            ${p.page < pages && html`<a class="${btn()}" href="${lien({ page: p.page + 1 })}">Page suivante</a>`}
          </nav>`}
        </section>
      </div>
    </div>
  </div>`;
};

// ——— Page d'une annonce ———

export const annonce = ({ a, moi, similaires, info }) => {
  const mien = moi?.id === a.vendeur_id;
  const terminee = a.statut === 'terminee';
  const note = a.vendeur_avis ? `${Number(a.vendeur_note).toLocaleString('fr-FR')} sur 5 · ${a.vendeur_avis} avis` : 'Pas encore d’avis';
  const contact = a.conv_id
    ? html`<a class="${btn('principal')}" href="/messages/${a.conv_id}">Voir la conversation avec ${a.vendeur_prenom}</a>`
    : !moi
      ? html`<a class="${btn('principal')}" href="/compte?suite=${encodeURIComponent('/annonces/' + a.id)}">Contacter ${a.vendeur_prenom}</a>`
      : html`<details class="pile-serree">
          <summary class="${btn('principal')}">Contacter ${a.vendeur_prenom}</summary>
          <form class="pile-serree" method="post" action="/annonces/${a.id}/contacter">
            ${champ({ label: 'Votre message', name: 'texte', multiligne: true, rows: 3, maxlength: 2000, value: 'Bonjour, cet objet est-il toujours disponible ?' })}
            <button class="${btn('principal')}" type="submit">Envoyer</button>
          </form>
        </details>`;
  return html`<div class="page">
    <a class="corps lien" href="/">${icone('retour', 20)}Retour aux annonces</a>
    ${info && message(...info)}
    <div class="colonnes">
      <div class="principal visuel">
        ${a.photo_v ? html`<img src="${urlPhoto(a)}" alt="${a.titre}">` : html`<div class="sc-carte-vide visuel-vide">${icone(a.categorie, 160)}</div>`}
      </div>
      <div class="lateral pile fiche">
        <div class="rangee">
          ${etiquette(a.niveau)}${etiquette(a.etat)}
          ${a.statut === 'reservee' && etiquette('Réservé')}
          ${terminee && etiquette(a.mode === 'don' ? 'Donné' : 'Vendu')}
        </div>
        <h1 class="sous-titre">${a.titre}</h1>
        ${prix(a.mode, a.prix)}
        <p class="legende discret">${[a.ville, a.km != null && (Number(a.km) < 1 ? 'à moins d’1 km' : `à ${a.km} km`), quand(a.cree_le)].filter(Boolean).join(' · ')}</p>
        <div class="pile-serree actions">
          ${mien ? html`<a class="${btn('principal')}" href="/donner?modifier=${a.id}">Modifier l’annonce</a>`
            : !terminee && html`${contact}
              <form method="post" action="/annonces/${a.id}/favori">
                <input type="hidden" name="retour" value="/annonces/${a.id}">
                <button class="${btn()}" type="submit" aria-pressed="${a.favori ? 'true' : 'false'}">${a.favori ? 'Retirer des favoris' : 'Ajouter aux favoris'}</button>
              </form>`}
        </div>
      </div>
    </div>

    <div class="colonnes">
      <div class="principal pile">
        <h2 class="sous-titre">Description</h2>
        <p class="corps texte-libre">${a.description}</p>
        <h2 class="sous-titre">Remise</h2>
        ${moi ? html`<p class="corps texte-libre">${a.remise}</p>`
          : html`<p class="corps"><a class="lien-texte" href="/compte?suite=${encodeURIComponent('/annonces/' + a.id)}">Connectez-vous</a> pour voir le lieu de remise.</p>`}
      </div>
      <aside class="lateral pile">
        <div class="panneau pile-serree">
          <h2 class="corps gras">${a.vendeur_prenom}</h2>
          <p class="legende discret">${note} · membre depuis ${a.vendeur_depuis}</p>
        </div>
        <div class="panneau pile-serree">
          <h2 class="corps gras">Pour une remise en toute sécurité</h2>
          <ul class="legende discret pile-serree">
            <li>Retrouvez-vous dans un lieu public, comme la sortie de l’école.</li>
            <li>Ne donnez ni votre adresse ni votre numéro de téléphone.</li>
            <li>Ne payez jamais à l’avance.</li>
          </ul>
        </div>
        ${!mien && html`<details class="pile">
          <summary class="corps lien">${icone('drapeau', 20)}Signaler cette annonce</summary>
          <form class="pile" method="post" action="/annonces/${a.id}/signaler">
            ${selecteur({ label: 'Motif', name: 'motif', options: MOTIFS })}
            <button class="${btn()}" type="submit">Envoyer le signalement</button>
          </form>
        </details>`}
      </aside>
    </div>

    ${similaires.length > 0 && html`<section class="pile">
      <h2 class="sous-titre">Dans la même catégorie</h2>
      <div class="grille">${similaires.map((s) => carte(s, moi, `/annonces/${a.id}`))}</div>
    </section>`}
  </div>`;
};

// ——— Donner ———

const ongletsDonner = (actuel, nbMes, edition) => html`<nav class="onglets" aria-label="Donner">
  <a class="corps onglet" href="/donner"${actif(actuel === 'deposer')}>${edition ? 'Modifier l’annonce' : 'Déposer une annonce'}</a>
  <a class="corps onglet" href="/donner/mes"${actif(actuel === 'mes')}>Mes annonces (${nbMes})</a>
</nav>`;

export const donner = ({ f, erreurs, nbMes, photoPerdue }) => {
  const choix = (mode, texte) => html`<label class="sc-choix-option"><input type="radio" name="mode" value="${mode}"${coche(f.mode === mode)}><span class="corps">${texte}</span></label>`;
  return html`<div class="page page-etroite">
    <h1 class="titre">Donner ou revendre</h1>
    ${ongletsDonner('deposer', nbMes, f.id)}
    ${Object.keys(erreurs).length > 0 && message(erreurs.general ?? 'Votre annonce n’est pas encore en ligne. Corrigez les champs signalés.', 'erreur')}
    <form class="pile-large formulaire" method="post" action="/donner" enctype="multipart/form-data">
      ${f.id && html`<input type="hidden" name="id" value="${f.id}">`}
      <div class="pile-serree">
        <fieldset class="sc-choix">
          <legend class="corps">Que voulez-vous faire de cet objet ?</legend>
          ${choix('don', 'Donner')}${choix('vente', 'Revendre')}
        </fieldset>
        ${erreurSimple(erreurs.mode)}
      </div>
      ${champ({ label: 'Prix', name: 'prix', type: 'number', min: 0, step: 'any', aide: 'En euros.', value: f.prix, erreur: erreurs.prix, classe: 'champ-prix' })}
      ${champ({ label: 'Titre', name: 'titre', placeholder: 'Lot de 12 cahiers grands carreaux', maxlength: 70, value: f.titre, erreur: erreurs.titre })}
      <div class="trio">
        ${selecteur({ label: 'Catégorie', name: 'categorie', value: f.categorie, erreur: erreurs.categorie, options: [['', 'Choisir'], ...CATEGORIES.map((c) => [c.id, c.nom])] })}
        ${selecteur({ label: 'Niveau', name: 'niveau', value: f.niveau, erreur: erreurs.niveau, options: [['', 'Choisir'], ...NIVEAUX.map((n) => [n, n])] })}
        ${selecteur({ label: 'État', name: 'etat', value: f.etat, erreur: erreurs.etat, options: [['', 'Choisir'], ...ETATS.map((e) => [e, e])] })}
      </div>
      ${champ({ label: 'Description', name: 'description', multiligne: true, rows: 5, maxlength: 2000, aide: 'État, quantité, ce qui est inclus.', value: f.description, erreur: erreurs.description })}
      <div class="pile-serree">
        <span class="corps gras">Photo</span>
        <label class="corps sc-bouton sc-bouton-secondaire photo-bouton">
          ${icone('photo', 20)}${f.photo_v ? 'Changer la photo' : 'Ajouter une photo'}
          <input type="file" name="photo" accept="image/jpeg,image/png,image/webp">
        </label>
        ${erreurSimple(erreurs.photo)}
        <p class="legende discret" data-photo-aide>${photoPerdue ? 'Choisissez à nouveau votre photo : elle n’a pas été gardée.' : 'Facultatif, mais une photo rassure. Sans photo, l’annonce affiche une page de cahier.'}</p>
      </div>
      ${champ({ label: 'Ville', name: 'ville', autocomplete: 'address-level2', maxlength: 80, value: f.ville, erreur: erreurs.ville })}
      ${champ({ label: 'Lieu de remise', name: 'remise', maxlength: 200, aide: 'Un lieu public, par exemple la sortie de l’école.', value: f.remise, erreur: erreurs.remise })}
      <div class="rangee">
        <button class="${btn('principal')}" type="submit">${f.id ? 'Enregistrer' : 'Publier l’annonce'}</button>
        ${f.id && html`<a class="${btn()}" href="/donner/mes">Annuler</a>`}
      </div>
    </form>
  </div>`;
};

const boutonStatut = (id, statut, texte) => html`<form method="post" action="/annonces/${id}/statut">
  <input type="hidden" name="statut" value="${statut}"><button class="${btn()}" type="submit">${texte}</button>
</form>`;

export const mesAnnonces = ({ annonces, supprimer, info }) => html`<div class="page page-etroite">
  <h1 class="titre">Donner ou revendre</h1>
  ${ongletsDonner('mes', annonces.length)}
  ${info && message(...info)}
  ${annonces.length === 0 && html`<p class="corps">Vous n’avez pas encore d’annonce. <a class="lien-texte" href="/donner">Déposer une annonce</a></p>`}
  <ul class="pile">
    ${annonces.map((a) => {
      const don = a.mode === 'don';
      const terminee = a.statut === 'terminee';
      const reservee = a.statut === 'reservee';
      return html`<li class="panneau pile">
        <div class="rangee">
          <a class="corps lien titre-annonce" href="/annonces/${a.id}">${a.titre}</a>
          ${prix(a.mode, a.prix)}
          ${etiquette(terminee ? (don ? 'Donné' : 'Vendu') : reservee ? 'Réservé' : 'En ligne')}
        </div>
        ${supprimer === a.id
          ? html`<div class="rangee">
              <p class="corps">Supprimer cette annonce ? Vous ne pourrez pas la récupérer.</p>
              <form method="post" action="/annonces/${a.id}/supprimer"><button class="${btn('danger')}" type="submit">Supprimer l’annonce</button></form>
              <a class="${btn()}" href="/donner/mes">Annuler</a>
            </div>`
          : html`<div class="rangee">
              <a class="${btn()}" href="/donner?modifier=${a.id}">Modifier</a>
              ${!terminee && boutonStatut(a.id, reservee ? 'active' : 'reservee', reservee ? 'Retirer la réservation' : 'Réserver')}
              ${boutonStatut(a.id, terminee ? 'active' : 'terminee', terminee ? 'Remettre en ligne' : don ? 'Marquer comme donné' : 'Marquer comme vendu')}
              <a class="${btn()}" href="/donner/mes?supprimer=${a.id}">Supprimer</a>
            </div>`}
      </li>`;
    })}
  </ul>
</div>`;

// ——— Messages ———

export const messages = ({ conversations, conv, msgs, moi, info, erreurMessage, peutNoter, monAvis }) => html`<div class="page">
  <h1 class="titre">Messages</h1>
  ${info && message(...info)}
  <div class="messagerie">
    <nav class="liste-conv" aria-label="Conversations">
      ${conversations.map((c) => html`<a class="conv" href="/messages/${c.id}"${actif(conv?.id === c.id, 'true')}>
        <span class="corps gras rangee">${c.avec}${c.non_lu && html`<span class="etiquette non-lu">Non lu</span>`}</span>
        <span class="legende discret">${c.titre ?? 'Annonce supprimée'}</span>
      </a>`)}
    </nav>
    <section class="fil" aria-label="Conversation">
      ${!conv ? html`<p class="corps">Vos échanges apparaîtront ici dès que vous contacterez quelqu’un.</p>` : html`
        <div class="entete-conv">
          <div>
            <h2 class="sous-titre">${conv.avec}</h2>
            ${conv.titre != null ? html`<a class="corps lien" href="/annonces/${conv.annonce_id}">${conv.titre}</a>` : html`<p class="legende discret">Annonce supprimée</p>`}
          </div>
          ${conv.titre != null && prix(conv.mode, conv.prix)}
        </div>
        ${peutNoter && html`<details class="pile">
          <summary class="${btn()}">${monAvis ? 'Modifier mon avis' : 'Laisser un avis'}</summary>
          <form class="pile" method="post" action="/messages/${conv.id}/avis">
            ${selecteur({ label: 'Note', name: 'note', value: monAvis?.note ?? 5, options: [5, 4, 3, 2, 1].map((n) => [n, `${n} sur 5`]) })}
            ${champ({ label: 'Votre avis', name: 'texte', id: 'c-avis', multiligne: true, rows: 2, maxlength: 500, value: monAvis?.texte })}
            <button class="${btn()}" type="submit">Publier l’avis</button>
          </form>
        </details>`}
        <ol class="pile-serree">
          ${msgs.map((m) => html`<li class="msg${m.auteur_id === moi.id ? ' msg-moi' : ''}">
            <p class="corps bulle">${m.texte}</p>
            <p class="legende discret">${quand(m.cree_le, true)}</p>
          </li>`)}
        </ol>
        <form class="pile-serree" id="fin" method="post" action="/messages/${conv.id}">
          ${champ({ label: 'Votre message', name: 'texte', id: 'c-message', multiligne: true, rows: 2, maxlength: 2000, erreur: erreurMessage })}
          <div class="a-droite"><button class="${btn('principal')}" type="submit">Envoyer</button></div>
        </form>`}
    </section>
  </div>
</div>`;

// ——— Compte ———

export const connexion = ({ inscription, v = {}, erreurs = {}, suite }) => html`<div class="page page-mini">
  <h1 class="titre">${inscription ? 'Créer un compte' : 'Se connecter'}</h1>
  ${suite !== '/' && html`<p class="corps">Connectez-vous pour continuer.</p>`}
  ${erreurs.general && message(erreurs.general, 'erreur')}
  <form class="panneau pile" method="post" action="${inscription ? '/compte/inscription' : '/compte/connexion'}">
    <input type="hidden" name="suite" value="${suite}">
    ${inscription && champ({ label: 'Prénom', name: 'prenom', autocomplete: 'given-name', maxlength: 40, aide: 'Seul votre prénom est montré aux autres.', value: v.prenom, erreur: erreurs.prenom })}
    ${champ({ label: 'Adresse e-mail', name: 'email', type: 'email', autocomplete: 'email', maxlength: 200, value: v.email, erreur: erreurs.email })}
    ${champ({ label: 'Mot de passe', name: 'mdp', type: 'password', autocomplete: inscription ? 'new-password' : 'current-password', aide: inscription && 'Au moins 8 caractères.', erreur: erreurs.mdp })}
    ${inscription && html`<div class="pile-serree">
      <label class="corps coche"><input type="checkbox" name="majeur" value="oui"${coche(v.majeur)}>J’ai 18 ans ou plus</label>
      ${erreurSimple(erreurs.majeur)}
    </div>`}
    <button class="${btn('principal')}" type="submit">${inscription ? 'Créer mon compte' : 'Se connecter'}</button>
    <a class="corps lien" href="/compte?${new URLSearchParams({ ...(inscription ? {} : { inscription: '1' }), suite })}">${inscription ? 'J’ai déjà un compte' : 'Créer un compte'}</a>
  </form>
</div>`;

export const compte = ({ v, erreurs, alertes, avis, info }) => html`<div class="page page-etroite">
  <h1 class="titre">Mon compte</h1>
  ${info && message(...info)}
  <div class="colonnes">
    <form class="lateral pile" method="post" action="/compte/profil">
      <h2 class="sous-titre">Profil</h2>
      ${champ({ label: 'Prénom', name: 'prenom', autocomplete: 'given-name', maxlength: 40, value: v.prenom, erreur: erreurs.prenom })}
      ${champ({ label: 'Ville', name: 'ville', autocomplete: 'address-level2', maxlength: 80, aide: 'Pour chercher les annonces autour de chez vous.', value: v.ville, erreur: erreurs.ville })}
      <div class="rangee">
        <button class="${btn('principal')}" type="submit">Enregistrer</button>
        <button class="${btn()}" type="submit" formaction="/compte/deconnexion">Se déconnecter</button>
      </div>
    </form>

    <div class="lateral pile-large">
      <section class="pile-serree">
        <h2 class="sous-titre">Mes alertes</h2>
        ${alertes.length === 0 && html`<p class="corps">Aucune alerte pour l’instant. Créez-en une depuis <a class="lien-texte" href="/">Chercher</a>.</p>`}
        <ul>
          ${alertes.map((al) => html`<li class="ligne-alerte">
            <a class="corps lien" href="/alertes/${al.id}">${al.texte}</a>
            ${al.nouvelles > 0 && etiquette(`${al.nouvelles} nouvelle${al.nouvelles > 1 ? 's' : ''}`)}
            <form method="post" action="/alertes/${al.id}/supprimer"><button class="corps lien" type="submit" aria-label="Retirer l’alerte : ${al.texte}">Retirer</button></form>
          </li>`)}
        </ul>
      </section>
      <section class="pile-serree">
        <h2 class="sous-titre">Avis reçus</h2>
        ${avis.length === 0 ? html`<p class="corps">Pas encore d’avis.</p>` : html`<ul class="pile-serree">
          ${avis.map((r) => html`<li class="ligne">
            ${r.texte && html`<p class="corps texte-libre">${r.texte}</p>`}
            <p class="legende discret">${r.auteur} · ${r.note} sur 5</p>
          </li>`)}
        </ul>`}
      </section>
      <details class="pile-serree"${erreurs.mdpSuppression ? new Brut(' open') : ''}>
        <summary class="corps lien">Supprimer mon compte</summary>
        <form class="pile-serree" method="post" action="/compte/supprimer">
          <p class="corps">Vos annonces, messages et avis seront effacés. Vous ne pourrez pas les récupérer.</p>
          ${champ({ label: 'Votre mot de passe', name: 'mdp', id: 'c-mdp-suppression', type: 'password', autocomplete: 'current-password', erreur: erreurs.mdpSuppression })}
          <div class="rangee"><button class="${btn('danger')}" type="submit">Supprimer mon compte</button></div>
        </form>
      </details>
    </div>
  </div>
</div>`;
