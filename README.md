# SkyPlay

Le plugin installable Anime-Sama 0.7.0 génère un catalogue local avec actualisation configurable et publication atomique ; recherche et listes le consultent sans scraper le site. Les liens restent résolus en direct. Un bandeau de messages système est exposé par le SDK. Voir [ADR 0031](docs/adr/0031-generated-catalogues-and-system-status.md) et [le guide du plugin](plugins/development/anime-sama/README.md).

**One place. All your entertainment.** Une application Android TV / Google TV indépendante, locale et extensible, inspirée du langage visuel Metro.

Le dashboard React Native est alimenté par les services activés. Les extensions vidéo installées fournissent la VOD ; l’IPTV est intégrée dans Paramètres → Télévision, avec plusieurs listes M3U/M3U8 et comptes Xtream. Aucun film, chaîne ou programme fictif n’est embarqué dans le registre de production.

## Fonctionnalités présentes

- Quatre catégories : Accueil, TV, Explorer et Bibliothèque. Explorer reste une page Metro visuelle avec découverte, services, catalogue et nouveaux ajouts.
- Accueil centré sur six œuvres distinctes au maximum et une carte du programme en cours, sans raccourcis répétant les catégories ; la disposition Metro est conservée. Voir [ADR 0016](docs/adr/0016-content-first-home.md).
- Catalogue avec rail Films / Séries / Services vidéo, pages à l’affiche et entrée Nouveautés. Le bouton Genres ouvre un menu illustré dédié, puis une liste horizontale d’affiches verticales, avec restauration de la sélection au retour. Recherche unifiée séparée, sans panneau de genres. Voir [ADR 0013](docs/adr/0013-catalog-collections-search-services.md).
- Bibliothèque dédiée aux favoris : grille d’affiches, filtres Tout / Films / Séries, état vide unique et conservation des titres dont le service est désactivé. Voir [ADR 0014](docs/adr/0014-library-favorites.md).
- Fond anthracite uni, tuiles aux couleurs Metro, angles droits et illustrations originales réservées aux contenus. Aucun footer.
- Sept sons d’interface fournis par l’utilisateur : Welcome à l’apparition initiale, Select B aux déplacements, Select Xbox One aux validations de tuiles, Select A aux commandes, catégories gauche/droite et retour. MP3 embarqués et préchargés par SoundPool, clics Android désactivés dans l’application. Nécessite un nouvel APK ; aucune écoute sur TV n’est encore validée. Voir [ADR 0017](docs/adr/0017-interface-audio.md).
- Accent bleu et en-tête Jost avec icônes ; sélection des commandes et parcours des outils en Kotlin, écrans et logique applicative en React. Ces derniers changements natifs restent à compiler et à vérifier sur appareil ; les APK existants ne les contiennent pas encore. Voir [ADR 0010](docs/adr/0010-native-command-feedback.md).
- Navigation spatiale native, focus visible, mémorisation par écran et restauration au retour d’une fiche.
- Sélection Xbox One avec cadre blanc à fondu court et grow de 1,5 %, typographie Jost embarquée. Rail natif continu : toutes les catégories restent présentes, la télécommande déplace le curseur et la caméra cadre le groupe courant. La navigation verticale est bornée aux vraies tuiles. Transitions par slides natifs flottants sans rotation 3D, Live Tiles à glissement vertical et réduction des animations dans les paramètres.
- Recherche locale par titre ou genre avec clavier TV intégré à gauche, filtres Tout / Films / Séries au-dessus des suggestions, et requête non sélectionnable au-dessus des affiches à droite. Le catalogue est toujours affiché de A à Z, réduit par le type et le texte saisi. La capture physique sans champ utilise un nouveau composant Kotlin, à compiler dans le prochain APK. Les animes sont classés dans Films ou Séries. Voir [ADR 0015](docs/adr/0015-integrated-tv-search.md).
- Fiches à plein écran avec voile sombre, actions à gauche, saisons, versions, épisodes et sélection des sources fournies par les extensions. Lecture via Media3/ExoPlayer. Voir [ADR 0019](docs/adr/0019-netflix-details-slide-transitions.md).
- Fiches autonomes sans barre du dashboard ; panneau Navigation global via bouton ou touche Menu, avec restauration exacte du focus. Le voile de sélection automatique Android est désactivé ; le cadre Metro reste visible.
- Espace TV : aperçu audible plein écran de la dernière chaîne uniquement sur l’accueil « À la une », avec un voile sombre local sur la vidéo. Chaînes et guide restent sur le fond de l’application, sans lecture live en arrière-plan. Un rail unique À la une / Chaînes / Guide utilise le même contrôleur Kotlin que l’accueil pour les déplacements D-pad, les transferts vers l’en-tête et l’entrée de contenu. Le sélecteur des sources ouvre la barre latérale depuis l’en-tête, près de Navigation. L’accueil reste resserré, avec reprise compacte et défilement des rails uniquement si nécessaire. Dans le lecteur, Retour suit sous-menu → chaînes → accueil TV. IPTV intégrée, comptes multiples, HLS/MPEG-TS HTTP/HTTPS et guides disponibles. Voir [ADR 0036](docs/adr/0036-tv-vertical-featured-home.md), [ADR 0037](docs/adr/0037-tv-live-preview-and-source-navigation.md), [ADR 0038](docs/adr/0038-tv-home-preview-and-scroll-cue.md), [ADR 0039](docs/adr/0039-tv-view-rail-and-focus-restoration.md), [ADR 0041](docs/adr/0041-native-tv-category-rail.md) et [moteur et comptes IPTV](packages/iptv/README.md).
- Gestionnaire unifié : Mes services / À ajouter expose les services compilés et les extensions natives installées. Les extensions vidéo installées sont également listées dans Services vidéo et peuvent être activées ou désactivées depuis leur fiche.
- SDK TypeScript indépendant de React Native, validation Zod, annulation, délais et isolation des erreurs.

## Démarrage sur Windows

Prérequis : Node.js >= 22.11, npm, **JDK 17**, Android Studio avec SDK Android 36, Build Tools 36.0.0, NDK 27.1.12297006 et un appareil ou AVD **Android TV / Google TV**. La version Gradle 9.0.0 est fournie par le wrapper : aucune installation globale de Gradle nécessaire.

Dans Android Studio, ouvrir **SDK Manager** : installer **Android SDK Platform 36** dans _SDK Platforms_. Dans _SDK Tools_, cocher **Show Package Details** puis **NDK (Side by side) → 27.1.12297006** et **Android SDK Build-Tools → 36.0.0**. Attendre la fin de l’installation avant de lancer une compilation. Un dossier `ndk/27.1.12297006` sans `source.properties` correspond à une installation incomplète ; la seule présence du dossier ne suffit pas.

Depuis la racine :

```powershell
npm ci
npm start
```

Dans un second terminal, après démarrage de l’émulateur :

```powershell
npm run android --workspace @skyplay/tv -- --no-packager
```

`npm run android` depuis la racine reste également disponible pour le lancement standard.

Le lanceur Android sélectionne un **JDK 17** via `SKYPLAY_JAVA_HOME`, `JAVA_HOME`, `~/.jdks` ou les dossiers Java/Microsoft/Eclipse Adoptium de Program Files. Il configure Java uniquement pour le processus de compilation. Pour vérifier le JDK choisi : `npm run android -- --check-java`. Les options sont transmises à React Native : `npm run android -- --no-packager` fonctionne aussi depuis la racine.

L’erreur `Unsupported class file major version 71` a été reproduite avec Java 27 : ce runtime n’est pas compatible avec Gradle 9.0. Le JBR 25 de certaines versions d’Android Studio est également trop récent pour ce wrapper. Sélectionner un JDK 17 ; modifier uniquement `sourceCompatibility` ne change pas la JVM qui exécute Gradle. [Matrice de compatibilité Gradle](https://docs.gradle.org/current/userguide/compatibility.html).

Configurer `JAVA_HOME` vers le JDK et `ANDROID_HOME` vers le SDK, puis ajouter `platform-tools` et `emulator` au `PATH`. Exemple de configuration temporaire, à adapter aux chemins réellement installés :

```powershell
$env:JAVA_HOME = 'C:\Program Files\Microsoft\jdk-17'
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:ANDROID_HOME\emulator;$env:Path"
adb devices
```

Un appareil physique doit pouvoir joindre Metro ; en USB, `adb reverse tcp:8081 tcp:8081` permet de transférer ce port. L’IME Android TV fournit la saisie de recherche à la télécommande. Flèches : déplacement ; OK : sélection ; Retour : écran précédent ; Retour à la racine : comportement Android.

## Vérifications

```powershell
npm run typecheck
npm run lint
npm test
npm run bundle:android
```

Le bundle JavaScript est écrit dans `artifacts/index.android.bundle`. Il ne constitue pas un APK. Pour compiler un APK de développement après installation des prérequis :

```powershell
Set-Location apps/tv/android
.\gradlew.bat assembleDebug
```

Résultat attendu après une compilation réussie : `apps/tv/android/app/build/outputs/apk/debug/app-debug.apk`.

Les résultats réellement obtenus dans cet environnement sont consignés dans [docs/TESTING.md](docs/TESTING.md). Le JDK 17 et les composants SDK ont été installés depuis l’audit initial ; le dashboard est maintenant chargé via Metro et inspecté sur l’émulateur Google TV. Les tests de performance et le matériel physique restent à valider.

## Architecture

```text
apps/tv                      Application et écrans TV
packages/metro-ui            Thème, focus, tuiles et animations ; aucun domaine média
packages/plugin-sdk          Contrats publics et schémas ; aucune dépendance React Native
packages/plugin-manager      Registre, cycle de vie, agrégation et validation
packages/iptv               Moteur IPTV intégré, listes personnelles et comptes Xtream
tests/fixtures               Catalogue fictif réservé aux tests
tests                        Tests des contrats, du gestionnaire et des parcours UI
docs                         Architecture, décisions, SDK, tests et suite du projet
```

Les écrans reçoivent les résultats des gestionnaires. Le registre de production ne contient aucun service fictif ; les extensions vidéo installables alimentent le catalogue séparément. Les fixtures des tests ne sont pas importées par l’application. Les extensions programmables installées utilisent le runtime décrit dans le SDK et partagent le processus : elles ne sont pas une sandbox.

## Limites de cette tranche

Les favoris du shell restent en mémoire pendant la session. Catalogues générés, métadonnées, réglages d’extensions et dernière chaîne TV ont leur stockage natif ; la lecture vidéo utilise Media3. IPTV.org expose les flux HLS HTTPS et les horaires disponibles, sans garantie de couverture EPG ou de disponibilité des diffuseurs. Les listes personnelles et comptes Xtream sont pris en charge ; les autres serveurs média restent à implémenter. Le SDK compilé reste expérimental et limité à une instance par plugin. L’interface est en français ; l’anglais reste à ajouter.

Les sources du template iOS sont conservées sans développement ni validation tvOS. Le rendu, la télécommande, les animations, TalkBack et les performances doivent encore être vérifiés sur appareil. La configuration release héritée du template utilise la clé de développement : prévoir une signature dédiée avant toute distribution.

Voir [l’architecture](docs/ARCHITECTURE.md), [le guide SDK](docs/PLUGIN_SDK.md), [la feuille de route](docs/ROADMAP.md) et [le master prompt original](docs/references/MASTER_PROMPT.md).

SkyPlay n’est affilié ni à Microsoft, ni à Xbox, ni à un fournisseur de contenus. La marque graphique est provisoire. Aucune police propriétaire, affiche commerciale ou playlist tierce n’est distribuée.
