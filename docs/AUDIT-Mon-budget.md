# BIG CE · Mon budget Premium — audit et version 1.0.3

**Verdict : oui, l'extension peut être installée sur big-ce.pf.** Installer la version corrigée
`dist/BIG-CE-Mon-budget-WordPress-1.0.3.zip` plutôt que la 1.0.1 d'origine.

- Aucun code malveillant, aucun envoi de données vers un service extérieur, aucun CDN.
- Le site ne casse pas : activation, désactivation, suppression et mise à jour testées sans erreur.
- Le **mode test est actif par défaut** : seuls les administrateurs et les comptes testeurs voient l'app.

## 1. Compatibilité avec big-ce.pf

| Élément | big-ce.pf | Exigence de l'extension |
|---|---|---|
| CMS | WordPress (thème `bigce`, extension `bigce-core`) | WordPress 6.3 ou plus |
| PHP | 8.3 | 8.0 ou plus |
| Partenaires | type de contenu `partenaire`, 516 fiches, rubriques `categorie` | utilisés automatiquement depuis la 1.0.2 |
| Espace Premium | `/mon-espace`, connexion WordPress standard, offre ouverte en janvier 2027 | rôle WordPress ou filtre (voir §6) |
| Sécurité HTTP | `camera=()` dans Permissions-Policy, pas de CSP | sans effet : la photo passe par l'appareil photo du téléphone, pas par la webcam du navigateur |

## 2. Ce qui a été contrôlé

**Bibliothèques embarquées.** Elles sont identiques à l'octet près aux versions officielles :

| Fichier | Source officielle | Résultat |
|---|---|---|
| `worker.min.js` | npm tesseract.js 7.0.0 | identique |
| `tesseract-core-*.js` et `.wasm` (4 fichiers) | npm tesseract.js-core 7.0.0 | identiques |
| `zxing-js.umd.js` | html5-qrcode, commit indiqué dans NOTICE.txt | identique |
| `fra.traineddata.gz` | tessdata_fast officiel (Tesseract) | identique une fois décompressé |

**Code PHP et JavaScript, lu en entier.**
- SQL : toutes les requêtes passent par `$wpdb->prepare` et aucune injection n'est possible (testé).
- API : réservée aux comptes autorisés, avec un jeton anti-CSRF WordPress. Chaque membre ne voit, ne modifie et ne supprime que ses propres tickets (testé).
- Affichage : tous les textes sont échappés. Une balise `<script>` dans un nom d'enseigne est neutralisée (testé).
- Administration : réservée aux administrateurs, avec un jeton sur chaque formulaire.
- Données : les photos ne quittent pas le téléphone. L'export et l'effacement RGPD de WordPress fonctionnent (testé).

**Banc d'essai.** WordPress 7.2, MariaDB, PHP 8.3, avec l'en-tête, le pied de page, les polices et le bouton
d'assistance réels du site, et les 516 partenaires publics importés.
- 32 contrôles d'API réussis : accès, validations, doublons, plafonds, isolation des comptes, limite de débit, RGPD.
- Tests dans le navigateur : 5 onglets d'administration, application sur ordinateur et sur iPhone, mode plein écran.
- Lecture OCR réelle d'un ticket PLASTIBOIS. Enseigne, date, heure, total, remise BIG CE, TVA et numéro ont été lus, et le partenaire a été reconnu.
- Aucun avertissement PHP avec la version finale (1.0.3, tous les tests rejoués).

## 3. Problèmes trouvés et corrigés

| Gravité | Problème dans la 1.0.1 | Correction en 1.0.2 |
|---|---|---|
| Moyenne | **Fraude aux points.** L'empreinte de la photo vient du navigateur. Un membre pouvait envoyer des « scans » inventés à l'API, jusqu'à 30 par minute, soit 43 000 par jour. En mode « crédit immédiat », ces points étaient crédités sans contrôle. | 5 tickets à points au plus par membre sur 24 h. Au-delà, le ticket compte dans le budget, sans points. 100 tickets au plus par membre sur 24 h. Les deux plafonds sont réglables par filtre. |
| Moyenne | **Risque de ralentir tout le site.** Si la table des tickets ne pouvait pas être créée, la réparation de la base (dbDelta) se relançait à chaque visite, sur toutes les pages. | La réparation n'a lieu qu'en administration. |
| Faible | Avertissement PHP `strlen(null)` sur PHP 8.1 et plus. Il deviendra une erreur en PHP 9. | Corrigé. |
| Faible | 2 réglages étaient relus dans la base à chaque page vue. | Chargés en mémoire avec les autres réglages (autoload). |

## 4. Optimisations et intégration au site

- **Doublon supprimé** : la police Manrope (164 Ko) disparaît. L'app utilise les polices du site, Figtree et Montserrat, déjà chargées par le thème.
- **Icônes** : 42 icônes inutilisées sur 76 ont été retirées. `icons.js` passe de 15 à 7 Ko.
- **Liens superflus** :
  - « Retour au site » est masqué quand le menu du site est visible. Il ne reste qu'en mode plein écran.
  - Le lien de démonstration pointait vers `bigce.pf`, un mauvais domaine. Il pointe maintenant vers `www.big-ce.pf`.
- **Logo** : en plein écran, le vrai logo BIG CE du thème remplace le pictogramme générique.
- **Bouton d'assistance du site** : sur mobile, il recouvrait le bouton « Profil » de la barre du bas. Il remonte maintenant au-dessus.
- **Partenaires** : en 1.0.1, l'annuaire était vide par défaut. En 1.0.2, il est relié aux fiches « partenaire » du site, et chaque fiche reçoit une catégorie d'après sa rubrique (Alimentation = Courses, Véhicules = Transport, Évasion = Loisirs…). Résultat : 512 enseignes reconnues.

### Couleurs alignées sur le site (1.0.3)

L'app reprend la charte de big-ce.pf, relevée dans la feuille de style du thème :

| Rôle | Couleur du site | Dans l'app |
|---|---|---|
| Fond | sable `#F7EFE2` | fond de l'app et de la page plein écran |
| Texte et titres | marine `#0C2350` | textes, bouton principal, notifications |
| Accent | bleu profond `#0B3C8C` | liens, montants validés, onglet actif, administration |
| Repères | lagon `#18C2D6` et `#8BE9EE` | barre de l'onglet actif, champ en cours de saisie, jauges |
| Action | soleil `#FFC72C` | bouton « Scanner », comme « Obtenir la carte » ; contour du focus clavier |

- **Formes du site** : boutons en pilule, en Montserrat gras ; cartes blanches arrondies (26 px) avec l'ombre marine du thème.
- **Bandeau d'accueil** : paysage de lagon en bleus du site, avec un soleil et une voile jaunes.
- **Écran « Se connecter »** et page plein écran : mêmes couleurs, avec un badge « BIG CE · PREMIUM » jaune.
- **Lisibilité** : tous les textes ont un contraste d'au moins 4,5:1 (norme WCAG AA). Le texte marine sur fond sable atteint 13,4:1. Les icônes trop claires (shopping, loisirs, autres) ont été foncées pour dépasser 3:1.
- Le vert « Courses » est gardé : chaque catégorie de dépense doit rester reconnaissable d'un coup d'œil.

## 5. Mode test (conservé et renforcé)

Le mode test est coché par défaut dans **Budget BIG CE › Démarrage et accès**. Qui voit quoi :

- **Visiteur** : l'écran « Se connecter ».
- **Membre Premium** : « Mon budget arrive bientôt pour les membres Premium ».
- **Administrateur ou compte testeur** : l'application complète, avec un bandeau « Mode test ».
- **Comptes testeurs** : les identifiants ou e-mails sont à saisir dans le champ prévu.
- **Ouverture** : le jour J, décocher « Mode test ».
- **Points** : la validation manuelle des points reste le réglage par défaut. Il est recommandé de la garder.
- **Démo** : le code de démonstration interne de l'app est conservé.

## 6. Ce qu'il reste à faire de votre côté

1. **Sauvegarder** le site et la base de données avant l'installation.
2. Installer le ZIP : Extensions › Ajouter › Téléverser une extension, puis activer.
3. Ouvrir Budget BIG CE › Démarrage et accès, laisser « Mode test » coché et ajouter les comptes testeurs.
4. La page « Mon budget BIG CE » est créée **en brouillon** (adresse `/mon-budget-premium/`). La publier pour les essais : en mode test, elle reste fermée aux membres.
5. Tester sur un vrai iPhone et un vrai Android, avec de vrais tickets de plusieurs caisses.
6. Dans l'onglet Partenaires, régler les 2 noms ambigus (**BEAUTY SUCCESS** et **YUNE TUNG**, présents chacun sur deux fiches). Ajouter des alias quand le nom imprimé en caisse diffère du nom de la fiche.
7. **Avant d'ouvrir aux membres** (janvier 2027), dire à l'extension qui est Premium. Je n'ai pas accès au code de `bigce-core`, qui crée les espaces Premium.
   - Si `bigce-core` donne un **rôle** WordPress aux membres Premium, choisir ce rôle dans « Rôle Premium ».
   - Sinon, le développeur ajoute ce filtre, en remplaçant la condition par le vrai test de `bigce-core` :

   ```php
   add_filter('bigce_budget_is_premium', function ($allowed, $user_id) {
       return $allowed || (bool) get_user_meta($user_id, 'CLE_PREMIUM_DE_BIGCE_CORE', true);
   }, 10, 2);
   ```
8. Si l'hébergeur a un cache serveur, exclure la page `/mon-budget-premium/`. L'extension envoie déjà les en-têtes « ne pas mettre en cache ».

## 7. Choix laissés tels quels

- **Moteur OCR sans SIMD** : les 3 Mo sont conservés, car ils sont nécessaires sur les iPhone plus anciens (iOS < 16.4). Un seul moteur est téléchargé par appareil.
- **Désinstallation** : supprimer l'extension ne vide pas la base, pour éviter toute perte accidentelle de tickets.
- **Licences** : les fichiers de licence des bibliothèques sont conservés, comme la loi l'exige.

## 8. Limites du test

- Le banc d'essai simule `bigce-core` et le thème. L'en-tête, le pied de page, les polices et les styles réels du site ont été copiés, mais pas leur code PHP.
- Aucun test n'a été fait sur un vrai téléphone ni chez votre hébergeur. Les étapes 1, 5 et 7 du §6 restent donc nécessaires.

Captures du banc d'essai (version 1.0.3) dans `docs/captures/` :
- `ordinateur-accueil.jpg` : l'app sous l'en-tête du site ;
- `ordinateur-scan-ticket.jpg` : vérification d'un ticket lu par l'OCR ;
- `mobile-accueil.jpg` : l'app sur iPhone ;
- `visiteur-connexion.jpg` : l'écran d'un visiteur non connecté ;
- `membre-pendant-mode-test.jpg` : ce que voit un membre Premium tant que le mode test est actif ;
- `admin-demarrage-acces.jpg` : l'onglet de réglage du mode test et des comptes testeurs.
