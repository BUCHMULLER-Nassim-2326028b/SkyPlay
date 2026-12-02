# ADR 0023 — Extensions installées dans Mes services

Statut : accepté, 2 décembre 2026.

## Contexte

Les services compilés sont suivis par `PluginManager`, tandis que les extensions installables sont stockées et pilotées par le pont natif `SkyPlayAddons`. `useInstalledCatalog` ajoutait déjà leurs œuvres activées au catalogue principal, mais `ExtensionsScreen` ne listait que les `PluginInfo` compilés. Une extension installée alimentait donc Explorer sans apparaître dans Mes services ni pouvoir y être activée.

## Décision

`ExtensionsScreen` présente ensemble les services compilés et les extensions installées. L’entrée d’une extension expose son état, sa version, sa licence et ses domaines déclarés ; Activer/Désactiver passe par l’API native existante. `CatalogHubScreen` affiche aussi chaque extension vidéo installée dans Services vidéo, avant SkyPlay Studio, et ouvre cette fiche de gestion lorsqu’elle est sélectionnée. Ouvrir Explorer mène au catalogue principal, qui agrège déjà les résultats validés de l’extension activée.

SkyPlay Studio reste le seul service de démonstration ; les fournisseurs fictifs supplémentaires ne sont pas enregistrés.

Les deux cycles de vie restent distincts : une extension native n’est pas enregistrée artificiellement dans `PluginManager` et ne reçoit pas les capacités du contrat compilé 0.1. L’écran Addons reste le point d’installation/import des paquets ; Mes services devient le point commun pour leur statut et leur disponibilité dans l’application.

## Conséquences

Une même extension installée apparaît dans la gestion des services et alimente les catalogues lorsqu’elle est activée. La validation, l’annulation et les erreurs continuent d’utiliser le client natif et ses schémas ; aucune sandbox n’est revendiquée.
