-- Lot 1 : miniature des photos (cartes d'annonce) et déclaration de majorité à l'inscription.
ALTER TABLE annonces ADD COLUMN photo_mini bytea;
ALTER TABLE utilisateurs ADD COLUMN majeur_declare_le timestamptz;
