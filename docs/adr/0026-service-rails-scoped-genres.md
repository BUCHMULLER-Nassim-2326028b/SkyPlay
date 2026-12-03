# ADR 0026 — Rail de service et taxonomies distinctes

Statut : accepté, 3 décembre 2026.

Les genres du formulaire Anime-Sama ne sont plus fusionnés avec les genres généraux. Le manifeste installé déclare `scopedGenres: true` et `globalGenres: ['Anime']`. Les médias du plugin portent ce genre global ; les valeurs détaillées sont demandées uniquement depuis le service. Une collection globale Anime sélectionne ce fournisseur sans transmettre le mot Anime comme genre source. Une collection d'un autre genre ne l'interroge pas. Dans le service, le genre choisi est transmis au formulaire réel.

Les badges Film/Anime sont lus à partir de leur texte, conformément à `parse_cards` dans BetterAnimeSamaApi. La classe `as-badge-anime` ne distingue pas ces types. `mediaTypes` conserve les deux valeurs pour les œuvres mixtes, tandis que `type` représente le contexte actuellement consulté. Le filtrage source est transmis à `type[]` et les cartes sont contrôlées sans réétiqueter une œuvre incompatible. Les identifiants contenant un point sont admis, mais pas les segments de chemin ou les doubles points.

Chaque service dispose d'un rail natif Série / Film / Mieux notés / Sorties récentes, de compositions Metro avec Genres, Recherche et Nouveautés, et d'une commande de gestion distincte. Seul le groupe actif déclenche sa première page. Les groupes voisins restent montés pour la continuité ; les pages reçues sont réutilisées au retour. Les identifiants des groupes incluent le service pour ne pas partager leur mémoire avec le catalogue général. Genres, recherche et listes complètes conservent le fournisseur dans leur route et leur requête.

La résolution utilise les sections déclarées par `panneauAnime` et `panneauFilm`, ignore les exemples commentés et conserve les chemins complets dans les identifiants d'épisode. Elle lit les listes déclaratives internes ou externes, classe les lecteurs avec `epsMeta`, applique le Referer du lecteur, et rend le premier flux pris en charge avant d'épuiser le délai natif sur des alternatives lentes.

Un lecteur HTML peut contenir un flux direct et un script publicitaire compressé. L'extracteur recherche d'abord le flux dans la page complète puis décode le script seulement en repli ; il n'exécute aucun script distant. Aucun contournement de protection navigateur, authentification ou DRM n'est ajouté. Un embed ou une page HTML n'est pas présenté comme un flux Media3.

Le ZIP 0.3.0 doit être réimporté et réactivé pour adopter ces déclarations et corrections. Les comparaisons publiques portent sur des pages limitées et une playlist HLS, pas sur le téléchargement d'une saison ni sur une lecture TV validée.
