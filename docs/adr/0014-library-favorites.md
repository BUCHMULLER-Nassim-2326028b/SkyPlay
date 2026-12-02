# ADR 0014 — Bibliothèque dédiée aux favoris

Statut : accepté, 2 décembre 2026.

L’ancien écran catalogue générique n’est plus utilisé par la bibliothèque. Son état vide affichait deux titres identiques ; ses filtres de genres et sa géométrie de liste n’étaient pas adaptés aux favoris du rail.

`LibraryScreen` affiche un seul titre et une indication discrète de conservation en session. À vide, une explication accompagne une unique tuile Explorer, qui reste une véritable destination du focus natif. Aucun filtre vide ni emplacement fictif n’est sélectionnable.

Les favoris occupent une grille de six affiches verticales, à gouttière de 12, sur la largeur de 1104 unités avec marge intérieure de 8. Les filtres Tout / Films / Séries sont auxiliaires et ne remplacent pas la mémoire du contenu. Chaque filtre conserve son œuvre sélectionnée et son défilement dans l’état du shell ; une sélection supprimée revient à la première œuvre restante ou à une action réelle. Un filtre sans résultat propose de revenir à tous les favoris.

Les métadonnées actives actualisent l’affichage lorsqu’elles existent. L’instantané du favori est conservé si le service est désactivé ; une mention Service indisponible le signale sans empêcher l’accès à sa fiche ni supprimer les données utilisateur. Il n’y a pas de persistance entre deux lancements ni de progression de lecture fictive.

Le comportement reste en React, dans le focus et le rail natifs existants. Aucun changement Kotlin n’est nécessaire pour cette bibliothèque. La validation graphique et le D-pad physique attendent une reconstruction autorisée ; les tests JS vérifient les états et les restaurations, sans établir de mesure de performance.
