import {MetadataRecordSchema} from '@skyplay/plugin-sdk';
import type {CatalogItem, MetadataCache, MetadataProvider, MetadataRecord, MetadataSettings} from '@skyplay/plugin-sdk';

export function metadataPolicy(settings: MetadataSettings, service: string) {
  return settings.enabled && settings.configured ? settings.services[service] ?? settings.mode : 'source';
}
export function mergeMetadata(item: CatalogItem, record: MetadataRecord | null, settings: MetadataSettings): CatalogItem {
  const mode = metadataPolicy(settings, item.addonId ?? item.pluginId);
  if (!record || mode === 'source') return item;
  const prefer = mode === 'prefer';
  return {...item,
    type: record.type, mediaTypes: [record.type],
    title: settings.titles && prefer ? record.title : item.title,
    description: settings.descriptions && record.description && (prefer || !item.description) ? record.description : item.description,
    artwork: settings.artwork && record.posterUrl && (prefer || !item.artwork) ? {uri: record.posterUrl, ...(item.artwork && typeof item.artwork === 'object' && (item.artwork.uri !== record.posterUrl || item.artwork.fallbackUris?.length) ? {fallbackUris: [...new Set([item.artwork.uri, ...(item.artwork.fallbackUris ?? [])])].filter(uri => uri !== record.posterUrl).slice(0, 3)} : {})} : item.artwork,
    genres: settings.genres && record.genres.length ? record.genres : item.genres,
    year: record.year && (prefer || !item.year) ? record.year : item.year,
  };
}
/** One metadata job at a time; original catalogues never wait for this queue. */
export class MetadataManager {
  private queue: Promise<unknown> = Promise.resolve();
  constructor(private provider: MetadataProvider, private cache: MetadataCache) {}
  private memory = new Map<string, {value: MetadataRecord | null; expires: number}>();
  private key(item: CatalogItem) {return JSON.stringify([this.provider.id, item.addonId ?? item.pluginId, item.id]);}
  peek(item: CatalogItem): MetadataRecord | null | undefined {
    const entry = this.memory.get(this.key(item));
    if (entry && entry.expires > Date.now()) return entry.value;
    return undefined;
  }
  async readCached(item: CatalogItem, signal: AbortSignal): Promise<MetadataRecord | null | undefined> {
    if (signal.aborted) throw new Error('METADATA_CANCELLED');
    const memory = this.peek(item); if (memory !== undefined) return memory;
    const raw = await this.cache.get(this.key(item));
    if (signal.aborted) throw new Error('METADATA_CANCELLED');
    const parsed = MetadataRecordSchema.safeParse(raw);
    const value = raw === null ? null : parsed.success && parsed.data.provider === this.provider.id ? parsed.data : undefined;
    if (value !== undefined) this.remember(item, value);
    return value;
  }
  private remember(item: CatalogItem, value: MetadataRecord | null) {
    this.memory.set(this.key(item), {value, expires: Date.now() + 300000});
    if (this.memory.size > 512) this.memory.delete(this.memory.keys().next().value!);
  }
  async resolve(item: CatalogItem, signal: AbortSignal): Promise<MetadataRecord | null> {
    const cached = await this.readCached(item, signal);
    if (cached !== undefined) return cached;
    const job = this.queue.catch(() => {}).then(async () => {
      if (signal.aborted) throw new Error('METADATA_CANCELLED');
      const existing = this.peek(item); if (existing !== undefined) return existing;
      const key = this.key(item);
      const value = await this.provider.match(item, signal);
      if (signal.aborted) throw new Error('METADATA_CANCELLED');
      const checked = value === null ? null : MetadataRecordSchema.parse(value);
      if (checked && checked.provider !== this.provider.id) throw new Error('METADATA_PROVIDER_MISMATCH');
      await this.cache.put(key, checked, Date.now() + (checked ? 30 : 1) * 86400000);
      this.remember(item, checked);
      return checked;
    });
    this.queue = job;
    return job;
  }
}
