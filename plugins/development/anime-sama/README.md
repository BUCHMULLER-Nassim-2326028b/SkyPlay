# Anime-Sama pour le SDK SkyPlay 0.2

## 0.7.0 — catalogue enregistré

Le paquet installable annonce un catalogue généré : Anime, Film et Autres (optionnel), avec fusion des œuvres communes, exclusion de Scans/Webtoon et langues des cartes. SkyPlay construit une nouvelle génération dans `catalogues.db`, conserve l’ancienne pendant ce travail et ne publie qu’après la dernière page validée. La recherche et les listes ne scrapent plus le site. Les fiches, versions, épisodes et lecteurs restent résolus en direct.

La fréquence se règle dans la fiche de l’extension existante : manuel, 6 h, 12 h, 24 h par défaut ou une semaine. Une commande permet de lancer une actualisation. Les messages du SDK indiquent préparation, nombre de titres, réussite ou échec. Android peut retarder la tâche périodique ; une interruption conserve le curseur de reprise.

Le catalogue enregistre les informations des cartes, pas un appel de détail par titre ni les images binaires. Il annonce seulement les tris Ajouts et A à Z : les cartes ne donnent pas les notes ou dates nécessaires aux autres tris. Les genres et images TMDB restent enrichis à la demande avec leur cache indépendant.

Reconstruire l’application, puis réimporter et activer `artifacts/addons/anime-sama.zip`. Génération : `node scripts/build-anime-addon.cjs` puis `python scripts/package_addon.py artifacts/addons/anime-sama artifacts/addons/anime-sama.zip`. Les descriptions historiques ci-dessous concernent la voie réseau des anciennes versions.

## Correctifs 0.3.0 — 3 décembre 2026

Les types sont extraits du texte des badges, car le site réutilise `as-badge-anime` pour Film. Les œuvres mixtes conservent leurs deux types. Les genres du site restent dans le service ; le catalogue général reçoit Anime. Les sections Anime/Film déclarées par le site et leurs chemins complets remplacent les suppositions de saison. Le premier lecteur pris en charge est retourné avec son Referer ; les scripts publicitaires compressés ne masquent plus un HLS déjà présent dans la page. Réimporter le ZIP et le réactiver pour bénéficier des nouveaux champs de manifeste.

## Portage du catalogue BetterAnimeSamaApi — 3 décembre 2026

Le paquet installable 0.2.0 ajoute les six variantes de catalogue v2 : catalogue général, nouveaux ajouts, sorties récentes, mieux notés, films et séries. Tous les paramètres du catalogue sont portés : recherche, types, langues, genres, statuts, années, nombres d'épisodes/chapitres, note et tri. Le formulaire fournit les filtres dynamiques. Référence : [BetterAnimeSamaApi, commit 2a1ca07](https://github.com/BUCHMULLER-Nassim-2326028b/BetterAnimeSamaApi/tree/2a1ca07c78631d2e503a3fd499a3e81c281e41fd).

Ces opérations utilisent directement le site ; l'API Alwaysdata fournie par le développeur sert uniquement aux comparaisons de test. L'interface charge des pages à la demande et conserve le catalogue propre à chaque service. Les sections Film explicites et tableaux de lecteurs nommés `epsAS` sont maintenant compris ; les anciens fichiers `episodes.js` sont lus comme données littérales, sans exécution. Le support général VF/OAV, les scans et le téléchargement d'une saison entière restent hors de ce portage vidéo.

Génération du ZIP : `node scripts/build-anime-addon.cjs`, puis `python scripts/package_addon.py artifacts/addons/anime-sama artifacts/addons/anime-sama.zip`. Le manifeste annonce `catalogQuery: true` ; réimporter ce paquet et le réactiver après vérification des domaines. Les paragraphes historiques ci-dessous décrivent les premières étapes et leurs limites observées ; l'intégration aux écrans et le support Film ci-dessus les remplacent.

Fournisseur TypeScript autonome : requêtes directes depuis l’appareil vers `https://anime-sama.to`, sans Python, serveur intermédiaire, navigateur embarqué ou exécution de scripts distants. Le package utilise uniquement le SDK public.

```typescript
import {AnimeSamaPlugin} from '@skyplay/anime-sama-plugin';
import {RemoteProviderManager} from '@skyplay/plugin-manager';

const manager = new RemoteProviderManager();
const provider = new AnimeSamaPlugin();
manager.register(provider);
await manager.setEnabled(provider.manifest.id, true);
const signal = new AbortController().signal;
const page = await manager.catalog(provider.manifest.id, signal);
const results = await manager.search(provider.manifest.id, signal, 'frieren');
```

## Pris en charge

- Catalogue et recherche paginés à partir de `catalogue/fragment.php`, sans charger tout le catalogue.
- Exclusion des cartes exclusivement scans/webtoons ; identifiants issus des chemins du fournisseur.
- Fiches : titre et synopsis ; conservation de l’affiche et du type lorsque le titre a été découvert dans le catalogue. Les dates, durées et genres absents restent inconnus.
- Saisons VOSTFR numérotées découvertes dans la fiche et épisodes paginés par 100. Les grands épisodes ne nécessitent aucune évaluation de JavaScript.
- Validation, annulation et désactivation par `RemoteProviderManager`. Cache de métadonnées en mémoire limité à 300 titres, vidé à la désactivation.

## Limites actuelles

Les listes intégrées aux pages utilisent des références `lien:<id>`. Le plugin lit `epsJeton`, interroge `/api/lien.php` avec le Referer de la page, puis extrait les flux avec les résolveurs Ansembed/Movembed, Vidmoly, SmoothPre et variantes explicitement autorisées, SendVid et Embed4me. Les scripts P.A.C.K. sont décodés par substitution de texte bornée, jamais exécutés. Les domaines inconnus et redirections non autorisées sont refusés ; un lecteur cassé n’empêche pas de tester les autres. Aucun embed HTML n’est renvoyé comme une source vidéo.

La résolution conserve le Referer nécessaire au futur lecteur. Une extraction d’URL ne garantit pas la disponibilité du flux ; le contrôle de santé MP4/HLS de l’API Python n’est pas porté. Sibnet, les protections demandant un navigateur ou une authentification, les variantes VF, films/OAV à chemins spéciaux et le changement automatique de domaine ne sont pas implémentés. Le dernier essai en ligne du parcours de résolution a reçu HTTP 403 ; aucune lecture réelle n’est revendiquée.

Le package est enregistré comme workspace npm, utilisable par le gestionnaire 0.2. Les écrans TV et le gestionnaire d’extensions actuels n’exposent pas encore ces fournisseurs réels : ce package n’apparaît pas encore dans la liste des services. Aucun accès réseau automatique n’est ajouté au lancement de l’application.

## Vérification

Les tests hors ligne utilisent des fragments synthétiques couvrant filtrage, pagination, identifiants malformés et refus d’expressions exécutables. Une vérification locale supplémentaire utilise les réponses publiques enregistrées dans `artifacts/anime-sama/` : catalogue, recherche Naruto et saison 1 de Frieren (28 épisodes), observés le 2 décembre 2026. Ces réponses locales ne sont pas des fixtures importées par l’application.

## Référence et licence

Projet de référence : [TMCooper/AnimeSamaApi](https://github.com/TMCooper/AnimeSamaApi), GPL-3.0. Ce fournisseur est une implémentation TypeScript adaptée au HTML observé du domaine `.to`, et non un processus Flask embarqué. Le texte GPL est conservé dans `LICENSE`. Les métadonnées et images distantes appartiennent à leurs titulaires respectifs.

## Reglages 0.6.0

Le paquet declare Inclure Autres (actif par defaut). Le runtime utilise la valeur fournie par le SDK pour construire les types de la pagination. Les choix de metadonnees figurent dans Organisation du catalogue de la fiche du service et sont geres par SkyPlay, sans dependance du plugin a TMDB.
