import {
  HttpsUrlSchema,
  RemoteCatalogPageSchema,
  RemoteEpisodePageSchema,
  RemoteManifestSchema,
  RemoteMediaSchema,
  RemoteSourcesSchema,
  CatalogQuerySchema,
  CatalogFiltersSchema,
  EpisodeSelectionSchema,
} from '@skyplay/plugin-sdk';
import type {
  ProviderHttp,
  RemoteProvider,
  RequestContext,
  CatalogQuery,
  EpisodeSelection,
} from '@skyplay/plugin-sdk';

type Entry = {
  provider: RemoteProvider;
  enabled: boolean;
  generation: number;
  lifetime: AbortController;
  queue: Promise<void>;
};

/** Host-mediated HTTP is cooperative: compiled providers still share the process. */
export function providerHttp(
  domains: readonly string[],
  transport: typeof fetch = fetch,
): ProviderHttp {
  return {
    async getText(value, signal, options) {
      const url = new URL(HttpsUrlSchema.parse(value));
      if ((url.port && url.port !== '443') || !domains.includes(url.hostname))
        throw new Error('Provider domain denied');
      if (signal.aborted) throw new Error('Request aborted');
      const referer = options?.referer
        ? HttpsUrlSchema.parse(options.referer)
        : undefined;
      if (referer && !domains.includes(new URL(referer).hostname))
        throw new Error('Provider referer denied');
      const response = await transport(url.href, {
        signal,
        redirect: 'manual',
        ...(referer ? {headers: {Referer: referer}} : {}),
      });
      if (
        !response.ok ||
        response.status >= 300 ||
        (response.url && response.url !== url.href)
      )
        throw new Error('Provider HTTP error or redirect');
      const text = await response.text();
      if (signal.aborted) throw new Error('Request aborted');
      if (text.length > 2_000_000)
        throw new Error('Provider response too large');
      return text;
    },
  };
}

/** Validated, bounded provider calls with disable/re-enable generation guards. */
export class RemoteProviderManager {
  private entries = new Map<string, Entry>();
  constructor(
    private readonly timeoutMs = 8000,
    private readonly transport: typeof fetch = fetch,
  ) {}
  register(provider: RemoteProvider) {
    const manifest = RemoteManifestSchema.parse(provider.manifest);
    if (this.entries.has(manifest.id)) throw new Error('Duplicate provider');
    for (const method of [
      'initialize',
      'dispose',
      'getCatalogPage',
      'search',
      'getDetails',
      'getEpisodes',
      'resolveSources',
    ] as const) {
      if (typeof provider[method] !== 'function')
        throw new Error('Missing provider method');
    }
    this.entries.set(manifest.id, {
      provider,
      enabled: false,
      generation: 0,
      lifetime: new AbortController(),
      queue: Promise.resolve(),
    });
  }
  private entry(id: string) {
    const entry = this.entries.get(id);
    if (!entry) throw new Error('Unknown provider');
    return entry;
  }
  async setEnabled(id: string, enabled: boolean) {
    const entry = this.entry(id);
    const generation = ++entry.generation;
    entry.enabled = false;
    entry.lifetime.abort();
    entry.queue = entry.queue
      .catch(() => {})
      .then(async () => {
        await this.bounded(new AbortController().signal, () =>
          entry.provider.dispose(),
        );
        if (!enabled || generation !== entry.generation) return;
        entry.lifetime = new AbortController();
        await this.bounded(entry.lifetime.signal, (signal) =>
          entry.provider.initialize({
            instanceId: id,
            locale: 'fr',
            signal,
            http: providerHttp(
              RemoteManifestSchema.parse(entry.provider.manifest).domains,
              this.transport,
            ),
          }),
        );
        if (generation === entry.generation) entry.enabled = true;
      });
    return entry.queue;
  }
  private async bounded<T>(
    parent: AbortSignal,
    task: (signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let abort = () => {};
    try {
      const interruption = new Promise<never>((_, reject) => {
        abort = () => {
          controller.abort();
          reject(new Error('Provider request aborted'));
        };
        if (parent.aborted) abort();
        else parent.addEventListener('abort', abort, {once: true});
        timer = setTimeout(abort, this.timeoutMs);
      });
      if (parent.aborted) return await interruption;
      return await Promise.race([
        interruption,
        Promise.resolve().then(() => task(controller.signal)),
      ]);
    } finally {
      clearTimeout(timer);
      parent.removeEventListener('abort', abort);
      controller.abort();
    }
  }
  private async call<T>(
    id: string,
    signal: AbortSignal,
    task: (provider: RemoteProvider, context: RequestContext) => Promise<T>,
  ): Promise<T> {
    const entry = this.entry(id);
    if (!entry.enabled) throw new Error('Provider disabled');
    const generation = entry.generation;
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal.addEventListener('abort', abort, {once: true});
    entry.lifetime.signal.addEventListener('abort', abort, {once: true});
    const lifetime = entry.lifetime.signal;
    try {
      if (signal.aborted || lifetime.aborted) controller.abort();
      const result = await this.bounded(controller.signal, (request) =>
        task(entry.provider, {signal: request, locale: 'fr'}),
      );
      if (!entry.enabled || entry.generation !== generation)
        throw new Error('Stale provider result');
      return result;
    } finally {
      signal.removeEventListener('abort', abort);
      lifetime.removeEventListener('abort', abort);
    }
  }
  catalog(id: string, signal: AbortSignal, cursor?: string, query?: CatalogQuery) {
    return this.call(id, signal, async (provider, context) =>
      RemoteCatalogPageSchema.parse(
        await provider.getCatalogPage(context, cursor, query ? CatalogQuerySchema.parse(query) : undefined),
      ),
    );
  }
  filters(id: string, signal: AbortSignal) {
    return this.call(id, signal, async (provider, context) => {
      if (!provider.getFilters) throw new Error('Provider filters unavailable');
      return CatalogFiltersSchema.parse(await provider.getFilters(context));
    });
  }
  search(id: string, signal: AbortSignal, query: string, cursor?: string) {
    if (!query.trim() || query.length > 200)
      return Promise.reject(new Error('Invalid search query'));
    return this.call(id, signal, async (provider, context) =>
      RemoteCatalogPageSchema.parse(
        await provider.search(context, query, cursor),
      ),
    );
  }
  details(id: string, signal: AbortSignal, mediaId: string) {
    return this.call(id, signal, async (provider, context) => {
      const media = RemoteMediaSchema.parse(
        await provider.getDetails(context, mediaId),
      );
      if (media.id !== mediaId) throw new Error('Unexpected media identity');
      return media;
    });
  }
  episodes(id: string, signal: AbortSignal, mediaId: string, cursor?: string, selection?: EpisodeSelection) {
    return this.call(id, signal, async (provider, context) =>
      RemoteEpisodePageSchema.parse(
        await provider.getEpisodes(context, mediaId, cursor, selection ? EpisodeSelectionSchema.parse(selection) : undefined),
      ),
    );
  }
  sources(
    id: string,
    signal: AbortSignal,
    mediaId: string,
    episodeId?: string,
  ) {
    return this.call(id, signal, async (provider, context) =>
      RemoteSourcesSchema.parse(
        await provider.resolveSources(context, mediaId, episodeId),
      ),
    );
  }
  async dispose() {
    await Promise.allSettled(
      [...this.entries.keys()].map((id) => this.setEnabled(id, false)),
    );
  }
}
