# SkyPlay

**One place. All your entertainment.** Une application Android TV / Google TV indépendante, locale et extensible, inspirée du langage visuel Metro.

Cette livraison implémente la **première tranche verticale** du master prompt, pas le MVP multimédia complet. Le dashboard est rendu en composants React Native et alimenté par un véritable plugin hors ligne. Les œuvres, programmes et sources sont fictifs et identifiés comme tels.

## Fonctionnalités présentes

- Accueil asymétrique, hubs horizontaux, films, séries, catalogue et favoris de session.
- Hubs Films/Séries avec reprise de démonstration centrale, accès aux services et au catalogue complet, deux suggestions d'autres genres. Les catalogues dédiés gardent leurs filtres et leur sélection au retour d'une fiche. Voir [ADR 0011](docs/adr/0011-curated-media-hubs.md).
- Fond anthracite uni, tuiles aux couleurs Metro, angles droits et illustrations originales réservées aux contenus. Aucun footer.
- Accent bleu et en-tête Jost avec icônes ; sélection des commandes et parcours des outils en Kotlin, écrans et logique applicative en React. Ces derniers changements natifs restent à compiler et à vérifier sur appareil ; les APK existants ne les contiennent pas encore. Voir [ADR 0010](docs/adr/0010-native-command-feedback.md).
- Navigation spatiale native, focus visible, mémorisation par écran et restauration au retour d’une fiche.
- Sélection Xbox One avec cadre blanc à fondu court et grow de 1,5 %, typographie Jost embarquée. Rail natif continu : toutes les catégories restent présentes, la télécommande déplace le curseur et la caméra cadre le groupe courant. La navigation verticale est bornée aux vraies tuiles. Rotation réservée aux fiches, Live Tiles à glissement vertical et réduction des animations dans les paramètres.
- Recherche locale par titre ou genre et filtres issus des données actives. Les animes sont classés dans Films ou Séries.
- Fiches génériques, sélection de plusieurs sources fictives et action de lecture signalant son état de démonstration.
- Fiches autonomes sans barre du dashboard ; panneau Navigation global via bouton ou touche Menu, avec restauration exacte du focus. Le voile de sélection automatique Android est désactivé ; le cadre Metro reste visible.
- Direct et programme TV de démonstration. La tuile « Reprendre » est un aperçu visuel sans progression de lecture réelle.
- Gestionnaire d’extensions : informations, permissions, activation, désactivation et nouvelle tentative après erreur.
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
plugins/development/mock     Extension fictive utilisant uniquement le SDK public
tests                        Tests des contrats, du gestionnaire et des parcours UI
docs                         Architecture, décisions, SDK, tests et suite du projet
```

Les écrans reçoivent les résultats du gestionnaire. Seul le point de composition de l’application importe et enregistre le Mock Plugin. Il n’existe ni backend, ni compte, ni appel réseau obligatoire. Le code téléchargé n’est jamais exécuté.

## Limites de cette tranche

Les favoris, paramètres et activations sont conservés **en mémoire pendant la session**. SQLite, migrations, reprise réelle, lecteur vidéo, IPTV/M3U/XMLTV, serveurs distants, dépôts et installation d’extensions ne sont pas encore implémentés. Le guide affiche des horaires fictifs fixes, sans grille EPG proportionnelle. Le SDK 0.1 est expérimental, limité aux plugins compilés et à une instance par plugin. L’interface est en français ; l’anglais reste à ajouter.

Les sources du template iOS sont conservées sans développement ni validation tvOS. Le rendu, la télécommande, les animations, TalkBack et les performances doivent encore être vérifiés sur appareil. La configuration release héritée du template utilise la clé de développement : prévoir une signature dédiée avant toute distribution.

Voir [l’architecture](docs/ARCHITECTURE.md), [le guide SDK](docs/PLUGIN_SDK.md), [la feuille de route](docs/ROADMAP.md) et [le master prompt original](docs/references/MASTER_PROMPT.md).

SkyPlay n’est affilié ni à Microsoft, ni à Xbox, ni à un fournisseur de contenus. La marque graphique est provisoire. Aucune police propriétaire, affiche commerciale ou playlist tierce n’est distribuée.
