# ADR 0010 — Barre et commandes natives, écrans React

Statut : accepté, 1 décembre 2026. Implémentation native à compiler et à vérifier sur appareil.

## Problème

Après le retour visuel natif des tuiles, les catégories et les commandes de l'en-tête attendent encore le traitement JavaScript pour afficher leur sélection. Les outils sont également activés par `focusLayer` après réception du focus de barre : deux remontées rapides peuvent arriver avant ce rendu. Ces délais sont signalés par l'utilisateur sur Google TV. Aucun chiffre de latence n'a été mesuré.

## Décision

Conserver React Native pour les écrans, les données, le gestionnaire d'extensions et les actions. Une réécriture complète en Kotlin a été abandonnée à la demande de l'utilisateur avant création de son projet. Les changements natifs se limitent aux interactions qui doivent suivre directement les événements Android.

`SkyPlayFocusView` distingue les tuiles des commandes. Les tuiles conservent leur cadre animé et leur grow de 1,5 %. Les variantes `control` et `text` peignent immédiatement un aplat bleu sous leurs enfants, sans contour, grow ou élévation. Les couleurs viennent du thème React. Le coordinateur global de focus efface aussi l'ancienne commande. Les callbacks React conservent les actions, l'accessibilité et la mémoire, mais ne pilotent plus cet aplat. Les commandes ne mesurent plus leur géométrie à l'activation ; seules les destinations de contenu en ont besoin pour leur rotation.

`SkyPlayToolsView` enveloppe les trois commandes et l'horloge existantes sans reconstruire leur contenu. Son `addFocusables` inclut les descendants uniquement lorsque le focus réel est dans la barre des catégories ou dans les outils. Les restaurations explicites via `requestTVFocus` restent possibles. Haut depuis la barre rejoint le dernier outil mémorisé, ou le premier outil réel. Gauche/Droite restent dans la rangée et Bas rejoint directement la barre, sur le thread UI Android. Aucun état React n'est nécessaire entre ces appuis. Le panneau global désactive la rangée et les Pressable sous-jacents. Sur le nouveau moteur, un événement de focus d'outil n'est plus rejeté au motif que la zone JS est encore le contenu ; les intentions de restauration restent vérifiées.

`SkyPlayCategoryBarView` interprète les flèches, colore les libellés, cadre le groupe et restaure sa tuile directement en natif. React reçoit uniquement le groupe et une révision monotone. Une ancienne révision ne peut pas écraser une sélection récente. Les textes RN utilisent des spans de couleur : une copie locale du texte reçoit un span de peinture mutable, sans modifier le cache de texte partagé ni remesurer chaque libellé à chaque flèche.

Le focus de barre utilise un souligné bleu de 2 unités sous le libellé actif, qui reste blanc. Le trait est dessiné dans le canvas natif depuis les limites du TextView courant ; il suit les flèches immédiatement et disparaît à la sortie de la barre. Le moteur React de repli affiche le même souligné dans l'espace réservé sous le texte, sans modifier la taille de l'élément à la sélection.

La présence du gestionnaire `SkyPlayTools` marque la nouvelle prise en charge des commandes. Les APK antérieurs gardent leurs contrôles JS, même s'ils disposent déjà de la surface native pour les tuiles. Le panneau global utilise la géométrie native pour éviter de remesurer toutes ses entrées à chaque déplacement.

L'en-tête garde ses icônes Metro, ses libellés Jost et une horloge séparée. L'accent du thème devient bleu, y compris les catégories, badges et états actifs ; les autres couleurs de contenus sont conservées.

## Entrée des tuiles

Après retour utilisateur, l'arrivée liée à la catégorie visible est supprimée : l'effet est réservé au seul démarrage de l'application. Un objet StartupEntrance partagé autorise le premier lot de tuiles du groupe home, puis se ferme à leur premier commit. Chaque tuile garde une autorisation stable pour terminer son mouvement. Les nouvelles catégories, les écrans autonomes et les remontages de l'accueil ne peuvent pas réclamer une nouvelle entrée. Une navigation avant le premier lot ferme aussi le verrou. Un nouveau montage de l'application crée une nouvelle session.

Chaque scope attribue aux tuiles un ordre stable, sans compter les commandes. Un ValueAnimator Kotlin effectue uniquement un slide vers le haut de 36 unités en 1100 ms, sans zoom, avec une courbe `(0.2, 0, 0.2, 1)` et des décalages de 70 ms plafonnés à 420 ms. Le mouvement commence une fois la surface mesurée, sans changer le layout ni désactiver son focus. La durée totale du lot est plafonnée à environ 1,52 seconde.

Le slide anime uniquement translationY ; l'échelle est réservée au grow de focus, indépendamment de l'arrivée. Un changement de sélection n'annule pas le slide. Un démontage annule l'animateur et le callback différé sans réarmer la surface. Les animations réduites consomment l'entrée et appliquent directement l'état final, sans rejeu lors de leur désactivation. Les commandes conservent une échelle de 1 et leur aplat instantané. Le parcours de test vérifie le premier lot, les paramètres natifs et l'absence de nouvelle autorisation après changement de groupe et remontage de l'accueil, sans prétendre exécuter ValueAnimator dans Jest.

Le signalement d'une apparition avant le slide révèle un défaut du premier dessin : la surface était visible par défaut et le décalage d'animation n'empêchait pas son rendu. Le garde est placé dans `draw`, qui couvre aussi le fond natif, et non uniquement dans `dispatchDraw`. Le premier dessin attend la fin de la transaction initiale de propriétés. Le mode d'arrivée masque la surface dès la réception de sa propriété, prépare translationY avant toute révélation et la garde masquée pendant le délai. Le ValueAnimator révèle ensuite la surface par son opacité à mesure que le slide avance. Annulation, démontage et animations réduites rétablissent l'opacité finale. La présence et le focus des cibles restent inchangés.

## Validation et limites

Les tests JS couvrent les variantes de commande natives, l'activation unique sans mesure, l'absence de cadre/grow JS, le repli des anciens APK, les événements de catégorie périmés et les événements de focus d'outils arrivant avant la mise à jour JS de la barre. Ils ne prouvent pas le parcours physique de FocusFinder, le rendu Canvas ou la latence sur TCL.

À la demande de l'utilisateur, aucun bundle, aucune compilation Kotlin/APK ni installation ne sont exécutés pour cette révision. Les APK existants restent ceux de la révision précédente. Vérifier après compilation : appuis Haut/Haut rapides, maintien Gauche/Droite dans les outils et catégories, retour Bas, restauration après le panneau global, un seul aplat de focus, TalkBack et TCL 55C731 Android 11. Voir TESTING.md.
