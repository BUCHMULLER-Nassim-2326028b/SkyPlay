export type GridPlacement = {
  column: number;
  row: number;
  columnSpan?: number;
  rowSpan?: number;
};

/** Square modules, shared gutters, integer spans. Coordinates are zero based. */
export function createTileGrid(
  width: number,
  columns: number,
  rows: number,
  gap: number,
) {
  if (
    width <= 0 ||
    !Number.isInteger(columns) ||
    columns < 1 ||
    !Number.isInteger(rows) ||
    rows < 1 ||
    gap < 0 ||
    gap * (columns - 1) >= width
  ) {
    throw new Error('Invalid tile grid dimensions');
  }
  const cell = (width - gap * (columns - 1)) / columns;
  return {
    width,
    height: cell * rows + gap * (rows - 1),
    cell,
    place({column, row, columnSpan = 1, rowSpan = 1}: GridPlacement) {
      if (
        ![column, row, columnSpan, rowSpan].every(Number.isInteger) ||
        column < 0 ||
        row < 0 ||
        columnSpan < 1 ||
        rowSpan < 1 ||
        column + columnSpan > columns ||
        row + rowSpan > rows
      ) {
        throw new Error('Tile is outside the grid');
      }
      return {
        position: 'absolute' as const,
        left: column * (cell + gap),
        top: row * (cell + gap),
        width: cell * columnSpan + gap * (columnSpan - 1),
        height: cell * rowSpan + gap * (rowSpan - 1),
      };
    },
  };
}
