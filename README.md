# Seconde Classe

Le site d'annonces de l'école : élèves et parents donnent ou revendent leurs fournitures, selon l'objet.
Design : la maquette et le design system « Seconde Classe » (polices, couleurs et composants dans `public/ds/`).

- **Chercher** : recherche sans accents ni majuscules, catégories, filtres (don ou vente, niveau, état, prix maximum), distance autour de sa ville, tri, pages, favoris, alertes.
- **Page d'une annonce** : photo, prix ou « À donner », vendeur et ses avis, conseils de remise, contact, signalement, annonces de la même catégorie.
- **Donner** : dépôt avec vérification de chaque champ, une photo (réduite et sans position GPS avant l'envoi), modification, réserver, marquer comme donné ou vendu, supprimer.
- **Messages** : une conversation par annonce et par acheteur, messages non lus, avis après un échange.
- **Compte** : inscription, connexion, ville, alertes avec leurs nouvelles annonces, avis reçus, suppression du compte.

Node.js 20 ou plus et PostgreSQL. Deux dépendances : `express` et `pg`. Le site marche sans JavaScript ; `public/app.js` ne fait qu'améliorer.

## Lancer en local

```bash
docker run -d --name seconde-classe-pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=seconde_classe -p 5432:5432 postgres:17
```

```bash
npm install
```

```bash
DATABASE_URL=postgres://postgres:dev@localhost/seconde_classe npm start
```

Puis ouvrir http://localhost:3000. Les tables se créent au démarrage (`schema.sql`).

## Tests

Le test vide la base qu'on lui donne : son nom doit finir par `_test`.

```bash
docker exec seconde-classe-pg createdb -U postgres seconde_classe_test
```

```bash
TEST_DATABASE_URL=postgres://postgres:dev@localhost/seconde_classe_test npm test
```

## Mise en ligne sur le VPS (Nginx, Node.js, PostgreSQL)

1. Créer la base et son utilisateur :

   ```bash
   sudo -u postgres psql -c "CREATE USER seconde WITH PASSWORD 'un-mot-de-passe-long'" -c "CREATE DATABASE seconde_classe OWNER seconde"
   ```

2. Copier le projet dans `/srv/seconde-classe`, puis :

   ```bash
   cd /srv/seconde-classe && npm ci --omit=dev
   ```

3. Service systemd, `/etc/systemd/system/seconde-classe.service` :

   ```ini
   [Unit]
   Description=Seconde Classe
   After=network.target postgresql.service

   [Service]
   WorkingDirectory=/srv/seconde-classe
   Environment=DATABASE_URL=postgres://seconde:un-mot-de-passe-long@localhost/seconde_classe
   Environment=PORT=3000
   ExecStart=/usr/bin/node server.js
   Restart=always
   User=www-data

   [Install]
   WantedBy=multi-user.target
   ```

   ```bash
   sudo systemctl enable --now seconde-classe
   ```

4. Nginx. Le site n'écoute que sur 127.0.0.1 : Nginx lui transmet les requêtes. Les trois lignes `proxy_set_header` et `client_max_body_size` sont nécessaires : sans elles, les photos sont refusées (1 Mo maximum par défaut) et le cookie de connexion n'est pas marqué sécurisé.

   ```nginx
   server {
     server_name votre-domaine.fr;
     client_max_body_size 10m;
     location / {
       proxy_pass http://127.0.0.1:3000;
       proxy_set_header Host $host;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
     }
   }
   ```

   Puis le HTTPS avec `sudo certbot --nginx -d votre-domaine.fr`.

## Pas encore fait

- **E-mails** : pas de mot de passe oublié ni de notification par e-mail. Les alertes affichent leurs nouvelles annonces dans Compte. Il faudra un serveur SMTP.
- **Modération** : les signalements sont enregistrés dans la table `signalements`, sans page pour les traiter.
- **Pages légales** : mentions légales et politique de confidentialité à écrire, obligatoires en France.
- Une seule photo par annonce ; les messages ne s'actualisent pas sans recharger la page.
- La ville est vérifiée par le service public geo.api.gouv.fr. S'il ne répond pas, l'annonce est quand même publiée, mais sans distance.
