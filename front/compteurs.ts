import { createContext, useContext } from 'react';

// Les compteurs de l'en-tête et de Chercher, mis à jour sans recharger la page (favoris, nouveautés des alertes).
export type Compteurs = { favoris: number; nouveautes: number; changer: (c: Partial<{ favoris: number; nouveautes: number }>) => void };
export const ContexteCompteurs = createContext<Compteurs>({ favoris: 0, nouveautes: 0, changer: () => {} });
export const useCompteurs = () => useContext(ContexteCompteurs);
