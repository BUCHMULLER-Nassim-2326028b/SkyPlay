import type { CatalogItem } from '@skyplay/plugin-sdk';
import { createTileGrid } from '@skyplay/metro-ui';

export type MediaCategory = 'movies' | 'series';
export const categoryGrid = createTileGrid(1104, 6, 2, 8);
export const categoryCells = {
  services: categoryGrid.place({ column: 0, row: 0 }),
  catalog: categoryGrid.place({ column: 0, row: 1 }),
  featured: categoryGrid.place({
    column: 1,
    row: 0,
    columnSpan: 3,
    rowSpan: 2,
  }),
  recommendation0: categoryGrid.place({ column: 4, row: 0, columnSpan: 2 }),
  recommendation1: categoryGrid.place({ column: 4, row: 1, columnSpan: 2 }),
};

/** Editorial demo selection, without inventing playback history or personal data. */
export function categorySelection(
  items: readonly CatalogItem[],
  category: MediaCategory,
) {
  const eligible = items.filter(
    item => item.type === (category === 'movies' ? 'movie' : 'series'),
  );
  const featured = eligible[0];
  const recommendations = eligible
    .slice(1)
    .sort((a, b) => {
      const shared = (item: CatalogItem) =>
        item.genres.filter(genre => featured?.genres.includes(genre)).length;
      return (
        shared(a) - shared(b) || b.year - a.year || a.key.localeCompare(b.key)
      );
    })
    .slice(0, 2);
  return {
    featured,
    recommendations,
    total: eligible.length,
    services: new Set(eligible.map(item => item.instanceId)).size,
  };
}
