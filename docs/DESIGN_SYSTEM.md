# Metro et navigation TV

`metro-ui` reste indépendant du domaine média.

## Composition

Fond anthracite uni #191919, angles droits et palette Metro centralisée dans le thème. Aucun footer ni fond illustré. La tuile profil est supprimée. L’accueil reprend la composition Xbox One : grande tuile de reprise, Direct et Extensions à sa droite, cinq raccourcis en dessous et trois recommandations.

La grille fait 7 colonnes et 3 rangées sur 1104 unités dans le canvas 1280 × 720. Le module carré mesure `(1104 - 6 × 8) / 7`, la gouttière est de 8. La tuile principale occupe 4 × 2 cases, les raccourcis 1 × 1, les recommandations 2 × 1. Les 21 cellules sont occupées sans trou ni chevauchement. `createTileGrid` valide les spans. Les groupes du rail et leurs tuiles partagent les mêmes unités natives, sans mise à l’échelle imbriquée.

Jost est embarquée hors ligne : Thin 200 pour les grandes catégories et pages, Light 300 pour les titres de tuiles, Regular 400 pour les petits textes, Medium 500 pour les accents. Les familles sont dans le thème ; `Copy` choisit le fichier exact. Le champ de recherche utilise aussi Jost. La licence SIL OFL et la provenance sont dans les assets Android. Une reconstruction native est nécessaire pour ajouter des polices.

Les illustrations originales utilisent un canvas 480 × 270 ajusté en cover. Leur découpage ne coupe pas le cadre de focus. Les icônes partagent un espace 64 × 64. Les titres sont bornés et le catalogue réserve 62 unités à ses bandeaux de texte.

## Sélection

Le cadre blanc de 2 unités, placé 4 unités à l’extérieur, est réservé aux tuiles. Il apparaît en 90 ms et disparaît en 70 ms ; une nouvelle sélection annule une sortie périmée. La tuile sélectionnée grandit légèrement à 1,015 en 110 ms et passe à un zIndex de 100. Le cadre suit la tuile ; le layout ne change pas. Aucun tilt ni parallax TV natif. La réduction des animations applique immédiatement la taille et l’opacité finales.

Sur Android, SkyPlayFocusView prend en charge ce retour visuel directement au changement de focus natif : cadre dessiné dans le canvas, échelle native et élévation sans ombre. Le focus n'attend pas un rendu JS pour devenir visible. L'événement global de fenêtre efface l'ancien cadre, y compris lors d'un transfert entre descendants d'un ancêtre commun. Le moteur JS avec zIndex reste le repli des autres rendus. Voir ADR 0009.

Les commandes et filtres utilisent un aplat de focus, sans cadre blanc ni grow. Les catégories restent une seule cible de focus ; la catégorie active est blanche, et verte lorsque la barre porte le focus.

Le voile translucide ajouté automatiquement par Android est désactivé dans le thème et au changement de focus natif (API 26+). Le cadre applicatif et les aplats de commandes sont conservés.

Les fiches sont autonomes, sans en-tête du dashboard ni barre des catégories. Navigation et la touche Menu ouvrent le panneau global ; Retour le ferme avant de quitter la fiche. Le panneau entre par un slide, retient le focus et rend la sélection exacte à la fermeture sans remonter le contenu. Les listes Films et Séries restent dans le rail continu. Voir ADR 0008.

Le parcours est divisé en trois zones : contenu, barre des catégories, outils. Rechercher et Paramètres sont non focusables nativement dans la zone de contenu ; Haut doit d’abord rejoindre la barre, puis Haut donne accès aux outils. Bas redescend vers la barre puis la tuile principale mémorisée. Les filtres sont des cibles auxiliaires, accessibles verticalement ou dans leur rangée ; une traversée horizontale entre groupes vise uniquement une tuile ou une action réelle. Les filtres ne remplacent pas la cible principale mémorisée.

Une bibliothèque vide reste accessible grâce à l’action réelle « Explorer le catalogue ». Un résultat vide propose « Afficher tout » pour réinitialiser effectivement les filtres. Ni un titre ni un conteneur vide ne devient un faux point d’entrée sélectionnable.

## Rail continu

Le dashboard est un espace natif horizontal unique. Les six groupes de 1104 unités sont espacés de 32 et restent montés avec toutes leurs cibles de focus. Aucun paging, aperçu non interactif, sentinelle ou activation différée ne sépare les catégories. Le changement de catégorie est une conséquence du déplacement du curseur, pas un changement d’écran qui le déclenche.

`SkyPlayRailView` cadre la catégorie entière lorsque le curseur en franchit la frontière, avec une caméra amortie exécutée par Choreographer sur le thread UI Android. La caméra ne recentre pas chaque tuile. Un changement de destination conserve la position et la vitesse en cours. Les appuis maintenus utilisent directement les répétitions ACTION_DOWN pour traverser les tuiles, sans cooldown ni aller-retour JS pour chaque déplacement ou frame. Les extrémités sont bornées. L’estompe est appliquée aux bords du viewport, pas aux groupes voisins. Les slides des écrans d’outils restent sur une courbe Bézier `(0.2, 0, 0.2, 1)`.

La barre change de catégorie avec Gauche/Droite sans OK, y compris les répétitions d’un appui maintenu. Elle cadre la catégorie mémorisée sans transférer le focus à une tuile. Haut retrouve la catégorie actuelle ; Bas rejoint la tuile mémorisée. À l’intérieur du rail, Android choisit directement la tuile suivante à gauche ou à droite, y compris dans un autre groupe. Les mouvements verticaux restent dans le groupe courant : Bas sans voisin ne bouge pas, Haut sans voisin rejoint la barre. Le rail est fini et ne boucle pas.

Chaque catégorie conserve en session sa tuile, son filtre, sa requête et son défilement. Les télécommandes avec événements appui/relâchement et celles émettant uniquement le relâchement sont traitées. Un appui ne déclenche pas deux franchissements ; aucune temporisation artificielle n’est ajoutée.

## Focus et coût des mises à jour

Android conserve le calcul spatial entre les Pressable. Le shell restaure la sélection lors d’un accès volontaire depuis la barre ou au retour d’une fiche. Un passage naturel entre les tuiles ne crée aucune restauration. Aucun écran ne programme une seconde restauration différée dans le shell.

Une intention de focus conserve la page, la zone et la tuile attendues pendant le transfert. Les focus de repli sur Rechercher, Paramètres, la barre ou une mauvaise tuile ne peuvent ni annuler cette intention ni écraser la mémoire. Une fois la destination atteinte, les déplacements volontaires vers les outils restent possibles. Le focus transite par la barre native stable pendant le remplacement des cibles ; il ne retombe pas sur le premier outil du header. Les callbacks d’une ancienne route sont écartés.

La destination Bas de la barre est une propriété native déclarative, effacée à chaque changement de route et mise à jour vers la dernière tuile mémorisée. Sans destination disponible, la barre retient Bas. Les tuiles sans voisin au-dessus dans leur faisceau horizontal ont un lien Haut explicite vers la barre ; Android continue à choisir les voisins à l’intérieur de la grille.

La préférence native initiale est consommée au premier focus. Les mesures d’anciens nœuds et les complétions interrompues sont ignorées. Les registres sont libérés au démontage ; leurs notifications sont regroupées, les coordonnées identiques ignorées et les écritures natives dédupliquées. Les guides globaux concurrents ont été retirés. Les illustrations sont mémorisées et une transformation 3D existe uniquement pendant une rotation de départ.

Les scopes applicatifs laissent la géométrie à Android : les déplacements ne remesurent pas toutes les tuiles et ne recalculent pas les voisins en JS. Les registres conservent les références nécessaires au retour exact. La destination Bas de la barre est actualisée dans son propre composant, sans relancer le rendu du dashboard entier.

## Autres animations et limites

Seule la fiche de contenu déclenche une rotation : départ de tuile de 0 à 48° en 160 ms, puis ouverture depuis son centre mesuré de ±32° à 0° en 340 ms. Retour réutilise cette origine. La perte de focus ou Retour peut annuler le départ ; une complétion périmée ne navigue pas. Les catégories et outils utilisent un slide.

La Live Tile monte son panneau normal après 4,2 secondes en 520 ms, affiche le panneau live pendant 3,4 secondes puis revient. Elle conserve sa progression lors d’une suspension, au focus ou en arrière-plan. Les aperçus inactifs suspendent leur animation. La réduction des animations conserve le panneau normal.

Les animations respectent les réglages système et applicatifs. Le composant de caméra exige un nouvel APK ; Fast Refresh ne suffit pas. Les tests de cycle de vie et les compilations ne mesurent pas la fréquence d’images sur TV physique. Les essais natifs et leurs limites sont détaillés dans TESTING.md. Voir ADR 0006 pour le passage à l’espace natif continu.
