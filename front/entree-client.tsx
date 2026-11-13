// Hydratation : React reprend la main sur le HTML rendu par le serveur, avec les mêmes données.
import './styles.css';
import { setNonce } from 'get-nonce';
import { hydrateRoot } from 'react-dom/client';
import { App, type Donnees } from './App';

const donnees: Donnees = JSON.parse(document.getElementById('hydratation')!.textContent!);
// Les fenêtres (Radix) ajoutent une feuille de style pour bloquer le défilement : la CSP ne l'accepte qu'avec ce nonce.
setNonce(donnees.nonce);
hydrateRoot(document.getElementById('racine')!, <App {...donnees} />);
