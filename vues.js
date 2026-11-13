// Gabarits HTML, repris de la maquette « Seconde Classe » et de son design system (classes sc-*).
// `html` échappe tout ce qu'on lui passe, sauf ce qu'il a lui-même produit.
import qrcode from 'qrcode-generator';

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

// « À donner », « 12 € », « 12,50 € » ou « Prix à préciser » : une vente au montant invalide ne passe jamais pour un don.
export const prixTexte = (mode, montant) => {
  if (mode === 'don') return 'À donner';
  const valeur = Number(montant);
  if (!(valeur > 0 && Number.isFinite(valeur))) return 'Prix à préciser';
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(valeur) ? 0 : 2, maximumFractionDigits: 2,
  }).format(valeur);
};

export const prix = (mode, montant) => {
  const texte = prixTexte(mode, montant);
  if (mode === 'don') return etiquette(texte, 'don');
  if (texte === 'Prix à préciser') return html`<span class="legende sc-prix-absent">${texte}</span>`;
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

export const urlPhoto = (a, taille) => `/annonces/${a.id}/photo?v=${a.photo_v}${taille ? `&taille=${taille}` : ''}`;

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

export const page = ({ titre, moi, courant, contenu, apercu }) => {
  const nonLus = moi?.non_lus ?? 0;
  return html`<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titre ? titre + ' · Seconde Classe' : 'Seconde Classe'}</title>
<meta name="description" content="${apercu.description}">
<meta property="og:site_name" content="Seconde Classe">
<meta property="og:type" content="website">
<meta property="og:locale" content="fr_FR">
<meta property="og:title" content="${apercu.titre}">
<meta property="og:description" content="${apercu.description}">
<meta property="og:image" content="${apercu.image}">
<meta name="twitter:card" content="summary_large_image">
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
  if (p.etab) u.set('etab', p.etab);
  if (p.page > 1) u.set('page', p.page);
  return u.toString();
};

export const decrire = (p, nomEtab) => [
  p.etab === 'mes' ? 'Mes établissements' : nomEtab,
  p.q, CATEGORIES.find((c) => c.id === p.cat)?.nom, p.niveau,
  p.type === 'don' && 'À donner', p.type === 'vente' && 'En vente', ...p.etats,
  p.prixMax && `${p.prixMax} € maximum`, p.rayon !== 'tout' && `à ${p.rayon} km`,
].filter(Boolean).join(', ') || 'Toutes les nouvelles annonces';

export const chercher = ({ p, moi, annonces, total, info, nomEtab }) => {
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
      ${p.etab && html`<input type="hidden" name="etab" value="${p.etab}">`}
      <button class="${btn('principal')}" type="submit">Chercher</button>
    </form>

    <nav class="puces" aria-label="Catégories">
      ${[{ id: '', nom: 'Tout' }, ...CATEGORIES].map((c) =>
        html`<a class="corps puce" href="${lien({ cat: c.id })}"${actif(p.cat === c.id, 'true')}>${icone(c.id || 'tout', 20)}${c.nom}</a>`)}
    </nav>

    <div class="pile">
      <div class="entete-resultats">
        <h2 class="sous-titre">${p.favoris ? 'Favoris : ' : ''}${p.etab === 'mes' ? 'Mes établissements : ' : nomEtab ? nomEtab + ' : ' : ''}${total} annonce${total > 1 ? 's' : ''}</h2>
        ${moi?.nb_etablissements > 0 && html`<a class="${btn()}" href="${lien({ etab: p.etab === 'mes' ? '' : 'mes' })}"${actif(p.etab === 'mes', 'true')}>Mes établissements</a>`}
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
        ${moi && a.etab_nom && html`<p class="legende">Pour les familles ${article(a.etab_nom)}<a class="lien-texte" href="/etablissements/${a.uai}">${a.etab_nom}</a> (${a.etab_commune})</p>`}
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

export const donner = ({ f, erreurs, nbMes, photoPerdue, etablissements = [] }) => {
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
      ${champ({ label: 'Lieu de remise', name: 'remise', maxlength: 200, aide: 'Un lieu public, par exemple la sortie de l’école. Seuls les membres connectés le voient.', value: f.remise, erreur: erreurs.remise })}
      ${etablissements.length > 0
        ? selecteur({ label: 'Pour les familles de', name: 'uai', value: f.uai, erreur: erreurs.uai,
            options: [...etablissements.map((e) => [e.uai, `${e.nom} (${e.commune})`]), ['', 'Aucun établissement en particulier']] })
        : html`<div class="pile-serree">
            ${erreurSimple(erreurs.uai)}
            <p class="legende discret"><a class="lien-texte" href="/compte#etablissements">Ajoutez l’établissement de vos enfants</a> pour que ses familles trouvent vos annonces.</p>
          </div>`}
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

const etablissementsCompte = ({ etablissements, recherche = {}, trouves }) => html`<section class="pile-serree" id="etablissements">
  <h2 class="sous-titre">Mes établissements</h2>
  <p class="legende discret">L’école, le collège ou le lycée de vos enfants, trois au plus. Vous verrez les annonces que leurs familles leur destinent.</p>
  ${etablissements.length > 0 && html`<ul>
    ${etablissements.map((e) => html`<li class="ligne-alerte">
      <a class="corps lien" href="/etablissements/${e.uai}">${e.nom} (${e.commune})</a>
      <form method="post" action="/etablissements/${e.uai}/quitter"><button class="corps lien" type="submit" aria-label="Retirer ${e.nom}">Retirer</button></form>
    </li>`)}
  </ul>`}
  ${etablissements.length < 3 && html`<form class="pile-serree" method="get" action="/compte#etablissements" role="search" aria-label="Chercher un établissement">
    <div class="trio">
      ${champ({ label: 'Nom de l’établissement', name: 'etab_nom', id: 'c-etab-nom', placeholder: 'Jules Verne', maxlength: 80, value: recherche.nom })}
      ${champ({ label: 'Ville', name: 'etab_ville', id: 'c-etab-ville', aide: 'Facultatif, pour affiner.', maxlength: 80, value: recherche.ville })}
    </div>
    <div class="rangee"><button class="${btn()}" type="submit">Chercher l’établissement</button></div>
  </form>`}
  ${trouves === null && message('L’annuaire de l’Éducation nationale ne répond pas, ou vous avez fait beaucoup de recherches. Réessayez dans un instant.', 'erreur')}
  ${trouves?.length === 0 && html`<p class="corps">Aucun établissement ouvert ne correspond. Vérifiez l’orthographe, ou retirez la ville.</p>`}
  ${trouves?.length > 0 && html`<ul aria-label="Établissements trouvés">
    ${trouves.map((e) => html`<li class="ligne-alerte">
      <span class="corps">${e.nom} <span class="legende discret">${e.type} · ${e.commune}</span></span>
      <form method="post" action="/etablissements/${e.uai}/rejoindre">
        <input type="hidden" name="retour" value="/compte">
        <button class="corps lien" type="submit" aria-label="Ajouter ${e.nom}, ${e.commune}">Ajouter</button>
      </form>
    </li>`)}
  </ul>`}
</section>`;

export const compte = ({ v, erreurs, alertes, avis, info, etablissements, recherche, trouves }) => html`<div class="page page-etroite">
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
      ${etablissementsCompte({ etablissements, recherche, trouves })}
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

// ——— Établissements ———

// QR code en SVG, dessiné case par case, avec sa marge blanche de 4 cases pour qu'un téléphone le lise.
export const qr = (texte) => {
  const code = qrcode(0, 'M');
  code.addData(texte);
  code.make();
  const n = code.getModuleCount();
  let d = '';
  for (let l = 0; l < n; l++) for (let c = 0; c < n; c++) if (code.isDark(l, c)) d += `M${c} ${l}h1v1h-1z`;
  return html`<svg class="qr" viewBox="-4 -4 ${n + 8} ${n + 8}" role="img" aria-label="QR code menant à ${texte}">
    <rect class="qr-fond" x="-4" y="-4" width="${n + 8}" height="${n + 8}"></rect><path d="${d}"></path>
  </svg>`;
};

const familles = (n) => `${n} famille${n > 1 ? 's' : ''}`;

// L'article devant un nom d'établissement : « du Lycée Jules Verne », « de l’École Sainte-Anne », « de la Cité scolaire ».
export const article = (nom) => /^(lycée|lycee|collège|college|groupe|centre|institut|cours|pôle)(?=\s|$)/i.test(nom) ? 'du '
  : /^(cité|maison|section)(?=\s|$)/i.test(nom) ? 'de la '
  : /^[aeiouyhéèêàâîôû]/i.test(nom) ? 'de l’' : 'de ';

export const etablissement = ({ e, moi, annonces, adresse, info }) => {
  const lienPage = `${adresse}/etablissements/${e.uai}`;
  const invitation = `Je donne et revends les fournitures de nos enfants sur Seconde Classe. Rejoignez les familles ${article(e.nom)}${e.nom} : ${lienPage}`;
  return html`<div class="page">
    <a class="corps lien" href="/">${icone('retour', 20)}Retour aux annonces</a>
    ${info && message(...info)}
    <div class="pile-serree">
      <p class="legende discret">${e.type} · ${e.commune}</p>
      <h1 class="titre">${e.nom}</h1>
      <p class="corps">${familles(e.familles)} inscrite${e.familles > 1 ? 's' : ''} · ${e.en_cours} annonce${e.en_cours > 1 ? 's' : ''} en cours</p>
    </div>

    ${!moi ? html`<div class="panneau pile">
        <p class="corps">Les familles ${article(e.nom)}${e.nom} donnent et revendent leurs fournitures scolaires sur Seconde Classe. Créez un compte pour voir leurs annonces et proposer les vôtres.</p>
        <div class="rangee">
          <a class="${btn('principal')}" href="/compte?${new URLSearchParams({ inscription: '1', suite: `/etablissements/${e.uai}` })}">Créer un compte</a>
          <a class="${btn()}" href="/compte?${new URLSearchParams({ suite: `/etablissements/${e.uai}` })}">Se connecter</a>
        </div>
      </div>`
    : html`
      ${!e.membre && html`<form method="post" action="/etablissements/${e.uai}/rejoindre">
        <button class="${btn('principal')}" type="submit">Ajouter à mes établissements</button>
      </form>`}
      <section class="pile">
        <div class="entete-resultats">
          <h2 class="sous-titre">Leurs annonces</h2>
          ${e.en_cours > annonces.length && html`<a class="corps lien" href="/?etab=${e.uai}">Voir les ${e.en_cours} annonces</a>`}
        </div>
        ${annonces.length > 0
          ? html`<div class="grille">${annonces.map((a) => carte(a, moi, `/etablissements/${e.uai}`))}</div>`
          : html`<p class="corps">Pas encore d’annonce pour cet établissement. <a class="lien-texte" href="/donner">Déposez la première</a> : les familles ${article(e.nom)}${e.nom} la verront ici.</p>`}
      </section>
      <section class="panneau pile-serree">
        <h2 class="sous-titre">Inviter d’autres familles</h2>
        <p class="corps">Plus il y a de familles ${article(e.nom)}${e.nom}, plus il y a d’annonces. Partagez ce lien dans le groupe de la classe, ou affichez-le à l’école.</p>
        <label class="corps sc-champ-label" for="c-lien">Lien à partager</label>
        <input class="corps sc-champ-saisie" id="c-lien" type="url" readonly value="${lienPage}">
        <div class="rangee">
          <button class="${btn('principal')}" type="button" data-partager="${invitation}" hidden>Partager</button>
          <button class="${btn()}" type="button" data-copier="${lienPage}" hidden>Copier le lien</button>
          <a class="${btn()}" href="https://wa.me/?text=${encodeURIComponent(invitation)}" rel="noopener" target="_blank">WhatsApp</a>
          <a class="${btn()}" href="/etablissements/${e.uai}/affiche">Imprimer une affiche</a>
        </div>
      </section>`}
  </div>`;
};

export const affiche = ({ e, adresse }) => {
  const lienPage = `${adresse}/etablissements/${e.uai}`;
  return html`<div class="page page-etroite">
    <div class="rangee pas-imprime">
      <a class="corps lien" href="/etablissements/${e.uai}">${icone('retour', 20)}Retour à l’établissement</a>
      <button class="${btn('principal')}" type="button" data-imprimer hidden>Imprimer</button>
    </div>
    <p class="legende discret pas-imprime">Imprimez cette page (format A4) pour l’afficher à l’école, au panneau de l’APE ou la glisser dans le cahier de liaison.</p>
    <article class="affiche">
      <p class="marque">Seconde Classe</p>
      <h1 class="display">Une seconde rentrée</h1>
      <p class="sous-titre">Les familles ${article(e.nom)}${e.nom} (${e.commune}) donnent et revendent leurs fournitures scolaires.</p>
      ${qr(lienPage)}
      <p class="corps">Scannez ce code, ou ouvrez <strong>${lienPage}</strong></p>
      <ol class="corps affiche-etapes">
        <li>Créez votre compte et choisissez ${e.nom}.</li>
        <li>Déposez ce dont vos enfants n’ont plus besoin : à donner ou à petit prix.</li>
        <li>Trouvez près de chez vous ce qu’il leur faut pour la rentrée.</li>
      </ol>
    </article>
  </div>`;
};
