# ADR 0006 — Un espace de focus et une caméra native

Statut : accepté, 1 décembre 2026. Remplace le modèle de translation par catégorie de l’ADR 0005.

L’utilisateur demande un espace réellement continu : maintenir Gauche ou Droite déplace le curseur à travers les tuiles, et la caméra suit le curseur. Monter seulement des pages voisines, désactiver leurs cibles et déplacer une piste à chaque changement de catégorie reproduisait une transition entre écrans.

Toutes les catégories du dashboard restent désormais montées dans un seul conteneur natif horizontal, avec des coordonnées communes. Toutes leurs tuiles participent au moteur de focus Android. Les frontières de catégories ne comportent ni sentinelles, ni verrous, ni changement de visibilité, ni navigation JS imposée. L’événement de focus actualise simplement la catégorie affichée dans la barre et sa mémoire.

`SkyPlayRailView`, écrit en Kotlin, recherche le prochain focus natif pour chaque ACTION_DOWN, y compris les répétitions d’un appui maintenu. Lorsqu’il franchit une catégorie, la caméra cadre le groupe entier avec un ressort amorti sur le thread UI via Choreographer. Elle ne recentre pas chaque tuile. Changer de destination conserve la position et la vitesse en cours. Les déplacements automatiques immédiats du ScrollView sont remplacés par ce suivi unique. Les extrémités sont bornées et les animations réduites appliquent le cadrage immédiatement.

La navigation verticale reste dans la catégorie courante. Bas sans voisin est consommé sans déplacer le focus ; Haut sans voisin rejoint la barre. Les marqueurs nativeID identifient les groupes et la barre indépendamment des identifiants de test. Le contour a une entrée de 90 ms et une sortie de 70 ms, annulables si la tuile retrouve le focus.

La barre peut cadrer la tuile mémorisée sans lui transférer le focus. Bas rejoint ensuite cette cible native ; Haut depuis le bord supérieur rejoint la barre. Une intention explicite empêche les replis sur Rechercher/Paramètres d’écraser la sélection pendant un changement volontaire ou un Retour. La lecture d’une fiche reste une route distincte avec rotation.

Le coût initial augmente puisque les six catégories sont montées ; les catalogues conservent leurs listes verticales virtualisées. Le retrait natif des cellules hors viewport est désactivé pour éviter de détacher la cellule qui vient de recevoir le focus pendant le mouvement horizontal. Aucun rendu React ni passage par le thread JS n’est nécessaire à chaque frame de caméra ou à chaque répétition de la télécommande. Le package natif exige une reconstruction de l’APK ; une simple mise à jour Metro ne suffit pas.

Les sources partagées du monorepo sont déclarées comme entrées des tâches Gradle de bundling afin qu’un changement dans metro-ui ou les plugins n’utilise pas un ancien bytecode mis en cache. Les tests de parcours et la compilation ne constituent pas une mesure de fluidité sur TV physique.
