import {
  CatalogSchema,
  ChannelsSchema,
  ManifestSchema,
} from '@skyplay/plugin-sdk';
export {RemoteProviderManager, providerHttp} from './RemoteProviderManager';
import type {
  CatalogItem,
  Channel,
  Plugin,
  PluginManifest,
} from '@skyplay/plugin-sdk';

export type PluginStatus =
  | 'installed'
  | 'initializing'
  | 'ready'
  | 'disabled'
  | 'error';
export type PluginInfo = {
  manifest: PluginManifest;
  instanceId: string;
  status: PluginStatus;
};
type Entry = PluginInfo & {
  plugin: Plugin;
  generation: number;
  controller?: AbortController;
  queue: Promise<void>;
};
export type CatalogSnapshot = {
  items: CatalogItem[];
  channels: Channel[];
  failed: string[];
};

/** Compiled plugins share the JS process. These contracts are not a sandbox. */
export class PluginManager {
  private entries = new Map<string, Entry>();
  private listeners = new Set<() => void>();
  constructor(private readonly timeoutMs = 4000) {}

  register(plugin: Plugin, instanceId = `${plugin.manifest.id}.default`) {
    const manifest = ManifestSchema.parse(plugin.manifest);
    if (this.entries.has(instanceId)) {
      throw new Error('Duplicate plugin instance');
    }
    const existing = [...this.entries.values()].find(
      (e) => e.manifest.id === manifest.id,
    );
    if (existing) {
      throw new Error('Plugin identity collision');
    }
    if (manifest.capabilities.includes('catalog') && !plugin.getCatalog) {
      throw new Error('Missing catalog capability');
    }
    if (manifest.capabilities.includes('live-tv') && !plugin.getChannels) {
      throw new Error('Missing live-tv capability');
    }
    this.entries.set(instanceId, {
      plugin,
      manifest,
      instanceId,
      status: 'installed',
      generation: 0,
      queue: Promise.resolve(),
    });
    this.emit();
  }

  list(): PluginInfo[] {
    return [...this.entries.values()].map(({manifest, instanceId, status}) => ({
      manifest,
      instanceId,
      status,
    }));
  }
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private emit() {
    this.listeners.forEach((listener) => listener());
  }

  /** Invalidate pending results immediately; serialize lifecycle to handle rapid toggles. */
  setEnabled(instanceId: string, enabled: boolean): Promise<void> {
    const entry = this.entries.get(instanceId);
    if (!entry) {
      return Promise.reject(new Error('Unknown plugin instance'));
    }
    const generation = ++entry.generation;
    entry.controller?.abort();
    entry.status = enabled ? 'initializing' : 'disabled';
    this.emit();
    entry.queue = entry.queue.then(async () => {
      try {
        await this.deadline(entry.plugin.dispose());
        if (generation !== entry.generation || !enabled) {
          return;
        }
        entry.controller = new AbortController();
        await this.deadline(
          entry.plugin.initialize({instanceId, locale: 'fr'}),
        );
        if (generation === entry.generation) {
          entry.status = 'ready';
        }
      } catch {
        if (generation === entry.generation && enabled) {
          entry.status = 'error';
        }
      } finally {
        this.emit();
      }
    });
    return entry.queue;
  }

  private async deadline<T>(task: Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        task,
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error('Plugin timeout')),
            this.timeoutMs,
          );
        }),
      ]);
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  }

  async catalog(): Promise<CatalogSnapshot> {
    const snapshot: CatalogSnapshot = {items: [], channels: [], failed: []};
    // At most two instances in flight, avoiding an unbounded Promise.all.
    const pending = [...this.entries.values()].filter(
      (e) => e.status === 'ready',
    );
    let cursor = 0;
    const worker = async () => {
      while (cursor < pending.length) {
        const entry = pending[cursor++];
        if (!entry || !entry.controller) {
          continue;
        }
        const generation = entry.generation;
        const context = {
          signal: entry.controller.signal,
          locale: 'fr' as const,
        };
        const request = new AbortController();
        const abort = () => request.abort();
        context.signal.addEventListener('abort', abort, {once: true});
        try {
          const [items, channels] = await this.deadline(
            Promise.all([
              entry.manifest.capabilities.includes('catalog') &&
              entry.plugin.getCatalog
                ? entry.plugin.getCatalog({...context, signal: request.signal})
                : [],
              entry.manifest.capabilities.includes('live-tv') &&
              entry.plugin.getChannels
                ? entry.plugin.getChannels({...context, signal: request.signal})
                : [],
            ]),
          );
          const media = CatalogSchema.parse(items);
          const live = ChannelsSchema.parse(channels);
          if (generation !== entry.generation || entry.status !== 'ready') {
            continue;
          }
          const origin = {
            pluginId: entry.manifest.id,
            instanceId: entry.instanceId,
          };
          snapshot.items.push(
            ...media.map((item) => ({
              ...item,
              ...origin,
              key: `${entry.instanceId}/${item.id}`,
            })),
          );
          snapshot.channels.push(
            ...live.map((channel) => ({
              ...channel,
              ...origin,
              key: `${entry.instanceId}/${channel.id}`,
            })),
          );
        } catch {
          if (generation === entry.generation && entry.status === 'ready') {
            entry.status = 'error';
            snapshot.failed.push(entry.instanceId);
            this.emit();
          }
        } finally {
          request.abort();
          context.signal.removeEventListener('abort', abort);
        }
      }
    };
    await Promise.all([worker(), worker()]);
    return snapshot;
  }

  async dispose() {
    await Promise.all(
      [...this.entries.keys()].map((id) => this.setEnabled(id, false)),
    );
  }
}

export * from './metadata';

export * from './status';
