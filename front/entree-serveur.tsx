// Rendu serveur : la page HTML complète, et ses données pour l'hydratation.
import { renderToString } from 'react-dom/server';
import { App, type Donnees } from './App';

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const echap = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]);

type Apercu = { titre: string; description: string; image: string };
type Ressources = { js: string; css: string[]; polices: string[] };

export function rendrePage({ titre, apercu, ressources, ...donnees }: Donnees & { titre?: string; apercu: Apercu; ressources: Ressources }) {
  const corps = renderToString(<App {...donnees} />);
  // « < » échappé : le texte d'un membre ne peut pas fermer la balise <script>.
  const json = JSON.stringify(donnees).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#fbf8f0">
<title>${echap(titre ? `${titre} · Seconde Classe` : 'Seconde Classe')}</title>
<meta name="description" content="${echap(apercu.description)}">
<meta property="og:site_name" content="Seconde Classe">
<meta property="og:type" content="website">
<meta property="og:locale" content="fr_FR">
<meta property="og:title" content="${echap(apercu.titre)}">
<meta property="og:description" content="${echap(apercu.description)}">
<meta property="og:image" content="${echap(apercu.image)}">
<meta name="twitter:card" content="summary_large_image">
${ressources.polices.map((href) => `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`).join('\n')}
${ressources.css.map((href) => `<link rel="stylesheet" href="${href}">`).join('\n')}
<script type="module" src="${ressources.js}"></script>
</head>
<body>
<div id="racine">${corps}</div>
<script type="application/json" id="hydratation">${json}</script>
</body>
</html>`;
}
