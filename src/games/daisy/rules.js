// Daisy Chain rules, kept free of the DOM.
//
// A bed of numbered daisies. Draw a chain through neighbours (diagonals too):
// the first two must match, and each one after that must be the same as the
// one before or double it. The chain becomes one daisy worth the lot, rounded
// up to the next doubling, and new ones grow in from the top.
// Numbers are kept as powers of two: 1 is a 2, 2 is a 4, 10 is 1024.
import { roll } from '../../core/squares.js';

export const COLS = 5, ROWS = 6;
export const LEVELS = {
  easy:   { label: 'Easy',   sub: 'Grow 512',  target: 9, chains: 32 },
  medium: { label: 'Medium', sub: 'Grow 1024', target: 10, chains: 34 },
  hard:   { label: 'Hard',   sub: 'Grow 2048', target: 11, chains: 48 },
};
export const val = (e) => 2 ** e;
export const near = (i, j) => i !== j && Math.abs(i % COLS - j % COLS) < 2 && Math.abs(Math.floor(i / COLS) - Math.floor(j / COLS)) < 2;
export const grows = (cells, chain) => Math.ceil(Math.log2(chain.reduce((s, i) => s + val(cells[i]), 0)) - 1e-9);
export function canAdd(cells, chain, j) {
  if (!chain.length) return true;
  const i = chain.at(-1);
  if (!near(i, j) || chain.includes(j)) return false;
  return cells[j] === cells[i] || (chain.length > 1 && cells[j] === cells[i] + 1);
}
// seeds are small, and a little bigger once the bed has big daisies in it
export function seed(G) { const most = Math.min(6, Math.max(3, Math.max(0, ...G.cells.filter(Boolean)) - 3)); return 1 + Math.floor(roll(G) ** 1.3 * most); }
// Pick a chain. Returns the new bed and, for each square, which square its
// daisy fell from (a negative row for one that has just grown).
export function join(G, chain) {
  const e = grows(G.cells, chain), end = chain.at(-1), gone = new Set(chain.slice(0, -1));
  const cells = G.cells.slice(), from = cells.map((_, i) => i);
  cells[end] = e;
  let at = end;
  const out = Array(cells.length).fill(0);
  for (let c = 0; c < COLS; c++) {
    let to = ROWS - 1;
    for (let r = ROWS - 1; r >= 0; r--) {
      const i = r * COLS + c;
      if (gone.has(i)) continue;
      const j = to-- * COLS + c;
      out[j] = cells[i]; from[j] = i; if (i === end) at = j;
    }
    for (let k = 1; to >= 0; to--, k++) { out[to * COLS + c] = 0; from[to * COLS + c] = c - k * COLS; }
  }
  const next = { rng: G.rng, cells: out };
  for (let i = out.length - 1; i >= 0; i--) if (!out[i]) out[i] = seed(next);
  return { cells: out, from, at, e, rng: next.rng };
}
export const anyChain = (cells) => cells.some((v, i) => cells.some((w, j) => j > i && v === w && near(i, j)));
export function newBed(level, rng) {
  const G = { rng, cells: [] };
  do { G.cells = []; for (let i = 0; i < COLS * ROWS; i++) G.cells.push(1 + Math.floor(roll(G) ** 1.3 * 3)); } while (!anyChain(G.cells));
  return G;
}
// Good chains to draw: worth the most growth, with a liking for ones that
// use up small daisies.
export function bestChain(cells, limit = 12000) {
  let best = null, steps = 0;
  const go = (chain) => {
    if (steps++ > limit) return;
    if (chain.length > 1) {
      const e = grows(cells, chain), top = Math.max(...chain.map(i => cells[i]));
      const sum = chain.reduce((s, i) => s + val(cells[i]), 0);
      const s = (e - top) * 1.6 + e * .55 + chain.length * .35 + (val(e) / sum - 1) * .8;
      if (!best || s > best.s) best = { s, chain: chain.slice() };
    }
    for (let j = 0; j < cells.length; j++) if (canAdd(cells, chain, j)) { chain.push(j); go(chain); chain.pop(); }
  };
  const starts = [...cells.keys()].sort((a, b) => cells[a] - cells[b]);
  for (const i of starts) { steps = 0; go([i]); }
  return best?.chain ?? null;
}
