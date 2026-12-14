// Sudoku generator. Builds a random full grid, then removes clues one at a
// time, keeping a removal only if the puzzle still has exactly one solution.
// Grids are flat arrays of 81 numbers, with 0 meaning empty.

const ROW = (i) => Math.floor(i / 9), COL = (i) => i % 9, BOX = (i) => Math.floor(ROW(i) / 3) * 3 + Math.floor(COL(i) / 3);
const BITS = [0, 1, 2, 4, 8, 16, 32, 64, 128, 256];
const popcount = (m) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };

// Count solutions, stopping at `limit`. Bitmasks plus most-constrained-cell-first keeps it fast.
export function countSolutions(grid, limit = 2) {
  const g = grid.slice();
  const rows = Array(9).fill(0), cols = Array(9).fill(0), boxes = Array(9).fill(0);
  for (let i = 0; i < 81; i++) if (g[i]) { const b = BITS[g[i]]; rows[ROW(i)] |= b; cols[COL(i)] |= b; boxes[BOX(i)] |= b; }
  let count = 0;
  (function solve() {
    let best = -1, bestMask = 0, bestN = 10;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const mask = ~(rows[ROW(i)] | cols[COL(i)] | boxes[BOX(i)]) & 511;
      const n = popcount(mask);
      if (n < bestN) { best = i; bestMask = mask; bestN = n; if (n <= 1) break; }
    }
    if (best < 0) { count++; return; }
    if (bestN === 0) return;
    const r = ROW(best), c = COL(best), b = BOX(best);
    for (let d = 1; d <= 9 && count < limit; d++) {
      const bit = BITS[d];
      if (!(bestMask & bit)) continue;
      g[best] = d; rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
      solve();
      g[best] = 0; rows[r] &= ~bit; cols[c] &= ~bit; boxes[b] &= ~bit;
    }
  })();
  return count;
}

function fullGrid() {
  const g = Array(81).fill(0);
  const ok = (i, d) => {
    for (let k = 0; k < 81; k++) if (g[k] === d && (ROW(k) === ROW(i) || COL(k) === COL(i) || BOX(k) === BOX(i))) return false;
    return true;
  };
  (function fill(i) {
    if (i === 81) return true;
    const ds = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - 0.5);
    for (const d of ds) { if (ok(i, d)) { g[i] = d; if (fill(i + 1)) return true; g[i] = 0; } }
    return false;
  })(0);
  return g;
}

export const LEVELS = {
  easy:   { label: 'Easy',   clues: 40 },
  medium: { label: 'Medium', clues: 32 },
  hard:   { label: 'Hard',   clues: 27 },
  expert: { label: 'Expert', clues: 23 },
};

export function generate(level) {
  const target = LEVELS[level].clues;
  let best = null;
  // a few tries, keeping whichever got closest to the clue target
  for (let attempt = 0; attempt < 6; attempt++) {
    const solution = fullGrid();
    const puzzle = solution.slice();
    let clues = 81;
    // remove in symmetric pairs so the puzzle looks hand-made
    const order = [...Array(41).keys()].sort(() => Math.random() - 0.5);
    for (const i of order) {
      if (clues <= target) break;
      const j = 80 - i;
      const a = puzzle[i], b = puzzle[j];
      puzzle[i] = 0; puzzle[j] = 0;
      if (countSolutions(puzzle) !== 1) { puzzle[i] = a; puzzle[j] = b; }
      else clues -= i === j ? 1 : 2;
    }
    // symmetric removal stalls around 26 clues; finish with single cells
    if (clues > target) {
      for (const i of [...Array(81).keys()].sort(() => Math.random() - 0.5)) {
        if (clues <= target) break;
        if (!puzzle[i]) continue;
        const a = puzzle[i]; puzzle[i] = 0;
        if (countSolutions(puzzle) !== 1) puzzle[i] = a; else clues--;
      }
    }
    if (!best || clues < best.clues) best = { puzzle, solution, clues };
    if (clues <= target) break;
  }
  return best;
}
