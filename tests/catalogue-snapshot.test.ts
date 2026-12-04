import {execFileSync} from 'node:child_process';
import {DeviceEventEmitter, NativeModules} from 'react-native';
import {AddonManifestSchema, SnapshotPageSchema, SystemMessageSchema} from '@skyplay/plugin-sdk';
import {SystemMessageQueue} from '@skyplay/plugin-manager';
import {addons} from '../apps/tv/src/addons/client';
import {CatalogSession} from '../apps/tv/src/addons/pagination';

const manifest = {id: 'org.example.snapshot', name: 'Snapshot', version: '1.0.0', apiVersion: 1, license: 'MIT', domains: [], enabled: true, catalogQuery: true, settings: [{id: 'catalogue', title: 'Catalogue', fields: [{id: 'refresh', type: 'select', label: 'Refresh', default: '24', options: [{value: '24', label: 'Daily'}]}]}], catalogueSnapshot: {refreshSetting: 'refresh'}};
const item = {id: 'film', title: 'Film', type: 'movie' as const, genres: []};
const previous = NativeModules.SkyPlayAddons;
afterEach(() => {NativeModules.SkyPlayAddons = previous;});

test('empty local search can traverse the complete catalogue without network or repeated scheduling', async () => {
  const ensureSnapshot = jest.fn(async () => {});
  const invoke = jest.fn();
  const localCatalog = jest.fn(async (_id: string, cursor: string | null) => {
    const offset = Number(cursor ?? 0);
    const end = Math.min(offset + 48, 1708);
    return JSON.stringify({items: Array.from({length: end - offset}, (_, index) => ({...item, id: `title-${offset + index}`})), nextCursor: end < 1708 ? String(end) : null});
  });
  NativeModules.SkyPlayAddons = {list: async () => JSON.stringify([manifest]), ensureSnapshot, localCatalog, invoke};
  const session = new CatalogSession([{id: manifest.id, catalogueSnapshot: AddonManifestSchema.parse(manifest).catalogueSnapshot}], {sort: 'titre'}, (_source, cursor) => addons.catalog(manifest.id, cursor, {sort: 'titre'}));
  for (let page = 0; page < 40 && session.getSnapshot().hasMore; page++) await session.loadMore();
  expect(session.getSnapshot()).toMatchObject({hasMore: false, failed: []});
  expect(new Set(session.getSnapshot().items.map(value => value.key)).size).toBe(1708);
  expect(localCatalog).toHaveBeenCalledTimes(36);
  expect(ensureSnapshot).toHaveBeenCalledTimes(1);
  expect(invoke).not.toHaveBeenCalled();
});

test('snapshot search, filters and pagination use local storage; episode and source resolution stay live', async () => {
  const localCatalog = jest.fn(async () => JSON.stringify({items: [item], nextCursor: 'g:generation:48', generation: 'generation'}));
  const localFilters = jest.fn(async () => JSON.stringify({types: [], languages: [], genres: [], statuses: [], sorts: [], limits: {}}));
  const ensureSnapshot = jest.fn(async () => {});
  const invoke = jest.fn(async (_id: string, method: string) => JSON.stringify(method === 'sources' ? [] : {items: [], nextCursor: null}));
  NativeModules.SkyPlayAddons = {list: async () => JSON.stringify([manifest]), ensureSnapshot, localCatalog, localFilters, invoke};
  await addons.search(manifest.id, 'film');
  await addons.catalog(manifest.id, 'g:generation:48', {mediaType: 'movie'});
  await addons.filters(manifest.id);
  expect(invoke).not.toHaveBeenCalled();
  expect(localCatalog.mock.calls[0]).toEqual([manifest.id, null, JSON.stringify({search: 'film', sort: 'titre'})]);
  expect(localCatalog.mock.calls[1]).toEqual([manifest.id, 'g:generation:48', JSON.stringify({mediaType: 'movie'})]);
  expect(ensureSnapshot).toHaveBeenCalledWith(manifest.id, false);
  expect(ensureSnapshot).toHaveBeenCalledTimes(1);
  await addons.episodes(manifest.id, 'film');
  await addons.sources(manifest.id, 'film');
  expect(invoke.mock.calls.map(call => call[1])).toEqual(['episodes', 'sources']);
  await addons.refreshSnapshot(manifest.id);
  expect(ensureSnapshot).toHaveBeenLastCalledWith(manifest.id, true);
});

test('publication invalidates subscribers once and aborted local queries reject their late result', async () => {
  let release!: (value: string) => void;
  NativeModules.SkyPlayAddons = {list: async () => JSON.stringify([manifest]), ensureSnapshot: async () => {}, localCatalog: () => new Promise<string>(resolve => {release = resolve;})};
  const changed = jest.fn(); const unsubscribe = addons.subscribe(changed);
  const controller = new AbortController();
  const request = addons.catalog(manifest.id, undefined, {}, controller.signal);
  await new Promise<void>(resolve => setImmediate(resolve));
  controller.abort(); release(JSON.stringify({items: [item], nextCursor: null}));
  await expect(request).rejects.toThrow('ADDON_CANCELLED');
  DeviceEventEmitter.emit('skyplayCatalogueChanged', manifest.id);
  expect(changed).toHaveBeenCalledTimes(1); unsubscribe();
});

test('a building catalogue waits for publication without a fake next page or blocking other services', async () => {
  const fetch = jest.fn(async (source: {id: string}, cursor?: string) => source.id === 'building' ? {items: [], nextCursor: null, pending: true} : {items: [item], nextCursor: cursor ? null : '2'});
  const session = new CatalogSession([{id: 'building'}, {id: 'ready'}], {}, fetch);
  await session.loadMore();
  expect(session.getSnapshot()).toMatchObject({pending: true, hasMore: true, failed: []});
  expect(session.getSnapshot().items).toHaveLength(1);
  await session.loadMore();
  expect(fetch.mock.calls.filter(call => call[0].id === 'building')).toHaveLength(1);
  expect(session.getSnapshot().hasMore).toBe(false);
});

test('system messages coalesce, reject invalid inputs, expire and prioritize errors over progress', () => {
  const queue = new SystemMessageQueue();
  const base = {id: 'source:catalogue', addonId: 'source', time: 100, text: 'Preparing', level: 'progress'};
  queue.push(base); queue.push({...base, time: 200, text: '48 titles'});
  queue.push({...base, time: 150, text: 'Outdated'});
  expect(queue.current(200)?.text).toBe('48 titles');
  queue.push({...base, id: 'other:error', level: 'error', time: 200, text: 'Offline'});
  expect(queue.current(201)?.text).toBe('Offline');
  expect(queue.current(8201)?.text).toBe('48 titles');
  expect(queue.current(3600201)).toBeNull();
  expect(() => queue.push({...base, text: 'x'.repeat(401)})).toThrow();
  expect(SystemMessageSchema.safeParse({id: '../invalid', text: 'No'}).success).toBe(false);
});

test('snapshot declarations validate settings; staging pages cannot pretend to be pending', () => {
  expect(AddonManifestSchema.safeParse({...manifest, settings: []}).success).toBe(false);
  expect(AddonManifestSchema.safeParse({...manifest, catalogueSnapshot: {refreshSetting: 'refresh', contentSettings: ['secret']}}).success).toBe(false);
  expect(AddonManifestSchema.parse(manifest).catalogueSnapshot).toMatchObject({defaultHours: 24, sorts: ['ajout', 'titre']});
  expect(SnapshotPageSchema.safeParse({items: [item], nextCursor: null}).success).toBe(true);
  expect(SnapshotPageSchema.safeParse({items: [item], nextCursor: null, pending: true}).success).toBe(false);
  expect(SnapshotPageSchema.safeParse({items: [item, item], nextCursor: null}).success).toBe(false);
});

test('the production SQLite schema keeps staging isolated and rolls back an interrupted publication', () => {
  expect(execFileSync('python', ['tests/native/catalogue_store_check.py'], {encoding: 'utf8'})).toContain('SQLite catalogue checks passed');
});

test('publishing a refreshed catalogue keeps the displayed cards until replacement data arrives', async () => {
  let release!: () => void;
  const wait = new Promise<void>(resolve => {release = resolve;});
  const previousSession = new CatalogSession([{id: 'source'}], {}, async () => ({items: [item], nextCursor: null}));
  await previousSession.loadMore();
  const next = new CatalogSession([{id: 'source'}], {}, async () => {await wait; return {items: [{...item, title: 'Updated'}], nextCursor: null};}, previousSession.getSnapshot().items);
  const loading = next.loadMore();
  expect(next.getSnapshot().items[0]?.title).toBe('Film');
  release(); await loading;
  expect(next.getSnapshot().items[0]?.title).toBe('Updated');
});
