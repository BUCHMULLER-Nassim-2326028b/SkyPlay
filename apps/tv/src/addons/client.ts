import { DeviceEventEmitter, NativeModules } from 'react-native';
import { z } from 'zod';
import {
  RemoteCatalogPageSchema,
  RemoteEpisodePageSchema,
  RemoteSourcesSchema,
  RemotePlaybackSourceSchema,
  RemoteMediaSchema,
  HttpsUrlSchema,
  AddonManifestSchema,
  CatalogQuerySchema,
  CatalogFiltersSchema,
  EpisodeSelectionSchema,
  SnapshotStatusSchema, SystemMessageEventSchema,
  MetadataRecordSchema, MetadataIdentitySchema,
  TVCountrySchema, TVChannelQuerySchema, TVChannelPageSchema, TVGuideQuerySchema, TVGuideSchema, TVChannelSchema,
  IPTVSourceSchema,
} from '@skyplay/plugin-sdk';
import type {CatalogQuery, EpisodeSelection, MetadataIdentity, TVChannel} from '@skyplay/plugin-sdk';

export { AddonManifestSchema, RepositorySchema } from '@skyplay/plugin-sdk';
export type { InstalledAddon } from '@skyplay/plugin-sdk';
type Bridge = {
  list(): Promise<string>;
  localCatalog?(id: string, cursor: string | null, query: string): Promise<string>;
  localFilters?(id: string): Promise<string>;
  ensureSnapshot?(id: string, force: boolean): Promise<void>;
  snapshotStatus?(id: string): Promise<string>;
  statusMessages?(): Promise<string>;
  settings?(id: string): Promise<string>;
  saveSettings?(id: string, value: string): Promise<string>;
  resource?(id: string, name: string): Promise<string>;
  pickPackage(): Promise<string | null>;
  installDownload(
    url: string,
    hash: string,
    id: string,
    version: string,
  ): Promise<string>;
  setEnabled(id: string, enabled: boolean): Promise<void>;
  remove(id: string): Promise<void>;
  invoke(id: string, method: string, args: string): Promise<string>;
  invokeRequest?(id: string, method: string, args: string, requestId: string): Promise<string>;
  cancelRequest?(requestId: string): void;
  play(source: string): Promise<void>;
  playTV?(session: string): Promise<void>;
  lastTV?(): Promise<string>;
  tvSources?(id: string): Promise<string>;
  saveTVSource?(id: string, value: string): Promise<void>;
  removeTVSource?(id: string, sourceId: string): Promise<void>;
  cancel?(): void;
};
function native(): Bridge {
  const module = NativeModules.SkyPlayAddons as Bridge | undefined;
  if (!module) throw new Error('ADDON_NATIVE_UNAVAILABLE');
  return module;
}
const listeners = new Set<(reason?: 'catalogue') => void>();
let revision = 0;
let sequence = 0;
let installedCache: {bridge: Bridge; revision: number; value: Promise<z.infer<typeof AddonManifestSchema>[]>} | undefined;
DeviceEventEmitter.addListener('skyplayCatalogueChanged', () => changed('catalogue'));
const changed = (reason?: 'catalogue') => {revision++; installedCache = undefined; responses.clear(); snapshotChecks.clear(); listeners.forEach(listener => listener(reason));};
async function executeRequest(id: string, method: string, args: string, signal?: AbortSignal): Promise<string> {
  if (signal?.aborted) throw new Error('ADDON_CANCELLED');
  const bridge = native();
  const requestId = `${Date.now()}-${++sequence}`;
  let rejectAbort: ((error: Error) => void) | undefined;
  const cancelled = new Promise<never>((_, reject) => {rejectAbort = reject;});
  const abort = () => {bridge.cancelRequest?.(requestId); rejectAbort?.(new Error('ADDON_CANCELLED'));};
  signal?.addEventListener('abort', abort, {once: true});
  try {
    const operation = bridge.invokeRequest ? bridge.invokeRequest(id, method, args, requestId) : bridge.invoke(id, method, args);
    const result = await Promise.race([operation, cancelled]);
    if (signal?.aborted) throw new Error('ADDON_CANCELLED');
    return result;
  } finally {signal?.removeEventListener('abort', abort);}
}
let responseBridge: Bridge | undefined;
const responses = new Map<string, {expires: number; value: Promise<string>}>();
function invoke(id: string, method: string, args: string, signal?: AbortSignal): Promise<string> {
  const bridge = native();
  if (bridge !== responseBridge) {responses.clear(); responseBridge = bridge;}
  if (signal?.aborted) return Promise.reject(new Error('ADDON_CANCELLED'));
  if (method === 'sources' || method === 'metadata' || method === 'metadataGenres') return executeRequest(id, method, args, signal);
  const key = `${revision}:${id}:${method}:${args}`;
  const cached = responses.get(key);
  if (cached && Date.now() < cached.expires) return cached.value;
  const value = executeRequest(id, method, args, signal).then(raw => {
    const validator = {catalog: RemoteCatalogPageSchema, search: RemoteCatalogPageSchema, details: RemoteMediaSchema, episodes: RemoteEpisodePageSchema, filters: CatalogFiltersSchema}[method as 'catalog' | 'search' | 'details' | 'episodes' | 'filters'];
    const parsed: unknown = JSON.parse(raw);
    validator?.parse(parsed);
    if (signal) {
      responses.set(key, {expires: Date.now() + 300000, value: Promise.resolve(raw)});
      if (responses.size > 32) responses.delete(responses.keys().next().value!);
    }
    if (method === 'episodes') {
      const page = RemoteEpisodePageSchema.parse(parsed);
      if (page.selectedSeasonId && page.selectedVersion) {
        const original = JSON.parse(args) as {mediaId: string; cursor?: string};
        const selection = {seasonId: page.selectedSeasonId, version: page.selectedVersion};
        const alias = `${revision}:${id}:${method}:${JSON.stringify({...original, selection})}`;
        responses.set(alias, {expires: Date.now() + 300000, value: Promise.resolve(raw)});
        if (responses.size > 32) responses.delete(responses.keys().next().value!);
      }
    }
    return raw;
  });
  const entry = {expires: Date.now() + (method === 'filters' ? 3600000 : 300000), value};
  if (!signal) responses.set(key, entry);
  if (responses.size > 32) responses.delete(responses.keys().next().value!);
  value.catch(() => {if (responses.get(key) === entry) responses.delete(key);});
  return value;
}
let snapshotBridge: Bridge | undefined;
const snapshotChecks = new Map<string, {expires: number; value: Promise<void>}>();
function ensureLocalSnapshot(id: string) {
  const bridge = native();
  if (!bridge.ensureSnapshot) throw new Error('METADATA_NATIVE_REQUIRED');
  if (bridge !== snapshotBridge) {snapshotChecks.clear(); snapshotBridge = bridge;}
  const cached = snapshotChecks.get(id);
  if (cached && cached.expires > Date.now()) return cached.value;
  const entry = {expires: Date.now() + 30000, value: bridge.ensureSnapshot(id, false)};
  snapshotChecks.set(id, entry);
  entry.value.catch(() => {if (snapshotChecks.get(id) === entry) snapshotChecks.delete(id);});
  return entry.value;
}
export const addons = {
  async tvSources(id: string) {const bridge = native(); if (!bridge.tvSources) throw new Error('TV_NATIVE_REQUIRED'); return z.array(IPTVSourceSchema).max(20).parse(JSON.parse(await bridge.tvSources(id)));},
  async saveTVSource(id: string, value: unknown) {const bridge = native(); if (!bridge.saveTVSource) throw new Error('TV_NATIVE_REQUIRED'); await bridge.saveTVSource(id, JSON.stringify(IPTVSourceSchema.parse(value))); changed();},
  async removeTVSource(id: string, sourceId: string) {const bridge = native(); if (!bridge.removeTVSource) throw new Error('TV_NATIVE_REQUIRED'); await bridge.removeTVSource(id, sourceId); changed();},
  async tvCountries(id: string, signal?: AbortSignal, sourceId?: string) {
    return z.array(TVCountrySchema).max(300).parse(JSON.parse(await invoke(id, 'tvCountries', JSON.stringify(sourceId ? {sourceId} : {}), signal)));
  },
  async tvChannels(id: string, query: unknown, signal?: AbortSignal) {
    return TVChannelPageSchema.parse(JSON.parse(await invoke(id, 'tvChannels', JSON.stringify(TVChannelQuerySchema.parse(query)), signal)));
  },
  async tvGuide(id: string, ids: string[], signal?: AbortSignal, sourceId?: string) {
    return TVGuideSchema.parse(JSON.parse(await invoke(id, 'tvGuide', JSON.stringify(TVGuideQuerySchema.parse({ids, ...(sourceId ? {sourceId} : {})})), signal)));
  },
  async lastTV() {
    const raw = await native().lastTV?.();
    return raw ? z.object({providerId: z.string().max(150), channel: TVChannelSchema}).strict().parse(JSON.parse(raw)) : undefined;
  },
  async playTV(providerId: string, channel: TVChannel, channels: TVChannel[]) {
    const bridge = native(); if (!bridge.playTV) throw new Error('TV_NATIVE_REQUIRED');
    return bridge.playTV(JSON.stringify({providerId, channel: TVChannelSchema.parse(channel), channels: z.array(TVChannelSchema).max(40).parse(channels.slice(0, 40))}));
  },
  subscribe(listener: (reason?: 'catalogue') => void) {listeners.add(listener); return () => {listeners.delete(listener);};},
  cancel() {
    const module = NativeModules.SkyPlayAddons as Bridge | undefined;
    module?.cancel?.();
  },
  async list() {
    const bridge = native();
    if (installedCache?.bridge === bridge && installedCache.revision === revision) return installedCache.value;
    const value = bridge.list().then(raw => z
      .array(AddonManifestSchema)
      .max(200)
      .parse(JSON.parse(raw)));
    const entry = {bridge, revision, value}; installedCache = entry;
    value.catch(() => {if (installedCache === entry) installedCache = undefined;});
    return value;
  },
  async resource(id: string, name: string) {
    if (!/^resources\/[a-zA-Z0-9_-]+\.png$/.test(name)) throw new Error('ADDON_RESOURCE_INVALID');
    return native().resource?.(id, name);
  },
  async settings(id: string) {
    const raw = await native().settings?.(id);
    return raw ? z.record(z.string(), z.union([z.string().max(80), z.boolean()])).parse(JSON.parse(raw)) : {};
  },
  async saveSettings(id: string, value: Record<string, string | boolean>) {
    const bridge = native(); if (!bridge.saveSettings) throw new Error('METADATA_NATIVE_REQUIRED');
    const raw = await bridge.saveSettings(id, JSON.stringify(value)); changed();
    return z.record(z.string(), z.union([z.string().max(80), z.boolean()])).parse(JSON.parse(raw));
  },
  async systemMessages() {const raw = await native().statusMessages?.(); return raw ? z.array(SystemMessageEventSchema).max(16).parse(JSON.parse(raw)) : [];},
  async snapshotStatus(id: string) {const raw = await native().snapshotStatus?.(id); if (!raw) throw new Error('METADATA_NATIVE_REQUIRED'); return SnapshotStatusSchema.parse(JSON.parse(raw));},
  async refreshSnapshot(id: string) {const bridge = native(); if (!bridge.ensureSnapshot) throw new Error('METADATA_NATIVE_REQUIRED'); snapshotChecks.delete(id); await bridge.ensureSnapshot(id, true);},
  async importZip() {
    const raw = await native().pickPackage();
    const result = raw ? AddonManifestSchema.parse(JSON.parse(raw)) : null;
    if (result) changed();
    return result;
  },
  async download(url: string, hash: string, id: string, version: string) {
    const result = AddonManifestSchema.parse(
      JSON.parse(
        await native().installDownload(
          HttpsUrlSchema.parse(url),
          hash,
          id,
          version,
        ),
      ),
    );
    changed(); return result;
  },
  async enable(id: string, enabled: boolean) {await native().setEnabled(id, enabled); changed();},
  async remove(id: string) {await native().remove(id); changed();},
  async details(id: string, mediaId: string) {
    const result = RemoteMediaSchema.parse(JSON.parse(await invoke(id, 'details', JSON.stringify({mediaId}))));
    if (result.id !== mediaId) throw new Error('ADDON_MEDIA_MISMATCH');
    return result;
  },
  async filters(id: string) {
    const source = (await addons.list()).find(item => item.id === id);
    if (source?.catalogueSnapshot) {const bridge = native(); if (!bridge.localFilters || !bridge.ensureSnapshot) throw new Error('METADATA_NATIVE_REQUIRED'); await ensureLocalSnapshot(id); return CatalogFiltersSchema.parse(JSON.parse(await bridge.localFilters(id)));}
    return CatalogFiltersSchema.parse(JSON.parse(await invoke(id, 'filters', '{}')));
  },
  async catalog(id: string, cursor?: string, query?: CatalogQuery, signal?: AbortSignal) {
    const source = (await addons.list()).find(item => item.id === id);
    if (source?.catalogueSnapshot) {
      if (signal?.aborted) throw new Error('ADDON_CANCELLED');
      const bridge = native(); if (!bridge.localCatalog || !bridge.ensureSnapshot) throw new Error('METADATA_NATIVE_REQUIRED');
      await ensureLocalSnapshot(id);
      const page = RemoteCatalogPageSchema.parse(JSON.parse(await bridge.localCatalog(id, cursor ?? null, JSON.stringify(CatalogQuerySchema.parse(query ?? {})))));
      if (signal?.aborted) throw new Error('ADDON_CANCELLED');
      return page;
    }
    return RemoteCatalogPageSchema.parse(
      JSON.parse(
        await invoke(id, 'catalog', JSON.stringify({ cursor, ...(query ? {query: CatalogQuerySchema.parse(query)} : {}) }), signal),
      ),
    );
  },
  async search(id: string, query: string, cursor?: string, signal?: AbortSignal) {
    const source = (await addons.list()).find(item => item.id === id);
    if (source?.catalogueSnapshot) return addons.catalog(id, cursor, {search: query, sort: 'titre'}, signal);
    return RemoteCatalogPageSchema.parse(
      JSON.parse(
        await invoke(id, 'search', JSON.stringify({ query, cursor }), signal),
      ),
    );
  },
  async episodes(id: string, mediaId: string, cursor?: string, selection?: EpisodeSelection, signal?: AbortSignal) {
    return RemoteEpisodePageSchema.parse(
      JSON.parse(
        await invoke(
          id,
          'episodes',
          JSON.stringify({ mediaId, cursor, selection: selection ? EpisodeSelectionSchema.parse(selection) : undefined }),
          signal,
        ),
      ),
    );
  },
  async sources(id: string, mediaId: string, episodeId?: string, signal?: AbortSignal) {
    return RemoteSourcesSchema.parse(
      JSON.parse(
        await invoke(
          id,
          'sources',
          JSON.stringify({ mediaId, episodeId }),
          signal,
        ),
      ),
    );
  },
  async metadata(id: string, input: MetadataIdentity, signal: AbortSignal) {
    const value: unknown = JSON.parse(await invoke(id, 'metadata', JSON.stringify(MetadataIdentitySchema.parse(input)), signal));
    const result = MetadataRecordSchema.nullable().parse(value);
    if (result && result.provider !== id) throw new Error('METADATA_PROVIDER_MISMATCH');
    return result;
  },
  async metadataGenres(id: string, signal: AbortSignal) {
    return z.array(z.string().min(1).max(50)).max(100).parse(JSON.parse(await invoke(id, 'metadataGenres', '{}', signal)));
  },
  async play(source: unknown, title?: string) {
    return native().play(
      JSON.stringify({...RemotePlaybackSourceSchema.parse(source), ...(title ? {title: title.slice(0, 200)} : {})}),
    );
  },
};
