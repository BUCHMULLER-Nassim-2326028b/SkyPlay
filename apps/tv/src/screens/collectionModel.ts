import type { CatalogItem } from '@skyplay/plugin-sdk';
export type CollectionType = 'movies' | 'series';
export function collectionItems(
  items: readonly CatalogItem[],
  type: CollectionType,
  genre?: string,
) {
  const eligible = items.filter(
    item => item.type === (type === 'movies' ? 'movie' : 'series') || !!item.mediaTypes?.includes(type === 'movies' ? 'movie' : 'series'),
  );
  return genre
    ? eligible.filter(item => item.genres.includes(genre))
    : eligible.sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || a.key.localeCompare(b.key));
}
export function genreCollections(
  items: readonly CatalogItem[],
  type: CollectionType,
) {
  const eligible = items.filter(
    item => item.type === (type === 'movies' ? 'movie' : 'series'),
  );
  return [...new Set(eligible.flatMap(item => item.genres))]
    .sort((a, b) => a.localeCompare(b, 'fr'))
    .map(genre => ({
      genre,
      count: eligible.filter(item => item.genres.includes(genre)).length,
      cover: eligible.find(item => item.genres.includes(genre))!,
    }));
}
