# ADR 0016 — Accueil centré sur les contenus

Statut : accepté, 2 décembre 2026. Remplace la composition de raccourcis du dashboard, sans modifier le rail.

## Décision

Conserver la silhouette que l’utilisateur apprécie : grille de sept colonnes et trois rangées sur 1104 unités, grande carte 4 × 2, deux petites cases à sa droite et trois cartes 2 × 1 dans la colonne extérieure. Retirer les raccourcis Films, Séries, Explorer, Rechercher, programme et gestion des services, déjà accessibles dans les catégories ou la navigation globale.

Les deux petites cases montrent deux autres œuvres du catalogue actif. La rangée inférieure de cinq cellules devient une seule Live Tile décrivant le programme courant d’une chaîne, son nom et ses horaires, puis le programme suivant. Elle ouvre la ligne de cette chaîne dans le guide ; une ancienne sélection d’une autre chaîne ne doit pas prendre sa place. L’animation interne reste suspendue lorsque la tuile ou un autre groupe porte le focus selon les règles existantes.

Au maximum, six œuvres distinctes sont affichées une fois chacune, plus une carte de programme, soit sept tuiles au lieu de onze. Les œuvres viennent du catalogue validé, sans classement personnalisé revendiqué. La grande carte dit À découvrir et ne prétend pas reprendre une lecture dont aucune progression n’est stockée. Les programmes de démonstration sont signalés. Si une œuvre ou une chaîne manque, sa carte n’est pas remplacée par une fonction fictive ou une copie d’un autre contenu. Sans œuvre, l’action réelle d’ajout de services reste disponible.

Les fiches continuent d’utiliser la rotation ; l’ouverture du guide reste un slide. Le focus est natif et la sélection de l’accueil est restaurée au retour. Aucun nouveau composant Kotlin, aucune persistance ni lecture réelle ne sont introduits.

## Validation

La grille potentielle couvre les 21 cellules sans chevauchement. Les tests de parcours vérifient l’absence des anciens raccourcis, les œuvres distinctes, l’ouverture d’une fiche depuis une petite carte, l’accès à la bonne chaîne malgré une ancienne sélection du guide, ainsi que le retour sur la tuile programme. Aucun bundle, APK ou aperçu ne doit être lancé pendant cette révision, conformément à la consigne utilisateur. La lisibilité et la navigation physique restent à confirmer sur TV.
