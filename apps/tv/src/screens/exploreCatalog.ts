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
  return exploreCatalog(items, { query, mediaType, genre: fr.all }).sort(
    (a, b) =>
      a.title.localeCompare(b.title, 'fr', {
        sensitivity: 'base',
        numeric: true,
      }) || a.key.localeCompare(b.key),
  );
}
