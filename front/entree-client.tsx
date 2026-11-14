// Hydratation : React reprend la main sur le HTML rendu par le serveur, avec les mêmes données.
import './styles.css';
import { setNonce } from 'get-nonce';
import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { hydrateRoot } from 'react-dom/client';
import { App, titreDocument, type Donnees } from './App';
import { brancherNavigation } from './navigation';

const donnees: Donnees = JSON.parse(document.getElementById('hydratation')!.textContent!);
// Les fenêtres (Radix) ajoutent une feuille de style pour bloquer le défilement : la CSP ne l'accepte qu'avec ce nonce.
setNonce(donnees.nonce);

// Chaque page reçue sans rechargement remplace la précédente. La clé neuve remonte toute la vue, comme un chargement :
// formulaires vidés, aucun état gardé de la page d'avant.
function Racine() {
  const [page, setPage] = useState({ donnees, n: 0 });
  useEffect(() => brancherNavigation((recue) => {
    flushSync(() => setPage((p) => ({ donnees: { ...recue, nonce: donnees.nonce }, n: p.n + 1 })));
    document.title = titreDocument(recue.titre);
  }), []);
  return <App key={page.n} {...page.donnees} />;
}

hydrateRoot(document.getElementById('racine')!, <Racine />);
