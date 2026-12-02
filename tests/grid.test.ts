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
  expect(homeCells.pick0.width).toBe(homeCells.pick0.height);
  expect(homeCells.pick1.width).toBe(homeCells.pick0.width);
  expect(homeCells.pick1.left).toBe(homeCells.pick0.left);
  expect(homeCells.hero.width + 8 + homeCells.pick0.width).toBe(
    homeCells.program.width,
  );
  expect(homeCells.program.top).toBe(homeCells.highlight2.top);
  expect(homeCells.program.left + homeCells.program.width + 8).toBe(
    homeCells.highlight2.left,
  );
});

test('invalid dimensions and out-of-grid spans are rejected', () => {
  expect(() => createTileGrid(100, 0, 3, 8)).toThrow();
  expect(() => homeGrid.place({column: 6, row: 0, columnSpan: 2})).toThrow();
  expect(() => homeGrid.place({column: 1.5, row: 0})).toThrow();
});
