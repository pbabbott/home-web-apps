/**
 * The 20 hexagons of the wall, in slot order (1-20), as HexagonCluster
 * [column, half-row] positions.
 */
const POSITIONS: [number, number][] = [
  [0, 0],
  [1, -1],
  [2, -2],
  [1, 1],
  [2, 0],
  [3, -1],
  [4, 0],
  [5, 1],
  [6, 0],
  [7, -1],
  [7, 1],
  [6, 2],
  [5, 3],
  [6, 4],
  [6, 6],
  [6, 8],
  [7, 9],
  [6, 10],
  [5, 11],
  [6, 12],
];

export const SLOTS = POSITIONS.map(([column, row], index) => ({
  slot: index + 1,
  column,
  row,
}));
