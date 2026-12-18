# Mettre Seconde Classe en ligne sur le VPS

Pour un VPS Debian ou Ubuntu avec Nginx, PostgreSQL et Node.js. Chaque fichier de ce dossier dit en tête où il va. Remplacez `seconde-classe.fr` par votre domaine.

**VPS partagé avec d'autres sites** (le cas de ce projet) : le site vit dans `/var/www/seconde-classe` et écoute le port 3060 (les autres sites prennent 3010 à 3100 ; vérifiez avec `ss -ltn` qu'il est libre). Ne touchez ni au site Nginx par défaut, ni au Postfix et à l'OpenDKIM déjà en place (étape 9), ni au pare-feu et à SSH (étape 8) : ils servent aussi aux autres sites.

## 1. Node.js 24 et l'utilisateur du site

Le site demande Node.js 24.7 ou plus récent (pour Argon2id). Vérifiez avec `node -v`, sinon installez la version 24 LTS depuis NodeSource.

```bash
sudo adduser --system --group --no-create-home seconde
```

## 2. Le code

Le dépôt est privé : ajoutez sur GitHub une **clé de déploiement en lecture seule** (Settings › Deploy keys), puis :

```bash
sudo git clone git@github.com:MatheoPoyot/seconde-classe.git /var/www/seconde-classe
```

```bash
cd /var/www/seconde-classe && sudo npm ci && sudo npm run build && sudo npm prune --omit=dev
```

`npm run build` construit le front dans `dist/` ; les outils de construction sont ensuite retirés.

Le code appartient à root : l'utilisateur `seconde` peut le lire, jamais le modifier.

## 3. La base

```bash
sudo -u postgres psql -v ON_ERROR_STOP=1 -f /var/www/seconde-classe/deploy/postgres.sql
```

Puis les migrations, à rejouer après chaque mise à jour :

```bash
cd /var/www/seconde-classe && sudo -u postgres env DATABASE_URL="postgresql://postgres@/seconde_classe?host=/var/run/postgresql" ROLE_PROPRIETAIRE=seconde_proprio node migrer.js
```

Dans `/etc/postgresql/*/main/postgresql.conf`, gardez `listen_addresses = 'localhost'` et ajoutez `log_min_duration_statement = 500` pour repérer les requêtes lentes.

## 4. Le service

```bash
sudo cp /var/www/seconde-classe/deploy/seconde-classe.service /etc/systemd/system/
```

Dans `/etc/systemd/system/seconde-classe.service`, mettez votre domaine dans `SITE_URL` (le site refuse de démarrer avec le domaine d'exemple : les liens des e-mails partiraient ailleurs) et remplacez `CONTACT_EMAIL` par l'adresse où l'on peut vous écrire : elle apparaît dans les pages légales et sous chaque décision de modération. Puis :

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now seconde-classe
```

Vérification : `curl http://127.0.0.1:3060/sante` répond `ok`.

### Nommer un modérateur

Le compte doit d'abord exister sur le site. Puis :

```bash
sudo -u seconde env DATABASE_URL="postgresql://seconde@/seconde_classe?host=/var/run/postgresql" node /var/www/seconde-classe/moderateur.js prenom@exemple.fr
```

Ajoutez `--retirer` à la fin pour lui retirer ce rôle. L'espace de modération est sur `/moderation`.

## 5. Nginx et HTTPS

Le certificat d'abord, avec la configuration Nginx d'origine :

```bash
sudo certbot certonly --nginx -d seconde-classe.fr
```

Puis le site :

```bash
sudo cp /var/www/seconde-classe/deploy/nginx.conf /etc/nginx/sites-available/seconde-classe && sudo ln -s /etc/nginx/sites-available/seconde-classe /etc/nginx/sites-enabled/ && sudo nginx -t && sudo systemctl reload nginx
```

Le renouvellement du certificat est automatique (timer installé avec certbot).

## 6. Les sauvegardes

```bash
sudo install -d -o postgres -g postgres -m 700 /var/backups/seconde-classe
```

```bash
sudo cp /var/www/seconde-classe/deploy/sauvegarde-seconde-classe.* /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl enable --now sauvegarde-seconde-classe.timer
```

Pour une copie chiffrée hors du VPS, installez `restic`, créez un dépôt chez un autre hébergeur, et mettez `RESTIC_REPOSITORY=…` et `RESTIC_PASSWORD=…` dans `/etc/seconde-classe/restic.env` (droits 600, propriétaire postgres). Testez une restauration une fois par mois :

```bash
sudo -u postgres createdb essai_restauration && sudo -u postgres pg_restore -d essai_restauration /var/backups/seconde-classe/seconde_classe-AAAA-MM-JJ.dump
```

## 7. Mettre à jour le site

```bash
cd /var/www/seconde-classe && sudo git pull && sudo npm ci && sudo npm run build && sudo npm prune --omit=dev
```

Puis les migrations (étape 3) et `sudo systemctl restart seconde-classe`.

## 8. Le serveur lui-même

Sur un VPS partagé, tout ceci est déjà réglé : vérifiez seulement, sans rien changer.

- Pare-feu : `sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable`.
- SSH : connexion par clé seulement, `PasswordAuthentication no` et `PermitRootLogin no` dans `/etc/ssh/sshd_config`.
- `sudo apt install fail2ban unattended-upgrades` pour bloquer les attaques par force brute et appliquer seul les correctifs de sécurité.
- Pour créer un rôle PostgreSQL avec mot de passe, utilisez `\password` dans psql : un mot de passe tapé dans une commande reste dans l'historique du shell.

## 9. Les e-mails : un serveur d'envoi sur le VPS

> **Postfix et OpenDKIM tournent déjà sur le VPS (ports 25 et 8891) ?** Sautez toute cette étape jusqu'à « Brancher le site » : ces commandes remplaceraient la configuration qui signe les e-mails des autres sites. Prenez alors pour `EXPEDITEUR` une adresse du domaine déjà signé, par exemple `Seconde Classe <ne-pas-repondre@matheopoyot.fr>`.

Le site remet ses e-mails à un **Postfix en envoi seul** installé sur le VPS. Postfix les signe (DKIM) et les livre aux messageries ; si l'une refuse sur le moment, il réessaie seul pendant plusieurs jours. Il n'écoute que la machine elle-même et ne reçoit aucun e-mail : rien à ouvrir dans le pare-feu.

Dans les commandes ci-dessous, remplacez `mon-domaine.fr` par votre domaine. Il faut que le site soit déjà en ligne sur ce domaine (étape 5).

### Vérifier que le port 25 sortant est ouvert

Certains hébergeurs le bloquent par défaut contre le spam.

```bash
nc -vz -w 5 gmail-smtp-in.l.google.com 25
```

« succeeded » ou « open » : c'est bon. Sinon, demandez son ouverture au support de PulseHeberg, ou passez directement à la roue de secours plus bas.

### Installer et configurer Postfix et OpenDKIM

```bash
sudo apt install postfix opendkim opendkim-tools
```

À la question de Postfix, choisissez « Site Internet », avec `mon-domaine.fr` comme nom de courrier. Puis appliquez les réglages de `deploy/postfix/main.cf`, chacun par `postconf -e` (pas de doublon dans la configuration) :

```bash
sed 's/ton-domaine\.fr/mon-domaine.fr/g' /var/www/seconde-classe/deploy/postfix/main.cf | grep -v '^#' | grep . | sudo xargs -d '\n' postconf -e
```

La clé DKIM (2048 bits) et la configuration d'OpenDKIM :

```bash
sudo mkdir -p /etc/opendkim/keys/mon-domaine.fr
```

```bash
sudo opendkim-genkey -b 2048 -d mon-domaine.fr -s sc1 -D /etc/opendkim/keys/mon-domaine.fr && sudo chown -R opendkim:opendkim /etc/opendkim/keys
```

```bash
sed 's/ton-domaine\.fr/mon-domaine.fr/g' /var/www/seconde-classe/deploy/postfix/opendkim.conf | sudo tee /etc/opendkim.conf >/dev/null
```

```bash
sudo systemctl restart opendkim postfix && sudo postfix check && ss -ltn | grep -E ':25 |:8891 '
```

Les deux ports doivent écouter sur `127.0.0.1` seulement.

### Les enregistrements DNS

Chez votre registraire :

| Type | Nom | Valeur |
|---|---|---|
| A | `mail.mon-domaine.fr` | l'adresse IPv4 du VPS |
| TXT | `mon-domaine.fr` | `v=spf1 ip4:<IPv4 du VPS> -all` |
| TXT | `sc1._domainkey.mon-domaine.fr` | le contenu entre guillemets de `sudo cat /etc/opendkim/keys/mon-domaine.fr/sc1.txt`, mis bout à bout |
| TXT | `_dmarc.mon-domaine.fr` | `v=DMARC1; p=none; rua=mailto:<votre adresse>` |

Dans l'interface de PulseHeberg, réglez le **DNS inverse** (PTR) de l'adresse IP du VPS sur `mail.mon-domaine.fr`. Sans lui, Gmail et Outlook rejettent les e-mails.

Le serveur ne reçoit pas d'e-mails. Activez chez votre registraire le **renvoi d'e-mails** de l'adresse de contact (`CONTACT_EMAIL`) et de l'expéditeur vers votre boîte personnelle : les réponses et les retours d'erreur vous arriveront.

### Brancher le site

Dans `/etc/systemd/system/seconde-classe.service`, mettez votre domaine dans `SITE_URL` et `EXPEDITEUR`. Prenez de préférence une adresse que votre registraire renvoie vers vous, par exemple `Seconde Classe <bonjour@mon-domaine.fr>`. Puis le récapitulatif quotidien des alertes, à 18 h :

```bash
sudo cp /var/www/seconde-classe/deploy/recapitulatif-seconde-classe.* /etc/systemd/system/
```

Mettez les mêmes `SITE_URL` et `EXPEDITEUR` dans `/etc/systemd/system/recapitulatif-seconde-classe.service`, puis :

```bash
sudo systemctl daemon-reload && sudo systemctl restart seconde-classe && sudo systemctl enable --now recapitulatif-seconde-classe.timer
```

### Tester

- Demandez « Mot de passe oublié ? » pour votre propre compte : l'e-mail doit arriver, et pas dans les indésirables.
- Sur [mail-tester.com](https://www.mail-tester.com), créez un compte sur le site avec l'adresse proposée, puis consultez la note : visez 9 sur 10 au moins.
- Vérifiez que l'adresse IP n'est sur aucune liste noire, par exemple sur [mxtoolbox.com/blacklists](https://mxtoolbox.com/blacklists.aspx).
- Suivez le journal : `sudo journalctl -u postfix -f` (une ligne `status=sent` par e-mail livré).

Après deux semaines sans souci, durcissez DMARC : `p=quarantine`.

### Roue de secours : passer par Brevo

Un serveur d'envoi neuf n'a pas encore de réputation. Gmail l'accepte bien quand SPF, DKIM, DMARC et le DNS inverse sont en place. Outlook et Hotmail sont plus méfiants avec les adresses IP de VPS. Si les e-mails y sont refusés ou classés en indésirables, Postfix peut passer par Brevo (gratuit jusqu'à 300 e-mails par jour), sans rien changer au site :

1. Créez un compte Brevo, déclarez le domaine et ajoutez les enregistrements DNS qu'il donne (SPF et DKIM de Brevo).
2. Mettez l'identifiant SMTP dans un fichier lisible par root seul :

   ```bash
   echo '[smtp-relay.brevo.com]:587 identifiant:clé-smtp' | sudo tee /etc/postfix/sasl_passwd >/dev/null && sudo chmod 600 /etc/postfix/sasl_passwd && sudo postmap /etc/postfix/sasl_passwd
   ```

3. Décommentez les lignes « Roue de secours » de `deploy/postfix/main.cf`, appliquez-les avec `postconf -e` comme plus haut, puis `sudo systemctl reload postfix`.
