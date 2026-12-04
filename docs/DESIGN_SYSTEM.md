# Metro et navigation TV

`metro-ui` reste indépendant du domaine média.

Le fond général utilise le gris presque noir `#111111`, partagé par le thème React et le fond natif Android au démarrage. Le bandeau système reprend ce gris avec son opacité existante ; les surfaces des tuiles conservent leur contraste.

L’en-tête du hub utilise le logo complet monochrome blanc fourni, à la place du nom composé en texte : image transparente de 116 × 32 unités avec proportions conservées, sans fondu ni cible de focus. Les quatre originaux sont dans `apps/tv/src/assets/branding/` : `skyplay-wordmark-white.png`, `skyplay-wordmark-blue.png` (1320 × 365), `skyplay-mark-white.png` et `skyplay-mark-blue.png` (350 × 365). Le registre `branding` expose ces variantes pour leur réutilisation. Les images sont embarquées et conservées à l’identique, sans suppression de transparence ; les écrans secondaires conservent leur en-tête de navigation existant.

L’icône et la bannière du lanceur utilisent les PNG fournis par Nassim, conservés sans modification dans `apps/tv/android/app/src/main/res/drawable-nodpi/skyplay_icon_artwork.png` (1024 × 1024) et `skyplay_banner_artwork.png` (1920 × 1080). Les ressources bitmap `drawable/skyplay_icon.xml` et `skyplay_banner.xml` référencent ces fichiers avec filtrage lors de la mise à l’échelle. Aucune taille de couche fixe ne gêne leur adaptation aux dimensions demandées par le lanceur. Le manifeste référence ces deux ressources ; les proportions et la composition des images originales sont préservées.

Les sept sons utilisateur sont embarqués sans conversion : Welcome lors de la première apparition animée, Select B sur les déplacements réels au D-pad, Select Xbox One pour valider une tuile, Select A pour boutons et clavier, Page Left/Right pour changer de catégorie et Back pour revenir. Une restauration de focus ou un appui sans déplacement ne joue pas Select B. Un seul flux préchargé joue à la fois, sans file d’attente d’appuis. Les clics Android sont désactivés dans les vues de l’application ; aucun réglage sonore global n’est changé. Les commandes de retour et d’ouverture du panneau excluent le son automatique pour ne pas jouer deux sons. Voir ADR 0017.

La désactivation couvre aussi le module natif `SoundManager` standard de React Native et les conteneurs intermédiaires, pas uniquement les boutons. Les nouvelles vues et les vues recyclées sont traitées après layout ; les touches neutralisent les effets de leur chemin jusqu’à la fenêtre. Cette garde ne coupe pas SoundPool et ne change aucun volume système.

## Composition

Les panneaux Navigation et Sources partagent `navigation/panelStyles.ts` : largeur 420, marges de 36, titre Jost Light de 34, fermeture transparente et lignes avec repère bleu pour la sélection mémorisée. Les sources s’ouvrent à droite, avec le titre de l’œuvre en contexte puis les noms et leurs informations de qualité/langue sur deux lignes. La fiche privilégie titre, métadonnées textuelles, résumé et actions ; les badges techniques, le surtitre décoratif et le crédit de studio sont supprimés. Les sources proviennent des extensions vidéo ; aucune VOD fictive n’est embarquée.

Le gestionnaire d’extensions sépare « Mes extensions » de « Installer une extension ». La liste installée et la fiche détaillée restent côte à côte : sélection à gauche, état, domaines déclarés et actions à droite. Le dépôt et ses résultats sont isolés dans l’autre onglet ; catalogue et sources forment ensuite des étapes distinctes avec Retour et restauration du focus.

Fond anthracite uni #111111, angles droits et palette Metro centralisée dans le thème. Aucun footer ni fond illustré. La tuile profil est supprimée. L’accueil garde sa composition Xbox One quand des œuvres sont disponibles ; sans service vidéo, une carte ouvre le guide et une commande permet d’ajouter un service, sans remplir la grille avec des œuvres fictives. Voir ADR 0016 et ADR 0033.

L’onglet TV du rail principal contient une grande tuile pleine largeur. L’espace TV séparé propose un accueil avec fond issu du dernier programme, puis pays et groupes de la playlist. Les cartes de chaînes portent nom, émission courante et progression réelle quand l’EPG existe ; à défaut, un état explicite remplace les horaires. La grille détaillée conserve la hiérarchie OneGuide : aperçu/détails, chaînes à gauche, horaires à droite ; 176 unités pour les chaînes, 922 pour trois heures. Les lignes sont virtualisées. Le lecteur ouvre un volet natif à gauche avec pays et groupes en tête ; parcourir ne change pas la vidéo avant OK. Voir ADR 0034.

Dans l’espace TV, le dernier flux reste en lecture plein écran uniquement derrière l’accueil « À la une », avec un voile noir local pour garder les libellés lisibles. Les chaînes et le guide restent sur le fond anthracite, sans lecture en arrière-plan. Un rail unique À la une / Chaînes / Guide garde une seule cible de focus ; Gauche/Droite change de vue, Bas rejoint l’entrée mémorisée, et le retour à l’écran restaure la dernière cible disponible. Le sélecteur IPTV se trouve dans l’en-tête près de Navigation et son panneau latéral restaure le déclencheur à la fermeture. L’accueil réduit les espacements et ancre les informations de reprise vers le bas ; le début du rail apparaît au bord inférieur avec un fondu discret, sans texte d’invite. Le focus pilote le défilement et recentre les rangées ainsi que l’élément sélectionné. Les cartes Chaînes et Guide utilisent une surface solide distincte du fond ; les panneaux sur la vidéo conservent leurs surfaces locales. Le lecteur natif conserve ses contrôles à gradient inférieur, allégé pour laisser l’image visible. Voir ADR 0039.

La grille fait 7 colonnes et 3 rangées sur 1104 unités dans le canvas 1280 × 720. Le module carré mesure `(1104 - 6 × 8) / 7`, la gouttière est de 8. La tuile principale occupe 4 × 2 cases, les deux petites cartes 1 × 1, les cartes de droite 2 × 1 et le programme 5 × 1. Les placements couvrent les 21 cellules sans chevauchement ; une donnée absente ne crée ni carte fictive ni doublon pour remplir une case. `createTileGrid` valide les spans. Les groupes du rail et leurs tuiles partagent les mêmes unités natives, sans mise à l’échelle imbriquée.

Jost est embarquée hors ligne : Thin 200 pour les grandes catégories et pages, Light 300 pour les titres de tuiles, Regular 400 pour les petits textes, Medium 500 pour les accents. Les familles sont dans le thème ; `Copy` choisit le fichier exact. Le champ de recherche utilise aussi Jost. La licence SIL OFL et la provenance sont dans les assets Android. Une reconstruction native est nécessaire pour ajouter des polices.

Les illustrations originales utilisent un canvas 480 × 270 ajusté en cover. Leur découpage ne coupe pas le cadre de focus. Les icônes partagent un espace 64 × 64. Les titres sont bornés et le catalogue réserve 62 unités à ses bandeaux de texte.

Explorer reprend la composition Metro de la référence : deux accès Services/Catalogue à gauche, grande tuile centrale de découverte et deux nouveaux ajouts à droite. `DiscoveryScreen` utilise une grille de six colonnes et deux rangées sur 1104 unités, à gouttière de 8. Le centre occupe 3 × 2 cellules ; chaque ajout 2 × 1. Aucun champ de recherche ni filtre ne remplace cette composition. Le catalogue secondaire propose les collections de genres et Nouveautés ; la recherche est une route distincte. Les pages hors rail restent centrées sur la même largeur de 1104 unités. Voir ADR 0013.

## Sélection

Le catalogue secondaire conserve ses pages à l’affiche : commandes Genres / Recherche, contenus centraux et Nouveautés. Le bouton Genres ouvre un menu distinct de six colonnes de collections verticales, à gouttière de 12, sur 1104 unités avec marge intérieure de 8. Ce menu défile verticalement ; chaque genre ouvre des affiches de format 2:3 en liste horizontale. La recherche reste séparée. Voir ADR 0013.

La recherche utilise une colonne de 264 unités pour le clavier de six touches par rangée, puis les filtres Tout / Films / Séries et les suggestions locales en dessous. Une gouttière de 32 la sépare du catalogue de 808 unités : requête non sélectionnable sur une ligne au-dessus, puis quatre colonnes d’affiches 2:3 et bandeaux de texte, triées de A à Z même sans saisie. Les touches et filtres sont des commandes à aplat de focus bleu, sans cadre blanc ni grow. L’IME n’est pas utilisé. Les routes secondaires partagent un en-tête sans logo, avec Retour textuel et contexte à gauche, commandes centrées dans leur surface à droite. Voir ADR 0015.

Les en-têtes principaux et secondaires occupent toute la largeur de la coquille, avec ses marges de 48 unités. `theme.layout` centralise les mêmes mesures : hauteur de barre 46, commandes 44, espacement des commandes 8, icône/texte 10 et padding horizontal 12. Les deux rails de catégories partagent les marges haute de 24 et basse de 34 ; le catalogue n’ajoute pas une seconde marge entre son en-tête et sa barre. Sans catégories, l’espace avant le contenu est de 24 unités. Le contenu média conserve sa largeur de 1104 unités.

La bibliothèque affiche un seul titre et, à vide, une explication avec une tuile Explorer. Ses favoris utilisent six colonnes d’affiches 2:3 avec bandeau réservé au texte. Les filtres Tout / Films / Séries restent auxiliaires. Sélection et défilement sont conservés par filtre ; un favori indisponible garde sa carte et reçoit une mention de statut. Voir ADR 0014.

Le cadre blanc de 2 unités, placé 4 unités à l’extérieur, est réservé aux tuiles. Il apparaît en 90 ms et disparaît en 70 ms ; une nouvelle sélection annule une sortie périmée. La tuile sélectionnée grandit légèrement à 1,015 en 110 ms et passe à un zIndex de 100. Le cadre suit la tuile ; le layout ne change pas. Aucun tilt ni parallax TV natif. La réduction des animations applique immédiatement la taille et l’opacité finales.

Sur Android, SkyPlayFocusView prend en charge ce retour visuel directement au changement de focus natif : cadre dessiné dans le canvas, échelle native et élévation sans ombre. Le focus n'attend pas un rendu JS pour devenir visible. L'événement global de fenêtre efface l'ancien cadre, y compris lors d'un transfert entre descendants d'un ancêtre commun. Le moteur JS avec zIndex reste le repli des autres rendus. Voir ADR 0009.

Dans les grilles d’accueil et d’Explorer, `TileLayer` complète ce retour par un ordre de dessin natif : la branche de la tuile sélectionnée passe après ses voisines, cadre compris. Les enfants ne sont pas réordonnés dans l’arbre Fabric. Voir ADR 0018 ; le résultat graphique attend une validation dans un nouvel APK.

Les commandes et filtres utilisent un aplat de focus, sans cadre blanc ni grow. Sur le nouveau moteur Android, cet aplat est peint directement par SkyPlayFocusView, sans attendre un rendu React. Les catégories restent une seule cible de focus ; la catégorie active reste blanche et reçoit un souligné bleu de 2 unités lorsque la barre porte le focus. Les autres catégories restent grises. Le souligné suit directement la sélection native, sans changement de dimensions ni aller-retour JavaScript. Les accents d'interface utilisent le bleu du thème.

Les trois outils de l'en-tête sont composés en React et parcourus par SkyPlayToolsView en Kotlin. Haut depuis la barre rejoint le dernier outil utilisé, Gauche/Droite restent dans la rangée, Bas revient à la barre. La recherche spatiale utilise le focus Android réel pour autoriser cette zone ; les appuis rapides n'attendent pas la mise à jour JS. Les restaurations explicites et le panneau global restent coordonnés par l'application. Voir ADR 0010 ; la validation de cette révision sur appareil est en attente.

Le voile translucide ajouté automatiquement par Android est désactivé dans le thème et au changement de focus natif (API 26+). Le cadre applicatif et les aplats de commandes sont conservés.

Les fiches sont autonomes, sans en-tête du dashboard ni barre des catégories. Navigation et la touche Menu ouvrent le panneau global ; Retour le ferme avant de quitter la fiche. Le panneau entre par un slide, retient le focus et rend la sélection exacte à la fermeture sans remonter le contenu. Explorer reste dans le rail continu ; son catalogue et ses listes complètes sont des routes séparées. Voir ADR 0008 et ADR 0012.

Le parcours est divisé en trois zones : contenu, barre des catégories, outils. Sur le nouveau moteur, Rechercher et Paramètres sont exclus de la recherche spatiale native dans le contenu ; les restaurations explicites restent possibles. Haut doit d’abord rejoindre la barre, puis Haut donne accès aux outils. Bas redescend vers la barre puis la tuile principale mémorisée. Les filtres sont des cibles auxiliaires, accessibles verticalement ou dans leur rangée ; une traversée horizontale entre groupes vise uniquement une tuile ou une action réelle. Les filtres ne remplacent pas la cible principale mémorisée.

Une bibliothèque vide reste accessible grâce à l’action réelle « Explorer les contenus ». Un résultat vide propose « Afficher tout » pour réinitialiser effectivement les filtres. Ni un titre ni un conteneur vide ne devient un faux point d’entrée sélectionnable.

## Rail continu

Le dashboard est un espace natif horizontal unique. Les quatre groupes Accueil, TV, Explorer et Bibliothèque mesurent 1104 unités, sont espacés de 32 et restent montés avec toutes leurs cibles de focus. Aucun paging, aperçu non interactif, sentinelle ou activation différée ne sépare les catégories. Le changement de catégorie est une conséquence du déplacement du curseur, pas un changement d’écran qui le déclenche.

`SkyPlayRailView` cadre la catégorie entière lorsque le curseur en franchit la frontière, avec une caméra amortie exécutée par Choreographer sur le thread UI Android. La caméra ne recentre pas chaque tuile. Un changement de destination conserve la position et la vitesse en cours. Les appuis maintenus utilisent directement les répétitions ACTION_DOWN pour traverser les tuiles, sans cooldown ni aller-retour JS pour chaque déplacement ou frame. Les extrémités sont bornées. L’estompe est appliquée aux bords du viewport, pas aux groupes voisins. Les slides des écrans d’outils restent sur une courbe Bézier `(0.2, 0, 0.2, 1)`.

La barre change de catégorie avec Gauche/Droite sans OK, y compris les répétitions d’un appui maintenu. Elle cadre la catégorie mémorisée sans transférer le focus à une tuile. Haut retrouve la catégorie actuelle ; Bas rejoint la tuile mémorisée. À l’intérieur du rail, Android choisit directement la tuile suivante à gauche ou à droite, y compris dans un autre groupe. Les mouvements verticaux restent dans le groupe courant : Bas sans voisin ne bouge pas, Haut sans voisin rejoint la barre. Le rail est fini et ne boucle pas.

Chaque catégorie conserve en session sa tuile, son filtre, sa requête et son défilement. Les télécommandes avec événements appui/relâchement et celles émettant uniquement le relâchement sont traitées. Un appui ne déclenche pas deux franchissements ; aucune temporisation artificielle n’est ajoutée.

## Focus et coût des mises à jour

Android conserve le calcul spatial entre les Pressable. Le shell restaure la sélection lors d’un accès volontaire depuis la barre ou au retour d’une fiche. Un passage naturel entre les tuiles ne crée aucune restauration. Aucun écran ne programme une seconde restauration différée dans le shell.

Sur Android, le rail TV réutilise `SkyPlayCategoryBarView` et `SkyPlayToolsView` : Kotlin possède les transitions D-pad et React ne synchronise que la vue sélectionnée. Le rail React reste le fallback ; ses frontières géométriques ne remesurent que la cible active, et ne déclenchent un recalcul complet que si elle a réellement bougé. Les rangées TV ne relancent pas de défilement animé tant que la cible reste visible. Voir [ADR 0040](adr/0040-app-wide-focus-fallback.md) et [ADR 0041](adr/0041-native-tv-category-rail.md).

Une intention de focus conserve la page, la zone et la tuile attendues pendant le transfert. Les focus de repli sur Rechercher, Paramètres, la barre ou une mauvaise tuile ne peuvent ni annuler cette intention ni écraser la mémoire. Une fois la destination atteinte, les déplacements volontaires vers les outils restent possibles. Le focus transite par la barre native stable pendant le remplacement des cibles ; il ne retombe pas sur le premier outil du header. Les callbacks d’une ancienne route sont écartés.

La destination Bas de la barre est une propriété native déclarative, effacée à chaque changement de route et mise à jour vers la dernière tuile mémorisée. Sans destination disponible, la barre retient Bas. Les tuiles sans voisin au-dessus dans leur faisceau horizontal ont un lien Haut explicite vers la barre ; Android continue à choisir les voisins à l’intérieur de la grille.

La préférence native initiale est consommée au premier focus. Les mesures d’anciens nœuds et les complétions interrompues sont ignorées. Les registres sont libérés au démontage ; leurs notifications sont regroupées, les coordonnées identiques ignorées et les écritures natives dédupliquées. Les guides globaux concurrents ont été retirés. Les illustrations sont mémorisées et aucune transformation 3D n’est appliquée lors des transitions.

Les scopes applicatifs laissent la géométrie à Android : les déplacements ne remesurent pas toutes les tuiles et ne recalculent pas les voisins en JS. Les registres conservent les références nécessaires au retour exact. La destination Bas de la barre est actualisée dans son propre composant, sans relancer le rendu du dashboard entier.

## Autres animations et limites

Uniquement au démarrage de l’application, les tuiles du premier affichage de l’accueil arrivent séparément : slide vers le haut de 36 unités en 1100 ms, sans zoom, sur la courbe `(0.2, 0, 0.2, 1)`. Leurs départs sont espacés de 70 ms, plafonnés à 420 ms. Les commandes, filtres et catégories n’ont pas cette arrivée.

Un verrou StartupEntrance partagé par l’application autorise uniquement le premier lot de tuiles de l’accueil. Les tuiles de ce lot conservent leur autorisation jusqu’à la fin du mouvement ; le verrou est ensuite fermé à tout nouveau montage. Un slide de catégorie, un Retour, une recherche, une modification de filtre ou un remontage de l’accueil ne relance jamais l’effet pendant cette session.

Les changements d’écran utilisent un seul `Panorama` global de 260 ms, avec translation horizontale de 52 unités et fondu sur le pilote natif React. La destination remplace immédiatement l’ancien contenu : aucune scène sortante, cascade de tuiles ou attente n’est conservée. Le Retour utilise le sens inverse. La clé du dashboard reste stable pendant les changements de catégorie, qui ne relancent donc pas ce slide. Le premier affichage ne joue pas ce mouvement global pour conserver uniquement l’intro verticale existante. Voir ADR 0020.

SkyPlayFocusView anime uniquement translationY pour l'arrivée sur le thread UI Android. L'échelle reste réservée au léger grow du focus et n'est jamais modifiée par ce slide. Un démontage ou l'activation des animations réduites annule les callbacks et termine proprement l'arrivée. Un garde natif empêche également de réarmer une surface consommée après rattachement ou changement de propriété. La réduction des animations affiche directement l'état final et ne reporte pas l'effet à sa désactivation. Les APK antérieurs conservent leur comportement jusqu'à reconstruction ; le rendu natif reste à vérifier sur appareil.

Le premier dessin attend les propriétés initiales. Une tuile autorisée pour l'arrivée est entièrement masquée, fond inclus, avant le premier frame et pendant son décalage. Son opacité monte avec la progression du slide ; elle n'est jamais montrée une première fois à sa position finale. Une tuile sans arrivée ou avec animations réduites est visible directement. Le masquage ne change ni le layout ni la capacité de focus.

Toutes les routes et panneaux secondaires utilisent un slide flottant non linéaire (`Easing.bezier(0.2, 0, 0.2, 1)`) avec fondu d’opacité sur le pilote natif (`useNativeDriver: true` et `renderToHardwareTextureAndroid`), sans rotation 3D. Les tuiles ouvrent la fiche immédiatement au clic ; la fiche adopte un arrière-plan pleine largeur avec voile sombre, une pile d’actions à gauche, une liste d’épisodes virtualisée pour les séries et un sélecteur de sources à la demande lorsqu’il existe plusieurs sources. Voir [ADR 0019](adr/0019-netflix-details-slide-transitions.md).

La Live Tile monte son panneau normal après 4,2 secondes en 520 ms, affiche le panneau live pendant 3,4 secondes puis revient. Elle conserve sa progression lors d’une suspension, au focus ou en arrière-plan. Les aperçus inactifs suspendent leur animation. La réduction des animations conserve le panneau normal.

Les animations respectent les réglages système et applicatifs. Le composant de caméra exige un nouvel APK ; Fast Refresh ne suffit pas. Les tests de cycle de vie et les compilations ne mesurent pas la fréquence d’images sur TV physique. Les essais natifs et leurs limites sont détaillés dans TESTING.md. Voir ADR 0006 pour le passage à l’espace natif continu.

## Commandes du lecteur natif

Les commandes ExoPlayer utilisent des icones vectorielles de 28 dp dans des surfaces de focus de 56 dp, avec 12 dp entre boutons et 18 dp sous la progression. Retour en haut a gauche ; titre et nom du lecteur alignes en haut a droite. Transport centre en bas avec sauts circulaires de 10 secondes ; audio, sous-titres et vitesse a droite. La progression focalisee augmente son epaisseur et affiche un fond bleu discret sans deplacer les commandes ; les noms restent disponibles pour l’accessibilite. Le focus bleu rectangulaire reste natif et silencieux.

Le lecteur impose un fond noir sur sa fenetre, son conteneur, PlayerView et son shutter : les bandes du format source ne dependent pas du mode clair/sombre Android. Le demarrage utilise le fond anthracite #111111 du dashboard, y compris le splash Android 12+.

L’en-tete du dashboard propose uniquement Navigation ; Recherche et Parametres restent dans le volet global. Heure Jost fine de 36 unites et date de 13 unites alignees a droite, sans separateur vertical. Le volet Navigation est ancre a droite et entre depuis ce cote, comme le selecteur de sources.

La saisie de jeton utilise CredentialEditor : clavier TV sensible a la casse, valeur masquee, capture physique et restauration du focus sur Configurer. Ctrl+V, Cmd+V et Maj+Inser lisent le presse-papiers uniquement sur action explicite dans une saisie active, avec plafond de 2048 caracteres. Aucun collage automatique ni champ IME.

Les parametres separent Interface, Fournisseur, Presentation, Par service, Stockage et A propos. Navigation laterale textuelle a repere bleu ; valeurs de presentation alignees a droite, configuration et verification regroupees. La section est conservee au retour.

Les resultats de recherche et les collections utilisent ResultTile : cellule geometrique stable, contenu nullable, squelette statique de meme format et non focalisable. Une seule FlatList reste montee, avec cles de cellules stables par emplacement et viewport mesure. Le contenu peut arriver sans remonter le conteneur de tuile ; le focus reste associe a la vraie oeuvre. Aucun faux contenu media ni animation JS par squelette.

Les bords du rail utilisent un fondu de 32 unites, opacite maximale 0,6 puis 0,18 et 0 : ils ne recouvrent plus toute la bande visible du voisin. Seules les pages immediatement voisines admettent un apercu de trois images maximum ; les pages eloignees restent suspendues. Les requetes de catalogue restent reservees au groupe actif.


Le statut système apparaît dans un petit bandeau global sous les outils, aligné à droite : accent bleu, fond anthracite translucide, Jost et une seule ligne. Le défilement des textes longs est natif et désactivé avec la réduction des animations. Le bandeau ne prend jamais le focus ; les erreurs priment sur les progressions. Les messages d’une même opération se remplacent, sans empilement de toasts. Les préparations de catalogue indiquent le nombre réel de titres ; les réglages détaillés restent dans la fiche du service.
