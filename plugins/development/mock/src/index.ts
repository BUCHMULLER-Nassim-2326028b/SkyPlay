import type {
  CatalogPlugin,
  LiveTVPlugin,
  Media,
  PluginManifest,
  RequestContext,
} from '@skyplay/plugin-sdk';

const sources: Media['sources'] = [
  {
    id: 'studio',
    label: 'Studio démo',
    quality: '4K',
    language: 'fr',
    kind: 'mock',
  },
  {
    id: 'archive',
    label: 'Archives démo',
    quality: 'Full HD',
    language: 'en',
    kind: 'mock',
  },
];
const items: Media[] = [
  {
    id: 'orbital',
    title: 'Orbital',
    type: 'series',
    year: 2026,
    durationMinutes: 48,
    genres: ['Science-fiction', 'Aventure'],
    artwork: 'orbit',
    episode: 'S01 · E03 — Le signal',
    description:
      'Aux confins du système solaire, un équipage intercepte un signal qui ne devrait pas exister. Une exploration de nos origines, et de ce qui nous attend au-delà des étoiles.',
    sources,
  },
  {
    id: 'les-heures-bleues',
    title: 'Les heures bleues',
    type: 'movie',
    year: 2025,
    durationMinutes: 112,
    genres: ['Drame', 'Voyage'],
    artwork: 'ocean',
    description:
      'Un dernier été sur la côte atlantique. Deux inconnus, un vieux phare et la promesse de tout recommencer.',
    sources,
  },
  {
    id: 'dune-silencieuse',
    title: 'La dune silencieuse',
    type: 'movie',
    year: 2026,
    durationMinutes: 124,
    genres: ['Aventure', 'Science-fiction'],
    artwork: 'dunes',
    description:
      'Une cartographe traverse un désert sans fin à la recherche d’une cité oubliée. Mais le sable semble garder la mémoire de ceux qui l’ont traversé.',
    sources,
  },
  {
    id: 'sous-la-canopee',
    title: 'Sous la canopée',
    type: 'series',
    year: 2025,
    durationMinutes: 52,
    genres: ['Documentaire', 'Nature'],
    artwork: 'forest',
    episode: 'S01 · E01 — Un monde vivant',
    description:
      'Une immersion dans les dernières forêts primaires. Découvrez les équilibres invisibles qui relient chaque être vivant.',
    sources: [sources[0]!],
  },
  {
    id: 'neon-district',
    title: 'Néon District',
    type: 'series',
    year: 2026,
    durationMinutes: 42,
    genres: ['Animation', 'Anime', 'Thriller'],
    artwork: 'city',
    episode: 'S01 · E01 — Minuit',
    description:
      'Dans une ville où les souvenirs s’échangent comme une monnaie, une jeune détective découvre que les siens ont disparu.',
    sources,
  },
  {
    id: 'voyage-lunaire',
    title: 'Le voyage lunaire',
    type: 'movie',
    year: 2024,
    durationMinutes: 96,
    genres: ['Animation', 'Anime', 'Famille'],
    artwork: 'moon',
    description:
      'Une petite inventrice et son compagnon mécanique construisent une fusée pour retrouver la lune, disparue du ciel depuis trois nuits.',
    sources,
  },
];

export class MockPlugin implements CatalogPlugin, LiveTVPlugin {
  readonly manifest: PluginManifest = {
    manifestVersion: 1,
    id: 'org.skyplay.mock',
    name: 'SkyPlay Studio',
    version: '0.1.0',
    sdkVersion: '0.1.0',
    description:
      'Un univers de films, de séries et de chaînes fictifs pour explorer SkyPlay hors ligne.',
    author: 'SkyPlay Contributors',
    license: 'MIT',
    runtime: {type: 'builtin'},
    capabilities: ['catalog', 'details', 'live-tv', 'epg'],
    permissions: {network: false, localNetwork: false},
  };
  private initialized = false;
  constructor(private options: {latencyMs?: number; fail?: boolean} = {}) {}
  async initialize() {
    this.initialized = true;
  }
  async dispose() {
    this.initialized = false;
  }
  private async wait(context: RequestContext) {
    if (!this.initialized) {
      throw new Error('Plugin not initialized');
    }
    await new Promise<void>((resolve, reject) => {
      if (context.signal.aborted) {
        reject(new Error('Aborted'));
        return;
      }
      const onAbort = () => {
        clearTimeout(timer);
        reject(new Error('Aborted'));
      };
      const timer = setTimeout(() => {
        context.signal.removeEventListener('abort', onAbort);
        resolve();
      }, this.options.latencyMs ?? 120);
      context.signal.addEventListener('abort', onAbort, {once: true});
    });
    if (this.options.fail) {
      throw new Error('Simulated provider failure');
    }
  }
  async getCatalog(context: RequestContext) {
    await this.wait(context);
    return items.map((item) => ({
      ...item,
      genres: [...item.genres],
      sources: item.sources.map((source) => ({...source})),
    }));
  }
  async getChannels(context: RequestContext) {
    await this.wait(context);
    return [
      {
        id: 'explore',
        name: 'Explore',
        number: 1,
        artwork: 'forest' as const,
        current: 'Les mondes cachés',
        next: 'La vie des océans',
        start: '20:00',
        end: '21:00',
      },
      {
        id: 'cinema',
        name: 'Studio Cinéma',
        number: 2,
        artwork: 'dunes' as const,
        current: 'La dune silencieuse',
        next: 'Les heures bleues',
        start: '20:30',
        end: '22:34',
      },
      {
        id: 'cosmos',
        name: 'Cosmos',
        number: 3,
        artwork: 'orbit' as const,
        current: 'Aux frontières du réel',
        next: 'Notre système solaire',
        start: '20:15',
        end: '21:15',
      },
    ];
  }
}

/** Optional compiled service: distinct fictional content, added through the UI. */
export class DocumentaryPlugin implements CatalogPlugin {
  readonly manifest: PluginManifest = {
    manifestVersion: 1,
    id: 'org.skyplay.documentary',
    name: 'SkyPlay Découvertes',
    version: '0.1.0',
    sdkVersion: '0.1.0',
    description:
      'Un service documentaire fictif à ajouter pour explorer la gestion des services hors ligne.',
    author: 'SkyPlay Contributors',
    license: 'MIT',
    runtime: {type: 'builtin'},
    capabilities: ['catalog', 'details'],
    permissions: {network: false, localNetwork: false},
  };
  private initialized = false;
  async initialize() {
    this.initialized = true;
  }
  async dispose() {
    this.initialized = false;
  }
  async getCatalog(context: RequestContext): Promise<Media[]> {
    if (!this.initialized || context.signal.aborted)
      throw new Error('Unavailable service');
    return [
      {
        id: 'rivages-du-monde',
        title: 'Les rivages du monde',
        type: 'movie',
        year: 2026,
        durationMinutes: 94,
        genres: ['Documentaire', 'Nature'],
        artwork: 'ocean',
        description:
          'Un voyage fictif au fil des littoraux et de leurs écosystèmes.',
        sources: [
          {
            id: 'discovery',
            label: 'Découvertes démo',
            quality: '4K',
            language: 'fr',
            kind: 'mock',
          },
        ],
      },
    ];
  }
}
