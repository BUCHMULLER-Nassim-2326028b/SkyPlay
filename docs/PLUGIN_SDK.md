# Première extension compilée — SDK 0.1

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
