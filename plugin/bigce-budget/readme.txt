=== BIG CE · Mon budget Premium ===
Requires at least: 6.3
Requires PHP: 8.0
Stable tag: 1.0.3
License: GPL-2.0-or-later

Espace personnel en F CFP pour les membres Premium. Les photos des tickets, le texte brut et les valeurs des codes restent dans le navigateur. Le serveur rapproche l’enseigne de l’annuaire et enregistre les champs du ticket après confirmation.

== Mode test (actif par défaut) ==

Tant que la case « Mode test » est cochée dans Budget BIG CE, puis Démarrage et accès, seuls les administrateurs et les comptes listés dans « Comptes testeurs » (identifiant ou e-mail) ouvrent Mon budget. Les membres Premium connectés voient « Mon budget arrive bientôt ». Un bandeau « Mode test » s’affiche dans l’application. Le jour de l’ouverture, décocher la case, vérifier le rôle Premium, puis publier la page.

== Mise en service ==

1. Tester d’abord sur une installation de préproduction sous HTTPS. Installer le ZIP via Extensions, puis activer l’extension sur le site concerné. Sauvegarder le site et la base avant la mise en service. En multisite, activer site par site.
2. Ouvrir Budget BIG CE, puis Démarrage et accès. L’extension crée le rôle bigce_premium et le brouillon « Mon budget BIG CE » avec le code court [bigce_budget]. La page conserve le menu du thème en haut. La navigation de Mon budget se trouve en bas de l’écran, sur téléphone et sur ordinateur. Choisir un modèle de page avec en-tête dans le thème. Le même code peut être inséré dans une page du thème. Sur une même page, n’utiliser le code qu’une fois.
3. Choisir le rôle réservé aux abonnés payants. L’extension ne gère ni les paiements ni les échéances. Le système d’abonnement doit attribuer et révoquer le rôle. Si le site conserve un rôle générique, le filtre bigce_budget_is_premium reçoit la décision booléenne, l’ID du compte et l’objet WP_User. Renvoyer la décision d’accès d’après l’abonnement actif. Les administrateurs dotés de manage_options ont accès à leur propre tableau et aux réglages.
4. Relier les partenaires. Sur big-ce.pf, le type « Partenaires » (partenaire) est choisi automatiquement et chaque fiche reçoit une catégorie d’après sa rubrique du site (Alimentation = Courses, Restaurants = Restaurants, Véhicules = Transport, Maison = Maison, Beauté et bien-être = Santé, Évasion = Loisirs, Shopping = Shopping, Services = Autres). Ailleurs, choisir un type de contenu personnalisé contenant les partenaires actifs. L’extension reconnaît les titres publiés sans mot de passe. Un contrat expiré doit être retiré de cette source. En l’absence d’un tel type de contenu, utiliser le catalogue manuel ou le filtre bigce_budget_directory_entries documenté dans includes/directory.php. Ne pas déclarer deux fois la même enseigne par des sources différentes.
5. Exclure du cache public la page personnalisée et les routes du module. Garder les ressources et l’API sur le même domaine, protocole et port que la page. Vérifier la disponibilité du modèle .gz, des workers et des fichiers .wasm. Les remarques de déploiement sont dans assets/vendor/NOTICE.txt. Conserver la structure des dossiers. Ne pas concaténer ces scripts et ne pas les déporter sur un CDN externe.
6. Prévisualiser en administrateur. Sur la copie de test, publier la page pour les essais membres. Vérifier sur deux comptes Premium, un compte ordinaire et un visiteur. Contrôler l’expiration d’un abonnement. Tester des tickets de plusieurs caisses sur iPhone et Android avant d’ouvrir la page sur le site public.

== Mise à jour depuis la version 1.0.0 ==

Le menu du site réapparaît par défaut, y compris si l’ancien réglage plein écran était coché. Pour masquer volontairement ce menu sur la page dédiée, ouvrir Budget BIG CE, puis Démarrage et accès, cocher « Masquer le menu du site » et enregistrer. Ce choix sera conservé. Le code court intégré à une autre page conserve toujours son thème.

== Catalogue et catégories ==

Dans Partenaires, coller le CSV en UTF-8, avec une ligne par enseigne et au maximum 512 Kio. L’enregistrement remplace les lignes du champ. Exemple fictif à adapter.

Nom;Alias;Catégorie;ID WP
Café du Quai;CAFE DU QUAI PAPEETE|SARL DU QUAI;food;123

L’ID rattache les alias à la fiche publiée. Avec un ID, une catégorie vide conserve la rubrique du site. Si la fiche est retirée, ses alias sont suspendus. Laisser le dernier champ vide uniquement pour une entrée autonome. La comparaison utilise le nom complet normalisé. Les libellés ambigus ne déclenchent aucun point. Utiliser le champ de test avec les libellés réels des caisses. Les nouvelles correspondances concernent les prochains enregistrements.

groceries = Courses, food = Restaurants, transport = Transport, home = Maison,
health = Santé, leisure = Loisirs, shopping = Shopping, other = Autres.

== Suivi et attribution de points ==

Le tableau utilise la date du ticket, en francs entiers. Pour un avoir, saisir un TTC négatif. Le TTC payé tient déjà compte des remises. Les remises BIG CE et les autres réductions sont suivies séparément. Si le HT et la TVA sont tous les deux indiqués, leur somme doit correspondre au TTC à 2 F près. Vérifier la photo avant l’enregistrement. Après validation, le membre peut reclasser le ticket ou le supprimer pour le ressaisir.

Le barème initial est de 10 points par scan partenaire positif, dans la limite de 5 tickets à points par membre sur 24 heures (filtre bigce_budget_daily_point_tickets). Au-delà, le ticket entre dans le budget sans points. Un membre enregistre au plus 100 tickets sur 24 heures (filtre bigce_budget_daily_tickets). Il est modifiable de 0 à 10 000. Le réglage 0 suspend les nouvelles attributions. Les saisies manuelles, les avoirs et les achats hors réseau ne donnent aucun point. Dans Points, vérifier le justificatif ou la référence auprès de l’enseigne avant de valider, de refuser ou de retirer un crédit. Le barème appliqué reste celui du jour de l’enregistrement. Supprimer un ticket retire ses points.

Le mode immédiat optionnel exige une référence. Les données saisies et l’empreinte envoyée par le navigateur ne constituent pas une preuve d’achat. Les contrôles sur la photo identique et sur le triplet partenaire, date et référence limitent les doublons. Une nouvelle photo ou une autre référence peut échapper à ces contrôles. Conserver la validation manuelle pour tout avantage de valeur. Le solde interne ne permet aucune conversion ni aucun paiement.

== Affichage et données ==

Textes permet de personnaliser huit champs, dont le lien Premium et le bouton du scanner. Bannières gère jusqu’à 20 visuels issus de la médiathèque. Un visuel actif est choisi au hasard au chargement, selon les dates incluses à Tahiti. Format conseillé de 1 600 × 360 pixels.

Le navigateur traite les images jusqu’à 20 Mo. JPEG ou PNG conseillés. L’enseigne est envoyée à l’API pour vérification pendant la saisie. Après confirmation, le serveur conserve les champs structurés, les empreintes dérivées pour les scans et les décisions de validation. Une photo ne peut pas être récupérée depuis l’administration. Le lecteur de QR et de codes-barres affiche le contenu, sans ouvrir de lien, sans créer de ticket et sans créditer de points.

La table {préfixe}bce_receipts stocke les tickets. Les budgets sont dans les métadonnées utilisateur. L’API WordPress bigce-budget/v1 utilise la session WordPress et un jeton REST pour la page. Les tickets sont paginés par 25, avec un plafond de 30 ajouts par minute et par compte. Vérifier également la base MySQL ou MariaDB de l’hébergeur. L’extension n’installe aucun service tiers.

Les outils WordPress d’export et d’effacement des données personnelles intègrent les tickets et budgets. La suppression du compte efface les données du module quand celui-ci est actif. À l’expiration d’un abonnement, le retrait du rôle suspend l’accès et conserve les données. Fixer la durée de conservation, prévoir l’effacement et adapter l’information des membres avant publication. La désactivation et la suppression des fichiers du module ne purgent pas la base. Pour interrompre la diffusion, remettre la page en brouillon, désactiver le module et vider les caches concernés.

Les notices des dépendances se trouvent dans assets/vendor et assets/lucide.txt.

== Journal des modifications ==

= 1.0.3 =
* Couleurs accordées au site big-ce.pf : bleu marine, bleu profond, lagon et jaune soleil sur fond sable.
* Bouton « Scanner » jaune soleil comme les boutons principaux du site, boutons en pilule, cartes blanches à ombre bleutée.
* Bandeau du budget redessiné en lagon bleu, écran de connexion et page plein écran aux couleurs du site.
* Contraste renforcé des icônes Shopping, Loisirs, Autres et des chevrons (au moins 3:1).

= 1.0.2 =
* Mode test activé par défaut, avec liste de comptes testeurs et bandeau dans l’application.
* Annuaire relié par défaut aux fiches « partenaire » du site, catégories déduites des rubriques.
* Plafonds sur 24 heures : 100 tickets et 5 tickets à points par membre.
* La réparation de la table ne s’exécute plus qu’en administration, jamais à chaque visite du site.
* Options lues à chaque page chargées en mémoire (autoload), sans requête SQL supplémentaire.
* Polices du thème (Figtree, Montserrat) à la place de Manrope : 164 Ko de moins à télécharger.
* Logo officiel du thème dans l’en-tête plein écran.
* Icônes inutilisées retirées. Lien « Retour au site » masqué quand le menu du site est visible.
* Bouton d’assistance du thème remonté au-dessus de la barre de navigation de Mon budget.
