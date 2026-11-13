-- Lot 2 : les établissements (copiés depuis l'annuaire ouvert de l'Éducation nationale quand un membre en choisit un),
-- les établissements suivis par chaque membre, et l'école à laquelle une annonce s'adresse.
CREATE TABLE etablissements (
  uai text PRIMARY KEY CHECK (uai ~ '^[0-9]{7}[A-Z]$'), -- identifiant national de l'établissement
  nom text NOT NULL,
  type text NOT NULL,
  commune text NOT NULL,
  lat double precision,
  lon double precision,
  maj_le timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE membres_etablissements (
  utilisateur_id int NOT NULL REFERENCES utilisateurs ON DELETE CASCADE,
  uai text NOT NULL REFERENCES etablissements,
  PRIMARY KEY (utilisateur_id, uai)
);
CREATE INDEX membres_etablissements_uai ON membres_etablissements (uai);

ALTER TABLE annonces ADD COLUMN uai text REFERENCES etablissements;
CREATE INDEX annonces_uai ON annonces (uai);
