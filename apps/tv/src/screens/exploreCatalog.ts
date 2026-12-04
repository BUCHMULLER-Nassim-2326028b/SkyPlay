import type { CatalogItem } from '@skyplay/plugin-sdk';
import type { HubPosition, MediaFilter } from '../navigation/rail';
import { fr } from '../configuration/strings';

export const normalizeSearch = (value: string) =>
  value
    .toLocaleLowerCase('fr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export function exploreCatalog(
  items: readonly CatalogItem[],
  filters: Pick<HubPosition, 'query' | 'genre' | 'mediaType'>,
) {
  const query = normalizeSearch(filters.query.trim());
  return items.filter(
    item =>
      (filters.mediaType !== 'movies' || item.type === 'movie' || !!item.mediaTypes?.includes('movie')) &&
      (filters.mediaType !== 'series' || item.type === 'series' || !!item.mediaTypes?.includes('series')) &&
      (filters.genre === fr.all || item.genres.includes(filters.genre)) &&
      normalizeSearch(`${item.title} ${item.genres.join(' ')}`).includes(query),
  );
}

export function searchCatalog(
  items: readonly CatalogItem[],
  query: string,
  mediaType: MediaFilter,
) {
  return exploreCatalog(items, { query, mediaType, genre: fr.all }).sort(compareCatalogTitles);
}
const collator = new Intl.Collator('fr', {sensitivity: 'base', numeric: true});
export const compareCatalogTitles = (a: CatalogItem, b: CatalogItem) => collator.compare(a.title, b.title) || collator.compare(a.key, b.key);
/** Match the local SQLite title order so later pages cannot jump before earlier ones. */
export const compareCatalogOrder = (a: CatalogItem, b: CatalogItem) => {
  const left = normalizeSearch(a.title); const right = normalizeSearch(b.title);
  return left < right ? -1 : left > right ? 1 : a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
};
