# ADR 0007 — Zones et rôles de focus

Statut : accepté, 1 décembre 2026. Complète le rail natif de l’ADR 0006.

Les outils du header restaient des candidats natifs pendant les déplacements du contenu. Les filtres pouvaient devenir des points d’entrée de catégorie, et une bibliothèque vide n’avait aucune cible réelle : le moteur la sautait.

Le focus suit trois zones : contenu, barre des catégories, outils au-dessus. Rechercher et Paramètres sont non focusables nativement dans le contenu. Ils sont activés lorsque l’utilisateur rejoint la barre, puis atteints avec Haut. Le garde d’intention reste une protection contre les événements natifs périmés, pas le mécanisme principal qui corrige le focus après son arrivée.

Les Pressable déclarent un rôle natif : tuile, action réelle, filtre ou outil. Le moteur Android choisit toujours les voisins, mais une traversée horizontale n’accepte que les tuiles/actions. Les filtres restent accessibles verticalement ou dans leur propre rangée. Ils ne remplacent pas la cible principale mémorisée d’une catégorie. Lorsqu’on rejoint une catégorie déjà parcourue, le moteur peut retrouver sa dernière cible principale encore attachée.

Une bibliothèque vide propose une action réelle « Explorer le catalogue ». Elle est donc accessible depuis la barre et depuis les tuiles voisines, sans faux élément sélectionnable. Un résultat vide propose « Afficher tout » pour réinitialiser effectivement les filtres. Les données utilisateur ne sont pas modifiées par ces actions de navigation.
