// Données et fonctions partagées par le serveur (server.js) et le front React (front/).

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
export const MOTIFS_MEMBRE = [['arnaque', 'Tentative d’arnaque'], ['harcelement', 'Harcèlement, insultes ou menaces'], ['contenu', 'Contenu inapproprié'], ['autre', 'Autre']];
// Le motif d'une décision de modération, montré à la personne concernée.
export const MOTIFS_DECISION = [
  ['interdit', 'Objet interdit ou dangereux'], ['arnaque', 'Arnaque ou tentative d’arnaque'], ['contenu', 'Contenu inapproprié'],
  ['harcelement', 'Harcèlement, insultes ou menaces'], ['conditions', 'Autre manquement aux conditions d’utilisation'],
];
const LIBELLES = new Map([...MOTIFS, ...MOTIFS_MEMBRE, ...MOTIFS_DECISION]);
export const libelleMotif = (id) => LIBELLES.get(id) ?? id;
export const PAR_PAGE = 48;

// Ce qu'un message contient de risqué : la messagerie affiche alors un avertissement.
const RISQUES = [
  [/(?:\+33|0033|\b0)\s*[1-9](?:[\s.-]?\d{2}){4}\b/, 'un numéro de téléphone'],
  [/[^\s@]+@[^\s@]+\.[a-z]{2,}/i, 'une adresse e-mail'],
  [/\b(?:paypal|lydia|wero|paylib|revolut|iban|virement|western\s*union|mandat\s*cash|transcash|neosurf|pcs)\b/i, 'un moyen de paiement'],
  [/\bhttps?:\/\/|\bwww\./i, 'un lien'],
];
export const risques = (texte) => RISQUES.filter(([re]) => re.test(texte)).map(([, nom]) => nom);

// « À donner », « 12 € », « 12,50 € » ou « Prix à préciser » : une vente au montant invalide ne passe jamais pour un don.
export const prixTexte = (mode, montant) => {
  if (mode === 'don') return 'À donner';
  const valeur = Number(montant);
  if (!(valeur > 0 && Number.isFinite(valeur))) return 'Prix à préciser';
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(valeur) ? 0 : 2, maximumFractionDigits: 2,
  }).format(valeur).replace(/\s/g, ' '); // même espace côté serveur et navigateur, sinon l'hydratation diffère
};

// Dates relatives, à l'heure de Paris, comptées depuis `maintenant` (l'heure du serveur, la même pour le navigateur).
const jour = (d) => new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' }); // AAAA-MM-JJ
export const quand = (d, maintenant = Date.now(), avecHeure = false) => {
  const date = new Date(d);
  const n = Math.round((Date.parse(jour(maintenant)) - Date.parse(jour(date))) / 864e5);
  const j = n <= 0 ? 'aujourd’hui' : n === 1 ? 'hier' : n < 7 ? `il y a ${n} jours`
    : 'le ' + date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' });
  if (!avecHeure) return j;
  return `${j[0].toUpperCase()}${j.slice(1)}, ${date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' })}`;
};

export const urlPhoto = (a, taille) => `/annonces/${a.id}/photo?v=${a.photo_v}${taille ? `&taille=${taille}` : ''}`;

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
  if (p.alerte) u.set('alerte', p.alerte);
  if (p.page > 1) u.set('page', p.page);
  return u.toString();
};

// La recherche qu'enregistre une alerte : ni page, ni tri, ni favoris, ni alerte en cours.
export const rechercheAlerte = (p) => versRecherche({ ...p, page: 1, tri: 'recent', favoris: false, alerte: null });

// Les critères d'une recherche, en mots : les puces d'une alerte et son nom proposé.
export const criteres = (p, nomEtab) => [
  p.etab === 'mes' ? 'Mes établissements' : nomEtab,
  p.q && `« ${p.q} »`, CATEGORIES.find((c) => c.id === p.cat)?.nom, p.niveau,
  p.type === 'don' && 'À donner', p.type === 'vente' && 'En vente', ...p.etats,
  p.prixMax && `${p.prixMax} € maximum`, p.rayon !== 'tout' && `À ${p.rayon} km`,
].filter(Boolean);

export const decrire = (p, nomEtab) => criteres(p, nomEtab).join(', ') || 'Toutes les nouvelles annonces';

// L'article devant un nom d'établissement : « du Lycée Jules Verne », « de l’École Sainte-Anne », « de la Cité scolaire ».
export const article = (nom) => /^(lycée|lycee|collège|college|groupe|centre|institut|cours|pôle)(?=\s|$)/i.test(nom) ? 'du '
  : /^(cité|maison|section)(?=\s|$)/i.test(nom) ? 'de la '
  : /^[aeiouyhéèêàâîôû]/i.test(nom) ? 'de l’' : 'de ';

export const pluriel = (n, mot, motPluriel = mot + 's') => `${n} ${n > 1 ? motPluriel : mot}`;
