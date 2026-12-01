# ADR 0009 — Retour visuel des tuiles sur le thread Android

Statut : accepté, 1 décembre 2026.

## Problème

Sur TCL 55C731 sous Android 11 / Google TV, l'utilisateur signale surtout un retard de sélection des tuiles. La caméra est déjà native, mais le contour et le grow attendent les événements JS, un rendu React et le montage d'un contour animé. Chaque focus remesure également tous les éléments du registre et peut provoquer un rendu du shell pour actualiser la destination Bas de la barre.

## Décision

Une surface Android `SkyPlayFocusView`, héritée de ReactViewGroup, dessine le cadre après ses enfants et anime son opacité et son échelle sur le thread UI Android. Le Pressable enfant conserve le focus natif react-native-tvos, l'accessibilité et l'activation applicative. La couleur vient du thème ; les durées restent 90/70 ms pour le contour et 110 ms pour le grow de 1,5 %. Une élévation sans ombre assure le passage devant les autres tuiles. Les interruptions et la réduction des animations sont traitées nativement.

L'observateur global de focus de MainActivity désélectionne l'ancienne surface et sélectionne la nouvelle en remontant uniquement leurs ancêtres. Android peut transférer le focus via un ancêtre commun sans appeler clearChildFocus sur l'ancien conteneur : se fier uniquement à ce callback laisse des cadres persistants. Aucun parcours de toutes les tuiles, timer de navigation ou aller-retour JS ne pilote le retour visuel.

Les scopes applicatifs utilisent la géométrie native : ils gardent les références et la mémoire de restauration sans remesurer tout le catalogue pendant les déplacements. La mesure du centre d'une tuile reste disponible lors de son activation pour la rotation. Le lien Bas mémorisé est mis à jour localement dans HubBar, sans rendu du dashboard complet. Les contrôles et les moteurs sans la surface Android conservent leur implémentation existante.

## Validation et limites

Un nouveau test vérifie les déplacements entre 30 cibles enregistrées sans remesure de catégorie, tout en préservant la mémoire, la demande de focus et la mesure à l'appui. Les tests JS continuent à vérifier le moteur de repli ; les captures et parcours natifs vérifient le moteur Android. Voir TESTING.md. L'utilisateur rapporte un net gain de réactivité avant correction des cadres persistants ; aucune mesure de latence sur sa TV physique n'est revendiquée.
