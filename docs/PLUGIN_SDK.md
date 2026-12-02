# Première extension compilée — SDK 0.1

## Fournisseurs réels — contrat 0.2

`RemoteProvider` et `RemoteManifestSchema` définissent les fournisseurs compilés réseau. `RemoteProviderManager` fournit `register`, `setEnabled`, `catalog`, `search`, `details`, `episodes`, `sources` et `dispose`. Chaque appel reçoit un signal d’annulation et valide sa réponse ; le gestionnaire borne son attente à huit secondes par défaut et rejette les résultats périmés après désactivation. Les transitions du cycle de vie sont sérialisées. Une erreur reste attachée à l’appel du fournisseur concerné.

Les pages contiennent au maximum 100 éléments et un curseur nullable. Les métadonnées inconnues restent absentes. Les sources HLS/MP4 ont un contrat distinct des sources fictives. Les IDs de média restent locaux au fournisseur ; les consommateurs doivent conserver l’ID du fournisseur avec chaque référence.

Le contexte d’initialisation fournit `http.getText(url, signal)`, avec HTTPS, noms de domaines exacts déclarés et port standard. Le transport est injectable pour les tests. Les redirections sont refusées et les textes au-delà de deux millions de caractères sont rejetés après lecture. Cette limite ne constitue pas un plafond mémoire du transport. Aucun contournement de DRM ou d’authentification, cookie persistant ni exécution de code distant n’est fourni. Le comportement des redirections du transport Android doit être validé sur appareil.

Ces garanties sont coopératives : les plugins compilés partagent le processus et peuvent appeler leurs propres API réseau. Le client ne constitue ni une sandbox ni une protection contre les changements de résolution DNS. Le manifeste ne remplace pas l’audit du fournisseur.

Le gestionnaire 0.1 et ses plugins de démonstration restent compatibles. Les écrans actuels utilisent encore ce catalogue 0.1 ; un adaptateur de présentation, les images distantes et un lecteur doivent être raccordés avant d’afficher et lire les données réelles dans la TV.

Le SDK et le gestionnaire sont indépendants de React Native. Pour cette tranche, seuls les plugins TypeScript compilés avec l’application sont acceptés. Aucun installateur, endpoint distant ou format d’exécution dynamique n’est disponible. La compatibilité exige exactement `sdkVersion: '0.1.0'`.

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

Enregistrer cette classe au point de composition, à côté du Mock Plugin :

```typescript
manager.register(new MyCatalog());
await manager.setEnabled('org.example.catalog.default', true);
```

Un plugin ne doit importer ni les écrans, ni le store UI, ni le gestionnaire, ni les fixtures d’un autre plugin. Implémenter `LiveTVPlugin` uniquement s’il fournit `getChannels`. Les manifestes et données sont validés lors de l’enregistrement et de chaque lecture ; une méthode requise absente empêche l’enregistrement. Les schémas exportés dans `packages/plugin-sdk/src/index.ts` constituent la référence exécutable.

Les sources de lecture sont exclusivement `{kind: 'mock'}` ici, avec ID, libellé, qualité et langue fictives. Ne pas utiliser ce contrat pour une intégration réelle : le modèle de lecture normalisé arrivera avec le lecteur. Les IDs fournisseur sont locaux au plugin ; l’application leur associe `pluginId`, `instanceId` et `key` après validation.

`RequestContext.signal` doit être respecté pour libérer timers, ressources et requêtes. `dispose` doit être idempotent et interrompre les tâches propres au plugin. Le gestionnaire limite les attentes et refuse les réponses après désactivation, mais les plugins compilés ne sont pas une sandbox : ils restent dans le processus de l’application.

## Tests de contrat

`tests/plugin-manager.test.ts` couvre les manifestes invalides, collisions, capacités manquantes, provenance, désactivation en cours de requête, bascules rapides, fournisseur défaillant, réponses invalides et délai. `MockPlugin` accepte `{latencyMs, fail}` pour simuler latence et erreur sans serveur.
