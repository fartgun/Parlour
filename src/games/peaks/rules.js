// Peaks rules, kept free of the DOM so a solver can play deals in
// milliseconds (to deal only winnable games, and to give real hints).
//
// 28 cards sit in three peaks of four rows (3, 6, 9 and 10 cards). A card is
// free once both cards overlapping it are gone. Play a free card that is one
// rank above or below the waste card; when stuck, turn the next stock card.
// Clear all 28 to win.
import { rankOf } from '../solitaire/cards.js';

// Each slot's row and column in half-card units: a card spans two columns,
// and the cards covering it sit one row down at its column -1 and +1.
export const SLOTS = [];
[[3, 0], [6, 1], [9, 2], [10, 3]].forEach(([n, row]) => {
  for (let i = 0; i < n; i++) {
    let col;
    if (row === 0) col = 6 * i + 3;
    else if (row === 1) col = 6 * Math.floor(i / 2) + 2 + 2 * (i % 2);
    else if (row === 2) col = 2 * i + 1;
    else col = 2 * i;
    SLOTS.push({ row, col });
  }
});
export const N = SLOTS.length; // 28
export const COVERS = SLOTS.map(s => SLOTS.flatMap((t, j) => t.row === s.row + 1 && Math.abs(t.col - s.col) === 1 ? [j] : []));
export const PEAK_TOPS = [0, 1, 2];
export const ALL = (1 << N) - 1;

// Difficulty: Easy shows every card and lets K and A join up; Medium hides
// cards until they're uncovered; Hard hides them and won't wrap K to A.
export const LEVELS = {
  easy: { label: 'Easy', sub: 'all face up', wrap: true, open: true },
  medium: { label: 'Medium', sub: 'K-A wraps', wrap: true, open: false },
  hard: { label: 'Hard', sub: 'no wrap', wrap: false, open: false },
};

export const isFree = (removed, i) => !(removed & (1 << i)) && COVERS[i].every(j => removed & (1 << j));
export function fits(a, b, wrap) {
  const d = Math.abs(rankOf(a) - rankOf(b));
  return d === 1 || (wrap && d === 12);
}
export function playable(peaks, removed, waste, wrap) {
  const out = [];
  for (let i = 0; i < N; i++) if (isFree(removed, i) && fits(peaks[i], waste, wrap)) out.push(i);
  return out;
}

// Depth-first search for a winning line. `stock` is drawn from the end.
// Returns the list of moves (slot index, or -1 for "turn a stock card"),
// [] if already won, or null if there's no win (or the search ran too long).
export function solve({ peaks, stock, removed, sp, waste, wrap }, limit = 400000) {
  const seen = new Set();
  let nodes = 0;
  const path = [];
  function go(removed, sp, waste) {
    if (removed === ALL) return true;
    if (++nodes > limit) return false;
    const key = removed + sp * 2 ** 28 + waste * 2 ** 33;
    if (seen.has(key)) return false;
    seen.add(key);
    // try cards that uncover the most first, deepest rows last
    const plays = playable(peaks, removed, waste, wrap);
    plays.sort((a, b) => SLOTS[a].row - SLOTS[b].row);
    for (const i of plays) {
      path.push(i);
      if (go(removed | (1 << i), sp, peaks[i])) return true;
      path.pop();
    }
    if (sp > 0) {
      path.push(-1);
      if (go(removed, sp - 1, stock[sp - 1])) return true;
      path.pop();
    }
    return false;
  }
  return go(removed, sp, waste) ? path : null;
}

function shuffled() {
  const a = [...Array(52).keys()];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// A fresh deal for `level` that the solver has proved can be won, so a loss
// is always down to play and a streak is never broken by bad luck.
export function deal(level) {
  const { wrap } = LEVELS[level];
  for (let tries = 0; tries < 400; tries++) {
    const d = shuffled();
    const g = { peaks: d.slice(0, N), waste: d[N], stock: d.slice(N + 1), removed: 0, sp: 52 - N - 1, wrap };
    if (solve(g, 40000)) return { peaks: g.peaks, stock: g.stock, waste: g.waste };
  }
  const d = shuffled();
  return { peaks: d.slice(0, N), stock: d.slice(N + 1), waste: d[N] };
}
