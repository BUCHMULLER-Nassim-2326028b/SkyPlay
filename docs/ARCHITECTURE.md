# Architecture — tranche verticale 0.1

## IPTV intégrée et comptes

La décision actuelle remplace le ZIP IPTV : le moteur est dans `packages/iptv`, généré dans les assets de l’APK et exécuté hors UI. `IPTVCore` est un moteur de l’application, absent de la liste des extensions installées. Paramètres → Télévision et le sélecteur de l’espace TV gèrent plusieurs playlists et comptes Xtream. Les profils, le cache TV et le dernier direct sont chiffrés avec Android Keystore. Voir [ADR 0035](adr/0035-integrated-iptv-accounts-and-tv-rails.md) et [le moteur IPTV](../packages/iptv/README.md). Les descriptions plus anciennes de distribution en extension ci-dessous sont remplacées par cette décision.

## Télévision et fournisseurs installables

L’espace TV autonome `TVScreen` présente un accueil vertical : en-tête compact, aperçu de la dernière chaîne assombri localement, reprise compacte puis rails de chaînes et bouquets. L’aperçu Media3 n’est monté que sur l’accueil « À la une » ; les chaînes et le guide restent sur le fond anthracite sans lecture en arrière-plan. Le contenu éditorial est moins espacé et la première rangée apparaît au bas du viewport avec un fondu discret. Le focus pilote le défilement : les rangées et l’élément sélectionné se recentrent, sans défilement indépendant des rails. Un rail unique À la une / Chaînes / Guide garde le focus lors du changement de vue et descend vers le contenu mémorisé. Le sélecteur IPTV est placé dans l’en-tête, près de Navigation ; il ouvre le panneau latéral à focus piégé, dont Retour restaure le déclencheur. Les tuiles Chaînes et Guide utilisent une surface contrastée par rapport au fond, puis les traitements de focus habituels. Dans le lecteur, Retour déroule sous-menu → liste → écran TV, sans étape de masquage des contrôles. Les listes de chaînes sont virtualisées dans leur écran dédié ; focus natif et mémoire du défilement restent liés à la navigation TV. Les extensions `live-tv` utilisent les contrats publics `tvCountries`, `tvChannels` et `tvGuide`, validés par le client. Voir [ADR 0034](adr/0034-live-tv-providers-and-viewing-workspace.md), [ADR 0036](adr/0036-tv-vertical-featured-home.md), [ADR 0037](adr/0037-tv-live-preview-and-source-navigation.md), [ADR 0038](adr/0038-tv-home-preview-and-scroll-cue.md), [ADR 0039](adr/0039-tv-view-rail-and-focus-restoration.md) et [le moteur IPTV](../packages/iptv/README.md).

## Présentation progressive du catalogue

La recherche et les collections séparent les pages locales, les identités de tri et les présentations enrichies. Seules les œuvres visibles et une courte anticipation déclenchent le cache de métadonnées et le matching ; le dashboard suspend son enrichissement hors du hub. Les images éloignées restent désactivées et une nouvelle page ne redémarre pas les correspondances déjà admises. La pagination commence avant la dernière rangée, sans bouton de continuation. Les lectures locales évitent la file HTTP et mutualisent la vérification de planification. Voir [ADR 0032](adr/0032-viewport-catalogue-presentation.md).

## Catalogues générés et statut système

Les extensions installées avec `catalogueSnapshot` utilisent `CatalogueScheduler` et `CatalogueStore` : génération séquentielle hors UI, points de reprise, publication atomique dans SQLite et consultation locale par lots. Les fiches et liens gardent leur chemin existant. Le SDK expose la capacité, les contrats et `skyplay.status.publish` ; le bandeau Kotlin global affiche ces messages sans modifier le focus. Cette voie remplace le scraping à la demande pour Anime-Sama 0.7.0 ; les anciens paquets restent compatibles. Voir [ADR 0031](adr/0031-generated-catalogues-and-system-status.md).

Les fiches de reglages des extensions sont rendues depuis les declarations de leurs paquets. Stockage prive atomique, validation native, lecture via SDK et revision de configuration pour les caches. Les politiques de metadonnees appartiennent a SkyPlay par source. Voir [ADR 0029](adr/0029-package-owned-settings.md).


## Charge des images et résolution longue

Le client mutualise les listes et réponses de métadonnées et suspend les abonnements des groupes inactifs. `ArtworkScope` conserve les tuiles tout en suspendant leurs images hors de la catégorie active ; les images autorisées passent par une file de chargement et sont décodées à leur taille affichée. La résolution native dispose de son propre worker, de 180 secondes d'exécution et d'une annulation par identifiant de requête. La fiche affiche son attente dans les épisodes comme dans la vue principale. Voir [ADR 0027](adr/0027-resolution-budgets-artwork-admission.md).

## Rails et genres des services

`ServiceHubScreen` utilise le rail natif existant pour Séries, Films, Mieux notés et Sorties récentes. Ses routes de genres, listes et recherche gardent leur service ; seul le groupe actif demande sa première page. Un fournisseur avec `scopedGenres` apporte seulement ses `globalGenres` au menu général. Anime-Sama 0.3.0 y apparaît sous Anime et conserve les catégories du site dans son propre menu. Les œuvres mixtes conservent leurs deux `mediaTypes`. Voir [ADR 0026](adr/0026-service-rails-scoped-genres.md).

## Gestion TV des extensions

`ManagementList`, `ManagementTabs` et `DomainPermissions` partagent la disposition des écrans Extensions et Services. Les commandes précèdent les permissions, limitées à six domaines par page, et restent indépendantes de leur longueur. L'installateur ouvre le catalogue par la route commune du service. Les cartes Services du rail forment une grille, ouvrent le catalogue lorsqu'elles sont actives et proposent l'activation sinon. Voir [ADR 0025](adr/0025-tv-extension-management.md).

## Catalogue à la demande

Les extensions vidéo installées alimentent désormais le catalogue commun par une seule page d'ajouts à l'activation. `CatalogSession` et `usePagedCatalog` gèrent les requêtes filtrées, les curseurs par service, le cache de retour et le chargement à l'approche de la fin des listes. La recherche ne parcourt plus automatiquement toutes les pages. Le menu Genres demande les valeurs du formulaire uniquement à son ouverture. Services ouvre une collection propre au fournisseur, avec une commande de gestion distincte. Voir [ADR 0024](adr/0024-paged-service-catalogues.md), qui remplace les anciennes descriptions de redirection et de catalogue intégral.

## Répartition React et Kotlin

`InterfaceAudio` précharge les sept ressources brutes avec SoundPool et suit le cycle de vie de l’activité. Les déplacements de catégorie natifs jouent leur direction ; les autres déplacements réels au D-pad jouent Select B. La première révélation animée déclenche Welcome une seule fois. Le module optionnel `SkyPlayInterfaceAudio` sert aux activations et retours React : `MetroTile` distingue Select Xbox One pour les tuiles et Select A pour les commandes, avec exclusion des gestionnaires de Back ou d’ouverture du panneau. Le thème et les Pressable désactivent les sons Android uniquement dans cette application. Voir [ADR 0017](adr/0017-interface-audio.md).

Les compositions d’accueil et d’Explorer utilisent `TileLayer`. Sous Fabric, son conteneur natif dessine la branche focalisée en dernier, sans changer l’ordre de montage ni repasser par un rendu JS au déplacement. Le cadre et le grow suivent la surface native existante. Voir [ADR 0018](adr/0018-native-tile-drawing-order.md).

`SilentSoundPackage` remplace le module standard `SoundManager` de React Native par une implémentation silencieuse du même spec, avec remplacement explicitement déclaré dans ses métadonnées TurboModule. `DefaultSoundGuard` neutralise les effets de toutes les vues aux layouts et la chaîne des ancêtres lors des touches et du focus. Les effets SkyPlay restent dans leur propre module SoundPool ; les réglages audio de Google TV et des autres applications restent intacts. Voir ADR 0017.

Les écrans et le domaine restent en React/TypeScript. Kotlin prend en charge les interactions immédiates : caméra du rail, cadre des tuiles, aplats des commandes, flèches de catégorie et parcours des trois outils de l'en-tête. `SkyPlayToolsView` exclut ses descendants de la recherche spatiale tant que le focus réel n'est ni dans la barre ni dans les outils ; une restauration explicite reste possible. L'accès ne dépend plus d'un aller-retour via `focusLayer`. Le nouveau composant nécessite un APK reconstruit, qui n'a pas encore été compilé. Voir [ADR 0010](adr/0010-native-command-feedback.md).

## Fiches et navigation globale

L’accueil affiche les six premières œuvres du catalogue actif une seule fois, avec la silhouette Metro conservée et une carte contextuelle de programme à la place des raccourcis. Le choix n’est pas présenté comme un moteur de recommandation personnalisé. Cette carte ouvre `guide` avec `channelKey`, prioritaire sur la mémoire d’une précédente visite du guide. Les cartes sans donnée sont omises. Voir [ADR 0016](adr/0016-content-first-home.md).

Le rail comporte Accueil, TV, Explorer et Bibliothèque. Explorer conserve une composition visuelle Metro : découverte, services, catalogue et nouveaux ajouts. La route `catalog` porte un rail secondaire Films / Séries / Services vidéo. Les deux premiers groupes conservent leur composition à l’affiche, avec boutons Genres, Recherche et Nouveautés. La route `genres` présente le menu illustré des genres ; une route `collection` propre au type et au genre affiche ensuite les œuvres. La route `browse` sert uniquement à rechercher dans Films et Séries ensemble. Chaque niveau possède sa mémoire de focus et de défilement. Voir [ADR 0013](adr/0013-catalog-collections-search-services.md).

La bibliothèque utilise `LibraryScreen`, avec une grille dédiée et un état `LibraryState` conservé dans le shell. Chaque filtre Tout / Films / Séries possède sa sélection et son défilement. Les favoris sont actualisés depuis les métadonnées actives et restent consultables depuis leur instantané en l’absence du service. Voir [ADR 0014](adr/0014-library-favorites.md).

La recherche utilise `SearchKeyboard`, un clavier React composé de commandes à focus natif, et `searchSuggestions`, une fonction pure sur les métadonnées actives. La requête au-dessus des résultats est un texte sans cible de focus. Le conteneur natif `SkyPlaySearchInputView` reçoit les frappes physiques depuis l’activité uniquement pendant cette route ; le panneau global le suspend. Les suggestions ne proviennent d’aucun service tiers. Le défilement de recherche est désormais vertical ; les listes de collection restent horizontales. `ScreenHeader` partage l’alignement et les commandes des routes secondaires, sans logo. Voir [ADR 0015](adr/0015-integrated-tv-search.md).

`searchCatalog` combine la requête avec le type Tout / Films / Séries puis trie les résultats par titre français, sans muter les réponses des services. Sans requête, il rend le catalogue complet du type choisi. Le type est conservé dans `browsePosition`, avec la requête et le défilement. Les suggestions sont limitées aux métadonnées de ce type.

Les fiches de contenu sont autonomes, sans barre de catégories ni outils du dashboard. Un panneau global ouvre les quatre catégories, la recherche des listes complètes, les services et les paramètres depuis toute route via Navigation ou la touche Menu Android. Il garde la route sous-jacente montée et restaure son curseur exact à la fermeture ; Retour ferme d'abord le panneau. Le panneau possède son propre registre et piège de focus natif. Voir [ADR 0008](adr/0008-standalone-details-global-navigation.md).

## Flux de données

`SkyPlayApp` enregistre `SkyPlayTVPlugin` depuis `builtInServices`. Ce service intégré déclare uniquement `live-tv` et `epg` ; il ne possède pas de catalogue VOD. Les extensions vidéo installées alimentent le catalogue commun et Services vidéo. Le routage suit les capacités : un service TV ouvre le guide, un service vidéo son catalogue. Les gestionnaires conservent leurs cycles de vie respectifs. Les tests injectent un registre de fixtures au point de composition ; aucun écran ni registre de production ne les importe. Voir [ADR 0033](adr/0033-tv-only-builtin-and-programme-guide.md).

`plugin-sdk` expose les schémas Zod et les interfaces TypeScript. `CatalogPlugin` et `LiveTVPlugin` ajoutent leurs méthodes au contrat de cycle de vie minimal. Les méthodes ne sont pas imposées aux extensions qui ne déclarent pas ces capacités. `details` et `epg` décrivent ici les métadonnées incluses au catalogue et aux chaînes, sans endpoint supplémentaire.

Les clés d’éléments associent instance et ID fournisseur. Films et séries ne contiennent aucune condition sur un fournisseur. Les sources distantes suivent le contrat de lecture normalisé. Le discriminant historique `mock` reste lisible pour compatibilité des anciennes données et des fixtures, sans fournisseur VOD fictif dans le graphe applicatif.

## Cycle de vie

Un enregistrement valide le manifeste et les méthodes requises. Un identifiant d’instance ou de plugin déjà enregistré est rejeté ; la version 0.1 accepte une seule instance par plugin.

Une activation passe par `initializing`, libère les ressources précédentes puis appelle `initialize`. Les transitions sont sérialisées. Une désactivation invalide immédiatement la génération en cours, annule les requêtes et passe à `disabled` avant la libération asynchrone des ressources. Les réponses périmées sont rejetées.

L’agrégateur limite à deux instances simultanées et à 300 œuvres / 300 chaînes par réponse. Un délai de quatre secondes borne les attentes de cycle de vie et de catalogue. Les timers sont nettoyés ; les requêtes reçoivent un signal d’annulation. Le catalogue et les chaînes d’une instance constituent un lot : l’échec d’une des deux réponses écarte ce lot et marque l’instance en erreur. Les autres instances restent disponibles. Une nouvelle activation permet une nouvelle tentative.

Le signal constitue une convention coopérative. Un plugin compilé bloquant le thread JS ne peut pas être interrompu par ce délai. Aucune isolation CPU/mémoire ou sandbox de sécurité n’est revendiquée.

## UI et état

Les états de navigation, paramètres, favoris et focus restent séparés. Une petite pile de routes fournit Retour sans ajouter de dépendance de navigation à ce stade. Le dictionnaire français centralise les textes. Les favoris gardent un instantané des métadonnées pour rester consultables lorsque le fournisseur est désactivé ; sa disponibilité est recalculée depuis le catalogue actif.

La composition TV utilise un espace de référence de 1280 × 720, ajusté au viewport sans modifier les proportions. Le focus natif utilise les positions réelles des Pressable. Les listes de catalogue sont virtualisées avec `FlatList`. Cette approche doit être mesurée sur les différentes densités TV avant stabilisation.

Les favoris du shell restent en session. Les catalogues générés, correspondances de métadonnées et réglages d’extensions ont leur stockage natif. Les accès réseau et credentials suivent les contrats de l’hôte ; aucun secret n’est embarqué dans le dépôt. SkyPlay TV fonctionne hors ligne.

## Versions et décisions

Voir [ADR 0001](adr/0001-tv-foundations.md), [SDK](PLUGIN_SDK.md), [animations et focus](DESIGN_SYSTEM.md) et [validation](TESTING.md).

## Rail et g?om?trie du dashboard

`HubRail` porte la politique de franchissement, les gestes et les positions de cat?gorie. `navigationEffect` applique un slide flottant natif à toutes les routes secondaires, sans rotation 3D. Le registre de `metro-ui` mesure les cibles natives, d?termine les bords horizontaux et laisse Android naviguer ? l?int?rieur. La g?om?trie inconnue interdit les franchissements. Les r?sultats d??v?nements d?une ancienne cat?gorie sont ignor?s.

`homeGrid.ts` d?crit les placements en cellules enti?res ; `createTileGrid` transforme ces spans en rectangles ? module carr? commun. Le contenu, le rendu et le focus utilisent ces m?mes rectangles. Voir [ADR 0003](adr/0003-category-rail.md).

## Espace continu et caméra native

Le dashboard est un espace horizontal unique : `HubPanorama` garde les quatre catégories montées et leurs tuiles dans le même repère. Le déplacement naturel du focus met à jour la catégorie affichée ; il ne remonte pas une page ni ne déclenche un routeur de transitions. Les listes verticales restent virtualisées, avec le détachement natif des cellules désactivé pendant le cadrage horizontal.

Le composant Kotlin `SkyPlayRailView` gère les répétitions de la télécommande et une caméra amortie via Choreographer sur le thread UI. La caméra cadre la catégorie entière au franchissement de sa frontière, en conservant sa vitesse. La navigation verticale est limitée au groupe courant : Bas sans voisin ne bouge pas, Haut sans voisin rejoint la barre. Le suivi vertical maintient la ligne sélectionnée entièrement visible.

La barre peut cadrer un groupe sans transférer le focus, puis Bas rejoint sa tuile mémorisée. Les accès explicites et Retour utilisent une intention de focus pour protéger la destination contre les replis natifs sur Rechercher/Paramètres. Les fiches utilisent également un slide natif flottant, un arrière-plan pleine largeur avec voile sombre, une vue épisodes pour les séries et un sélecteur de sources à la demande. Voir [ADR 0006](adr/0006-native-focus-world.md) et [ADR 0019](adr/0019-netflix-details-slide-transitions.md).

Les sources partagées du monorepo sont déclarées comme entrées Gradle du bundling pour éviter un bytecode périmé après modification de metro-ui. Le nouveau composant natif nécessite une reconstruction de l’APK.

## Zones et entrées de focus

La surface SkyPlayFocusView rend le cadre et le grow sur le thread UI Android, indépendamment du traitement JS des événements. MainActivity coordonne l'ancienne et la nouvelle surface via son observateur global. Les scopes gardent les références de restauration sans remesurer toutes les cibles au focus ; HubBar actualise sa destination Bas localement. Voir [ADR 0009](adr/0009-native-tile-feedback.md).

Sur Android, `CategoryRailBar` réutilise `SkyPlayCategoryBarView` : Kotlin gère Gauche/Droite, Haut vers la rangée d’outils et Bas vers l’entrée de contenu ; React ne reçoit que la sélection confirmée. L’en-tête secondaire utilise le même `SkyPlayToolsView` que l’accueil. Les écrans sans rail natif gardent la frontière géométrique partagée du `FocusScope`, qui ne remesure que la cible active sauf déplacement réel de sa géométrie. MainActivity retente aussi la recherche spatiale Android lorsqu’une flèche D-pad est consommée sans déplacement, uniquement si la cible d'origine est toujours focalisée ; les pièges `TVFocusGuideView` restent applicables. Voir [ADR 0040](adr/0040-app-wide-focus-fallback.md) et [ADR 0041](adr/0041-native-tv-category-rail.md).

Le shell conserve une zone explicite : contenu, barre ou outils. Les outils sont exclus de la recherche spatiale native dans le contenu, et non simplement refusés après réception du focus ; les restaurations explicites restent possibles. Les tuiles déclarent un rôle natif (tuile, action, filtre, outil). Le moteur natif limite les traversées horizontales aux tuiles et actions, tout en laissant les filtres accessibles dans leur rangée ou verticalement. Les mémoires de catégorie conservent une cible principale, indépendante de la dernière commande auxiliaire visitée.

La bibliothèque vide a une vraie action vers le catalogue ; un résultat vide a une vraie action de réinitialisation. Une zone ne devient donc pas inaccessible faute d’œuvre, et aucun titre ou conteneur vide ne sert de faux focus. Voir [ADR 0007](adr/0007-focus-roles.md).
