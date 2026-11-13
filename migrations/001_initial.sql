-- Schéma de départ (v0.1). Les changements suivants vont dans de nouveaux fichiers numérotés.

CREATE TABLE IF NOT EXISTS utilisateurs (
  id serial PRIMARY KEY,
  prenom text NOT NULL,
  email text NOT NULL UNIQUE,
  mdp text NOT NULL,
  ville text,
  lat double precision,
  lon double precision,
  cree_le timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  jeton text PRIMARY KEY, -- empreinte SHA-256 du jeton du cookie
  utilisateur_id int NOT NULL REFERENCES utilisateurs ON DELETE CASCADE,
  expire_le timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS annonces (
  id serial PRIMARY KEY,
  vendeur_id int NOT NULL REFERENCES utilisateurs ON DELETE CASCADE,
  titre text NOT NULL,
  mode text NOT NULL CHECK (mode IN ('don', 'vente')),
  -- une annonce est soit à donner, soit en vente, jamais les deux
  prix numeric(6, 2) CHECK ((mode = 'don' AND prix IS NULL) OR (mode = 'vente' AND prix > 0)),
  categorie text NOT NULL,
  niveau text NOT NULL,
  etat text NOT NULL,
  description text NOT NULL,
  ville text NOT NULL,
  lat double precision,
  lon double precision,
  remise text NOT NULL,
  recherche text NOT NULL, -- titre, description… sans accents ni majuscules
  statut text NOT NULL DEFAULT 'active' CHECK (statut IN ('active', 'reservee', 'terminee')),
  photo bytea,
  photo_type text,
  photo_maj timestamptz,
  cree_le timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS annonces_vendeur ON annonces (vendeur_id);
CREATE INDEX IF NOT EXISTS annonces_recentes ON annonces (cree_le DESC);

CREATE TABLE IF NOT EXISTS favoris (
  utilisateur_id int NOT NULL REFERENCES utilisateurs ON DELETE CASCADE,
  annonce_id int NOT NULL REFERENCES annonces ON DELETE CASCADE,
  PRIMARY KEY (utilisateur_id, annonce_id)
);

CREATE TABLE IF NOT EXISTS conversations (
  id serial PRIMARY KEY,
  annonce_id int REFERENCES annonces ON DELETE SET NULL,
  acheteur_id int NOT NULL REFERENCES utilisateurs ON DELETE CASCADE,
  vendeur_id int NOT NULL REFERENCES utilisateurs ON DELETE CASCADE,
  non_lu_acheteur boolean NOT NULL DEFAULT false,
  non_lu_vendeur boolean NOT NULL DEFAULT false,
  maj_le timestamptz NOT NULL DEFAULT now(),
  UNIQUE (annonce_id, acheteur_id)
);
CREATE INDEX IF NOT EXISTS conversations_acheteur ON conversations (acheteur_id);
CREATE INDEX IF NOT EXISTS conversations_vendeur ON conversations (vendeur_id);

CREATE TABLE IF NOT EXISTS messages (
  id serial PRIMARY KEY,
  conversation_id int NOT NULL REFERENCES conversations ON DELETE CASCADE,
  auteur_id int NOT NULL REFERENCES utilisateurs ON DELETE CASCADE,
  texte text NOT NULL,
  cree_le timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS messages_conversation ON messages (conversation_id);

CREATE TABLE IF NOT EXISTS avis (
  id serial PRIMARY KEY,
  conversation_id int NOT NULL REFERENCES conversations ON DELETE CASCADE,
  auteur_id int NOT NULL REFERENCES utilisateurs ON DELETE CASCADE,
  cible_id int NOT NULL REFERENCES utilisateurs ON DELETE CASCADE,
  note int NOT NULL CHECK (note BETWEEN 1 AND 5),
  texte text NOT NULL DEFAULT '',
  cree_le timestamptz NOT NULL DEFAULT now(),
  UNIQUE (conversation_id, auteur_id)
);
CREATE INDEX IF NOT EXISTS avis_cible ON avis (cible_id);

CREATE TABLE IF NOT EXISTS alertes (
  id serial PRIMARY KEY,
  utilisateur_id int NOT NULL REFERENCES utilisateurs ON DELETE CASCADE,
  recherche text NOT NULL, -- la recherche enregistrée, en paramètres d'URL
  texte text NOT NULL,
  vu_le timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS signalements (
  id serial PRIMARY KEY,
  annonce_id int NOT NULL REFERENCES annonces ON DELETE CASCADE,
  auteur_id int NOT NULL REFERENCES utilisateurs ON DELETE CASCADE,
  motif text NOT NULL,
  cree_le timestamptz NOT NULL DEFAULT now(),
  UNIQUE (annonce_id, auteur_id)
);
