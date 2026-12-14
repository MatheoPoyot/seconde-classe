# Audit avant la bêta — 14 décembre 2026 (v0.8.0)

Skills utilisés : `agent-skills:security-and-hardening`, `impeccable` (audit), `ui-ux-pro-max` (guidelines UX),
`agent-skills:shipping-and-launch`, plus un banc Playwright + axe-core (WCAG 2.2 AA).

**Mise à jour :** les points 1 à 4 de « À corriger avant la bêta » sont corrigés (branche `correctifs-avant-beta`).
Revérifié ensuite : 18 tests, aucune violation axe sur les 120 passages d'écrans, 30/30 étapes de parcours, et aucun
débordement horizontal sur téléphone avec un texte de 100 à 200 %. Restent ouverts : le point 5, le déploiement et ce qui t'attend.

## Ce qui a été vérifié

| Vérification | Résultat |
|---|---|
| Tests serveur (`npm test`, vraie base PostgreSQL) | 17/17 |
| Typage (`npm run types`) | OK |
| `npm audit`, `osv-scanner`, `npm audit signatures` | 0 vulnérabilité, 110 attestations vérifiées |
| `gitleaks` sur tout l'historique | aucun secret |
| Parcours complets dans Chromium au format téléphone, avec puis **sans** JavaScript : inscription, activation par e-mail, rejoindre un établissement, publier avec photo, recherche, favori, contacter, message avec numéro (avertissement), alerte, signalement, export RGPD, mot de passe oublié, réponse de la vendeuse, décision de modération | 30/30 étapes |
| 30 pages × 4 rôles (visiteur, vendeuse, acheteur, modérateur) × 4 largeurs (360, 390, 768, 1280) | 120 passages : 0 erreur JS, 0 débordement horizontal |
| Sondes de sécurité sur le site qui tourne : annonce/conversation/modération d'un autre, CSRF, redirections ouvertes | tout est refusé |

## À corriger avant la bêta (petits correctifs)

1. **[Sécurité, moyen] Le prénom sert à envoyer du spam au nom de ton domaine.** À l'inscription, le prénom est libre
   (40 caractères : liens, chiffres, sauts de ligne compris) et recopié dans l'e-mail d'activation (« Bienvenue {prénom} ! »),
   envoyé à l'adresse que l'on veut. Avec 20 inscriptions par heure et par IP, quelqu'un peut faire envoyer « Bienvenue
   Gagnez 500 € sur arnaque.fr ! » depuis `matheopoyot.fr`, le domaine que partagent tous tes sites.
   Correctif : n'accepter dans le prénom que des lettres, espaces, tirets et apostrophes (`server.js:1249` et `:1374`).
   Ça règle aussi les sauts de ligne, qui passent aujourd'hui (`texte()` garde `\n` et `\r`).
2. **[Accessibilité, P1] Anneau de focus trop pâle.** Le contour global est bon (3 px, contraste 8,3:1), mais les boutons, les champs
   et les cartes d'annonce le remplacent par `ring-ring/50` : 2,5:1 sur le fond crème, sous le minimum de 3:1 (WCAG 1.4.11).
   Correctif : `ring-ring` à pleine opacité (composants `ui/button`, `ui/input`, `CarteAnnonce.tsx:21`).
3. **[Accessibilité, P2] Barre « Contacter » sur téléphone avec un grand texte.** À 150 % de taille de texte (réglage courant
   sur Android), le bouton favori sort de l'écran (86 px de trop) ; à 200 %, 235 px. Les deux barres fixes du bas
   prennent alors un tiers de l'écran. Correctif : laisser la barre passer à la ligne, ou retirer le prix quand la place manque.
4. **[Accessibilité, P3]**
   - Lien du compte : `aria-label="Mon compte (Inès)"` alors que le texte visible est « Inès » (WCAG 2.5.3).
     Mettre le texte visible en tête : « Inès, mon compte ».
   - Résultats d'une recherche : les cartes sont en `h3` sans `h2` au-dessus ; conversation sur téléphone : pas de `h1`.
5. **[Sécurité, faible]** L'accusé de réception d'un signalement par un visiteur part à l'adresse saisie et cite le titre
   de l'annonce. Ce titre est écrit par l'auteur de l'annonce : il peut donc servir à du spam, mais l'auteur est connu
   et chaque envoi est limité. Option : remplacer le titre par « l'annonce n° X ».

## Déploiement sur ton VPS : `deploy/` a été écrit pour un serveur vide

Constaté en lecture seule sur le VPS : 9 sites, nginx sans `default_server`, Postfix en écoute locale déjà relié à
OpenDKIM (`Domain matheopoyot.fr`, sélecteur `kaboom1`), Node 26, PostgreSQL 15, ports 3010 à 3100 pris (3000 libre).

1. **Le bloc `default_server` de `deploy/nginx.conf`** (avec `ssl_reject_handshake on`) deviendrait le serveur par défaut
   de **tous** tes sites. À retirer pour ce VPS.
2. **`deploy/postfix/main.cf` écraserait le Postfix que kaboom utilise déjà.** Ne pas l'installer : le site peut envoyer
   tel quel par `smtp://127.0.0.1:25?ignoreTLS=true`.
3. **DKIM :** OpenDKIM ne signe que `matheopoyot.fr`, pas ses sous-domaines. Expéditeur à prendre en `@matheopoyot.fr`
   (par exemple `Seconde Classe <seconde-classe@matheopoyot.fr>`), sinon il faut ajouter le sous-domaine à OpenDKIM.
4. **Variables encore d'exemple dans `seconde-classe.service` :** `SITE_URL` (`ton-domaine.fr` : le site refuse de démarrer,
   c'est voulu), `EXPEDITEUR`, `CONTACT_EMAIL=contact@exemple.fr`. Chemins en `/srv/seconde-classe` alors que tes sites
   sont dans `/var/www/<site>`. `server_name` et certificat à adapter (sous-domaine `seconde-classe.matheopoyot.fr` ?).
5. **À surveiller :** le VPS a 1 Go de RAM et utilise déjà 822 Mo de swap. Le site ajoutera ~100-150 Mo, plus ~90 Mo
   pendant le traitement d'une photo de 48 Mpx (mesuré : sous le plafond `MemoryMax=512M`). Disque : 6,4 Go libres,
   or les photos sont en base et la sauvegarde garde 14 copies complètes. Rien de bloquant à l'échelle d'une bêta.

## À toi (pas du code)

- Pages légales : remplir les passages surlignés (éditeur, hébergeur PulseHeberg, contact, durée de conservation)
  et les faire relire. Elles affichent encore « Version de travail ».
- Une vraie adresse de contact (`CONTACT_EMAIL`) et un modérateur (`npm run moderateur`).
- Les points laissés par la revue Fable : redemander le mot de passe à l'activation, avis d'un membre bloqué,
  double « Publier » sans JS, sauvegardes de 6 mois absentes de la politique de confidentialité.

## UI : audit impeccable

| # | Dimension | Note | Point principal |
|---|---|---|---|
| 1 | Accessibilité | 3 | Anneau de focus à 2,5:1 ; barre « Contacter » à grand texte |
| 2 | Performance | 3 | Rendu serveur, images en lazy, photos réencodées ; JS de 133 Ko gzip (React + Radix), correct |
| 3 | Thème | 3 | Jetons de couleur dans `styles.css` ; pas de mode sombre, écarté volontairement |
| 4 | Responsive | 3 | 0 débordement de 360 à 1280 px ; seul le grand texte casse la barre du bas |
| 5 | Cohérence | 4 | Identité « Cahier modernisé » tenue partout |
| **Total** | | **16/20** | **Bon** |

Le détecteur relève le fond crème et les lignes de cahier en dégradé répété : c'est l'identité choisie (maquettes du
design system), donc des faux positifs ici. Il ne trouve aucun problème de contraste de texte ni de texte trop petit.
Il signale aussi quelques mots seuls en fin de paragraphe : `text-wrap: pretty` les corrigerait.

## UX (guidelines ui-ux-pro-max)

Ce qui marche : messages d'erreur en tête de formulaire avec liens vers les champs, plus les erreurs sous chaque champ ;
double envoi bloqué avec JavaScript ; message de contact pré-rempli ; après l'activation, invitation à ajouter
sa ville et l'établissement ; avertissement quand on écrit un numéro ou un lien ; états vides avec une action.
À améliorer :
- **P3** Dans « Donner », l'exemple du titre (« Lot de 12 cahiers grands carreaux ») est presque aussi foncé qu'une
  vraie saisie : on peut croire le champ déjà rempli. Préfixer « Ex. : » suffit.
- **P3** Après la publication, on arrive sur « Mes annonces » : un lien « Voir l'annonce » ou « Partager à l'école »
  dans le message de succès aiderait le bouche-à-oreille.

## Pas vérifié

- La délivrabilité réelle des e-mails depuis le VPS (SPF, DKIM, PTR, port 25 sortant).
- Safari, Firefox et de vrais téléphones : seul Chromium a été émulé aux largeurs de téléphone.
- Les Core Web Vitals en conditions réelles (Lighthouse).
