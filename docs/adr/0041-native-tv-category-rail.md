# 0041 — Rail TV natif partagé

Statut : accepté.

## Contexte

Le rail TV React utilisait un gestionnaire D-pad JavaScript distinct du rail principal. Cela rendait les changements de vue dépendants du thread JS et n’assurait pas la même hiérarchie télécommande que le dashboard. Le TVScreen ne partage pas le `SkyPlayRailView` panoramique de l’accueil : ses pages sont montées conditionnellement et doivent conserver leurs propres listes et états.

## Décision

Activer `SkyPlayCategoryBarView` pour le rail TV Android. Kotlin gère Gauche/Droite et émet une sélection révisionnée que React valide avant de changer de vue. Le composant utilise le `SkyPlayRailView` s’il existe ; sinon, il rejoint nativement l’entrée courante fournie par `entryIds` et `focusScope`, puis retombe sur la recherche spatiale Android.

Le bandeau des commandes de `ScreenHeader` utilise `SkyPlayToolsView`, comme l’accueil. Haut depuis le rail restaure ainsi la dernière commande du bandeau et Bas depuis ses commandes rejoint le rail. Les plateformes sans le composant natif gardent le contrôleur React existant.

Le défilement automatique de l’accueil TV est limité aux cibles hors écran. Les déplacements dans une rangée visible ne relancent pas les animations verticales et horizontales.

## Conséquences

Les pressions répétées du D-pad et les transferts de focus Android ne transitent plus par le gestionnaire JS sur Android TV. Les pages, le chargement des chaînes et leur mémorisation restent gérés en React. Une reconstruction native est nécessaire ; le parcours physique, le focus et la fluidité restent à valider sur appareil.
