# Mettre Seconde Classe en ligne sur le VPS

Pour un VPS Debian ou Ubuntu avec Nginx, PostgreSQL et Node.js. Chaque fichier de ce dossier dit en tête où il va. Remplacez `seconde-classe.fr` par votre domaine.

## 1. Node.js 24 et l'utilisateur du site

Le site demande Node.js 24.7 ou plus récent (pour Argon2id). Vérifiez avec `node -v`, sinon installez la version 24 LTS depuis NodeSource.

```bash
sudo adduser --system --group --no-create-home seconde
```

## 2. Le code

Le dépôt est privé : ajoutez sur GitHub une **clé de déploiement en lecture seule** (Settings › Deploy keys), puis :

```bash
sudo git clone git@github.com:MatheoPoyot/seconde-classe.git /srv/seconde-classe
```

```bash
cd /srv/seconde-classe && sudo npm ci && sudo npm run build && sudo npm prune --omit=dev
```

`npm run build` construit le front dans `dist/` ; les outils de construction sont ensuite retirés.

Le code appartient à root : l'utilisateur `seconde` peut le lire, jamais le modifier.

## 3. La base

```bash
sudo -u postgres psql -v ON_ERROR_STOP=1 -f /srv/seconde-classe/deploy/postgres.sql
```

Puis les migrations, à rejouer après chaque mise à jour :

```bash
cd /srv/seconde-classe && sudo -u postgres env DATABASE_URL="postgresql://postgres@/seconde_classe?host=/var/run/postgresql" ROLE_PROPRIETAIRE=seconde_proprio node migrer.js
```

Dans `/etc/postgresql/*/main/postgresql.conf`, gardez `listen_addresses = 'localhost'` et ajoutez `log_min_duration_statement = 500` pour repérer les requêtes lentes.

## 4. Le service

```bash
sudo cp /srv/seconde-classe/deploy/seconde-classe.service /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl enable --now seconde-classe
```

Vérification : `curl http://127.0.0.1:3000/sante` répond `ok`.

Dans `seconde-classe.service`, remplacez `CONTACT_EMAIL` par l'adresse où l'on peut vous écrire : elle apparaît dans les pages légales et sous chaque décision de modération.

### Nommer un modérateur

Le compte doit d'abord exister sur le site. Puis :

```bash
sudo -u seconde env DATABASE_URL="postgresql://seconde@/seconde_classe?host=/var/run/postgresql" node /srv/seconde-classe/moderateur.js prenom@exemple.fr
```

Ajoutez `--retirer` à la fin pour lui retirer ce rôle. L'espace de modération est sur `/moderation`.

## 5. Nginx et HTTPS

Le certificat d'abord, avec la configuration Nginx d'origine :

```bash
sudo certbot certonly --nginx -d seconde-classe.fr
```

Puis le site :

```bash
sudo cp /srv/seconde-classe/deploy/nginx.conf /etc/nginx/sites-available/seconde-classe && sudo ln -s /etc/nginx/sites-available/seconde-classe /etc/nginx/sites-enabled/ && sudo rm -f /etc/nginx/sites-enabled/default && sudo nginx -t && sudo systemctl reload nginx
```

Le renouvellement du certificat est automatique (timer installé avec certbot).

## 6. Les sauvegardes

```bash
sudo install -d -o postgres -g postgres -m 700 /var/backups/seconde-classe
```

```bash
sudo cp /srv/seconde-classe/deploy/sauvegarde-seconde-classe.* /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl enable --now sauvegarde-seconde-classe.timer
```

Pour une copie chiffrée hors du VPS, installez `restic`, créez un dépôt chez un autre hébergeur, et mettez `RESTIC_REPOSITORY=…` et `RESTIC_PASSWORD=…` dans `/etc/seconde-classe/restic.env` (droits 600, propriétaire postgres). Testez une restauration une fois par mois :

```bash
sudo -u postgres createdb essai_restauration && sudo -u postgres pg_restore -d essai_restauration /var/backups/seconde-classe/seconde_classe-AAAA-MM-JJ.dump
```

## 7. Mettre à jour le site

```bash
cd /srv/seconde-classe && sudo git pull && sudo npm ci && sudo npm run build && sudo npm prune --omit=dev
```

Puis les migrations (étape 3) et `sudo systemctl restart seconde-classe`.

## 8. Le serveur lui-même

- Pare-feu : `sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable`.
- SSH : connexion par clé seulement, `PasswordAuthentication no` et `PermitRootLogin no` dans `/etc/ssh/sshd_config`.
- `sudo apt install fail2ban unattended-upgrades` pour bloquer les attaques par force brute et appliquer seul les correctifs de sécurité.
- Pour créer un rôle PostgreSQL avec mot de passe, utilisez `\password` dans psql : un mot de passe tapé dans une commande reste dans l'historique du shell.
