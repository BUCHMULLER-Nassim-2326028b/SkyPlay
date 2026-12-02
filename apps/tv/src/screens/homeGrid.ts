import { createTileGrid } from '@skyplay/metro-ui';
import type { GridPlacement } from '@skyplay/metro-ui';

export const homeGrid = createTileGrid(1104, 7, 3, 8);
export const homePlacements = {
  hero: { column: 0, row: 0, columnSpan: 4, rowSpan: 2 },
  live: { column: 4, row: 0 },
  extensions: { column: 4, row: 1 },
  movies: { column: 0, row: 2 },
  series: { column: 1, row: 2 },
  guide: { column: 2, row: 2 },
  explore: { column: 3, row: 2 },
  search: { column: 4, row: 2 },
  highlight0: { column: 5, row: 0, columnSpan: 2 },
  highlight1: { column: 5, row: 1, columnSpan: 2 },
  highlight2: { column: 5, row: 2, columnSpan: 2 },
} satisfies Record<string, GridPlacement>;

export const homeCells = Object.fromEntries(
  Object.entries(homePlacements).map(([id, placement]) => [
    id,
    homeGrid.place(placement),
  ]),
) as Record<keyof typeof homePlacements, ReturnType<typeof homeGrid.place>>;
