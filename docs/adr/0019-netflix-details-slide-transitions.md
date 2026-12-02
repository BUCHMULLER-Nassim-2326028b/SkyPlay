# ADR 0019 — Fiche détail Netflix, épisodes et slides sans rotation 3D

Statut : accepté, 2 décembre 2026.

## Problème

L’ouverture d’une fiche de contenu déclenchait une rotation 3D de départ (`160 ms`) suivie d’une rotation `Turnstile` (`340 ms`) avec perspective et mesure `measureInWindow`, ce qui ralentissait la navigation sur Android TV. Par ailleurs, la fiche affichait directement toutes les sources en bas d’écran et ne proposait pas de liste d’épisodes pour les séries.

## Décision

1. **Suppression de la rotation 3D (`Turnstile` et rotation de départ)** : toutes les routes secondaires utilisent `Panorama`, piloté sur `useNativeDriver: true` avec `renderToHardwareTextureAndroid` et une courbe non linéaire flottante (`Easing.bezier(0.2, 0, 0.2, 1)` combinant translation et fondu d’opacité). L’activation d’une tuile navigue immédiatement sans délai préalable ni mesure de fenêtre.
2. **Fiche détail inspirée de Netflix dans le thème Metro** : `DetailBackdrop` affiche l’illustration en arrière-plan pleine largeur avec un voile progressif sombre à gauche. `DetailsScreen` présente à gauche le type, le titre, les métadonnées (année, genres, durée ou nombre d’épisodes, qualité) et une pile verticale d’actions (`Lire`, `Épisodes` pour les séries avec épisodes, `Favoris`). Les angles droits et la palette Metro restent inchangés.
3. **Épisodes et sélecteur de sources à la demande** : le SDK ajoute un champ optionnel `episodes` sur `MediaSchema` (sans casser les plugins existants). Pour une série avec épisodes, `Épisodes` ouvre une liste virtualisée (`FlatList`) dédiée. Lorsqu’un contenu ou épisode propose plusieurs sources, le clic sur l’action de lecture ou sur un épisode ouvre un panneau latéral de sélection (`SourcePicker`) piégeant le focus et restaurant le focus exact sur l’élément déclencheur à la fermeture ou au Retour. Avec une seule source, la lecture de démonstration démarre directement sans sélecteur intermédiaire.

## Validation et limites

Le sélecteur est composé sur le canevas racine, au même niveau que la navigation globale, hors du conteneur animé de la fiche. Il n’utilise plus de marges négatives pour simuler un plein écran : ces débordements étaient découpés par la texture matérielle Android. La fiche reste montée, son focus et ses interactions sont suspendus ; le panneau conserve sa propre mémoire lors de l’ouverture de Navigation, puis restitue le déclencheur exact à sa fermeture.

Les voiles de la fiche et les estompes du rail utilisent un composant Metro `Fade`, rendu avec `LinearGradient` et un Paint réutilisé côté Android. Le shader est recalculé uniquement lorsque ses propriétés ou dimensions changent. Un repli fin conserve le rendu JS avec un ancien binaire, sans dépendance de domaine ni bibliothèque supplémentaire. Le nouveau composant natif nécessite une reconstruction de l’APK.

Les tests JS vérifient la transition par slide, le déclenchement immédiat des tuiles sans rotation 3D, le nouveau contrat d’épisodes, l’ouverture du sélecteur uniquement à partir de deux sources et les retours successifs. Le rendu réel du voile, la fluidité de la liste d’épisodes et des slides sur matériel TV physique restent à mesurer.
