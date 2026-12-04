import React from 'react';
import Renderer, {act} from 'react-test-renderer';
import {MetadataSettingsSchema} from '@skyplay/plugin-sdk';
import {addonMedia} from '../apps/tv/src/addons/catalog';
import {useMetadataItems} from '../apps/tv/src/metadata/hooks';
import {metadataManager, metadataSettings} from '../apps/tv/src/metadata/client';

jest.mock('../apps/tv/src/metadata/client', () => {
  const {MetadataSettingsSchema: schema} = jest.requireActual('@skyplay/plugin-sdk');
  const settings = schema.parse({enabled: true, configured: true, providerId: 'org.example.metadata', mode: 'prefer'});
  return {metadataRevision: 0, metadataSettings: {getSnapshot: () => settings, subscribe: () => () => {}, initialize: jest.fn()}, metadataManager: {readCached: jest.fn(), resolve: jest.fn()}};
});

beforeEach(() => {
  jest.mocked(metadataManager.readCached).mockReset();
  jest.mocked(metadataManager.resolve).mockReset();
});

test('scrolling admits visible metadata first, keeps distant cards stable and does not restart work on append', async () => {
  const items = Array.from({length: 700}, (_, index) => addonMedia('org.example.window', {id: `window-${index}`, title: `Title ${index}`, type: 'series', genres: []}));
  jest.mocked(metadataManager.readCached).mockReset().mockResolvedValue(undefined);
  jest.mocked(metadataManager.resolve).mockReset();
  const pending = new Map<string, {signal: AbortSignal; release: (value: null) => void}>();
  jest.mocked(metadataManager.resolve).mockImplementation((item, signal) => ['window-0', 'window-80'].includes(item.id) ? new Promise(resolve => {pending.set(item.id, {signal, release: resolve});}) : Promise.resolve(null));
  let latest = items;
  function Probe({rows, start}: {rows: typeof items; start: number}) {latest = useMetadataItems(rows, true, {start, end: start + 4, lookahead: 0}); return null;}
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {tree = Renderer.create(<Probe rows={items} start={0} />);});
  const distant = latest[650];
  expect(metadataManager.readCached).toHaveBeenCalledTimes(4);
  const extended = [...items, addonMedia('org.example.window', {id: 'extra', title: 'Extra', type: 'series', genres: []})];
  await act(async () => {tree.update(<Probe rows={extended} start={0} />);});
  expect(pending.get('window-0')?.signal.aborted).toBe(false);
  expect(metadataManager.readCached).toHaveBeenCalledTimes(4);
  expect(latest[650]).toBe(distant);
  await act(async () => {tree.update(<Probe rows={extended} start={80} />);});
  expect(pending.get('window-0')?.signal.aborted).toBe(true);
  expect(jest.mocked(metadataManager.resolve).mock.calls.map(call => call[0].id)).toEqual(['window-0', 'window-80']);
  expect(metadataManager.readCached).toHaveBeenCalledTimes(12);
  await act(async () => {pending.get('window-0')!.release(null); pending.get('window-80')!.release(null);});
  expect(latest[650]).toBe(distant);
  await act(async () => {tree.unmount();});
});

test('only the final poster is admitted and remounts reuse the hydrated match immediately', async () => {
  const item = addonMedia('org.example.video', {id: 'poster-test', title: 'Source', type: 'series', genres: [], posterUrl: 'https://example.org/source.jpg'});
  const items = [item];
  const record = {provider: 'org.example.metadata', id: '42', type: 'series' as const, title: 'Source', genres: [], posterUrl: 'https://example.org/final.jpg'};
  let release: (value: typeof record) => void = () => {};
  jest.mocked(metadataManager.readCached).mockResolvedValue(undefined);
  jest.mocked(metadataManager.resolve).mockImplementation(() => new Promise(resolve => {release = resolve;}));
  const posters: unknown[] = [];
  function Probe() {const enriched = useMetadataItems(items); posters.push(enriched[0]!.artwork); return null;}
  let tree: Renderer.ReactTestRenderer;
  await act(async () => {tree = Renderer.create(<Probe />);});
  expect(posters.every(value => value === null)).toBe(true);
  await act(async () => {release(record);});
  expect(posters.at(-1)).toEqual({uri: record.posterUrl, fallbackUris: ['https://example.org/source.jpg']});
  expect(posters).not.toContainEqual(item.artwork);
  await act(async () => {tree!.unmount();});
  posters.length = 0;
  await act(async () => {tree = Renderer.create(<Probe />);});
  expect(posters[0]).toEqual({uri: record.posterUrl, fallbackUris: ['https://example.org/source.jpg']});
  expect(metadataManager.resolve).toHaveBeenCalledTimes(1);
  expect(MetadataSettingsSchema.parse(metadataSettings.getSnapshot()).mode).toBe('prefer');
  await act(async () => {tree!.unmount();});
});
