import { createTileGrid } from '@skyplay/metro-ui';
import type { GridPlacement } from '@skyplay/metro-ui';

export const homeGrid = createTileGrid(1104, 7, 3, 8);
export const homePlacements = {
  hero: { column: 0, row: 0, columnSpan: 4, rowSpan: 2 },
  pick0: { column: 4, row: 0 },
  pick1: { column: 4, row: 1 },
  program: { column: 0, row: 2, columnSpan: 5 },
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
