# Seconde Classe

Le site d'annonces de l'école : les parents donnent ou revendent les fournitures de leurs enfants, selon l'objet.
Design : les couleurs et les polices du design system « Seconde Classe » (l'esprit cahier d'écolier), avec des composants [shadcn/ui](https://ui.shadcn.com) et Tailwind CSS.

- **Chercher** : recherche sans accents ni majuscules, catégories, filtres (don ou vente, niveau, état, prix maximum), distance autour de sa ville, tri, pages, favoris (sans recharger la page).
- **E-mails** : nouveaux messages (au plus un par heure et par conversation, sans le texte du message), récapitulatif quotidien des alertes à 18 h, décisions de modération et suites des signalements. Préférences dans Mon compte, désabonnement en un clic. En production, le site remet ses e-mails au Postfix du serveur, qui les signe (DKIM) : voir [deploy/README.md](deploy/README.md), étape 9.
- **Alertes** : une recherche suivie, créée depuis Chercher, une annonce (« annonces semblables ») ou un établissement. Chaque annonce déposée est comparée aux alertes des autres membres (`alertes_resultats`) ; la cloche de l'en-tête compte les nouveautés, la page « Mes alertes » les montre, et elles portent un badge « Nouveau » à l'ouverture. Renommer, mettre en pause, modifier les critères, supprimer ; 20 alertes au plus.
- **Page d'une annonce** : photo, prix ou « À donner », vendeur et ses avis, conseils de remise, contact, signalement, annonces de la même catégorie. Le lieu de remise n'est montré qu'aux membres connectés.
- **Donner** : dépôt avec vérification de chaque champ, une photo (réencodée par le serveur : réduite, sans métadonnées ni position GPS), modification, réserver, marquer comme donné ou vendu, supprimer.
- **Messages** : une conversation par annonce et par acheteur, messages non lus, avis après un échange. Bloquer ou signaler l'autre personne ; un avertissement s'affiche sous un message qui contient un numéro, un e-mail, un moyen de paiement ou un lien.
- **Compte** : inscription réservée aux adultes et activée par un lien reçu par e-mail (même réponse que l'adresse soit inscrite ou non), connexion, mot de passe oublié, changer de mot de passe ou d'adresse, se déconnecter de tous les appareils, ville, avis reçus, export de ses données (RGPD), suppression du compte (mot de passe redemandé). Supprimer un compte l'anonymise : les messages restent chez l'autre personne, signés « Membre supprimé ».
- **Modération** (`/moderation`, réservé aux modérateurs nommés par `npm run moderateur -- <e-mail>`) : signalements des membres et des visiteurs, groupés par annonce ou par membre ; masquer une annonce, suspendre un compte ou classer sans suite. Chaque décision est motivée et la personne concernée en voit le motif (DSA). Journal des décisions, annulation possible.
- **Obligations légales** : signalement ouvert aux visiteurs (nom, e-mail, bonne foi), journal d'identification (adresse IP et port de chaque publication, un an), purge quotidienne de ce qui a plus d'un an, pages Mentions légales, Conditions d'utilisation et Confidentialité (brouillons à compléter).
- **Établissements** : chacun choisit jusqu'à trois écoles, collèges ou lycées dans l'annuaire officiel de l'Éducation nationale, avec des suggestions pendant la frappe (« jules ver nant ») ; celles où des familles sont déjà inscrites viennent en premier. Une annonce peut s'adresser aux familles d'une école ; le filtre « Mes établissements » les retrouve. Chaque établissement a sa page, visible des membres connectés, avec un lien à partager (WhatsApp, partage du téléphone) et une affiche à imprimer avec QR code. Les visiteurs y voient une invitation à s'inscrire.

Node.js 24.7 ou plus et PostgreSQL. Serveur : `express`, `pg`, `sharp` (photos), `qrcode-generator` (affiches). Front : React, shadcn/ui (Radix), Tailwind CSS et les icônes Lucide, construits par Vite.

## Comment le front est fait

- `server.js` garde les routes, le SQL et la sécurité. Chaque page appelle `rendre(req, res, { vue, props })`.
- `front/entree-serveur.tsx` rend la vue React en HTML (`renderToString`) et joint ses `props` en JSON. `front/entree-client.tsx` hydrate ensuite la page dans le navigateur.
- **Le site marche sans JavaScript** : chaque action est un vrai formulaire ou un lien. JavaScript ajoute les fenêtres, l'aperçu en direct du dépôt, les filtres appliqués aussitôt, le partage et la copie.
- **Sans rechargement** (`front/navigation.ts`) : avec JavaScript, les liens et formulaires du site passent par `fetch` avec l'en-tête `X-Navigation: 1`. `rendre()` répond alors par les données de la page en JSON, une redirection par `{ redirection }`, et React affiche la nouvelle page. Les routes ne changent pas : une page qui marche sans JavaScript marche aussi sans rechargement.
- **Le JSON d'hydratation est lisible par tout le monde.** Une route n'y met que ce que sa page montre (voir `pourCarte`, `pourMoi`) : jamais de ligne SQL brute, d'identifiant de membre, de coordonnées, ni le lieu de remise ou l'école d'une annonce pour un visiteur.
- `front/vues/` : une vue par page. `front/composants/` : le cadre (en-tête, onglets du téléphone), la carte d'annonce, les champs. `front/components/ui/` : les composants shadcn, adaptés (zones tactiles de 44 px, texte de 16 px). `front/styles.css` : les couleurs du cahier en variables.
- `commun.js` : les catégories, niveaux, prix et dates, partagés par le serveur et le front.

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
DATABASE_URL=postgres://postgres:dev@localhost/seconde_classe npm run dev
```

Puis ouvrir http://localhost:3000. `npm run dev` reconstruit le front et relance le serveur à chaque modification ; `npm run build` puis `npm start` font la même chose une seule fois. `npm run types` vérifie les types du front.

Les e-mails : sans `SMTP_URL`, ils s'affichent dans la console, liens compris (pour activer un compte, par exemple). Pour les voir mis en forme, lancez une boîte de test Mailpit :

```bash
docker run -d --name seconde-classe-mail -p 127.0.0.1:1125:1025 -p 127.0.0.1:8125:8025 axllent/mailpit
```

puis ajoutez `SMTP_URL=smtp://127.0.0.1:1125` devant `npm run dev`, et ouvrez http://localhost:8125. Le récapitulatif des alertes se lance à la main avec `npm run recapitulatif`.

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

- **E-mails** : les retours d'erreur (adresses mortes) et les plaintes pour spam ne sont pas traités par le site ; ils arrivent dans la boîte de l'expéditeur, renvoyée par le registraire.
- **Pages légales** : les passages surlignés (éditeur, hébergeur, durée de conservation des décisions de modération) sont à compléter, et les textes à faire relire. L'adresse de contact vient de `CONTACT_EMAIL`.
- **Modération** : pas de double authentification pour les modérateurs, pas d'e-mail pour prévenir l'auteur d'un signalement ou la personne sanctionnée (il faudra le lot E-mails).
- Une seule photo par annonce ; les messages ne s'actualisent pas sans recharger la page.
- Les établissements viennent de l'annuaire ouvert data.education.gouv.fr. S'il ne répond pas, on ne peut pas en ajouter de nouveau ; ceux déjà choisis restent. La distance se calcule depuis la ville du membre, pas encore depuis son école.
- La ville est vérifiée par le service public geo.api.gouv.fr. S'il ne répond pas, l'annonce est quand même publiée, mais sans distance.
- Les limites de débit sont gardées en mémoire : elles repartent de zéro quand le site redémarre.
