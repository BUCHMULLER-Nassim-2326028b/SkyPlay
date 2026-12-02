# ADR 0018 — Ordre de dessin de la tuile focalisée

Statut : accepté, 2 décembre 2026.

## Problème

Le cadre de la large tuile programme de l’accueil passe sous sa voisine lorsque le léger agrandissement dépasse la gouttière. L’élévation native ne garantit pas l’ordre de dessin souhaité sous Fabric. Le code installé de `ReactViewGroup` désactive son aide de tri z-index pour Fabric et conserve les indices de montage.

## Décision

`TileLayer`, utilisé pour les compositions de l’accueil et d’Explorer, fournit un conteneur natif `SkyPlayTileLayerView`. À chaque dessin, il identifie la branche contenant la surface de tuile focalisée et la dessine en dernier. Les autres branches gardent leur ordre relatif. Le hit-test utilise la même correspondance.

Les enfants ne sont ni déplacés, ni réinsérés, ni clonés : les indices attendus par Fabric, la disposition de grille et les cibles de focus restent stables. Aucun `bringToFront`, rendu React déclenché par le focus ou copie de capture n’est nécessaire. Le conteneur autorise le débordement ; le cadre et l’agrandissement existants restent inchangés. Les commandes sans cadre ne sont pas élevées par ce mécanisme. Les autres rendus et anciens APK gardent un View de repli.

## Validation et limites

Les tests JS existants couvrent la grille, les cibles natives, la mémoire et le cycle des animations. Ils ne valident pas l’ordre de dessin Kotlin. La compilation et le contrôle visuel des chevauchements attendent un nouvel APK, conformément à la consigne de ne pas compiler ni ouvrir d’aperçu. Vérifier particulièrement programme → carte voisine et retour, ainsi que l’absence de vol de focus lors de mises à jour Fabric.
