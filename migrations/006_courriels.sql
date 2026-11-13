-- Lot 4 : les e-mails. Liens à usage unique, adresse vérifiée, préférences, et ce qui a déjà été envoyé.

-- Les liens envoyés par e-mail : on ne garde que l'empreinte du jeton, un lien ne sert qu'une fois.
CREATE TABLE jetons (
  empreinte text PRIMARY KEY, -- SHA-256 du jeton
  utilisateur_id int NOT NULL REFERENCES utilisateurs ON DELETE CASCADE,
  usage text NOT NULL CHECK (usage IN ('verification', 'mdp', 'email')),
  donnee text, -- la nouvelle adresse, pour un changement d'adresse
  expire_le timestamptz NOT NULL,
  utilise_le timestamptz
);
CREATE INDEX jetons_utilisateur ON jetons (utilisateur_id);

ALTER TABLE utilisateurs
  ADD COLUMN email_verifie_le timestamptz,
  ADD COLUMN courriel_messages boolean NOT NULL DEFAULT true,
  ADD COLUMN courriel_alertes boolean NOT NULL DEFAULT true,
  -- pour se désabonner depuis un e-mail sans se connecter
  ADD COLUMN cle_courriels text NOT NULL DEFAULT replace(gen_random_uuid()::text, '-', '');
CREATE UNIQUE INDEX utilisateurs_cle_courriels ON utilisateurs (cle_courriels);
-- les comptes créés avant la vérification des adresses sont considérés comme vérifiés
UPDATE utilisateurs SET email_verifie_le = cree_le WHERE email IS NOT NULL;

-- Une annonce n'entre qu'une fois dans un récapitulatif ; ce qui existait déjà n'est pas envoyé d'un coup.
ALTER TABLE alertes_resultats ADD COLUMN envoye boolean NOT NULL DEFAULT false;
UPDATE alertes_resultats SET envoye = true;

-- Au plus un e-mail par heure et par conversation pour les nouveaux messages.
ALTER TABLE conversations ADD COLUMN notifie_acheteur_le timestamptz, ADD COLUMN notifie_vendeur_le timestamptz;
