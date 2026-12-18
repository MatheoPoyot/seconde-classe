-- La recherche par mots ne porte plus sur le nom de la catégorie (« trousse » trouvait tous les cartables) :
-- on le retire du texte des annonces existantes, où il était ajouté à la fin, sans accents ni majuscules.
UPDATE annonces a SET recherche = left(a.recherche, length(a.recherche) - length(c.nom) - 1)
FROM (VALUES ('cahiers', 'cahiers et papeterie'), ('livres', 'manuels et livres'), ('calculatrices', 'calculatrices'),
  ('cartables', 'cartables et trousses'), ('geometrie', 'geometrie'), ('arts', 'arts et musique'), ('tenues', 'blouses et sport')) AS c(id, nom)
WHERE a.categorie = c.id AND right(a.recherche, length(c.nom) + 1) = ' ' || c.nom;
