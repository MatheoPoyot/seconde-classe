-- Lot 3 : modération, messagerie sûre, conservation des données exigée par la loi (LCEN).

-- Comptes : modérateurs, suspension ; un compte supprimé est anonymisé, plus effacé (l'autre personne garde ses conversations).
ALTER TABLE utilisateurs
  ADD COLUMN moderateur boolean NOT NULL DEFAULT false,
  ADD COLUMN suspendu_le timestamptz,
  ADD COLUMN supprime_le timestamptz,
  ALTER COLUMN email DROP NOT NULL,
  ALTER COLUMN mdp DROP NOT NULL;

-- Ce qu'un compte clos laisse, gardé un an puis effacé (données d'identification, LCEN).
CREATE TABLE comptes_clos (
  utilisateur_id int PRIMARY KEY REFERENCES utilisateurs,
  prenom text NOT NULL,
  email text NOT NULL,
  clos_le timestamptz NOT NULL DEFAULT now()
);

-- Une annonce masquée par la modération reste en base (preuve), invisible des autres membres.
ALTER TABLE annonces ADD COLUMN masquee_le timestamptz;

-- Le titre de l'annonce reste dans la conversation quand l'annonce disparaît.
ALTER TABLE conversations ADD COLUMN titre_annonce text;
UPDATE conversations c SET titre_annonce = a.titre FROM annonces a WHERE a.id = c.annonce_id;
-- Les comptes ne sont plus effacés : plus de cascade depuis utilisateurs vers les échanges.
ALTER TABLE conversations
  DROP CONSTRAINT conversations_acheteur_id_fkey, ADD CONSTRAINT conversations_acheteur_id_fkey FOREIGN KEY (acheteur_id) REFERENCES utilisateurs,
  DROP CONSTRAINT conversations_vendeur_id_fkey, ADD CONSTRAINT conversations_vendeur_id_fkey FOREIGN KEY (vendeur_id) REFERENCES utilisateurs;
ALTER TABLE messages DROP CONSTRAINT messages_auteur_id_fkey, ADD CONSTRAINT messages_auteur_id_fkey FOREIGN KEY (auteur_id) REFERENCES utilisateurs;

CREATE TABLE blocages (
  bloqueur_id int NOT NULL REFERENCES utilisateurs ON DELETE CASCADE,
  bloque_id int NOT NULL REFERENCES utilisateurs ON DELETE CASCADE,
  cree_le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (bloqueur_id, bloque_id)
);
CREATE INDEX blocages_bloque ON blocages (bloque_id);

-- Les décisions de modération : le journal des actions, et le motif montré à la personne concernée (DSA, art. 17).
CREATE TABLE decisions (
  id serial PRIMARY KEY,
  moderateur_id int REFERENCES utilisateurs,
  action text NOT NULL CHECK (action IN ('masquer', 'retablir_annonce', 'suspendre', 'retablir_compte', 'classer')),
  cible_id int REFERENCES utilisateurs, -- la personne concernée
  annonce_id int REFERENCES annonces ON DELETE SET NULL,
  titre text, -- le titre de l'annonce au moment de la décision
  motif text NOT NULL,
  explication text NOT NULL,
  cree_le timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX decisions_cible ON decisions (cible_id);
CREATE INDEX decisions_annonce ON decisions (annonce_id);

-- Signalements : une annonce, un membre (depuis une conversation), venus d'un membre ou d'un visiteur.
-- `extrait` copie le contenu signalé : il reste lisible si l'annonce ou le message disparaît.
ALTER TABLE signalements
  ALTER COLUMN annonce_id DROP NOT NULL,
  ALTER COLUMN auteur_id DROP NOT NULL,
  DROP CONSTRAINT signalements_annonce_id_fkey, ADD CONSTRAINT signalements_annonce_id_fkey FOREIGN KEY (annonce_id) REFERENCES annonces ON DELETE SET NULL,
  DROP CONSTRAINT signalements_auteur_id_fkey, ADD CONSTRAINT signalements_auteur_id_fkey FOREIGN KEY (auteur_id) REFERENCES utilisateurs,
  ADD COLUMN type text NOT NULL DEFAULT 'annonce' CHECK (type IN ('annonce', 'membre')),
  ADD COLUMN cible_id int REFERENCES utilisateurs,
  ADD COLUMN conversation_id int REFERENCES conversations ON DELETE SET NULL,
  ADD COLUMN extrait text NOT NULL DEFAULT '',
  ADD COLUMN texte text NOT NULL DEFAULT '',
  ADD COLUMN contact text, -- l'e-mail d'un visiteur, pour lui répondre
  ADD COLUMN traite_le timestamptz,
  ADD COLUMN decision_id int REFERENCES decisions;
UPDATE signalements s SET cible_id = a.vendeur_id, extrait = a.titre || E'\n' || a.description FROM annonces a WHERE a.id = s.annonce_id;
CREATE UNIQUE INDEX signalements_conversation ON signalements (conversation_id, auteur_id) WHERE type = 'membre';
CREATE INDEX signalements_a_traiter ON signalements (cree_le) WHERE traite_le IS NULL;

-- Journal d'identification (LCEN) : qui a publié quoi, depuis quelle adresse, gardé un an puis effacé.
CREATE TABLE journal_identification (
  id bigserial PRIMARY KEY,
  utilisateur_id int REFERENCES utilisateurs,
  operation text NOT NULL,
  objet text,
  ip inet,
  port int,
  cree_le timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX journal_identification_date ON journal_identification (cree_le);
CREATE INDEX journal_identification_utilisateur ON journal_identification (utilisateur_id);
