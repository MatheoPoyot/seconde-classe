# Seconde Classe

Le site d'annonces de l'école : les parents donnent ou revendent les fournitures de leurs enfants, selon l'objet.
Design : la maquette et le design system « Seconde Classe » (polices, couleurs et composants dans `public/ds/`).

- **Chercher** : recherche sans accents ni majuscules, catégories, filtres (don ou vente, niveau, état, prix maximum), distance autour de sa ville, tri, pages, favoris, alertes.
- **Page d'une annonce** : photo, prix ou « À donner », vendeur et ses avis, conseils de remise, contact, signalement, annonces de la même catégorie. Le lieu de remise n'est montré qu'aux membres connectés.
- **Donner** : dépôt avec vérification de chaque champ, une photo (réencodée par le serveur : réduite, sans métadonnées ni position GPS), modification, réserver, marquer comme donné ou vendu, supprimer.
- **Messages** : une conversation par annonce et par acheteur, messages non lus, avis après un échange.
- **Compte** : inscription réservée aux adultes, connexion, ville, alertes avec leurs nouvelles annonces, avis reçus, suppression du compte (mot de passe redemandé).

Node.js 24.7 ou plus et PostgreSQL. Trois dépendances : `express`, `pg` et `sharp` (photos). Le site marche sans JavaScript ; `public/app.js` ne fait qu'améliorer.

## Lancer en local

```bash
docker run -d --name seconde-classe-pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=seconde_classe -p 127.0.0.1:5432:5432 postgres:17
```

```bash
npm install
```

```bash
DATABASE_URL=postgres://postgres:dev@localhost/seconde_classe npm run migrer
```

```bash
DATABASE_URL=postgres://postgres:dev@localhost/seconde_classe npm start
```

Puis ouvrir http://localhost:3000.

## Base de données

Le schéma vit dans `migrations/`, un fichier numéroté par changement (`003_…sql`, etc.), jamais modifié une fois publié. `npm run migrer` joue ceux qui manquent, dans l'ordre ; le site, lui, ne modifie jamais les tables.

## Tests

Le test vide la base qu'on lui donne : son nom doit finir par `_test`. Ils tournent aussi sur GitHub à chaque pull request.

```bash
docker exec seconde-classe-pg createdb -U postgres seconde_classe_test
```

```bash
TEST_DATABASE_URL=postgres://postgres:dev@localhost/seconde_classe_test npm test
```

## Mise en ligne

Tout est dans [deploy/README.md](deploy/README.md) : Nginx avec HTTPS et limites de débit, service systemd durci, rôles PostgreSQL sans mot de passe, sauvegardes nocturnes.

## Pas encore fait

- **E-mails** : pas de vérification d'adresse, de mot de passe oublié, ni de notification par e-mail. Il faudra un service d'envoi (Brevo, Mailjet…).
- **Modération** : les signalements sont enregistrés dans la table `signalements`, sans page pour les traiter ; pas encore de blocage ni de signalement dans la messagerie.
- **Pages légales** : mentions légales, conditions d'utilisation et politique de confidentialité à écrire, obligatoires en France.
- **Suppression de compte** : elle efface encore les conversations des deux côtés ; il faudra anonymiser à la place (obligations d'un hébergeur de contenus).
- Une seule photo par annonce ; les messages ne s'actualisent pas sans recharger la page.
- La ville est vérifiée par le service public geo.api.gouv.fr. S'il ne répond pas, l'annonce est quand même publiée, mais sans distance.
- Les limites de débit sont gardées en mémoire : elles repartent de zéro quand le site redémarre.
