import {MetadataManager, mergeMetadata} from '@skyplay/plugin-manager';
import {MetadataSettingsSchema} from '@skyplay/plugin-sdk';
import type {MetadataCache, MetadataRecord, CatalogItem, AddonHost} from '@skyplay/plugin-sdk';
import {addonMedia} from '../apps/tv/src/addons/catalog';
import {createTmdbAddon} from '../plugins/development/tmdb/src/entrypoint';

const record: MetadataRecord = {provider: 'org.skyplay.tmdb', id: '42', type: 'series', title: 'Titre français', year: 2020, description: 'Résumé externe', genres: ['Animation'], posterUrl: 'https://image.tmdb.org/t/p/w500/test.jpg'};
const source = (): CatalogItem => addonMedia('org.example.video', {id: 'series', type: 'series', title: 'Source', description: 'Résumé source', genres: ['Anime'], posterUrl: 'https://example.org/source.jpg'});
function cache(): MetadataCache & {values: Map<string, {value: unknown; expires: number}>} {
  const values = new Map<string, {value: unknown; expires: number}>();
  return {values, async get(key) {const entry = values.get(key); return entry && entry.expires > Date.now() ? entry.value : undefined;}, async put(key, value, expires) {values.set(key, {value, expires});}};
}
test('enrichment preserves playback identity and opt-out restores the original record', () => {
  const item = source();
  const settings = MetadataSettingsSchema.parse({enabled: true, configured: true, mode: 'prefer', titles: true});
  const enriched = mergeMetadata(item, record, settings);
  expect(enriched).toMatchObject({key: item.key, id: item.id, addonId: item.addonId, type: item.type, sources: item.sources, title: record.title, description: record.description, genres: record.genres});
  expect(mergeMetadata(item, record, {...settings, enabled: false})).toBe(item);
  expect(mergeMetadata(item, record, {...settings, services: {[item.addonId!]: 'source'}})).toBe(item);
  expect(mergeMetadata(item, record, {...settings, titles: false, artwork: false})).toMatchObject({title: item.title, artwork: item.artwork});
});
test('fill retains source text and images, adds genres and fills missing values', () => {
  const item = source();
  const result = mergeMetadata(item, record, MetadataSettingsSchema.parse({enabled: true, configured: true}));
  expect(result).toMatchObject({title: item.title, artwork: item.artwork, description: item.description, year: 2020, genres: ['Animation']});
});
test('persistent cache reuses matches across manager instances and expires them', async () => {
  const storage = cache();
  const match = jest.fn(async () => record);
  const provider = {id: record.provider, match, genres: async () => []};
  const signal = new AbortController().signal;
  await new MetadataManager(provider, storage).resolve(source(), signal);
  await new MetadataManager(provider, storage).resolve(source(), signal);
  expect(match).toHaveBeenCalledTimes(1);
  for (const value of storage.values.values()) value.expires = 0;
  await new MetadataManager(provider, storage).resolve(source(), signal);
  expect(match).toHaveBeenCalledTimes(2);
});
test('negative matches are cached, provider failures are retried and cancelled results never persist', async () => {
  const storage = cache();
  const match = jest.fn<Promise<MetadataRecord | null>, []>().mockResolvedValue(null);
  const manager = new MetadataManager({id: record.provider, match, genres: async () => []}, storage);
  const controller = new AbortController();
  await manager.resolve(source(), controller.signal); await manager.resolve(source(), controller.signal);
  expect(match).toHaveBeenCalledTimes(1);
  storage.values.clear();
  const retryManager = new MetadataManager({id: record.provider, match, genres: async () => []}, storage);
  match.mockRejectedValueOnce(new Error('offline')).mockImplementationOnce(async () => {controller.abort(); return record;});
  await expect(retryManager.resolve(source(), controller.signal)).rejects.toThrow('offline');
  await expect(retryManager.resolve(source(), controller.signal)).rejects.toThrow('CANCELLED');
  expect(storage.values.size).toBe(0);
});
test('metadata queue limits concurrency and a different metadata extension uses the same engine', async () => {
  let running = 0; let peak = 0;
  const manager = new MetadataManager({id: 'org.example.metadata', genres: async () => [], match: async () => {
    peak = Math.max(peak, ++running); await Promise.resolve(); running--; return {...record, provider: 'org.example.metadata'};
  }}, cache());
  await Promise.all([manager.resolve(source(), new AbortController().signal), manager.resolve({...source(), id: 'second'}, new AbortController().signal)]);
  expect(peak).toBe(1);
});

function tmdb(results: unknown[]) {
  const get = jest.fn((url: string) => JSON.stringify(url.includes('/search/') ? {results} : url.includes('/genre/') ? {genres: [{id: 1, name: 'Animation'}]} : {id: 42, name: 'Frieren', original_name: '葬送のフリーレン', first_air_date: '2023-09-29', overview: 'Voyage', poster_path: '/poster.jpg', genres: [{id: 1, name: 'Animation'}]}));
  const host = {http: {get}} as Pick<AddonHost, 'http'>;
  return {get, addon: createTmdbAddon({...host, url: () => {throw new Error('unused');}})};
}
const identity = {id: 'frieren', title: 'Frieren', type: 'series' as const, year: 2023};
test('installed TMDB entrypoint matches type/year and returns metadata without playback data', () => {
  const {addon, get} = tmdb([{id: 42, media_type: 'tv', name: 'Frieren', first_air_date: '2023-09-29'}]);
  expect(addon.metadata(identity)).toMatchObject({provider: 'org.skyplay.tmdb', id: '42', type: 'series', genres: ['Animation'], posterUrl: 'https://image.tmdb.org/t/p/w500/poster.jpg'});
  expect(get).toHaveBeenCalledTimes(2);
  expect(addon.metadataGenres()).toEqual(['Animation']);
});
test.each([
  [{id: 42, media_type: 'movie', title: 'Frieren', release_date: '2023-01-01'}],
  [{id: 42, media_type: 'tv', name: 'Frieren', first_air_date: '2010-01-01'}],
  [{id: 42, media_type: 'tv', name: 'Frieren'}, {id: 43, media_type: 'tv', name: 'Frieren'}],
].map(results => [results] as const))('ambiguous, wrong-year and wrong-type TMDB results retain source data (%j)', results => {
  const {addon, get} = tmdb(results);
  expect(addon.metadata(identity)).toBeNull();
  expect(get).toHaveBeenCalledTimes(1);
});


test('small title errors match conservatively without changing sequel numbers', () => {
  const {titleSimilarity} = jest.requireActual('../plugins/development/tmdb/src/entrypoint');
  expect(titleSimilarity('Kpop Demon Hunter', 'KPop Demon Hunters')).toBeGreaterThan(0.9);
  expect(titleSimilarity('Freiren', 'Frieren')).toBeLessThan(0.9);
  expect(titleSimilarity('Avatar 2', 'Avatar 3')).toBe(0);
  expect(titleSimilarity('Dark', 'Dare')).toBe(0);
  const {addon} = tmdb([{id: 42, media_type: 'movie', title: 'KPop Demon Hunters', release_date: '2025-06-20'}]);
  expect(addon.metadata({id: 'kpop', title: 'Kpop Demon Hunter', type: 'movie', year: 2025})?.id).toBe('42');
});
test('two similarly close titles remain unmatched', () => {
  const {addon} = tmdb([{id: 42, media_type: 'movie', title: 'Kpop Demon Hunters'}, {id: 43, media_type: 'movie', title: 'Kpop Demon Hunted'}]);
  expect(addon.metadata({id: 'kpop', title: 'Kpop Demon Hunter', type: 'movie'})).toBeNull();
});


test('TMDB reads language and artwork preferences through the public host settings API', () => {
  const get = jest.fn((url: string) => JSON.stringify(url.includes('/genre/') ? {genres: []} : {results: []}));
  const addon = createTmdbAddon({http: {get}, settings: {get: id => id === 'language' ? 'en-US' : 'w342'}, url: () => {throw new Error('unused');}});
  expect(addon.metadataGenres()).toEqual([]);
  expect(get.mock.calls.every(([url]) => url.includes('language=en-US'))).toBe(true);
});


test('one canonical match is reused across menus with conflicting source types and years', async () => {
  const match = jest.fn(async () => ({...record, type: 'movie' as const}));
  const manager = new MetadataManager({id: record.provider, match, genres: async () => []}, cache());
  const item = source();
  const signal = new AbortController().signal;
  const first = await manager.resolve(item, signal);
  const second = await manager.resolve({...item, type: 'movie', year: 2022}, signal);
  expect(match).toHaveBeenCalledTimes(1);
  expect(second).toEqual(first);
  const settings = MetadataSettingsSchema.parse({enabled: true, configured: true, mode: 'prefer'});
  const enriched = mergeMetadata(item, first, settings);
  expect(enriched.type).toBe('movie');
  expect(mergeMetadata(enriched, second, settings).artwork).toEqual(enriched.artwork);
});
test('an exact distinctive title can correct a source series/movie classification', () => {
  const {addon} = tmdb([{id: 42, media_type: 'movie', title: 'Unicorn Wars', release_date: '2022-10-21'}]);
  expect(addon.metadata({id: 'unicorn-wars', title: 'Unicorn Wars', type: 'series'})?.type).toBe('movie');
});
