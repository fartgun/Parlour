// The crossword's puzzles, read into grids and clues. No DOM.
import { PUZZLES, DAILY, CLUES } from './puzzles.js';

export const LEVELS = {
  easy:   { label: 'Easy',   sub: '7 by 7' },
  medium: { label: 'Medium', sub: '9 by 9' },
  hard:   { label: 'Hard',   sub: '11 by 11' },
};
export const COUNT = PUZZLES.easy.length;
const CLUE = new Map(CLUES.split('\n').map(l => { const [w, plain, sly] = l.split('|'); return [w, [plain, sly]]; }));

// Puzzle number `n` on a level, from 1. Numbers past 1000 are the daily
// challenge's, which has puzzles of its own.
// { n, answer: 'A.B#', words: [{ id, dir: 'across' | 'down', num, cells, clue }] }
export function puzzle(level, number) {
  const list = number >= 1000 ? DAILY[level] : PUZZLES[level];
  const [grid, picks] = list[(number >= 1000 ? number : number - 1) % list.length].split(' ');
  return read(grid, (word, id) => ({ clue: CLUE.get(word)[+picks[id]] }));
}
// a grid's rows ('ab#/c.d/...') into numbered words; `about(word, id)` gives each its clue
export function read(grid, about) {
  const rows = grid.split('/'), n = rows.length, flat = rows.join('').toUpperCase();
  const white = (r, c) => r >= 0 && c >= 0 && r < n && c < n && rows[r][c] !== '#';
  const starts = new Map(), across = [], down = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!white(r, c)) continue;
    for (const [dir, dr, dc, to] of [['across', 0, 1, across], ['down', 1, 0, down]]) {
      if (white(r - dr, c - dc) || !white(r + dr, c + dc)) continue;
      const at = r * n + c, cells = [];
      for (let k = 0; white(r + dr * k, c + dc * k); k++) cells.push((r + dr * k) * n + c + dc * k);
      if (!starts.has(at)) starts.set(at, starts.size + 1);
      to.push({ dir, num: starts.get(at), cells });
    }
  }
  const words = [...across, ...down].map((w, id) => ({ id, ...w, ...about(w.cells.map(i => flat[i]).join('').toLowerCase(), id) }));
  return { n, answer: flat, words, starts };
}
