# ADR 0008 — Fiches autonomes et navigation globale

Statut : accepté, 1 décembre 2026.

## Décision

Les listes Films et Séries restent dans le rail continu du dashboard. Une fiche est une route autonome : elle ne rend ni la barre des catégories ni les outils du dashboard. Les routes de recherche, paramètres et extensions utilisent également un en-tête compact Retour / Navigation.

Un panneau global ouvre les six catégories, Rechercher et Paramètres depuis toute route. Il se déclenche par le bouton Navigation ou la touche Menu Android, interceptée dans MainActivity puis transmise à React Native. Les touches directionnelles restent gérées par le focus natif ; ouvrir le panneau ne crée pas une route supplémentaire.

Le panneau possède son registre et son guide natif, qui retient les quatre directions. Le contenu sous-jacent est temporairement non focusable et masqué pour l'accessibilité. Menu, Retour et Fermer rendent le focus à l'élément d'origine. Le composant de fiche reste monté, conservant source sélectionnée et état local. Choisir une destination ferme le panneau et utilise une intention de focus vers cette destination.

Les filtres sont enregistrés comme cibles auxiliaires pour permettre un retour exact après fermeture du panneau. Ils ne remplacent pas la mémoire principale de catégorie et ne deviennent pas le repli par défaut d'un registre. Le champ de recherche possède une restauration native dédiée.

## Surlignage Android

Le cadre blanc animé appartient à metro-ui. Le voile automatique Android est désactivé dans le thème via defaultFocusHighlightEnabled (ressource v26) et colorControlHighlight transparent. Un observateur natif désactive aussi le defaultFocusHighlightEnabled de chaque vue sélectionnée sur API 26 et suivantes, sans modifier son fond applicatif ni son focus. Les API antérieures gardent le thème de base sans lire cette propriété indisponible.

## Conséquences

Un nouvel APK est nécessaire pour le traitement de Menu et du focus Android. Les fiches conservent leur rotation ; le panneau utilise un slide interrompable et respecte la réduction des animations. Le rail et sa caméra ne changent pas. Les parcours natifs réellement observés et les limites de validation sont consignés dans TESTING.md.
