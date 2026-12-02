# ADR 0013 — Collections, recherche et services séparés

Statut : accepté, 2 décembre 2026. Précise et remplace la composition du catalogue décrite dans ADR 0012 ; les quatre hubs principaux sont conservés.

## Décision

Explorer reste une entrée visuelle. Son catalogue possède un rail secondaire Films / Séries / Services vidéo. Après correction demandée par l’utilisateur, Films et Séries conservent leur composition à l’affiche : commandes Genres / Recherche à gauche, sélection de contenus au centre et entrée Nouveautés. Le bouton Genres ouvre un écran dédié de collections illustrées, et non un panneau latéral ou une grille remplaçant la page principale. Les genres proviennent des données actives. Aucun bouton « tous les films » ne duplique l’entrée Nouveautés.

Une collection ouvre une route autonome avec des affiches verticales dans une liste horizontale. Les nouveautés sont triées par année décroissante : le contrat actuel ne fournit aucune date de sortie précise. Les nouveaux ajouts d’Explorer restent une notion différente, fondée sur la première observation pendant la session. Aucun classement éditorial ni date fournisseur n’est inventé.

La recherche est une route distincte avec résultats unifiés Films/Séries. ADR 0015 précise sa composition actuelle : clavier intégré et suggestions à gauche, champ au-dessus des résultats à droite. Une requête vide affiche une invitation, sans catalogue complet ni panneau de genres. La recherche locale porte sur le titre et les genres. Les raccourcis Films/Séries de l’accueil ouvrent la page à l’affiche correspondante.

Chaque collection conserve sa sélection et son défilement en session ; le menu Genres conserve son défilement et chaque groupe du catalogue sa tuile. Retour retrouve le genre exact puis le bouton Genres de la page principale. Le panneau global garde son comportement de suspension et de restitution du focus, y compris vers la barre secondaire et le champ de saisie. Seules les fiches utilisent la rotation.

Services vidéo montre d’abord les extensions natives installées de catégorie vidéo, puis les fournisseurs compilés, ainsi qu’un accès Ajouter. Sélectionner une extension ouvre sa fiche dans Mes services pour consulter son état et la gérer. Le gestionnaire distingue Mes services et À ajouter, expose manifeste et permissions, puis enregistre/active réellement les services compilés choisis. SkyPlay Studio est l’unique service de démonstration compilé ; les plugins partagent le processus, sans sandbox. Les activations et le contenu restent limités à la session.

## Limites de validation

TypeScript, lint et tests JS doivent passer. L’utilisateur a demandé de ne pas compiler : aucun bundle, APK, installation ou aperçu n’est exécuté. La généralisation de la barre native, le retour Haut vers les commandes, les destinations par suffixe d’identifiant, le défilement natif et la géométrie des nouvelles cartes restent à vérifier dans un futur APK, notamment sur Android 11 TCL. Les mocks Jest ne prouvent ni la fluidité ni le parcours physique du D-pad.
