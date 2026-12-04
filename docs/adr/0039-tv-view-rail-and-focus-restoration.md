# 0039 — Rail de vues TV et restauration du focus

Statut : accepté, implémentation Android remplacée par [ADR 0041](0041-native-tv-category-rail.md).

## Contexte

Les trois commandes indépendantes À la une / Chaînes / Guide perdaient la hiérarchie du focus et leur sélection pouvait diverger de la vue affichée. Le sélecteur IPTV occupait la même rangée que ces commandes, au lieu de rester accessible près de Navigation. Les surfaces translucides de Chaînes et du guide étaient presque confondues avec le fond général.

## Décision

Remplacer les commandes par le rail TV à cible de focus unique : Gauche/Droite change la vue, Bas rejoint l’entrée de contenu disponible, et le rail conserve le focus pendant le changement. Chaînes sélectionne la vue des pays avant la liste, sans ajouter une quatrième catégorie visible. À la réentrée dans l’espace TV, restaurer la dernière cible mémorisée si elle existe, sinon privilégier le rail.

Déplacer l’ouverture du volet des sources dans l’en-tête, près de Navigation. La fermeture et le choix d’une source restaurent le focus sur ce déclencheur.

Sur Android, le contrôleur React de l’ancien rail TV est remplacé par le composant natif partagé avec l’accueil, décrit dans l’ADR 0041. Le rail React reste le fallback des plateformes sans ce composant.

Réserver les surfaces translucides aux panneaux posés sur la vidéo. Les tuiles de Chaînes et du guide utilisent la surface solide du thème, avec les traitements de focus existants. Le rail TV réutilise le rendu de `CategoryRailBar` mais désactive son contrôleur natif dépendant du panorama ; le D-pad reste géré par une cible unique et les entrées sont raccordées explicitement.

## Conséquences

Le parcours reste cohérent avec le rail principal, et la navigation vers les vues n’exige plus de replacer le focus sur une commande différente. Le rendu, l’entrée Bas, la restauration après navigation et le contraste doivent être vérifiés sur Android TV. Aucun test ni build n’a été exécuté pour cette décision.
