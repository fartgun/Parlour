// Strike Ten rules, kept free of the DOM.
//
// Rows of nine digits. Two digits can be struck out together if they're the
// same or add up to ten, and nothing unstruck stands between them: along the
// row (and on round to the next one), down the column, or on a diagonal. A row
// with nothing left in it is taken away. Every board can be cleared as dealt.
import { pick } from '../../core/squares.js';

export const W = 9;
export const LEVELS = {
  easy:   { label: 'Easy',   sub: '4 rows', rows: 4, adds: 3 },
  medium: { label: 'Medium', sub: '6 rows', rows: 6, adds: 2 },
  hard:   { label: 'Hard',   sub: '8 rows', rows: 8, adds: 1 },
};
export const fits = (x, y) => x === y || x + y === 10;

// cells: a digit, or its negative once it has been struck out
const AROUND = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const LOOK = [1, W - 1, W, W + 1];
// the first unstruck square from i in each of the four forward directions
export function ahead(cells, i) {
  const out = [];
  for (const d of LOOK) {
    for (let j = i + d, c = i % W; j < cells.length; j += d) {
      if (d === W - 1 && --c < 0) break;
      if (d === W + 1 && ++c >= W) break;
      if (cells[j] > 0) { out.push(j); break; }
    }
  }
  return [...new Set(out)];
}
export function pairs(cells) {
  const out = [];
  cells.forEach((v, i) => { if (v > 0) for (const j of ahead(cells, i)) if (fits(v, cells[j])) out.push([i, j]); });
  return out;
}
export const canStrike = (cells, a, b) => { const [i, j] = a < b ? [a, b] : [b, a]; return i !== j && cells[i] > 0 && cells[j] > 0 && fits(cells[i], cells[j]) && ahead(cells, i).includes(j); };
export const strike = (cells, a, b) => cells.map((v, i) => i === a || i === b ? -v : v);
// the rows with nothing left in them (a short last row counts too)
export function emptyRows(cells) {
  const out = [];
  for (let r = 0; r * W < cells.length; r++) if (cells.slice(r * W, r * W + W).every(v => v < 0)) out.push(r);
  return out;
}
export const tidy = (cells) => { const gone = new Set(emptyRows(cells)); return cells.filter((_, i) => !gone.has(Math.floor(i / W))); };
// write everything that's left out again at the end
export const addMore = (cells) => [...cells, ...cells.filter(v => v > 0)];
export const left = (cells) => cells.filter(v => v > 0).length;

// Built backwards from an empty board, a pair at a time: each pair goes where
// nothing written so far stands between its two digits, so striking them in
// the opposite order clears the board. Pairs on a diagonal are kept to
// touching ones, because taking a row away would shift the longer ones.
export function newBoard(level) {
  const N = LEVELS[level].rows * W;
  for (;;) {
    const cells = Array(N).fill(0);
    let blank = [...cells.keys()];
    while (blank.length) {
      const reach = (i) => {
        const out = [];
        for (const d of [1, -1, W, -W]) for (let j = i + d; j >= 0 && j < N && !cells[j]; j += d) out.push(j);
        for (const [d, dc] of [[W - 1, -1], [W + 1, 1], [1 - W, 1], [-W - 1, -1]]) { const j = i + d, c = i % W + dc; if (c >= 0 && c < W && j >= 0 && j < N && !cells[j]) out.push(j, j); }
        return out;
      };
      // the square with the fewest partners left goes first, now and then
      const at = blank.length < N * .5 ? blank.map(i => [new Set(reach(i)).size + Math.random(), i]).sort((a, b) => a[0] - b[0])[0][1] : pick(blank);
      const to = reach(at);
      if (!to.length) break;
      const j = pick(to);
      // digits that don't also match the squares round about, or there would
      // be pairs lying everywhere
      const extra = (i, v) => AROUND.filter(([dr, dc]) => { const c = i % W + dc, k = i + dr * W + dc; return c >= 0 && c < W && cells[k] && fits(cells[k], v); }).length;
      const [v, w] = Array.from({ length: 5 }, () => { const v = 1 + Math.floor(Math.random() * 9), w = Math.random() < .5 ? v : 10 - v; return [v, w, extra(at, v) + extra(j, w)]; }).sort((a, b) => a[2] - b[2])[0];
      cells[at] = v; cells[j] = w;
      blank = blank.filter(i => !cells[i]);
    }
    // not too many pairs lying about at the start
    if (!blank.length && pairs(cells).length <= N * .5) return cells;
  }
}

// Play on at random and see how little is left: how good is this position?
function playOut(cells, r) {
  for (;;) { const p = pairs(cells); if (!p.length) return left(cells); const [a, b] = pick(p, r); cells = tidy(strike(cells, a, b)); }
}
export function bestPair(cells, r = Math.random, tries = 5) {
  let best = null;
  for (const [a, b] of pairs(cells)) {
    const next = tidy(strike(cells, a, b));
    let low = Infinity;
    for (let k = 0; k < tries; k++) low = Math.min(low, playOut(next, r));
    if (!best || low < best.low) best = { low, a, b };
  }
  return best;
}
