// Les données que le serveur passe aux vues (server.js choisit chaque champ : rien d'autre n'arrive au navigateur).

export type Moi = {
  prenom: string;
  ville: string | null;
  situe: boolean; // sa ville a des coordonnées : on peut calculer des distances
  non_lus: number;
  nb_favoris: number;
  nb_etablissements: number;
  moderateur?: boolean;
  a_moderer?: number; // signalements en attente, pour les modérateurs
};

export type Info = [texte: string, ton?: 'erreur'];

export type Carte = {
  id: number;
  titre: string;
  mode: 'don' | 'vente';
  prix: string | null;
  categorie: string;
  niveau: string;
  etat: string;
  ville: string;
  statut: 'active' | 'reservee' | 'terminee';
  cree_le: string;
  photo_v: string | null;
  km: string | null;
  favori: boolean;
  mien: boolean;
};

export type Recherche = {
  q: string;
  rayon: string;
  cat: string;
  type: string;
  niveau: string;
  etats: string[];
  prixMax: string;
  tri: string;
  favoris: boolean;
  etab: string;
  page: number;
};

export type EtablissementCourt = { uai: string; nom: string; commune: string; type?: string };

export type Erreurs = Record<string, string | undefined>;
