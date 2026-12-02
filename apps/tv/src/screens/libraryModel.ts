import type { CatalogItem } from '@skyplay/plugin-sdk';

export type LibraryFilter = 'all' | 'movies' | 'series';
export type LibraryPosition = { focusId?: string; scrollOffset: number };
export type LibraryState = {
  filter: LibraryFilter;
  positions: Record<LibraryFilter, LibraryPosition>;
};
export function createLibraryState(): LibraryState {
  return {
    filter: 'all',
    positions: {
      all: { scrollOffset: 0 },
      movies: { scrollOffset: 0 },
      series: { scrollOffset: 0 },
    },
  };
}
export function libraryItems(
  items: readonly CatalogItem[],
  filter: LibraryFilter,
) {
  return items.filter(
    item =>
      filter === 'all' ||
      item.type === (filter === 'movies' ? 'movie' : 'series'),
  );
}
export function libraryEntry(
  items: readonly CatalogItem[],
  state: LibraryState,
) {
  const results = libraryItems(items, state.filter);
  const remembered = state.positions[state.filter].focusId;
  return (
    results.find(item => item.key === remembered)?.key ??
    results[0]?.key ??
    (items.length ? 'library-reset' : 'library-browse')
  );
}
