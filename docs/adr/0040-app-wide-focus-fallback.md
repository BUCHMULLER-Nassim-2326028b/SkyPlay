# 0040 — Frontières de focus et repli D-pad partagés

Statut : accepté.

## Contexte

Les écrans à rail React et contenu indépendant doivent partager une hiérarchie de focus : Haut depuis le bord supérieur du contenu rejoint le rail avant les commandes d’en-tête. Les commandes d’en-tête sont parfois plus proches géométriquement que le rail et peuvent détourner la navigation spatiale native. En parallèle, React Native peut consommer une flèche sans transférer le focus.

## Décision

`CategoryRailBar` enregistre automatiquement sa cible comme frontière dans le `FocusScope` partagé lorsqu’il utilise le contrôleur React.
Le registre mesure les cibles de contenu, ignore les commandes de rôle `tool`, puis donne `nextFocusUp` au rail aux cibles situées au bord supérieur de chaque colonne.
Il donne aussi `nextFocusDown` des outils de l’en-tête placés au-dessus du rail et dans son faisceau horizontal, ainsi que `nextFocusUp` du rail vers l’outil d’en-tête le plus proche. Lors d’un déplacement, seule la cible focalisée est remesurée ; les autres géométries sont conservées jusqu’à une mise à jour de layout. Les rails qui utilisent le contrôleur natif conservent leurs règles actuelles.

Après une flèche D-pad, `MainActivity` retente aussi la recherche spatiale native au prochain tour UI si le dispatch n’a pas déplacé le focus, et seulement si la cible d’origine porte toujours le focus. Cette seconde voie préserve les pièges `TVFocusGuideView` et les contrôleurs directionnels dédiés.

## Conséquences

Les rails React, y compris les écrans secondaires, utilisent la même règle de frontière sans cible codée en dur propre à un écran. Le trajet vers les outils reste hiérarchisé après le rail. Le comportement doit encore être validé sur Android TV ; aucun test, lint ni build n’a été exécuté.
