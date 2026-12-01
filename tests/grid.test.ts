import {createTileGrid} from '../packages/metro-ui/src/TileGrid';
import {
  homeGrid,
  homePlacements,
  homeCells,
} from '../apps/tv/src/screens/homeGrid';

test('the dashboard fills one shared grid without overlapping or missing cells', () => {
  const occupied = new Set<string>();
  for (const placement of Object.values(homePlacements)) {
    const {column, row} = placement;
    const columns = 'columnSpan' in placement ? placement.columnSpan : 1;
    const rows = 'rowSpan' in placement ? placement.rowSpan : 1;
    for (let x = column; x < column + columns; x++) {
      for (let y = row; y < row + rows; y++) {
        const key = `${x},${y}`;
        expect(occupied.has(key)).toBe(false);
        occupied.add(key);
      }
    }
    const rect = homeGrid.place(placement);
    expect(rect.left + rect.width).toBeLessThanOrEqual(homeGrid.width);
    expect(rect.top + rect.height).toBeLessThanOrEqual(homeGrid.height);
  }
  expect(occupied.size).toBe(21);
  expect(homeCells.live.width).toBe(homeCells.live.height);
  expect(homeCells.extensions.width).toBe(homeCells.search.width);
  expect(homeCells.extensions.height).toBe(homeCells.search.height);
  expect(homeCells.live.left).toBe(homeCells.search.left);
  expect(homeCells.hero.width + 8 + homeCells.live.width).toBe(
    5 * homeCells.movies.width + 4 * 8,
  );
});

test('invalid dimensions and out-of-grid spans are rejected', () => {
  expect(() => createTileGrid(100, 0, 3, 8)).toThrow();
  expect(() => homeGrid.place({column: 6, row: 0, columnSpan: 2})).toThrow();
  expect(() => homeGrid.place({column: 1.5, row: 0})).toThrow();
});
