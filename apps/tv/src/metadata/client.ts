import {NativeModules} from 'react-native';
import {MetadataSettingsSchema, MetadataGenresSchema} from '@skyplay/plugin-sdk';
import type {MetadataSettings, MetadataCache} from '@skyplay/plugin-sdk';
import {MetadataManager} from '@skyplay/plugin-manager';
import {addons} from '../addons/client';

type Bridge = {
  settings(): Promise<string>;
  saveSettings(settings: string): Promise<string>;
  setCredential?(id: string, value: string): Promise<string>;
  forgetToken(id: string): Promise<string>;
  cacheGet(key: string): Promise<string | null>;
  cachePut(key: string, value: string, expires: number): Promise<void>;
  clearCache(): Promise<void>;
};
const native = () => NativeModules.SkyPlayMetadata as Bridge | undefined;
const listeners = new Set<() => void>();
let state = MetadataSettingsSchema.parse({});
let initialized = false;
export let metadataRevision = 0;
export const metadataSettings = {
  getSnapshot: () => state,
  subscribe(listener: () => void) {listeners.add(listener); return () => {listeners.delete(listener);};},
  async initialize() {
    if (initialized || !native()) return;
    initialized = true;
    try {publish(await native()!.settings());} catch {initialized = false;}
  },
  async save(change: Partial<MetadataSettings>) {
    const bridge = native(); if (!bridge) throw new Error('METADATA_NATIVE_REQUIRED');
    publish(await bridge.saveSettings(JSON.stringify(MetadataSettingsSchema.parse({...state, ...change}))));
  },
  async configure(value: string) {return metadataSettings.configureFor(state.providerId, value);},
  async configureFor(id: string, value: string) {
    const bridge = native();
    if (!bridge?.setCredential) throw new Error('METADATA_NATIVE_REQUIRED');
    if (!/^[A-Za-z0-9._~-]{16,2048}$/.test(value)) throw new Error('METADATA_CREDENTIAL_INVALID');
    publish(await bridge.setCredential(id, value));
  },
  async forget() {return metadataSettings.forgetFor(state.providerId);},
  async forgetFor(id: string) {const raw = await native()?.forgetToken(id); if (raw) publish(raw);},
  async clear() {await native()?.clearCache(); managers.clear(); metadataRevision++; state = {...state}; listeners.forEach(listener => listener());},
  available: () => !!native(),
};
function publish(raw: string) {
  state = MetadataSettingsSchema.parse(JSON.parse(raw));
  listeners.forEach(listener => listener());
}
export async function metadataGenres(signal: AbortSignal, refresh = false) {
  const provider = (await addons.list()).find(addon => addon.id === state.providerId && addon.enabled && addon.category === 'metadata');
  if (!provider || signal.aborted) throw new Error('METADATA_DISABLED');
  const key = `genres:${provider.id}:${provider.version}:${provider.configurationRevision ?? "default"}`;
  const cached = MetadataGenresSchema.safeParse(refresh ? undefined : await metadataCache.get(key));
  if (signal.aborted) throw new Error('METADATA_CANCELLED');
  if (cached.success) return cached.data;
  const value = await addons.metadataGenres(provider.id, signal);
  if (signal.aborted) throw new Error('METADATA_CANCELLED');
  if (!refresh) await metadataCache.put(key, value, Date.now() + 7 * 86400000);
  return value;
}
const managers = new Map<string, MetadataManager>();
async function managerFor(signal: AbortSignal) {
    const provider = (await addons.list()).find(addon => addon.id === state.providerId && addon.enabled && addon.category === 'metadata');
    if (!provider || signal.aborted) throw new Error('METADATA_DISABLED');
    const key = `identity-v2:${provider.id}:${provider.version}:${provider.configurationRevision ?? "default"}`;
    let manager = managers.get(key);
    if (!manager) {
      manager = new MetadataManager({
        id: provider.id,
        match: (input, abort) => addons.metadata(provider.id, {id: input.id, title: input.title, type: input.type, year: input.year}, abort),
        genres: abort => addons.metadataGenres(provider.id, abort),
      }, {
        get: cacheKey => metadataCache.get(`${key}:${cacheKey}`),
        put: (cacheKey, value, expires) => metadataCache.put(`${key}:${cacheKey}`, value, expires),
      });
      managers.set(key, manager);
    }
    return manager;
}
export const metadataManager = {
  async resolve(item: import('@skyplay/plugin-sdk').CatalogItem, signal: AbortSignal) {return (await managerFor(signal)).resolve(item, signal);},
  async readCached(item: import('@skyplay/plugin-sdk').CatalogItem, signal: AbortSignal) {return (await managerFor(signal)).readCached(item, signal);},
};
const metadataCache: MetadataCache = {
  async get(key) {
    const raw = await native()?.cacheGet(key);
    return raw === null || raw === undefined ? undefined : JSON.parse(raw) as unknown;
  },
  async put(key, value, expires) {await native()?.cachePut(key, JSON.stringify(value), expires);},
};

addons.subscribe(() => {
  managers.clear(); metadataRevision++;
  const bridge = native();
  if (bridge) bridge.settings().then(publish).catch(() => {});
});
