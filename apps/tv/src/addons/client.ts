import { NativeModules } from 'react-native';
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
} from '@skyplay/plugin-sdk';
import type {CatalogQuery, EpisodeSelection} from '@skyplay/plugin-sdk';

export { AddonManifestSchema, RepositorySchema } from '@skyplay/plugin-sdk';
export type { InstalledAddon } from '@skyplay/plugin-sdk';
type Bridge = {
  list(): Promise<string>;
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
  cancel?(): void;
};
function native(): Bridge {
  const module = NativeModules.SkyPlayAddons as Bridge | undefined;
  if (!module) throw new Error('ADDON_NATIVE_UNAVAILABLE');
  return module;
}
const listeners = new Set<() => void>();
let revision = 0;
let sequence = 0;
let installedCache: {bridge: Bridge; revision: number; value: Promise<z.infer<typeof AddonManifestSchema>[]>} | undefined;
const changed = () => {revision++; installedCache = undefined; responses.clear(); listeners.forEach(listener => listener());};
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
  if (method === 'sources') return executeRequest(id, method, args, signal);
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
export const addons = {
  subscribe(listener: () => void) {listeners.add(listener); return () => {listeners.delete(listener);};},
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
    return CatalogFiltersSchema.parse(JSON.parse(await invoke(id, 'filters', '{}')));
  },
  async catalog(id: string, cursor?: string, query?: CatalogQuery) {
    return RemoteCatalogPageSchema.parse(
      JSON.parse(
        await invoke(id, 'catalog', JSON.stringify({ cursor, ...(query ? {query: CatalogQuerySchema.parse(query)} : {}) })),
      ),
    );
  },
  async search(id: string, query: string, cursor?: string) {
    return RemoteCatalogPageSchema.parse(
      JSON.parse(
        await invoke(id, 'search', JSON.stringify({ query, cursor })),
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
  async play(source: unknown, title?: string) {
    return native().play(
      JSON.stringify({...RemotePlaybackSourceSchema.parse(source), ...(title ? {title: title.slice(0, 200)} : {})}),
    );
  },
};
