import type {CatalogItem} from '@skyplay/plugin-sdk';
import {MockPlugin} from '@skyplay/mock-plugin';
import {
  exploreCatalog,
  searchCatalog,
} from '../apps/tv/src/screens/exploreCatalog';
import {fr} from '../apps/tv/src/configuration/strings';
import {searchSuggestions} from '../apps/tv/src/screens/searchSuggestions';
import {
  collectionItems,
  genreCollections,
} from '../apps/tv/src/screens/collectionModel';

test('Explorer intersects type, genre and accent-insensitive search without mutating provider data', async () => {
  const plugin = new MockPlugin({latencyMs: 0});
  await plugin.initialize();
  const raw = await plugin.getCatalog({
    signal: new AbortController().signal,
    locale: 'fr',
  });
  const items: CatalogItem[] = raw.map((item) => ({
    ...item,
    key: item.id,
    pluginId: plugin.manifest.id,
    instanceId: 'demo',
  }));
  const original = JSON.stringify(items);
  expect(searchCatalog(items, '', 'all').map((item) => item.title)).toEqual([
    'La dune silencieuse',
    'Le voyage lunaire',
    'Les heures bleues',
    'Néon District',
    'Orbital',
    'Sous la canopée',
  ]);
  expect(
    searchCatalog(items, '', 'movies').every((item) => item.type === 'movie'),
  ).toBe(true);
  expect(
    searchCatalog(items, 'animation', 'series').map((item) => item.id),
  ).toEqual(['neon-district']);
  expect(
    exploreCatalog(items, {query: '', genre: fr.all, mediaType: 'all'}),
  ).toHaveLength(6);
  expect(
    exploreCatalog(items, {
      query: '',
      genre: 'Animation',
      mediaType: 'movies',
    }).map((item) => item.id),
  ).toEqual(['voyage-lunaire']);
  expect(
    exploreCatalog(items, {
      query: 'NEON',
      genre: 'Anime',
      mediaType: 'series',
    }).map((item) => item.id),
  ).toEqual(['neon-district']);
  expect(
    exploreCatalog(items, {query: 'NEON', genre: 'Anime', mediaType: 'movies'}),
  ).toEqual([]);
  expect(
    exploreCatalog(items, {query: '  canopee  ', genre: fr.all}).map(
      (item) => item.id,
    ),
  ).toEqual(['sous-la-canopee']);
  expect(JSON.stringify(items)).toBe(original);
  const movies = collectionItems(items, 'movies');
  expect(movies.every((item) => item.type === 'movie')).toBe(true);
  expect(movies.map((item) => item.year)).toEqual(
    movies.map((item) => item.year).sort((a, b) => (b ?? 0) - (a ?? 0)),
  );
  expect(
    collectionItems(items, 'series', 'Anime').map((item) => item.id),
  ).toEqual(['neon-district']);
  expect(
    collectionItems(items, 'movies', 'Anime').map((item) => item.id),
  ).toEqual(['voyage-lunaire']);
  expect(collectionItems(items, 'movies', 'Genre absent')).toEqual([]);
  const genres = genreCollections(items, 'movies');
  expect(new Set(genres.map((value) => value.genre)).size).toBe(genres.length);
  expect(genres.find((value) => value.genre === 'Famille')).toBeDefined();
  expect(genres.find((value) => value.genre === 'Anime')?.count).toBe(1);
  expect(
    genres.every(
      (value) =>
        value.cover.type === 'movie' &&
        value.cover.genres.includes(value.genre),
    ),
  ).toBe(true);
  expect(genreCollections([], 'series')).toEqual([]);
  expect(searchSuggestions(items, '  canopee ')).toEqual(['Sous la canopée']);
  expect(searchSuggestions(items, 'introuvable')).toEqual([]);
  const suggestions = searchSuggestions(items, '');
  expect(suggestions.length).toBeLessThanOrEqual(3);
  expect(new Set(suggestions).size).toBe(suggestions.length);
  expect(
    suggestions.every((value) =>
      items.some((item) => item.genres.includes(value)),
    ),
  ).toBe(true);
  expect(JSON.stringify(items)).toBe(original);
  await plugin.dispose();
});
