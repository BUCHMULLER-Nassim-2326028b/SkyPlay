# Première extension compilée — SDK 0.1

## Fournisseurs TV installables

Une extension API 1 de catégorie `live-tv` peut implémenter `LiveTVAddonEntrypoint` sans méthodes VOD : `tvCountries()`, `tvChannels({country, group?, cursor?})`, `tvGuide({ids})`. Le SDK public exporte les schémas pays, chaîne/variantes HLS, page, requêtes et guide. Quarante chaînes au maximum par page, huit IDs par requête EPG ; curseur opaque. `TVProgram.imageUrl?` permet une image réelle de programme. Les groupes sont propres au pays et à la source, sans taxonomie injectée dans la VOD.

`skyplay.http.get(url, {cacheSeconds?})` accepte un cache natif optionnel de 0 à 86400 secondes pour les réponses publiques sans credentials/Referer. Aucun secret ne doit être placé dans cette voie. Les données restent bornées et les publications atomiques. Voir [ADR 0034](adr/0034-live-tv-providers-and-viewing-workspace.md).

## Catalogue local et messages SDK — 0.7.0

Le ZIP Anime-Sama 0.7.0 déclare `catalogueSnapshot` : SkyPlay génère son catalogue dans un fichier SQLite privé, puis publie la génération terminée en une transaction. L’ancienne reste lisible pendant le travail et après une erreur. Recherche, filtres et pagination sont locaux ; seules les fiches, saisons, épisodes et sources continuent d’interroger le fournisseur. Les anciens ZIP restent compatibles.

La fréquence se règle dans **Sources et extensions → extension → Paramètres** : manuel, 6 h, 12 h, quotidien ou hebdomadaire pour Anime-Sama. Ce panneau affiche aussi l’état, le nombre d’œuvres et la dernière publication, avec Actualiser maintenant. L’activation déclenche la première génération ; les interruptions reprennent au dernier curseur enregistré. Android peut différer une tâche périodique. Il faut reconstruire l’application et réimporter/réactiver le nouveau ZIP.

Déclaration générique d’une extension installée :

```typescript
catalogueSnapshot: {
  refreshSetting: 'catalogue_refresh',
  defaultHours: 24,
  contentSettings: ['include_others'],
  sorts: ['ajout', 'titre'],
}
```

Le champ `catalogue_refresh` doit exister dans les `settings` du paquet : `select`, valeurs numériques de `0` à `720` heures (`0` = manuel). Chaque option de `contentSettings` doit être un champ non secret déclaré, distinct de la fréquence. Le point d’entrée `catalogBuild({cursor?})` retourne une `SnapshotPage` validée : `{items: RemoteMedia[], nextCursor: string | null}`. L’hôte pilote la boucle ; le plugin ne télécharge pas tout dans une invocation. Les facettes locales viennent de `genres`, `sourceTypes` et `languages` présents dans les entrées. Les champs absents ne sont pas inventés et les tris non annoncés ne sont pas proposés dans le service.

Toutes les extensions installées ont aussi accès à :

```typescript
skyplay.status.publish({
  id: 'synchronisation',
  text: 'Préparation du catalogue…',
  level: 'progress', // info | progress | success | error
});
```

Réutiliser le même ID pour mettre à jour un état ; publier `success` ou `error` à sa fin. Le texte est limité à 400 caractères, l’ID à 60 et une invocation à 20 publications. Le bandeau global ne prend pas le focus. Voir [ADR 0031](adr/0031-generated-catalogues-and-system-status.md).

## Taxonomie des services — 0.3.0 Anime-Sama

Le manifeste API 1 peut déclarer `scopedGenres: true` et `globalGenres: string[]` (12 au maximum). Le client affiche ces genres dans le catalogue général et ne demande les filtres détaillés que depuis le service. Les métadonnées `mediaTypes?: ('movie' | 'series')[]` permettent à une même œuvre de figurer dans Films et Séries. Ces champs sont validés ; ils ne changent pas la nature non isolée des extensions installées. Voir [ADR 0026](adr/0026-service-rails-scoped-genres.md).

## Catalogue paginé des extensions installées — 3 décembre 2026

Le manifeste API 1 peut annoncer `catalogQuery: true`. Le point d'entrée reçoit alors `catalog({cursor?, query?})` et expose `filters()`. `CatalogQuerySchema` valide recherche, type de média, types source, langues, genres, statuts, tri, bornes d'année/épisodes/chapitres et note minimale ; les bornes inversées sont refusées. `CatalogFiltersSchema` valide les valeurs du formulaire et ses limites numériques. Le gestionnaire compilé 0.2 expose aussi `catalog(id, signal, cursor?, query?)` et `filters(id, signal)`.

Pour Anime-Sama, les raccourcis `/new`, `/recent`, `/top`, `/movies`, `/series` et `/catalogue` de BetterAnimeSamaApi correspondent à une requête de catalogue avec un tri ou un type. Le plugin les porte directement vers `fragment.php`, sans dépendre de l'API hébergée. `getFilters` lit le formulaire à la demande. Les images, années et durées manquantes ne sont pas inventées.

L'application charge une première page d'ajouts par extension active, puis des pages filtrées au besoin. Elle ne draine plus les curseurs. Les anciens ZIP gardent le catalogue/recherche historiques ; réinstaller le paquet 0.2.0 pour activer les nouveaux paramètres. L'opération native `filters` demande un APK reconstruit. Voir [ADR 0024](adr/0024-paged-service-catalogues.md).

## Fournisseurs réels — contrat 0.2

`RemoteProvider` et `RemoteManifestSchema` définissent les fournisseurs compilés réseau. `RemoteProviderManager` fournit `register`, `setEnabled`, `catalog`, `search`, `details`, `episodes`, `sources` et `dispose`. Chaque appel reçoit un signal d’annulation et valide sa réponse ; le gestionnaire borne son attente à huit secondes par défaut et rejette les résultats périmés après désactivation. Les transitions du cycle de vie sont sérialisées. Une erreur reste attachée à l’appel du fournisseur concerné.

Les pages contiennent au maximum 100 éléments et un curseur nullable. Les métadonnées inconnues restent absentes. Les sources HLS/MP4 ont un contrat distinct des sources fictives. Les IDs de média restent locaux au fournisseur ; les consommateurs doivent conserver l’ID du fournisseur avec chaque référence.

Le contexte d’initialisation fournit `http.getText(url, signal)`, avec HTTPS, noms de domaines exacts déclarés et port standard. Le transport est injectable pour les tests. Les redirections sont refusées et les textes au-delà de deux millions de caractères sont rejetés après lecture. Cette limite ne constitue pas un plafond mémoire du transport. Aucun contournement de DRM ou d’authentification, cookie persistant ni exécution de code distant n’est fourni. Le comportement des redirections du transport Android doit être validé sur appareil.

Ces garanties sont coopératives : les plugins compilés partagent le processus et peuvent appeler leurs propres API réseau. Le client ne constitue ni une sandbox ni une protection contre les changements de résolution DNS. Le manifeste ne remplace pas l’audit du fournisseur.

Le gestionnaire compilé reste compatible avec le contrat 0.1. Le catalogue applicatif agrège les services installés, leurs images et métadonnées, avec lecture Media3. SkyPlay TV fournit uniquement des chaînes et leur EPG de démonstration.

Le SDK et le gestionnaire compilés sont indépendants de React Native. Leur compatibilité exige exactement `sdkVersion: '0.1.0'`. Les extensions ZIP installables ont leur contrat API 1 et leur runtime natif distinct, décrits dans les ADR dédiés ; les deux voies partagent le processus de l’application.

## Exemple minimal

```typescript
import type {
  CatalogPlugin,
  Media,
  PluginManifest,
  RequestContext,
} from '@skyplay/plugin-sdk';

export class MyCatalog implements CatalogPlugin {
  readonly manifest: PluginManifest = {
    manifestVersion: 1,
    id: 'org.example.catalog',
    name: 'Mon catalogue',
    version: '0.1.0',
    sdkVersion: '0.1.0',
    author: 'Mon équipe',
    description: 'Un catalogue local.',
    license: 'MIT',
    runtime: {type: 'builtin'},
    capabilities: ['catalog'],
    permissions: {network: false, localNetwork: false},
  };

  async initialize() {}
  async dispose() {}
  async getCatalog(context: RequestContext): Promise<Media[]> {
    if (context.signal.aborted) {
      return [];
    }
    return [];
  }
}
```

Enregistrer cette classe au point de composition, à côté de SkyPlay TV :

```typescript
manager.register(new MyCatalog());
await manager.setEnabled('org.example.catalog.default', true);
```

Un plugin ne doit importer ni les écrans, ni le store UI, ni le gestionnaire, ni les fixtures d’un autre plugin. Implémenter `LiveTVPlugin` uniquement s’il fournit `getChannels`. Les manifestes et données sont validés lors de l’enregistrement et de chaque lecture ; une méthode requise absente empêche l’enregistrement. Les schémas exportés dans `packages/plugin-sdk/src/index.ts` constituent la référence exécutable.

Les sources réelles utilisent le contrat distant normalisé et le lecteur Media3. Le discriminant historique `{kind: 'mock'}` reste accepté pour compatibilité, mais aucune VOD fictive n’est enregistrée dans l’application. Les IDs fournisseur sont locaux au plugin ; l’application leur associe `pluginId`, `instanceId` et `key` après validation.

`RequestContext.signal` doit être respecté pour libérer timers, ressources et requêtes. `dispose` doit être idempotent et interrompre les tâches propres au plugin. Le gestionnaire limite les attentes et refuse les réponses après désactivation, mais les plugins compilés ne sont pas une sandbox : ils restent dans le processus de l’application.

## Tests de contrat

`tests/plugin-manager.test.ts` couvre les manifestes invalides, collisions, capacités manquantes, provenance, désactivation en cours de requête, bascules rapides, fournisseur défaillant, réponses invalides et délai. `FixturePlugin`, dans `tests/fixtures`, accepte `{latencyMs, fail}` pour simuler latence et erreur sans serveur. Cette classe est exclue du graphe de production.

## Programmes TV

Un `LiveTVPlugin` déclare `live-tv` et fournit `getChannels`. Avec `epg`, chaque chaîne peut fournir `programs: TVProgram[]` : `id`, `title`, `startsAt`, `endsAt` (timestamps en millisecondes), `description?` et `category?`. Les intervalles doivent être positifs, ordonnés et sans chevauchement ; les IDs sont uniques par chaîne, avec 288 programmes maximum. Le SDK valide ces contraintes. Le champ reste optionnel pour les anciens fournisseurs ; le guide peut afficher leur seul intervalle courant `start`/`end`, sans inventer la durée du programme suivant. SkyPlay TV utilise ce contrat public sans dépendance React Native.

## Extensions de metadonnees

La categorie metadata expose MetadataAddonEntrypoint.metadata(identity) et metadataGenres(), valides par le SDK. Le manifeste peut declarer credentials (Bearer lie a un domaine autorise) et attribution (texte, site HTTPS, logo PNG resources/). TMDB est un ZIP independant ; aucune implementation fournisseur dans le bundle. Voir ADR 0028 et plugins/development/tmdb/README.md.

## Reglages des paquets API 1

Le manifeste peut declarer `settings: [{id, title, fields}]`. Champs : `{id, label, description?, type: 'boolean', default: boolean}`, `{id, label, description?, type: 'select', default: string, options: [{value, label}]}` ou `{id, label, description?, type: 'credential'}`. Limites : huit sections, vingt champs par section, identifiants de champ uniques, un seul credential Bearer (declaration credentials obligatoire). Le formulaire appartient au paquet ; l’hote ne contient aucune logique TMDB/Anime-Sama pour afficher ces champs.

Les valeurs non secretes sont disponibles via `skyplay.settings.get(id)` dans AddonHost et `context.settings?.get(id)` pour le fournisseur compile utilise par le paquet Anime-Sama. Un ancien hote ne fournit pas settings : conserver des valeurs par defaut. Le stockage natif valide chaque modification, refuse les cles inconnues et les secrets dans ce canal. Le transport des credentials reste celui de l’ADR 0028. `configurationRevision` est fourni par l’hote et isole les caches. Voir ADR 0029.
