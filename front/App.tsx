import { useState, type ComponentType } from 'react';
import { Cadre, type Courant } from './composants/Cadre';
import { ContexteCompteurs } from './compteurs';
import { Horloge } from './horloge';
import type { Moi } from './types';
import { Accueil } from './vues/Accueil';
import { Alertes } from './vues/Alertes';
import { Annonce } from './vues/Annonce';
import { Chercher } from './vues/Chercher';
import { Compte, Connexion } from './vues/Compte';
import { CompteLiens } from './vues/CompteLiens';
import { Donner, MesAnnonces } from './vues/Donner';
import { Erreur } from './vues/Erreur';
import { Affiche, Etablissement } from './vues/Etablissement';
import { Legal } from './vues/Legal';
import { Messages } from './vues/Messages';
import { Moderation } from './vues/Moderation';
import { Signaler } from './vues/Signaler';

// Chaque vue reçoit ses props (choisies par server.js) et `moi`.
const VUES: Record<string, ComponentType<any>> = {
  accueil: Accueil,
  affiche: Affiche,
  alertes: Alertes,
  annonce: Annonce,
  chercher: Chercher,
  compte: Compte,
  connexion: Connexion,
  liens: CompteLiens,
  donner: Donner,
  mesAnnonces: MesAnnonces,
  legal: Legal,
  messages: Messages,
  moderation: Moderation,
  signaler: Signaler,
  erreur: Erreur,
  etablissement: Etablissement,
};

// Le titre de l'onglet : au rendu serveur, et à chaque navigation sans rechargement.
export const titreDocument = (titre?: string) => (titre ? `${titre} · Seconde Classe` : 'Seconde Classe');

export type Donnees = { vue: string; props: Record<string, unknown>; moi: Moi | null; courant: Courant; maintenant: number; nonce: string };

export function App({ vue, props, moi, courant, maintenant }: Donnees) {
  const Vue = VUES[vue];
  const [compteurs, setCompteurs] = useState({ favoris: moi?.nb_favoris ?? 0, nouveautes: moi?.nouveautes ?? 0 });
  const changer = (c: Partial<typeof compteurs>) => setCompteurs((x) => ({ ...x, ...c }));
  return (
    <Horloge.Provider value={maintenant}>
      <ContexteCompteurs.Provider value={{ ...compteurs, changer }}>
        <Cadre moi={moi} courant={courant}>
          <Vue {...props} moi={moi} />
        </Cadre>
      </ContexteCompteurs.Provider>
    </Horloge.Provider>
  );
}
