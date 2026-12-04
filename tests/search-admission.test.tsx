import {useAddonSearch} from '../apps/tv/src/addons/useAddonSearch';
import {usePagedCatalog} from '../apps/tv/src/addons/usePagedCatalog';
jest.mock('../apps/tv/src/addons/usePagedCatalog', () => ({usePagedCatalog: jest.fn(() => ({items: []}))}));
import React from 'react';
import Renderer, {act} from 'react-test-renderer';
import {Image} from 'react-native';
import {Artwork} from '../apps/tv/src/components/Artwork';
import {CatalogSession} from '../apps/tv/src/addons/pagination';

test('poster fallbacks are attempted sequentially only after failure', async () => {
  let tree: Renderer.ReactTestRenderer;
  const first = 'https://example.org/tmdb-failure.jpg';
  const second = 'https://example.org/source-fallback.jpg';
  await act(async () => {tree = Renderer.create(<Artwork kind={{uri: first, fallbackUris: [second]}} />);});
  expect(tree!.root.findAllByType(Image).map(node => node.props.source.uri)).toEqual([first]);
  await act(async () => {tree!.root.findByType(Image).props.onError();});
  expect(tree!.root.findAllByType(Image).map(node => node.props.source.uri)).toEqual([second]);
  await act(async () => {tree!.unmount();});
});

test('leaving a catalogue session aborts its obsolete network work', async () => {
  let signal: AbortSignal | undefined;
  const session = new CatalogSession([{id: 'org.example.video'}], {search: 'old'}, async (_source, _cursor, _query, _current, abort) => {
    signal = abort;
    return new Promise((_resolve, reject) => abort!.addEventListener('abort', () => reject(new Error('cancelled')), {once: true}));
  });
  const unsubscribe = session.subscribe(() => {});
  const operation = session.loadMore();
  expect(signal?.aborted).toBe(false);
  unsubscribe();
  expect(signal?.aborted).toBe(true);
  await operation;
});


test('typing suspends old search subscriptions until the latest text settles', async () => {
  jest.useFakeTimers();
  let tree: Renderer.ReactTestRenderer;
  function Probe({text}: {text: string}) {useAddonSearch(text, true); return null;}
  try {
    await act(async () => {tree = Renderer.create(<Probe text="" />);});
    for (const text of ['f', 'fr', 'fri']) await act(async () => {tree!.update(<Probe text={text} />);});
    expect(jest.mocked(usePagedCatalog).mock.calls.at(-1)?.[1]).toBe(false);
    await act(async () => {jest.advanceTimersByTime(299);});
    expect(jest.mocked(usePagedCatalog).mock.calls.at(-1)?.[1]).toBe(false);
    await act(async () => {jest.advanceTimersByTime(1);});
    expect(jest.mocked(usePagedCatalog).mock.calls.at(-1)?.slice(0, 2)).toEqual([{search: 'fri', sort: 'titre', mediaType: undefined}, true]);
    await act(async () => {tree!.unmount();});
  } finally {jest.useRealTimers();}
});
