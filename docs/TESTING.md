# Validation réellement exécutée

## Rail TV, sélecteur de source et focus — non vérifiés

Le rail À la une / Chaînes / Guide réutilise désormais le contrôleur Kotlin partagé avec l’accueil ; ses transferts vers l’en-tête et le contenu, ses événements de sélection, les mesures du fallback React et le défilement des rangées ont été modifiés. Aucun test, lint, typecheck ni build n’a été lancé pour cette tranche, conformément à la consigne de suspendre les validations. La compilation native, le parcours, la fluidité et le rendu restent à vérifier sur Android TV.

## Aperçu TV audible et navigation latérale — en attente

`npm run typecheck` a passé avant les derniers ajustements aux assertions. Le premier lint a signalé le prop `providers` inutilisé dans `TVScreen` ; le prop et ses call sites ont été retirés, sans relancer le lint. Le premier `npm test` a passé 30 suites sur 31 (152 tests sur 156) ; les quatre échecs concernaient les attentes TV, ensuite ajustées pour refléter le fournisseur IPTV intégré, la présence des tuiles dans React Test Renderer et la chaîne initiale du test d’aperçu. Ces ajustements n’ont pas été retestés.

Un build Android lancé séparément a échoué à la compilation Kotlin sur le chaînage de `.apply` après le cast de `PlayerView`. Le cast a été parenthésé ; le build n’a pas été relancé. L’aperçu Media3 audible et le focus/Retour doivent encore être validés sur un appareil Android TV.

Les derniers ajustements visuels limitent l’aperçu Media3 à l’accueil « À la une », ajoutent un voile sombre local sur le flux, réduisent les espacements et le bouton de reprise, et placent le début des rails vers le bas avec un fondu. Chaînes et Guide TV n’ont pas de lecture live en arrière-plan. Le défilement de l’accueil est piloté par le focus et recentre la rangée et l’élément sélectionné. Ces changements n’ont pas été exécutés ni vérifiés visuellement sur appareil.

## Intégration IPTV et rails — consigne de suspendre les tests

Les vérifications entamées avant la consigne utilisateur ont couvert la compilation Kotlin/ressources, le typage et les parcours ciblés existants (9 tests). Aucun test supplémentaire n’est lancé après « PAS LE TEMPS POUR LES TESTS ». Les derniers changements de comptes, paramètres, assets embarqués et volet doivent encore être validés ; aucun résultat de la livraison précédente ne garantit leur fonctionnement final. Aucun compte Xtream réel testé, ni nouvel APK installé.

## Espace TV et fournisseur IPTV.org — 4 décembre 2026

`npm run typecheck`, `npm run lint`, `npm test` et le bundle Android passent : **31 suites, 152 tests**. Tests ajoutés : playlist par pays et groupes, pagination 40 éléments, variantes/en-têtes, URLs incompatibles, noms avec virgules/attributs cités, IDs de feed XMLTV, fuseaux horaires, images et absence d’EPG. Les parcours vérifient pays → groupe → chaîne, pagination sans doublon, Retour interne, rejet d’une ancienne réponse et maintien de la grille pendant Navigation.

Le ZIP `artifacts/skyplay-iptv-org-0.1.0.zip` est construit. Son code compilé s’exécute dans Rhino 1.8.1 avec le niveau ES6 et le ClassShutter utilisés par Android. Les fichiers publics téléchargés pour cette vérification donnent 250 pays, 198 chaînes HLS HTTPS pour la France, 24 groupes, un premier lot de 40 chaînes et 16 programmes pour les huit premiers IDs demandés. Il s’agit d’un échantillon de couverture, pas d’une validation de tous les flux. La source XMLTV observée fait environ 4,6 Mo ; elle reste sous le budget natif de 16 Mo.

Vérifications natives : `:app:compileDebugKotlin` et `:app:processDebugResources`. Le code du fournisseur et son URL EPG sont absents du bundle applicatif, comme les anciennes fixtures VOD. Aucun APK produit/ installé pour cette livraison ; la lecture réelle, les raccourcis du volet gauche et la navigation physique doivent encore être vérifiés après reconstruction sur TV. Le ZIP nécessite les nouvelles opérations natives ; un ancien APK ne peut pas les exécuter.

## SkyPlay TV et suppression de la VOD fictive — 4 décembre 2026

`npm run typecheck`, `npm run lint`, `npm test` et `npm run bundle:android` passent : 29 suites, 147 tests. Les nouveaux cas vérifient les seules capacités TV/EPG du service intégré, les six chaînes et leurs intervalles, le passage de minuit des horaires historiques, le découpage proportionnel, les détails au focus et les commandes temporelles. L’application sans service vidéo ne contient aucune œuvre fictive. Le parcours des outils natifs vérifie aussi le focus depuis cette entrée TV.

Les anciennes données VOD sont uniquement dans `tests/fixtures`, injectées par les tests de parcours. Vérification du bundle produit : `org.skyplay.tv` présent ; `org.skyplay.mock`, `SkyPlay Studio` et `orbital-s01e01` absents. Aucune donnée utilisateur effacée. Pas d’APK produit ni de navigation physique ou de défilement natif validés pour cette refonte ; SkyPlay TV ne diffuse aucun flux réel.

## Fond général assombri — 4 décembre 2026

Le thème React et le fond natif de démarrage utilisent maintenant `#111111`. Le bandeau système utilise la même teinte avec son opacité existante. `:app:processDebugResources` passe ; aucun APK produit, installation ou aperçu lancé pour ce changement de couleurs.

## Logo d’en-tête et variantes — 4 décembre 2026

TypeScript, lint, **28 suites / 143 tests** et le bundle Android passent. Metro embarque les quatre PNG du registre `branding`. Leurs empreintes correspondent aux originaux utilisateur ; les dimensions et la présence de transparence ont été vérifiées. L’en-tête utilise le logo complet blanc avec une description accessible et un conteneur non focalisable. Aucun APK produit, installation ou aperçu lancé pour cette modification.

## Icône et bannière fournies — 4 décembre 2026

Les PNG de 1024 × 1024 et 1920 × 1080 ont été copiés depuis les fichiers utilisateur sans modification ; les empreintes SHA-256 sont identiques aux originaux. Les deux ressources bitmap Android gardent les références du manifeste et la compilation `:app:processDebugResources` passe. Aucun APK produit ou installé pour cette intégration ; l’apparence dans le lanceur devra être vérifiée après reconstruction de l’application.

## Liste à vide et défilement progressif — 4 décembre 2026

TypeScript, lint, **28 suites / 143 tests** et le bundle Android passent. Les nouveaux cas vérifient l’admission de quatre métadonnées sur une liste de 700 œuvres, la priorité aux œuvres visibles après défilement, l’absence d’annulation quand une page est ajoutée hors de cette fenêtre, et la stabilité des références des cartes éloignées. Les résultats restent à leur place après traduction et une correspondance fournie sur un alias n’est pas supprimée par un second filtre sur le titre affiché. La suite est demandée avant la dernière rangée.

Une recherche locale vide parcourt les **1 708 titres simulés en 36 pages**, sans appel au runtime réseau et avec une seule vérification de planification. Les présentations restent séparées de ces pages et le préchargement n’épuise pas le catalogue automatiquement. Les tests existants de focus, navigation, squelettes et cache continuent de passer.

Aucun changement Kotlin, APK ou ZIP du plugin pour cette optimisation. Aucune mesure de fluidité sur TV physique ni nouveau profilage sur l’AVD n’est revendiqué. Voir [ADR 0032](adr/0032-viewport-catalogue-presentation.md).

## Boucle du catalogue : migration, IPC et reprise — 3 décembre 2026

Les logs de l’AVD ont révélé deux problèmes successifs : une base v1 sans colonne `facets`, puis un crash `ClassNotFoundException: CatalogueScheduler$invoke$receiver$1` lors de la désérialisation du callback envoyé par Messenger. Le service mort était assimilé à une suspension, et la notification de fin provoquait une nouvelle demande de construction.

Le correctif ajoute la migration SQLite v2 sans effacement, un `ResultReceiver` plateforme reparcellisé avant envoi, le classloader explicite côté service et une distinction entre déconnexion inattendue et annulation. Après une erreur, la même signature ne redémarre plus à chaque lecture : elle attend une demande explicite, une autre configuration ou la prochaine tâche périodique. Les étapes, compteurs de pages et erreurs persistantes sont exposés par le SDK ; l’écran remplace le spinner par une erreur et un bouton Réessayer.

Vérifications réellement exécutées : `npm run typecheck`, `npm run lint`, **28 suites / 140 tests**, bundle Android et compilation des APK debug et d’instrumentation x86_64. Le test SQLite couvre maintenant les deux variantes v1, avec et sans facettes, en conservant la génération existante.

L’instrumentation `CatalogueRegressionInstrumentation` passe sur `emulator-5554` : véritable aller-retour Binder, ouverture du schéma v2 et fournisseur local volontairement en échec qui reste arrêté après cinq demandes de lecture. Ce test n’effectue aucune requête réseau. Les APK ont été installés avec `adb install -r`, sans effacement des données. L’application a ensuite été rouverte.

La génération réelle d’Anime-Sama s’est terminée sur cet AVD : **38 pages traitées, 1 708 titres enregistrés, phase complete, une génération active, aucun code d’erreur**. Les compteurs et la publication ont été lus dans une copie locale de sa base. Aucune capture d’écran ni nouveau test de lecture vidéo effectué. La planification périodique et le comportement sur TV physique restent à vérifier.

Pour rejouer le test natif :

```powershell
# Depuis apps/tv/android, avec JDK 17
.\gradlew.bat :app:assembleDebug :app:assembleDebugAndroidTest -PreactNativeArchitectures=x86_64

# Depuis la racine, sur l’AVD de test
adb -s emulator-5554 install -r apps/tv/android/app/build/outputs/apk/debug/app-debug.apk
adb -s emulator-5554 install -r -t apps/tv/android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
adb -s emulator-5554 shell am instrument -w com.skyplay.test/com.skyplay.addons.CatalogueRegressionInstrumentation
```


## Catalogues générés et statut SDK — 3 décembre 2026

`npm run typecheck`, `npm run lint`, les **27 suites / 139 tests**, `npm run bundle:android` et `:app:compileDebugKotlin` passent. La recherche, les filtres et les curseurs d’une extension avec `catalogueSnapshot` passent par le stockage local ; les tests vérifient que les épisodes et sources gardent le runtime réseau. Une attente initiale ne devient pas une fausse page suivante, ne se répète pas à chaque pagination et ne bloque pas les autres services. Les réponses annulées restent rejetées et les cartes déjà présentes restent affichées jusqu’au premier lot de remplacement.

Le contrôle Python SQLite utilise le schéma et l’instruction de publication de production : l’ancienne génération reste lisible par une autre connexion avant commit et après rollback, puis le pointeur bascule au commit. Ce contrôle s’exécute dans la suite Jest et nécessite Python, déjà utilisé pour les paquets. Il valide SQLite sur machine, pas le cycle de vie Android.

Le ZIP Anime-Sama **0.7.0** est généré dans `artifacts/addons/anime-sama.zip` et `artifacts/anime-sama-0.7.0.zip`. Son point d’entrée `catalogBuild` passe aussi le test JVM avec le véritable Rhino embarqué, sur les réponses locales ; le test vérifie les champs de page ainsi que les parcours VF/VOSTFR et sources préexistants. Aucun parcours complet du site n’a été lancé.

Les tests du canal SDK couvrent validation, regroupement des progressions, priorité des erreurs, rejet des événements périmés et expiration. La fréquence configurable, la reprise après destruction du processus, les tâches périodiques Android et le défilement visuel du bandeau doivent encore être vérifiés sur TV réelle. Aucun APK produit, installation ou aperçu lancé. Une reconstruction de l’application et une réimportation/activation du ZIP sont nécessaires. Voir [ADR 0031](adr/0031-generated-catalogues-and-system-status.md).


## Metadonnees installables et saisie TV - 3 decembre 2026

Typecheck, lint, 21 suites / 116 tests et compilation Kotlin passent. Le ZIP TMDB passe aussi le test JVM Rhino avec reponses simulees. Les tests couvrent les politiques par service, le cache positif/negatif, l'annulation, les homonymes, un autre fournisseur que TMDB, ainsi que la saisie TV respectant la casse. Le test de connexion contourne maintenant le cache et distingue HTTP 401/403 et timeout. Le dialogue Android de saisie est supprime au profit du clavier SkyPlay ; le stockage reste chiffre en natif.

Aucune connexion authentifiee reelle ni navigation physique sur TV n'est validee ici. La cause du refus signale avec le jeton utilisateur n'est pas encore reproduite. Un APK reconstruit est necessaire pour setCredential et les diagnostics ; aucun APK produit ou installe.


## En-tete et navigation globale — 3 decembre 2026

L’en-tete ne conserve que Navigation et l’horloge ; les parcours de recherche et parametres passent par le volet global. Les tests de focus et de retour sont adaptes a cette entree unique. Le volet est ancre a droite avec entree depuis la droite. Verification physique sur TV encore necessaire ; aucun APK produit ni installe.

## Attente des lecteurs et charge TV — 3 décembre 2026

TypeScript, lint, les **18 suites / 103 tests**, le bundle Android et la compilation `:app:compileDebugKotlin` passent. Les cinq nouveaux cas couvrent la mutualisation des demandes, l'invalidation après activation, l'admission bornée des images, l'absence d'image dans un groupe masqué, et deux issues d'une résolution simulée de trente secondes : ouverture du lecteur ou annulation avec rejet du résultat tardif. Le test d'ouverture vérifie aussi que le champ UI `kind` n'est pas transmis au contrat Media3.

Le moteur et le pont natifs autorisent maintenant une résolution de trois minutes, distincte du catalogue, avec annulation par requête et fermeture de la connexion. Le chargement est visible également dans les épisodes. Les images des groupes inactifs sont suspendues, redimensionnées à l'affichage et admises progressivement. Aucun profilage de mémoire, mesure FPS ou lecture Media3 sur TV n'est effectué ici : les tests ne prouvent pas le gain réel sur la TCL. Aucun APK produit, installation ni aperçu ; un APK reconstruit est nécessaire pour les délais et l'annulation. Le plugin 0.3.0 reste compatible. Voir [ADR 0027](adr/0027-resolution-budgets-artwork-admission.md).

## Types, lecteurs et rail Anime-Sama 0.3.0 — 3 décembre 2026

TypeScript, lint et le bundle Android passent, ainsi que les **17 suites / 98 tests**. Les nouveaux cas couvrent le badge Film réutilisant la classe CSS Anime, les œuvres mixtes, les identifiants avec point, les sections Film et les exemples commentés, le script publicitaire ne masquant plus le HLS direct, les genres globaux limités à Anime et les genres source uniquement dans le service. Le parcours du rail vérifie qu'ouvrir le service ne lance que sa première page Séries et que passer à Films demande ce type au fournisseur.

La comparaison optionnelle des données enregistrées passe pour les deux pages Films/Séries de l'API Alwaysdata, les filtres et les ajouts. Un seul épisode public Frieren a été résolu : API de lien 200, page Ansembed 200, playlist HLS 200 commençant par `#EXTM3U`. Aucun segment vidéo ni saison entière n'a été téléchargé. Le ZIP final 0.3.0 passe aussi le test JVM Rhino sur les réponses de ce lecteur enregistrées localement. Cela ne valide pas une lecture Media3 ou la navigation physique du nouveau rail sur TV.

La refonte Extensions interrompue a également passé les tests : trente domaines, permissions paginées, activation accessible et ouverture du catalogue commun. Aucun changement Kotlin supplémentaire pour cette refonte ou le rail ; aucun APK produit, installation ou aperçu lancé. Le ZIP 0.3.0 doit être réimporté puis réactivé et l'application reconstruite pour les écrans React.

## Catalogue BetterAnimeSamaApi et pagination TV — 3 décembre 2026

`npm run typecheck`, `npm run lint`, les **16 suites / 94 tests**, `npm run bundle:android` et `:app:compileDebugKotlin` passent. La pagination couvre une page par source et par demande, la déduplication des appels simultanés, l'entrelacement des sources, les erreurs partielles, les curseurs répétés et le rejet d'une réponse après invalidation. Les parcours TV vérifient l'accès au catalogue d'un service puis à sa gestion. Le filtre et le tri du service sont conservés dans sa position de navigation.

Les endpoints publics de l'API Alwaysdata fournie répondent 200 pour status, catalogue/recherche, nouveautés, récent, top, films, séries et filtres. Deux vérifications optionnelles supplémentaires passent avec `SKYPLAY_BETTER_ANIME_SMOKE=1` : le parseur direct du formulaire produit exactement les mêmes filtres, et une page d'ajouts conserve l'ordre des cartes vidéo et le curseur annoncés par l'API. Les réponses sont enregistrées localement dans `artifacts/better-anime-api`, jamais importées par les écrans.

Le ZIP Anime-Sama 0.2.0 est généré et son catalogue filtré, ses filtres et épisodes passent le test JVM utilisant le moteur Rhino embarqué, avec refus des accès Java et borne d'instructions. Les sections Film et tableaux `epsAS` ont un test de résolution ciblée hors ligne. Cela ne valide pas les flux des hébergeurs en ligne : aucune nouvelle lecture vidéo ni mesure de fluidité sur TV n'est revendiquée. Aucun APK produit, installé ou aperçu lancé. Le nouvel appel natif `filters` nécessite un APK reconstruit et le ZIP mis à jour.

## Écran de gestion des extensions — 2 décembre 2026

`npm run typecheck`, le lint ciblé sur `AddonsScreen.tsx` et `SkyPlayApp.tsx`, les **15 suites / 86 tests** et `npm run bundle:android` passent. Le parcours Addons vérifie l’import, l’activation explicite, l’ouverture du catalogue, la demande de sources, l’appel du pont de lecture et les deux retours avec restauration du focus. Le lint global reste en échec sur deux diagnostics hors de cet écran : `useInstalledCatalog.ts:41` et `DetailsScreen.tsx:142`. Aucun APK ni lecture réelle sur appareil n’est validé.

## Résolveurs Anime-Sama — 2 décembre 2026

Les tests ciblés passent pour les références publiques `lien:` avec jeton, l’extraction HLS/MP4, les chemins relatifs, le décodage P.A.C.K. borné, les domaines inconnus, les redirections externes refusées et le repli après erreur d’un lecteur. Le SDK transmet un Referer validé au transport et le contrat de source le conserve pour le futur lecteur. Le dernier essai réseau de résolution a reçu HTTP 403 ; aucune lecture réelle n’est validée. Les protections nécessitant un navigateur, Sibnet et le contrôle de santé des flux de l’API Python ne sont pas portés. Aucun APK ni aperçu lancé.

## Fournisseur autonome Anime-Sama — 2 décembre 2026

TypeScript, lint et le bundle Android passent. Le package `@skyplay/anime-sama-plugin` est lié comme workspace et ses quatre tests hors ligne passent. Un cinquième test local passe sur les réponses publiques réellement téléchargées : catalogue `.to`, recherche Naruto (six résultats annoncés par le serveur) et liste déclarative de la saison 1 de Frieren (28 épisodes). Aucun script du site n’est exécuté. Les fichiers `episodes.js` essayés retournaient 403/404 ; la page actuelle contient directement les tableaux de références `lien:<id>`.

La lecture n’est pas validée : les références actuelles et les lecteurs intégrés n’ont pas encore de résolveur pris en charge. La méthode de sources refuse ces lecteurs et accepte seulement les URL directes statiques. Les écrans TV ne consomment pas encore le fournisseur 0.2. Aucun APK, installation, aperçu, compte ou lecture vidéo réelle n’est lancé.

## Gestionnaire des fournisseurs réels — 2 décembre 2026

TypeScript, lint et le bundle Android passent. Les **12 suites / 75 tests** passent : appels de catalogue, recherche, fiche, épisodes et sources ; absence de métadonnées inventées ; domaines refusés, URL avec identifiants et redirections ; désactivation pendant une requête, réactivation et fournisseur ignorant l’annulation jusqu’au délai. Aucun appel réseau réel, lecteur ou APK n’est validé par ces tests. Les écrans TV restent raccordés au gestionnaire de démonstration 0.1 ; le nouveau gestionnaire est testé indépendamment avec des fournisseurs simulés. Aucun APK compilé ni aperçu lancé.

## Catégorie choisie depuis Navigation — 2 décembre 2026

La barre native ne déduit désormais la catégorie que d’une vraie tuile précédemment focalisée dans le rail. Une arrivée depuis Navigation ne reprend plus le groupe de l’ancienne position de caméra. Les choix explicites de catégorie avancent aussi la révision partagée. TypeScript et lint passent ; la correction Kotlin nécessite un nouvel APK pour vérification physique. Aucun APK ni aperçu lancé.

## Retour à un slide global — 2 décembre 2026

TypeScript, lint, les **10 suites / 69 tests** et le bundle Android passent après suppression du système de sortie individuelle des tuiles. Le nouveau test vérifie l’absence d’animation globale au premier affichage, le démontage immédiat de l’écran précédent et un seul slide de destination utilisant le pilote natif, sans délai ajouté. Les parcours existants valident les catégories, panneaux, sources, retours et mémoires de focus. Aucun changement Kotlin, APK, installation ou aperçu ; la fluidité réelle reste à vérifier sur TV. Cette révision remplace la cascade décrite dans l’entrée historique suivante.

## Fiche épurée et sources cohérentes avec Navigation — 2 décembre 2026

TypeScript, lint, les **10 suites / 68 tests** et le bundle Android passent après le partage des styles des panneaux. Les parcours existants couvrent sélection des sources, suspension sous Navigation, retours, épisodes et favoris. Aucun test de simple copie de valeurs de style n’est ajouté. Les commandes de la fiche utilisent désormais une typographie Jost Light plus grande ; les indications fictives restent présentes dans les métadonnées et le panneau. Aucun changement Kotlin, APK, installation ou aperçu : les proportions et la lisibilité réelles restent à confirmer sur TV.

## Fondus, panneau des sources et son de déplacement — 2 décembre 2026

`npm run typecheck`, `npm run lint`, les **10 suites / 68 tests** et `npm run bundle:android` passent. Le parcours des sources vérifie que le panneau est hors du contenu de la fiche, que les actions sous-jacentes sont désactivées et que Navigation suspend puis rend les sources accessibles. Les retours depuis les sources et les épisodes restent couverts. Les mocks JS ne prouvent pas le placement graphique ni les transitions de focus Android.

Le MP3 de déplacement édité par l’utilisateur est conservé : SHA-256 `be5c404ba37cdfdc1ea657aa6437688bf956e27da9200d6728764654442b6641`. Sa copie WAV utilisée par SoundPool contient 1 057 échantillons stéréo à 44,1 kHz, strictement identiques au décodage PCM 16 bits du MP3. SHA-256 WAV : `bb4646e12e0976a01dc7d8ec6785f237523610206e15abcf4c06a11969a9e001`. La réduction volontaire du son n’est pas annulée. Les associations gauche/droite et les autres sons restent conservés.

Aucune compilation Gradle, installation ou preview. Le shader `LinearGradient`, l’observation des déplacements réels du focus et le chargement WAV exigent un nouvel APK ; leur rendu et leur audibilité sur la TV restent à vérifier. La lecture des journaux SoundPool de l’AVD connecté n’a retourné aucune entrée et ne valide pas le correctif audio. Voir ADR 0019 et la référence des sons.

## Sens des sons de slide — 2 décembre 2026

Les associations des ressources gauche/droite sont permutées dans le lecteur Kotlin commun, à la demande de l’utilisateur. Les chemins natifs et JS conservent leurs directions logiques et utilisent donc tous cette correction sans permutation supplémentaire. Les MP3 restent inchangés. Aucun APK ni écoute sur appareil n’est exécuté ; la correction audio sera disponible après reconstruction.

## Désactivation renforcée des effets Android — 2 décembre 2026

TypeScript, lint et l’exécution complète des **10 suites / 66 tests** passent. Les sources React Native installées confirment que son `SoundManager` appelle directement `AudioManager.playSoundEffect` et que le registre TurboModule accepte le remplacement explicitement déclaré. `SilentSoundPackage` fournit désormais la même interface sans lecture sonore. Le lecteur SoundPool SkyPlay n’est pas coupé.

La garde des vues couvre l’arbre après layout/reprise et la chaîne d’ancêtres avant les touches et au focus. L’activité prend en charge les flèches non consommées avec le `focusSearch` natif, puis consomme leurs relâches pour éviter le repli sonore du framework. Les commandes natives qui ont déjà traité l’événement ne sont pas exécutées une seconde fois.

Aucune compilation Gradle, aucun bundle ni aperçu. Les tests JS ne valident pas la résolution native du module remplacé ni le routage D-pad. Après reconstruction, contrôler les clics et déplacements sur accueil, catégories, clavier, filtres, fiches, services et panneau global, les limites sans voisin, les appuis maintenus et la préservation des sept sons SkyPlay. Aucun réglage audio global de Google TV n’a été modifié.

## Hiérarchie des tuiles et nouvelles signatures sonores — 2 décembre 2026

TypeScript, lint et l’exécution complète des **10 suites / 66 tests** passent. Les validations des tuiles utilisent désormais le son Xbox One, les contrôles conservent Select A et Retour/Menu ne jouent pas deux sons. Les parcours existants de grille, mémoire, retours et animations passent avec le conteneur TileLayer sur l’accueil et Explorer.

Les sept copies MP3 correspondent à leurs empreintes documentées. Les trois nouveaux fichiers sont reconnus par ffprobe en MP3 stéréo 44,1 kHz : Welcome 1,910 s, Move 0,485 s et Tile Select 1,109 s. Les originaux ne sont pas modifiés.

Aucune compilation Gradle, aucun bundle ni aperçu. L’ordre de dessin natif, son hit-test, le déclenchement unique de Welcome sur la révélation animée, les sons de déplacement et leur priorité face aux changements de catégorie nécessitent une vérification dans un nouvel APK. Les mocks JS ne prouvent pas ces comportements Kotlin ni leur fluidité sur TV. Voir ADR 0017 et ADR 0018.

## Correction de la constante des accents Android — 2 décembre 2026

La compilation debug lancée par l’utilisateur a échoué dans `SkyPlaySearchInputView.kt` sur `COMBINING_ACCENT_FLAG`. Cette référence incorrecte est remplacée par `KeyCharacterMap.COMBINING_ACCENT`. La classe du SDK Android 36 local a été extraite et inspectée avec `javap -constants` : `COMBINING_ACCENT = -2147483648`, `COMBINING_ACCENT_MASK = 2147483647` et `getDeadChar(int, int)` sont présents.

Aucune compilation Gradle, aucun bundle ni APK relancé par l’agent. Cette inspection vérifie les symboles utilisés et ne constitue pas une compilation Kotlin réussie ; le prochain build utilisateur doit confirmer la correction.

## Sons d’interface — 2 décembre 2026

TypeScript, lint et l’exécution complète des **10 suites / 65 tests** passent. Les nouveaux cas vérifient les directions gauche/droite, les limites silencieuses, le repli sans module audio, les commandes suspendues, le silence au focus et un seul son pour validation, Retour et ouverture/fermeture du panneau. La saisie physique acceptée joue Select ; une saisie rejetée pendant l’ouverture du panneau n’ajoute aucun son.

Les quatre copies MP3 correspondent aux originaux par SHA-256 ; les empreintes documentées sont vérifiées. ffprobe reconnaît quatre MP3 stéréo à 44,1 kHz : gauche/droite 1,277 s chacun, Back 0,717 s, Select 0,053 s. Aucun fichier n’est converti. Les empreintes et noms sont dans `docs/references/INTERFACE_AUDIO.md`.

Aucun bundle, APK, installation ni aperçu. Le module SoundPool, les ressources Android, le décodage sur appareil, la latence, le volume, la suspension en arrière-plan et la suppression effective des clics système ne sont pas validés par Jest et nécessitent un nouvel APK. Aucun gain de performance audio ni résultat d’écoute sur la TCL n’est revendiqué.

## Accueil sans raccourcis redondants — 2 décembre 2026

TypeScript, lint et l’exécution complète des **9 suites / 61 tests** passent. Les placements conservent les 21 cellules potentielles sans chevauchement avec deux petites œuvres et un programme sur cinq colonnes. Le parcours de l’accueil vérifie l’absence des sept anciennes commandes de catégorie/services, les cinq œuvres secondaires distinctes en plus de la grande carte, le libellé À découvrir, l’ouverture d’une petite carte et le retour. Le programme ouvre sa chaîne dans le guide même si une autre ligne avait été mémorisée ; Retour retrouve la carte de programme. Les accès aux services et catégories restent vérifiés via leur navigation dédiée.

Aucun changement Kotlin, bundle, APK, installation ou aperçu. Les petites légendes, le bandeau TV et leurs déplacements physiques restent à contrôler sur TV. Les œuvres et programmes de cette tranche sont toujours fictifs ; aucune reprise de lecture réelle n’est revendiquée.

## Espacement commun des en-têtes — 2 décembre 2026

TypeScript, lint et les **9 suites / 61 tests** passent après unification des mesures d’en-tête et des marges de catégories sur celles de l’accueil. Les contrôles existants couvrent les destinations de focus, les retours et les deux rails ; aucun test reproduisant les seules valeurs de style n’est ajouté. Aucun changement natif, bundle, APK ni preview. Les alignements graphiques restent à confirmer sur TV.

## Recherche TV, saisie hors champ et catalogue A–Z — 2 décembre 2026

`npm run typecheck`, `npm run lint` et l’exécution complète de `npm test -- --silent` réussissent : **9 suites / 61 tests**. Les parcours vérifient les touches du clavier intégré, espace, suppression, suggestions réelles, absence de TextInput, requête non sélectionnable, événements physiques reçus depuis une tuile et suspension dès l’ouverture du panneau global, y compris avant le rendu suivant. Les événements invalides sont rejetés. Le retour après fiche conserve requête et sélection ; le retour du panneau retrouve la touche exacte.

Le catalogue apparaît dès l’ouverture, trié de A à Z. Les tests vérifient l’ordre français complet des titres de démonstration, l’intersection type/requête, les filtres Tout / Films / Séries, leur conservation après fiche et l’effacement d’une requête qui retrouve les titres du type choisi. Le modèle ne modifie pas les données fournisseur.

Aucune compilation, aucun bundle, aucune installation ni preview. Les tests JS simulent les événements physiques et ne valident pas leur émission par Android. Le nouveau conteneur Kotlin et son interception dans l’activité nécessitent un futur APK : capture Bluetooth/USB, accents composés, répétitions et préservation de D-pad/OK/Retour restent à vérifier sur Android 11. Le clavier intégré reste utilisable dans le repli sans cette vue native.

## Menu Genres dédié et bibliothèque — 2 décembre 2026

TypeScript, lint et l’exécution complète des tests réussissent : **9 suites / 60 tests**. Le parcours du catalogue vérifie désormais la composition à l’affiche conservée, le bouton Genres, le menu séparé avec Anime et Famille, puis le retour depuis une œuvre vers sa collection, son genre et le bouton initial. Aucun bouton « tous les films » ni panneau latéral n’est réintroduit ; la recherche reste unifiée.

La bibliothèque vérifie son titre unique à vide et sa vraie tuile d’entrée, la sélection d’un filtre sans résultat, le retour aux favoris, la conservation du filtre et de l’œuvre après une fiche, la suppression du dernier favori et le retour à l’état vide. Le parcours de désactivation d’un service vérifie que le favori reste présent avec son statut indisponible et que sa fiche n’annonce pas de source active.

Aucune compilation, aucun bundle ni aperçu. La géométrie des nouvelles affiches, le défilement des longues bibliothèques et la navigation physique du D-pad restent à contrôler sur TV. Les changements natifs antérieurs ne sont pas validés par les mocks Jest.

## Collections de genres et recherche distincte — 2 décembre 2026

`npm run typecheck`, `npm run lint` et `npm test -- --silent` réussissent : **9 suites / 59 tests**.

La révision ADR 0013 sépare les collections illustrées, les nouveautés et la recherche unifiée. Les parcours vérifient l’absence des anciens boutons « tous les films » et du panneau de genres, l’accès direct aux genres, la restriction d’une collection au bon type, le retour depuis une fiche et vers la bonne tuile de genre, ainsi que la recherche vide, la recherche multi-type et l’effacement d’une requête sans exposer un second catalogue. La barre secondaire rejette les événements périmés et se restaure après le panneau global. L’ajout d’un service intégré est vérifié jusqu’à la présence de ses données validées dans la recherche. Le modèle de collections vérifie le tri par année, les genres issus des données et l’absence de mutation.

Aucune compilation, aucun bundle, aucune installation ni preview ne sont exécutés, conformément à la consigne utilisateur. Le rendu de la grille, les défilements et les changements Kotlin de la barre secondaire restent à contrôler sur appareil dans un futur APK. Les tests JS utilisent les mocks React Native et ne mesurent pas la latence de la télécommande.

## Explorer visuel, catalogue et listes complètes — 2 décembre 2026

`npm run typecheck`, `npm run lint` et l'exécution complète de `npm test` passent : **9 suites / 58 tests**. Le nouveau parcours vérifie l'absence de recherche et de filtres dans Explorer, la page Catalogue avec ses tuiles Films/Séries et ses nouveaux ajouts, l'ouverture des listes complètes puis le retour aux tuiles Catalogue et Explorer. Les sources de démonstration alimentent les vues ; les nouveaux ajouts sont ordonnés par première observation pendant la session, sans date serveur inventée.

Les parcours vérifient également les quatre catégories, le programme accessible depuis TV, les critères type/genre/requête croisés, leur conservation après fiche et navigation globale, les raccourcis Films/Séries, les genres anciennement masqués, les services depuis le panneau et la restitution exacte du champ de recherche après sa fermeture. La recherche complète est une route séparée ; les filtres ne remplacent pas la mémoire de l'œuvre principale. Les tests de politique rejettent les anciennes catégories natives et maintiennent les positions des quatre groupes.

Aucune compilation, aucun bundle ni preview ne sont exécutés conformément à la consigne utilisateur. Le nouveau graphe d'import, la nouvelle politique native de rangée de filtres, l'IME et les découpes sur TV restent à vérifier après reconstruction. Contrôler particulièrement la grille d'Explorer, les quatre cartes des nouveaux ajouts du catalogue, les genres hors viewport, la restauration du défilement et l'absence de rejeu des raccourcis après une fiche. Voir [ADR 0012](adr/0012-four-hubs-discovery-catalog.md).

## Hubs Films et Séries — 2 décembre 2026

TypeScript et lint passent. Les **58 tests des 9 suites** passent après adaptation des parcours de filtres à leur nouvel emplacement : huit suites passent dans l'exécution complète, puis les 19 tests de parcours applicatifs passent dans leur exécution ciblée après correction des tests. Les scénarios de focus modélisent l'arrivée du focus natif avant l'activation d'un filtre ; les mocks ne produisent pas automatiquement cet événement.

Les nouveaux tests vérifient la séparation Films/Séries, la sélection d'autres genres sans répéter la tuile centrale, les catégories vides et une grille commune sans chevauchement ni débordement. Les parcours vérifient le vrai accès aux extensions, l'ouverture des catalogues dédiés, le filtre Animation des films, son maintien après une fiche, la mémoire distincte du catalogue et du hub et le retour à l'accès Services des séries. Les anciens parcours de filtre auxiliaire utilisent le hub Catalogue, où les filtres restent présents. Les six groupes du rail et leurs mémoires restent vérifiés.

Aucune compilation, aucun bundle ni preview ne sont exécutés conformément à la consigne utilisateur. Le nouveau graphe d'import reste donc à valider par bundle et le rendu sur Android TV reste à vérifier dans un nouvel APK : proportions, titres longs, contours, D-pad entre les cinq tuiles et franchissement entre catégories. La reprise reste explicitement une démonstration, sans historique ni progression inventés. Voir [ADR 0011](adr/0011-curated-media-hubs.md).

## Dernière révision — outils natifs, catégories et entrée des tuiles

Le focus de catégorie est désormais un souligné bleu natif sous un texte actif blanc, avec le même rendu dans le moteur React de repli. Aucun test visuel natif de ce changement n'est exécuté ; après reconstruction, vérifier le suivi immédiat du trait aux flèches et sa disparition lorsque le focus quitte la barre.

`npm run typecheck`, `npm run lint` et `npm test` réussissent : **8 suites / 53 tests**. Les nouveaux tests couvrent les commandes `text` et `control` avec retour visuel natif déclaré, une activation unique sans mesure de géométrie, le repli JS des anciens APK et un focus d'outil arrivant avant la mise à jour JS de la barre. Le panneau global suspend les commandes sous-jacentes et préserve la mémoire de tuile ; Paramètres reste un écran React accessible depuis ces outils. Les tests de catégories écartent les événements périmés et évitent une seconde restauration après la sélection native.

L'entrée est réservée au premier affichage de l'accueil lors du lancement de l'application : slide vers le haut de 36 unités en 1100 ms, sans zoom, décalages de 70 ms plafonnés à 420 ms. Le test vérifie le premier lot de tuiles, la fermeture du verrou de session, les délais individuels, l'absence de paramètre de zoom, la mémoire intacte et l'absence d'autorisation sur une autre catégorie puis après remontage de l'accueil. Il vérifie aussi l'exclusion des commandes et le passage de la préférence d'animations réduites au moteur Android. Aucune animation JS par frame ne pilote ces retours visuels. Le test sous mocks ne valide pas le rendu ni le cycle effectif du ValueAnimator Kotlin.

À la demande de l'utilisateur, **aucun bundle Android, aucune compilation Kotlin/APK ni installation** ne sont exécutés pour cette révision. Le graphe d'import a changé ; sa validation par bundle est donc reportée avec la compilation. Les APK de `artifacts/releases` contiennent toujours la révision précédente. Aucun gain chiffré sur TCL ni parcours natif de cette révision n'est revendiqué.

Le correctif du flash avant le slide est exclusivement Kotlin : blocage du premier dessin jusqu'aux propriétés initiales, masquage du fond et des enfants pendant le décalage, puis révélation par l'animateur. Les tests JS ne peuvent pas vérifier ce premier frame Android. Après reconstruction, contrôler particulièrement une ouverture à froid, les tuiles dont le délai atteint 420 ms, les animations réduites et une interruption : aucune tuile ne doit être visible à sa position finale avant son slide, ni rester masquée après annulation. Aucun enregistrement ou résultat natif de ce correctif n'est revendiqué ici.

Après reconstruction : vérifier Haut/Haut rapides vers les outils, maintien Gauche/Droite, Bas vers la barre puis la tuile mémorisée, fermeture du panneau sur le dernier outil et un seul aplat de sélection. L'arrivée flottante doit se jouer une fois au démarrage et rester absente des slides de catégories, recherches, retours de fiches et remontages de l'accueil. Vérifier son interruption, les animations réduites et l'absence de conflit avec le grow et la rotation d'une fiche sur la TCL 55C731 Android 11. Voir [ADR 0010](adr/0010-native-command-feedback.md).

## Dernière révision — réactivité des tuiles et effacement du cadre natif

TypeScript, lint et bundle Android passent, avec **6 suites / 46 tests**. Le nouveau parcours de 30 cibles vérifie l'absence de mesure native pendant le déplacement, la mémoire exacte, la demande de focus et la mesure du centre uniquement à l'appui. Les tests de fondu et d'interruption JS continuent à vérifier le moteur de repli.

Les releases x86_64 et ARM (arm64-v8a + armeabi-v7a) compilent avec SkyPlayFocusView et son coordinateur global. Les deux APK de `artifacts/releases` contiennent les ABI attendues et le même bytecode Hermes (SHA-256 `b5f4c7e5c2dabc0d44f33848b36e65016bde1b8c3d9309077759a280deea876b`). La version antérieure au passage natif est conservée dans les APK `*-before-native-feedback.apk`.

L'utilisateur a constaté un gain important sur TCL 55C731 / Android 11, puis signalé des cadres persistants. Le problème est reproduit dans l'AVD de test séparé : le conteneur de l'ancienne tuile ne reçoit pas systématiquement clearChildFocus. Après coordination depuis l'événement global natif, les captures internes confirment un seul cadre sur home-series, puis sur home-catalog après Droite/Droite/Gauche/Droite, et aucun cadre de tuile après deux Haut jusqu'à hub-bar. Le comptage des longues lignes blanches donne respectivement 2, 2 et 0 bords horizontaux. Les preuves sont `artifacts/feedback-fixed-initial.*`, `feedback-fixed-rapid.*` et `feedback-fixed-bar.*`. Aucune preview visible ni modification de l'AVD utilisateur.

Aucune erreur AndroidRuntime/ReactNativeJS n'est observée pendant ces déplacements. Une installation debug extérieure a ensuite remplacé l'app dans l'AVD de test ; les parcours suivants ne servent pas à valider la release. L'AVD séparé est arrêté. Les APK livrés sont bien des releases sans indicateur debuggable. La latence réelle de la dernière correction sur la TV TCL reste à mesurer ; aucun chiffre de gain ou de FPS matériel n'est annoncé. Voir [ADR 0009](adr/0009-native-tile-feedback.md).

## Dernière révision — fiches autonomes, panneau global et voile Android

TypeScript, lint et bundle Android passent, avec **6 suites / 45 tests**. Les parcours existants utilisent désormais le panneau global lorsqu'ils quittent une route autonome. Les nouveaux tests couvrent l'absence de barre sur une fiche, la conservation de son composant et de son état favori pendant l'ouverture du panneau, la suspension du focus sous-jacent, le retour exact à une action ou à un filtre auxiliaire, puis le choix d'une catégorie sans écraser sa mémoire principale.

Les compilations release x86_64 et ARM (arm64-v8a + armeabi-v7a) réussissent. Les APK dans `artifacts/releases/skyplay-x86_64-release.apk` et `skyplay-arm-release.apk` contiennent les ABI attendues et le même bytecode Hermes (SHA-256 `b1a528916e2f0bef902e3a05ed84985375c960c9dce850e2cb15a89e7a2d295e`). Les anciennes versions sont conservées sous les noms `*-before-global-navigation.apk`.

Un AVD Android 36 séparé, sans fenêtre, confirme les parcours suivants :

- Ouverture de la fiche Orbital depuis hero : focus sur detail-primary, sans hub-bar ni header-search.
- Ajout du favori, Menu : focus global-nav-home, la fiche sous-jacente est masquée pour l'accessibilité.
- Retour : focus detail-favorite, libellé « Retirer des favoris », fiche toujours ouverte.
- Depuis le dashboard, Menu puis cinq déplacements Bas : global-nav-library ; validation : Orbital dans la bibliothèque.
- Haut depuis hero : hub-bar. Sur une capture interne, les pixels de fond vides (1750,190) et (1800,220) restent #191919 lorsque la barre porte le focus : absence du voile gris système observé auparavant. Aucune preview visible n'a été ouverte.

Aucune erreur AndroidRuntime/ReactNativeJS n'a été observée sur ces parcours. L'AVD utilisateur n'a pas été modifié. La branche antérieure à API 26, les autres variantes Android et la TV ARM physique n'ont pas été exécutées ici ; le thème de base et le garde de version évitent l'appel à la propriété indisponible sur les anciens systèmes. Le test séparé est arrêté après vérification. Voir [ADR 0008](adr/0008-standalone-details-global-navigation.md).

## Dernière révision — zones logiques, entrées primaires et bibliothèque vide

TypeScript, lint et bundle Android passent, avec **6 suites / 44 tests**. Les nouveaux parcours vérifient que les outils sont non focusables depuis les tuiles, réactivés depuis la barre, que les filtres ne remplacent pas la cible principale mémorisée, que la bibliothèque vide contient une vraie action vers le catalogue et que la barre fonctionne également depuis une fiche.

La compilation release réussit pour x86_64 puis pour arm64-v8a + armeabi-v7a. Les APK sont conservés dans `artifacts/releases/skyplay-x86_64-release.apk` et `artifacts/releases/skyplay-arm-release.apk` ; leurs ABI, le code natif des rôles et leur bundle Hermes identique sont vérifiés.

Un AVD de test séparé a été relancé sans fenêtre. Les dumps `artifacts/flow-*.xml` confirment les propriétés et parcours natifs suivants, sans capture d’image ni modification de l’AVD utilisateur :

- Depuis `hero`, Rechercher et Paramètres ont `focusable=false`.
- Une traversée de 24 flèches Droite atteint `library-browse` dans la bibliothèque vide, plutôt qu’un filtre ou un conteneur.
- Haut rejoint la barre sur bibliothèque ; un second Haut rejoint Rechercher. Bas retourne à la barre, puis un second Bas retrouve `library-browse`.
- Valider « Explorer le catalogue » ouvre le catalogue et sélectionne une vraie œuvre, `sous-la-canopee`.
- La barre passe du catalogue à la bibliothèque sans perdre son focus ; Bas retrouve l’action de la bibliothèque.

Aucune erreur AndroidRuntime/ReactNativeJS n’a été observée sur ces parcours. Le test sans fenêtre a été arrêté après validation. Les fichiers de diagnostic restent dans artifacts ; la fluidité sur TV ARM physique et TalkBack restent à mesurer. La politique actuelle est décrite dans [ADR 0007](adr/0007-focus-roles.md).

## Dernière révision — espace natif, navigation bornée et caméra par catégorie

Les contrôles TypeScript, lint et bundle Android passent. Les **6 suites / 40 tests** couvrent notamment les groupes toujours montés, le focus direct entre catégories sans routeur JS, la mémoire indépendante des positions, les intentions de focus, la répétition de la barre et le fondu du contour interrompu par une nouvelle sélection. Les anciens tests d’un routeur JS de pages ont été remplacés par des tests de l’espace natif.

Les APK release x86_64 et ARM (arm64-v8a + armeabi-v7a) sont reconstruits avec `SkyPlayRailView` et vérifiés séparément dans `artifacts/releases`. Leur bytecode Hermes est identique. Un nouvel APK est nécessaire pour ce composant Kotlin ; Metro seul ne suffit pas.

Un AVD Google TV séparé, `emulator-5556`, a été démarré sans fenêtre pour la validation native. L’AVD utilisateur `emulator-5554` n’a pas été modifié. Aucune capture d’image ni preview visible n’a été ouverte. Les dumps UI confirment :

- Bas répété depuis la dernière rangée conserve `home-series`, puis `Explore` sur l’écran Direct, au lieu de choisir une cible d’une autre catégorie.
- Deux remontées depuis la dernière rangée rejoignent `hub-bar` sur la catégorie active.
- Gauche puis Droite dans la barre conservent le focus de barre ; Bas restaure `catalog-extensions` dans le catalogue.
- Les flèches rapides traversent les groupes natifs, atteignent `genre-tout` dans le catalogue, puis reviennent à `home-movies` sans passer par les outils.
- Le catalogue est cadré avec sa marge gauche à 132 px dans le viewport 1920 × 1080 : le curseur n’est plus centré indépendamment du groupe.
- Bas supplémentaire au bas du catalogue conserve la même œuvre sélectionnée. Le suivi vertical natif maintient les lignes sélectionnées dans leur viewport.

Un premier parcours a reproduit la perte du focus vers Rechercher en passant dans les listes hors viewport. Le détachement natif des cellules a été désactivé et l’accès direct aux outils depuis les tuiles est rejeté ; le parcours suivant est resté dans le rail. Aucun crash AndroidRuntime/ReactNativeJS n’a été observé lors des parcours finaux. Les mesures de FPS sur TV physique et TalkBack restent à réaliser. Voir [ADR 0006](adr/0006-native-focus-world.md).

## Dernière révision — rail sans attente et APK ARM

Le 1 décembre 2026, `npm run typecheck`, `npm run lint`, `npm run bundle:android` et les **5 suites / 41 tests** réussissent. Les nouveaux tests couvrent les changements immédiats de catégorie pendant un slide, l’interactivité de la page active, la confirmation native du bord sans cooldown, la conservation des pages traversées, les callbacks interrompus et le grow de 1,5 % avec priorité de dessin.

Les compilations `:app:assembleRelease` réussissent pour `arm64-v8a,armeabi-v7a`, puis pour `x86_64`. Les APK sont conservés séparément dans `artifacts/releases/skyplay-arm-release.apk` et `artifacts/releases/skyplay-x86_64-release.apk`. Le contenu des archives confirme leurs ABI respectives, les polices Jost et le bytecode Hermes embarqué ; les deux APK partagent le même bundle compilé. La signature est celle de développement déjà présente dans le projet.

Aucune nouvelle preview ni installation n’a été lancée pour cette révision. La fluidité en release a été appréciée par l’utilisateur sur l’APK précédent ; aucun relevé FPS ni essai sur TV ARM physique n’est revendiqué ici. Voir [ADR 0005](adr/0005-uninterrupted-rail.md) pour la politique actuelle, qui remplace les gardes temporelles des anciennes révisions ci-dessous.

Date : **1 décembre 2026**, environnement Windows / PowerShell, dossier initial vide. Aucun dépôt Git préexistant et aucun `AGENTS.md` trouvé dans le projet ou les emplacements parents examinés. Le projet n’a fait l’objet d’aucun commit ou push.

## Audit

| Vérification                                                             | Résultat observé                |
| ------------------------------------------------------------------------ | ------------------------------- |
| `node --version`                                                         | v24.22.0                        |
| `npm --version`                                                          | 11.19.1                         |
| `java -version`                                                          | Commande introuvable            |
| `Get-Command adb,gradle`                                                 | Aucune commande disponible      |
| Variables `ANDROID*`                                                     | Aucune variable configurée      |
| SDK sous `%LOCALAPPDATA%\Android\Sdk`                                    | Non trouvé                      |
| Emplacements standards Program Files Android / Java / Microsoft examinés | Aucun outil Android/JDK trouvé  |
| Gradle wrapper du template                                               | 9.0.0, présent dans les sources |

Les versions disponibles ont été consultées avec `npm view` pour le runtime TV, le template, la CLI, Reanimated, Zod et le plugin Babel. Les références officielles sont liées dans l’ADR 0001. Le template TV 0.83 a été généré avec la CLI, sans installation native. `npx react-native config` exécuté dans `apps/tv` reconnaît React Native 0.83, `com.skyplay`, `.MainActivity` et le chemin des dépendances du monorepo.

## Résultats finaux

| Commande réellement exécutée à la racine | Résultat                                                             |
| ---------------------------------------- | -------------------------------------------------------------------- |
| `npm install`                            | Installation réussie, lockfile conservé                              |
| `npm run format`                         | Sources et documentation formatées                                   |
| `npm run typecheck`                      | Réussite, aucune erreur TypeScript                                   |
| `npm run lint -- --max-warnings=0`       | Réussite, aucune erreur ni avertissement                             |
| `npm test`                               | **2 suites, 14 tests réussis**, aucun snapshot                       |
| `npm run bundle:android`                 | Réussite, bundle minifié écrit dans `artifacts/index.android.bundle` |
| `npm audit`                              | **0 vulnérabilité signalée** au moment de la vérification            |
| `npx react-native config` dans `apps/tv` | Projet natif et dépendances détectés                                 |

La génération Metro a d’abord échoué sur la syntaxe `export * as` de Zod ; le plugin Babel explicite a résolu cet échec, et le bundle a été régénéré avec succès. Les tests UI ont nécessité l’ajout de `@react-native-tvos` aux dépendances transformées par Jest pour ses listes virtualisées. La CLI du template a été mise à jour de 20.0.0 à 20.2.0 après détection d’alertes transitoires ; l’audit final est propre. Les messages Node concernant `NO_COLOR` / `FORCE_COLOR` lors du bundling n’empêchent pas sa génération.

## Ce que les tests vérifient

Dix tests de contrats et d’intégration couvrent : manifestes valides/invalides, SDK et permissions incompatibles, capacités sans méthode, collisions d’instances et de plugins, doublons d’œuvres et de sources, taille limite des catalogues, provenance des résultats, plusieurs sources pour une œuvre, activation/désactivation, annulation d’une requête, bascules rapides, fournisseur défaillant avec fournisseur sain disponible, réponse invalide, timeout et signal d’annulation.

Quatre tests de parcours sous les mocks natifs officiels couvrent : dashboard alimenté par le plugin, fiche à plusieurs sources, demande de focus initial, demande de restauration après Retour, favoris conservés en session après désactivation, suppression et restauration des disponibilités, recherche insensible aux accents, absence de résultat et classement des films/séries d’animation dans leurs hubs respectifs.

`react-test-renderer` teste les composants et leurs actions. Il ne prouve ni le déplacement spatial du focus Android, ni les pixels rendus, ni le timing des animations. Le délai des tests UI autorise le premier chargement à froid des modules React Native sur Windows ; les temporisations du plugin restent réellement exécutées et ne sont pas remplacées par des résultats prédéterminés.

## Compilation native bloquée lors du premier audit

Commande réellement tentée depuis `apps/tv/android` :

```powershell
.\gradlew.bat assembleDebug
```

Échec avant l’exécution de Gradle :

```text
ERROR: JAVA_HOME is not set and no 'java' command could be found in your PATH.
```

**À ce stade initial, aucun APK n’avait été produit et aucun émulateur ni appareil TV n’avait été lancé.** Le SDK n’étant pas configuré, le déploiement n’avait pas été tenté. Un bundle Metro réussi ne remplace pas ces vérifications.

## Revalidation du focus et des animations — 1 décembre 2026

L’environnement a ensuite été équipé d’un JDK Temurin 17 dans le dossier utilisateur et des composants SDK requis. L’archive officielle du NDK r27b a été vérifiée par son empreinte avant extraction, puis reconnue comme version 27.1.12297006. Gradle a installé Android SDK Platform 36 et CMake 3.22.1. Une tentative `assembleDebug` de l’agent a échoué sur un fichier natif temporaire disparu ; elle n’est pas déclarée réussie. Un APK a depuis été installé et lancé par le parcours utilisateur sur `emulator-5554`, Google TV (`sdk_google_atv64_amati_x86_64`, fonctionnalités television et leanback).

Metro a été relancé sur 8081, le transfert ADB du port vérifié et le dashboard rechargé. Le problème de chargement JavaScript a disparu ; le rendu a été inspecté à partir de captures natives. Les changements suivants passent les contrôles de cette révision :

- `npm run typecheck` : réussite.
- `npm run lint` : réussite sans erreur ni avertissement.
- `npm test` : **3 suites, 17 tests réussis**.
- `npm run bundle:android` : réussite.

Les nouveaux tests couvrent la destination du guide de focus vers le hub actif, la séparation entre mémoire de la barre et mémoire du contenu, la suspension/reprise de la boucle Live Tile et l’annulation d’une rotation de départ, y compris une complétion tardive.

Sur Google TV, une remontée au D-pad a été vérifiée par le dump UI : le focus retourne sur `accueil`, le hub actif. Après remplacement du focus par la référence Xbox One, la capture `artifacts/skyplay-xbox-focus.png` montre le cadre blanc fixe autour de « La dune silencieuse ». Le dump UI confirme des limites `[446,813][776,1023]`, cohérentes avec la taille normale de la carte ; aucune mise à l’échelle de focus n’est appliquée. Les artefacts de contrôle sont locaux et ignorés par Git.

Les tests unitaires des animations utilisent les mocks React Native et vérifient leur cycle de vie, pas une fréquence d’images. La fluidité en release, TalkBack et le matériel physique restent à mesurer.

## Dashboard Xbox One — révision suivante du 1 décembre 2026

La composition a été reprise à partir de la seconde référence utilisateur, en conservant la palette : panneau de bibliothèque locale à gauche, grande tuile centrale, deux raccourcis empilés, cinq raccourcis en dessous et trois recommandations à droite. Les bandeaux de cartes disposent maintenant d’un espace réservé ; les libellés sont bornés et les illustrations s’ajustent dans un canvas de référence commun. Les icônes sont dessinées avec les primitives natives de `MetroIcon`.

Contrôles exécutés après cette révision : `npm run typecheck`, `npm run lint`, `npm run bundle:android` et `npm test` réussissent. La suite comprend désormais **3 suites et 18 tests réussis**, avec un parcours supplémentaire pour les raccourcis Films, Séries, Catalogue, Recherche et Bibliothèque.

Le rendu a été inspecté sur l’émulateur Google TV dans `artifacts/skyplay-xbox-dashboard.png`. Un dump UI natif (`artifacts/skyplay-dashboard-bounds.xml`) confirme les zones de sélection : tuile principale `[288,306][1128,780]`, tuiles Direct et Extensions de 216 × 231 pixels, cinq raccourcis de 204 × 204 pixels et recommandations de 450 × 201 pixels. Les zones de sélection observées restent dans le viewport 1920 × 1080 et les gouttières sont conservées. Aucun nouveau build natif n’est revendiqué : ces changements sont chargés via Metro dans l’APK de développement déjà installé.

## Vérifications à réaliser sur appareil

Après configuration du JDK 17 et du SDK indiqué dans le README : compiler l’APK, lancer sur AVD Android TV puis appareil physique, parcourir tous les hubs au D-pad, vérifier le retour aux tuiles, tester les bascules rapides et le clavier de recherche, observer Tilt/Flip/Turnstile/Panorama, activer la réduction des animations, mettre en veille/reprendre, vérifier TalkBack et mesurer la mémoire et les performances en release. Le guide de cette tranche est fictif et la lecture réelle ne fait pas partie des fonctions testables.

## Rail, grille commune et Jost ? 1 d?cembre 2026

`npm run typecheck`, `npm run lint`, `npm test` et `npm run bundle:android` r?ussissent. La suite comprend 5 suites et 33 tests. Les nouveaux cas couvrent la politique de rotation par destination, les gestes appui/rel?chement et rel?chement seul, les arriv?es aux bords, les r?p?titions, les ?v?nements p?rim?s, la m?moire ind?pendante des cat?gories, le changement de cat?gorie sans OK et la conservation des filtres. Les placements du dashboard sont v?rifi?s sur les 24 cellules : aucun chevauchement ni trou, spans dans les limites, m?mes dimensions et axes pour Direct/Extensions/Recherche.

`npm run android -- --no-packager` a r?ussi : BUILD SUCCESSFUL, APK compil?, install? et lanc? sur emulator-5554 (Google TV Android 16). Les quatre fichiers statiques Jost sont inclus dans les assets natifs, avec licence et provenance. `artifacts/skyplay-grid-jost.png` montre le rendu inspect? et le dump natif confirme Direct [1190,306][1401,518], Extensions [1190,530][1401,741], Recherche [1190,753][1401,965]. Les diff?rences d?un pixel viennent de l?arrondi du canvas mis ? l??chelle ; les modules logiques sont tous de 141 ? 141 et les goutti?res natives de 12 pixels.

Les ?v?nements observ?s sur cet ?mulateur peuvent ne contenir que ACTION_UP ; cette voie est test?e explicitement. Les Live Tiles sont test?es pour une reprise de progression sans retour brusque au panneau initial. Les performances release, TalkBack, les longues listes de fournisseurs r?els et une t?l?commande physique restent ? v?rifier. Les donn?es m?dia demeurent fictives.

## Union des types Anime-Sama 0.5.1

Verification publique : Anime seul annonce 1620 titres, Autres seul 78, Anime + Autres ensemble zero. Le site utilise une intersection. Le plugin demande des types separes en alternance, une seule page par appel, avec un curseur compose. Anime, Film et Autres restent accessibles sans Scans/Webtoon. Les genres des oeuvres reconnues remplacent les genres source quand leur enrichissement est actif, y compris en mode Completer. Aucun APK produit.

## Admission des affiches enrichies

Les correspondances SQLite sont hydratees avant la file reseau. Un cache memoire borne (512 entrees, cinq minutes) conserve les resultats entre ecrans. Le test de presentation verifie qu’aucune affiche source n’est admise pendant une resolution devant la remplacer, puis que le remontage utilise immediatement l’affiche finale sans nouvelle recherche. En cas d’echec, repli source ; aucun profilage FPS ou reseau sur TV revendique.

Recherche et repli d’images : la saisie attend 300 ms sans nouveau caractere avant de souscrire ; quitter la session annule son transport natif. Le filtrage local utilise une valeur differee. Les affiches proposent une chaine de trois replis maximum, sollicites uniquement apres erreur, avec echecs memorises dix minutes. Tests : admission sequentielle des images, annulation et saisie rapide. Aucune mesure FPS sur TV.

Matching TMDB 0.1.1 : tests hors ligne du singulier/pluriel Kpop Demon Hunter, des candidats proches et des numeros de suites incompatibles. Le paquet compile passe le runtime Rhino reel ; aucun appel authentifie en ligne n’est revendique pour ce changement. Aucun APK produit.

## Reglages des paquets et sources

Les fiches utilisent le manifeste pour les champs boolean/select/credential et leur attribution. Les tests de parcours configurent un fournisseur arbitraire, modifient une option du paquet, enregistrent un secret avec clavier TV et collage, puis appliquent la politique de metadonnees d’une source video. Tests de contrat : defaut select invalide et identifiants dupliques refuses. TMDB 0.2.0 et Anime-Sama 0.6.0 passent le runtime Rhino ; le test TMDB verifie que langue et taille des affiches viennent du SDK. Compilation Kotlin, typecheck, lint et bundle Android passes. Pas d’APK produit/installe ni de navigation physique de cette refonte validee sur TV.

Les paquets et l’application doivent etre mis a jour ensemble pour enregistrer les nouveaux champs. Les anciens paquets restent lisibles ; un credential declare sans formulaire conserve une commande generique. Aucune source SMB ni locale ajoutee.

Correction d’integration : les tests de configuration passent desormais par le bouton Parametres du volet du gestionnaire de ZIP, sans liste parallele. Les tests de metadonnees couvrent la reutilisation d’une correspondance entre un menu Serie et un menu Film pour le meme ID source, le maintien des replis apres une deuxieme fusion et la correction exacte Unicorn Wars. TMDB 0.2.1 et cache identity-v2 necessaires. Aucune validation visuelle physique revendiquee.

Squelettes : tests de maintien de l’instance MetroTile quand son contenu arrive, absence de focus/action sur les placeholders, maintien de la FlatList pendant chargement initial et pagination, absence de bouton de pagination initial et repli Reessayer sur erreur. La pagination publie un etat loaded distinct du chargement. Les premiers fragments vides de recherche sont poursuivis au maximum trois fois, sans balayage integral. Aucun profilage TV revendique.

Apercu du rail : le fondu lateral est plus etroit et partiellement transparent. Un test verifie trois images maximum par page voisine, puis zero image lorsque cette page devient eloignee. Les requetes de catalogue des groupes inactifs restent desactivees. Le rendu sur TV reste a confirmer ; aucun apercu ni APK produit.

Recherche sans bouton de pagination : chargement automatique pres du bas ou de la derniere rangee focalisee, complement automatique des petites pages non vides, blocage des demandes simultanees. Squelettes ajoutes aux resultats existants et libelle Chargement des resultats suivants dans une zone de statut fixe. Le test verifie absence de commande manuelle, admission automatique et absence de doublon pendant la requete.
