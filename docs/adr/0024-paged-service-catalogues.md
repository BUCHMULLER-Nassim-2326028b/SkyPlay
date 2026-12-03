# ADR 0024 — Catalogues paginés et vues par service

Statut : accepté, 3 décembre 2026. Remplace la redirection des cartes Services vers la gestion décrite dans ADR 0023.

Le téléchargement automatique de cent pages par extension saturait le worker et provoquait des mises à jour successives du catalogue sur le thread JavaScript. Le même problème touchait la recherche.

`CatalogSession` conserve des curseurs indépendants par source et par requête. Une demande charge au maximum une page de chaque source, sans boucle de pagination. Les aperçus partagés chargent seulement les premiers ajouts. Les listes chargent la suite lorsque le focus approche de leur fin ou via la commande suivante. Les requêtes de catalogue sont sérialisées et dédupliquées ; une recherche est temporisée de 350 ms. Les tâches encore en file et devenues inutiles sont rejetées. Un appel natif déjà commencé peut terminer ; ses résultats restent dans la session concernée et ne remplacent pas une nouvelle recherche.

Les sessions sont conservées cinq minutes, avec au plus 24 clés de requête. Les pages explicitement parcourues restent dans leur session pour restaurer les listes au retour. Une installation, activation, désactivation ou suppression invalide les sessions et rejette leurs réponses tardives. Les favoris restent conservés. Une erreur de fournisseur laisse les résultats des autres disponibles et peut être retentée.

Les nouveautés sont un entrelacement des pages triées par ajout de chaque fournisseur. Les positions et identifiants sont propres à la source. Faute de dates dans les cartes Anime-Sama, il ne s'agit pas d'un tri chronologique global ni d'une déduplication d'identités entre fournisseurs. Les tris par date de sortie, ajout, note et titre demeurent distincts.

Une carte Services ouvre maintenant une route `service` contenant uniquement son catalogue, avec Tout / Films / Séries et les tris disponibles. La gestion est une action distincte. La route et sa position conservent le filtre, le tri, la sélection et le défilement. Les services compilés restent filtrés par instance ; les extensions installées sont interrogées individuellement.

Le SDK ajoute `CatalogQuery`, `CatalogFilters` et l'opération optionnelle `filters`. Un manifeste installé `catalogQuery: true` annonce leur prise en charge ; les anciens paquets restent lisibles avec leurs méthodes catalogue/recherche historiques. Il faut remplacer le ZIP pour obtenir les nouveaux tris. L'appel natif `filters` nécessite un nouvel APK, dont seule la compilation Kotlin est vérifiée ici.

Le portage conserve l'autonomie du plugin. Les endpoints v2 de BetterAnimeSamaApi sont reproduits par le mapping direct du formulaire et de `fragment.php`, sans appel à l'API hébergée en production. L'API fournie sert à comparer les résultats. Les routines historiques de scans, d'index complet et de résolution de toute une saison ne sont pas ajoutées au lancement TV.
