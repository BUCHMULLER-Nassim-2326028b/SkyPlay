# ADR 0020 — Transition globale entre les écrans

Statut : révisé, 2 décembre 2026.

## Décision

À la demande de l’utilisateur, la cascade de sortie des tuiles et la rétention du dashboard sont supprimées. Leur orchestration ajoutait une attente perçue et provoquait des chevauchements. Les contextes de sortie, les délais et les paramètres propres à cette expérience sont retirés.

Une seule instance de `Panorama`, indexée par l’écran courant, anime la destination pendant 260 ms. Le contenu précédent est démonté immédiatement. La translation et l’opacité utilisent `useNativeDriver: true` ; aucun composant Kotlin supplémentaire n’est introduit.

La clé du rail principal demeure stable pendant la navigation entre catégories. Le Retour anime le nouvel écran dans le sens inverse. L’animation globale est désactivée au tout premier affichage, pour préserver l’intro verticale existante, et les animations réduites affichent directement l’état final. Les panneaux Navigation et Sources gardent leurs propres slides.

## Validation

Le test de transition vérifie le remplacement immédiat de l’ancienne scène et un unique slide natif sans délai ajouté. Les parcours existants couvrent les retours, la continuité du rail et la restauration du focus. La fluidité reste à vérifier sur TV physique.
