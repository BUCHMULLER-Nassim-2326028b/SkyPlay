# ADR 0001 — Fondations TV et tranche verticale minimale

Date : 1 décembre 2026. Statut : retenu pour le prototype.

## Contexte et problème

Le dossier initial est vide. Le master prompt demande une première tranche native Android TV, artistique et architecturale, sans développer toutes les phases. Node et npm sont disponibles ; Java, SDK Android et émulateurs ne sont pas disponibles dans l’environnement audité.

## Options

1. Une application web : ne validerait pas le focus natif Android TV.
2. Le template React Native standard : nécessiterait de reconstruire les adaptations TV.
3. Le template officiel du fork TV, en monorepo npm : configuration TV et dépendances alignées.

## Décision

Utiliser `@react-native-tvos/template-tv@0.83.0-0`, `react-native` comme alias npm de `react-native-tvos@0.83.0-0`, React 19.2.0 et les outils React Native 0.83.0. Le template publié est conservé sur sa famille de versions plutôt que de combiner automatiquement le dernier runtime 0.88 avec un template 0.83. La CLI est fixée à 20.2.0 pour corriger les alertes transitoires observées sur la 20.0.0 du template ; `npm audit` retourne ensuite zéro vulnérabilité.

| Élément                   | Version/configuration                         |
| ------------------------- | --------------------------------------------- |
| Node audité               | 24.22.0                                       |
| npm audité                | 11.19.1                                       |
| React                     | 19.2.0                                        |
| React Native TV           | 0.83.0-0                                      |
| CLI RN                    | 20.2.0                                        |
| TypeScript installé       | 5.9.3, strict et noUncheckedIndexedAccess     |
| Zod                       | 4.6.7                                         |
| Jest / renderer           | 29.7.0 / 19.2.0                               |
| New Architecture / moteur | Activée / Hermes                              |
| Java attendu              | JDK 17                                        |
| Gradle wrapper            | 9.0.0                                         |
| Android                   | min 24, compile/target 36, Build Tools 36.0.0 |
| NDK / Kotlin              | 27.1.12297006 / 2.1.20                        |

Utiliser `Animated` et son pilote natif pour les effets 3D de cette tranche. Reanimated reste une option lorsque des interactions plus complexes le justifieront. Cette décision évite un module natif additionnel avant une première compilation TV. Ne pas ajouter Gesture Handler, SQLite, lecteur, Zustand ou Query avant leur usage réel. Utiliser Zod, recommandé par le prompt, pour rendre le contrat immédiatement testable.

Zod 4 utilise `export * as` : le plugin Babel `@babel/plugin-transform-export-namespace-from@7.29.15` est explicitement déclaré après un échec réel de génération du bundle. Les chemins Metro et Gradle pointent vers les dépendances remontées à la racine du monorepo. Le lockfile fixe l’arbre réellement installé.

## Conséquences

Le prototype fournit des fondations natives testables et évite les abstractions sans usage. La version du SDK est expérimentale et exacte (`0.1.0`), sans promesse de compatibilité SemVer étendue. Un seul plugin compilé et une instance par plugin suffisent à cette validation ; runtimes distants, permissions réseau et plusieurs configurations nécessiteront une évolution documentée.

Le succès de Metro ne valide ni Gradle ni les animations sur TV. L’absence de Java bloque la compilation native ; aucune compatibilité complète sur appareil n’est revendiquée avant ce test.

## Références vérifiées

- [Template TV officiel](https://github.com/react-native-tvos/template-tv)
- [React Native TV](https://github.com/react-native-tvos/react-native-tvos)
- [Environnement React Native 0.83](https://reactnative.dev/docs/0.83/set-up-your-environment)
- [Compatibilité Reanimated](https://docs.swmansion.com/react-native-reanimated/docs/guides/compatibility/), consultée avant de limiter les animations aux primitives natives.
