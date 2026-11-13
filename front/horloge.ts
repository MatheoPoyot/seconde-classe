import { createContext, useContext } from 'react';
import { quand } from '../commun.js';

// L'heure du serveur au moment du rendu : le navigateur affiche les mêmes dates relatives, sans écart à l'hydratation.
export const Horloge = createContext(0);

export function useQuand() {
  const maintenant = useContext(Horloge);
  return (d: string, avecHeure = false) => quand(d, maintenant, avecHeure);
}
