# ADR 0011 — Hubs Films et Séries et catalogues dédiés

Statut : remplacé par [ADR 0012](0012-four-hubs-discovery-catalog.md), 2 décembre 2026. Cette décision décrit la composition précédente.

## Problème

Films et Séries présentaient directement une liste filtrée. La référence Metro demandée privilégie une sélection centrale à reprendre, deux accès aux services et au catalogue complet, puis des recommandations. Ajouter ces éléments au catalogue existant mélangerait la découverte, les filtres et la navigation du rail.

## Décision

Les deux catégories du rail deviennent des `CategoryHubScreen`. Elles gardent leur groupe natif, leurs identifiants de contenu et leur mémoire de focus. Une grille commune de 1104 unités, six colonnes et deux rangées, compose cinq tuiles : services 1 × 1, catalogue 1 × 1, contenu central 3 × 2, deux recommandations 2 × 1. Les titres de sections ne sont pas des cibles de focus. La hauteur du groupe demeure 490 unités ; Bas sans voisin ne trouve aucun faux élément.

Le contenu provient uniquement du catalogue validé du gestionnaire. `categorySelection` restreint le type, choisit la première œuvre éligible comme aperçu de reprise et propose au maximum deux autres œuvres, en privilégiant des genres différents. Il ne consulte aucune fixture et ne crée ni historique, ni progression, ni recommandation personnelle. Le badge « reprendre · démo » et la légende explicitent le caractère fictif. Le nombre de services correspond aux instances fournissant effectivement des œuvres de ce type.

Les services ouvrent le gestionnaire d'extensions existant. Le catalogue complet devient une route `collection` typée Films ou Séries, rendue par `CatalogScreen`. Cette route utilise un slide et possède sa propre clé de focus (`collection-movies` ou `collection-series`), distincte du hub. Ses filtres, requête et défilement restent en session dans le shell, même après ouverture d'une fiche. Retour retrouve la sélection du catalogue, puis la tuile d'accès du hub. Seules les fiches continuent à déclencher la rotation.

Une catégorie sans contenu conserve ses deux vrais accès. Le centre affiche une explication non focusable et aucune recommandation fictive ne remplit les emplacements. Le focus initial vise la première œuvre éligible ou, à défaut, le bouton de services. Les catégories restent toutes montées dans le même rail ; aucun nouveau moteur de focus ou d'animation n'est introduit.

## Validation et limites

Les tests couvrent les types, la diversité des genres, l'exclusion de l'œuvre centrale des recommandations, les catégories vides et la géométrie commune. Les parcours UI vérifient les destinations, les filtres Films/Séries, le retour après fiche et la mémoire indépendante des hubs. Les tests existants de filtres auxiliaires s'exercent dans le hub Catalogue, où les filtres demeurent disponibles.

Aucune compilation, aucun bundle ni preview ne sont exécutés, conformément aux instructions utilisateur toujours en vigueur. Le graphe d'import a changé ; le bundle est reporté jusqu'à autorisation de compilation. Le rendu, les découpes et les déplacements physiques au D-pad restent à vérifier dans un nouvel APK, en particulier sur la TCL Android 11. Le lecteur et la reprise réelle restent hors de cette tranche.
