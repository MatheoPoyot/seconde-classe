-- Alertes refaites : les annonces sont rapprochées des alertes au moment du dépôt ; une alerte peut être mise en pause.

ALTER TABLE alertes
  ADD COLUMN active boolean NOT NULL DEFAULT true,
  ADD COLUMN cree_le timestamptz NOT NULL DEFAULT now();
-- une même recherche n'est suivie qu'une fois : on garde la plus ancienne des alertes en double
DELETE FROM alertes a USING alertes b WHERE a.utilisateur_id = b.utilisateur_id AND a.recherche = b.recherche AND a.id > b.id;
ALTER TABLE alertes
  ADD CONSTRAINT alertes_une_par_recherche UNIQUE (utilisateur_id, recherche),
  DROP COLUMN vu_le;

-- Les annonces trouvées pour chaque alerte ; `vu` passe à vrai quand le membre ouvre l'alerte.
-- Les e-mails de nouveautés (lot 4) liront aussi cette table.
CREATE TABLE alertes_resultats (
  alerte_id int NOT NULL REFERENCES alertes ON DELETE CASCADE,
  annonce_id int NOT NULL REFERENCES annonces ON DELETE CASCADE,
  trouve_le timestamptz NOT NULL DEFAULT now(),
  vu boolean NOT NULL DEFAULT false,
  PRIMARY KEY (alerte_id, annonce_id)
);
CREATE INDEX alertes_resultats_non_vus ON alertes_resultats (alerte_id) WHERE NOT vu;
CREATE INDEX alertes_resultats_annonce ON alertes_resultats (annonce_id);
