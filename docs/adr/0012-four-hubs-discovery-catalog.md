# ADR 0012 — Quatre catégories, découverte et catalogue séparés

Statut : accepté, 2 décembre 2026. Remplace l'ADR 0011.

## Organisation

Le rail et le panneau global exposent Accueil, TV, Explorer et Bibliothèque. Films et Séries deviennent des choix du catalogue. Explorer est une page de découverte visuelle : une grande tuile centrale de reprise de démonstration, deux accès Services/Catalogue à gauche, deux nouveaux ajouts à droite. Il n'y a ni champ de recherche ni rangées de filtres sur cette page.

Le catalogue est une route distincte : deux grandes tuiles Films/Séries, quatre nouveaux ajouts et un accès Rechercher. Choisir un type ouvre les listes complètes avec recherche et filtres. Les raccourcis Films/Séries de l'accueil ouvrent directement la liste correspondante. La recherche globale rejoint ces mêmes listes. TV donne accès à son programme. Les services restent joignables depuis Explorer et le panneau global.

## Données et nouveautés

Les vues reçoivent uniquement le catalogue validé du gestionnaire. `useCatalog` mémorise l'ordre de première apparition de chaque clé dans les réponses actives acceptées et produit `recentItems`. Une désactivation retire les titres des vues sans effacer cette mémoire ; une réactivation d'un titre connu ne le transforme pas en nouvel ajout. Les réponses périmées ne modifient pas cet ordre. Il s'agit de découvertes du catalogue pendant la session, explicitement décrites dans l'interface, pas de dates d'ajout serveur ou d'un historique persistant.

Le centre d'Explorer utilise une œuvre de démonstration marquée « reprendre · démo ». Aucun historique ni temps de lecture n'est inventé. Les nouveaux ajouts mêlent films et séries ; le centre est exclu des deux suggestions d'Explorer pour éviter sa répétition.

## État et focus

Les quatre groupes restent montés dans le même espace natif. Le catalogue et les listes possèdent leurs propres clés de route et mémoires de sélection, distinctes du hub Explorer. Les entrées de catalogue utilisent un slide ; seules les fiches pivotent. Retour retrouve la tuile de type, puis la tuile Catalogue d'Explorer.

Les listes combinent Tout/Films/Séries, genre et recherche insensible aux accents. Tous les genres sont accessibles dans une rangée horizontale. Le contexte de liste garde requête, type, genre et défilement au retour d'une fiche ou des services. Un raccourci de type est appliqué une fois via une révision mémorisée ; il ne réinitialise pas une recherche plus récente à chaque remontage. Les filtres et le champ de saisie sont des éléments auxiliaires et ne remplacent pas la mémoire de l'œuvre sélectionnée.

Le champ TextInput possède un rôle de filtre natif. Fermer le panneau global peut lui rendre explicitement le focus. Dans le rail, les déplacements horizontaux depuis un filtre restent dans sa vraie rangée et son groupe ; seuls les tuiles et actions principales franchissent les catégories. Les vues hors rail utilisent la navigation native Android.

## Validation et limites

Les parcours vérifient l'absence de recherche dans Explorer et dans la page d'entrée du catalogue, les deux choix de type, les nouveaux ajouts, les listes filtrées, le retour aux bonnes tuiles et l'accès aux services. Les tests existants couvrent le rail continu à quatre groupes, la restitution du champ de recherche et les critères croisés.

Aucune compilation, aucun bundle ni preview ne sont exécutés conformément à la consigne utilisateur. Le nouveau graphe d'import, la politique native de rangée, l'IME et les découpes graphiques restent à vérifier dans un nouvel APK, en particulier sur la TCL Android 11. Les tests JS ne constituent pas une validation physique de FocusFinder.
