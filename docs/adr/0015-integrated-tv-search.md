# ADR 0015 — Clavier TV intégré et en-tête des routes

Statut : accepté, 2 décembre 2026. Précise la recherche de l’ADR 0013.

## Problème

Le clavier système Android recouvre les résultats, alors que le champ occupe déjà une colonne à gauche. L’en-tête secondaire affiche un bouton Retour gris disproportionné et des commandes sans alignement commun avec le contenu.

## Décision

La recherche conserve la largeur de 1104 unités et reste indépendante des pages Films/Séries et du menu Genres. À gauche, un clavier de 264 unités présente les 26 lettres et 10 chiffres sur six colonnes, avec Espace et Effacer. Trois suggestions au maximum apparaissent dessous, dédupliquées et issues des titres et genres des services actifs. Aucune suggestion d’acteur, aucun historique ni classement externe n’est inventé.

À droite, la requête est un simple texte non sélectionnable au-dessus des résultats en grille de quatre affiches verticales. Aucun TextInput ni champ manuel n’est monté. À la demande suivante de l’utilisateur, la recherche affiche désormais tout le catalogue disponible de A à Z lorsque la requête est vide. Trois commandes Tout / Films / Séries sont placées entre le clavier et les suggestions. Le type et le texte se combinent, sans effacer la requête lors d’un changement de type ; le défilement revient au début. Les suggestions sont issues du type sélectionné. Type, requête et sélection sont conservés au retour d’une fiche. Effacer la requête retrouve le catalogue du type choisi. Le tri français ignore la casse et les accents, avec un départage par clé.

La saisie physique est reçue par `SkyPlaySearchInputView`, conteneur natif passif activé uniquement sur cette route. `MainActivity.dispatchKeyEvent` lui transmet les caractères imprimables et les suppressions, indépendamment du focus courant. Les flèches, OK, Retour et Menu conservent leurs fonctions. Les accents composés sont traités avant émission des caractères ; les répétitions sont prises sur ACTION_DOWN et la relâche correspondante est consommée. Les événements sont validés en JavaScript. Le menu global suspend la capture native et une garde synchrone rejette aussi les événements tardifs avant le prochain rendu React. La saisie replace le focus sur une touche stable avant de modifier les résultats.

Les touches et suggestions utilisent les commandes Metro existantes : focus natif, retour visuel natif sur Android, sans contour blanc ni agrandissement. Elles sont des cibles auxiliaires enregistrées et n’écrasent pas le résultat principal mémorisé. Le panneau global revient sur la touche exacte. Une suggestion ou un effacement transfère le focus vers la première touche avant de retirer sa propre cible. Requête, résultat sélectionné et défilement vertical restent conservés après une fiche. La requête est bornée à 80 caractères.

`ScreenHeader` aligne Retour et contexte à gauche, puis Recherche si pertinente et Navigation à droite, sans logo. Les contenus des boutons remplissent leur hauteur et sont centrés dans leur surface de focus. Son espacement reprend celui de l’accueil via `theme.layout` : même largeur de coquille, hauteur, padding des commandes et marges des barres de catégories. Les règles natives du rail et des outils du dashboard sont conservées.

## Validation et limites

Les tests vérifient les éditions par touches, espace et suppression, l’application d’une suggestion réelle, la normalisation des accents, les résultats multi-type, la restauration après fiche et après panneau global, l’absence de champ éditable et le traitement des événements de saisie hors champ, y compris pendant l’ouverture du menu. Ils ne constituent pas une validation physique du clavier Android, de FocusFinder ou de la saisie Bluetooth. Aucun bundle, APK, installation ni aperçu n’est exécuté conformément à la consigne utilisateur. La capture physique nécessite le nouvel APK ; le repli sans ce composant conserve le clavier à l’écran, sans prétendre recevoir les touches physiques. Le routage Kotlin, les accents et le parcours D-pad sur Android 11 restent à vérifier dans une compilation ultérieure.
