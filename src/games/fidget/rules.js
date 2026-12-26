// Fidget: three things to do with your thumbs. Nothing can be lost; a sheet
// is finished when every bubble is popped, every switch is over, or all of
// the sand is raked.
import { rnd } from '../../core/chance.js';

export const WIDE = 100, TALL = 132;
export const TOYS = ['bubbles', 'switches', 'sand'];
export const LEVELS = { easy: { label: 'Small', sub: 'a minute' }, medium: { label: 'Middling', sub: 'a while' }, hard: { label: 'Huge', sub: 'a good sit' } };
const BUBBLES = { easy: 5, medium: 7, hard: 9 }, SWITCHES = { easy: [4, 5], medium: [5, 7], hard: [7, 9] }, RAKE = { easy: 9.5, medium: 7, hard: 5 };
export const CELL = 4, COLS = WIDE / CELL, ROWS = TALL / CELL; // how the sand is counted

export function newGame(level, seed, toy) {
  const S = { r: seed, level, toy, over: 0, hue: Math.floor(rnd({ r: seed }) * 5) };
  if (toy === 'sand') { S.lines = []; S.done = '0'.repeat(COLS * ROWS); S.stones = []; for (let i = 0, n = { easy: 1, medium: 2, hard: 3 }[level]; i < n; i++) S.stones.push([22 + (i % 2) * 48 + rnd(S) * 10, 28 + i * 34 + rnd(S) * 12, 6 + rnd(S) * 3]); }
  else S.done = '0'.repeat(spots(S).length);
  return S;
}
// where each bubble or switch sits: [x, y, size]
export function spots(S) {
  const out = [];
  if (S.toy === 'bubbles') { const n = BUBBLES[S.level], d = (WIDE - 6) / (n + .5), h = d * .87, rows = Math.floor((TALL - 6 - d) / h) + 1, y0 = (TALL - (rows - 1) * h) / 2; for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) out.push([3 + d * (i + .5 + (j % 2 ? .5 : 0)), y0 + j * h, d * .43]); }
  if (S.toy === 'switches') { const [n, m] = SWITCHES[S.level], w = (WIDE - 6) / n, h = (TALL - 6) / m; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) out.push([3 + w * (i + .5), 3 + h * (j + .5), Math.min(w, h * .7) * .44]); }
  return out;
}
export const left = (S) => { let n = 0; for (const c of S.done) if (c === '0') n++; return n; };
export const flip = (S, i) => { S.done = S.done.slice(0, i) + (S.done[i] === '1' ? '0' : '1') + S.done.slice(i + 1); if (!left(S)) S.over = 1; };
export const rakeWidth = (S) => RAKE[S.level];
export const inStone = (S, x, y, more = 0) => S.stones.find(([a, b, r]) => Math.hypot(x - a, y - b) < r + more);
// The rake has been drawn from one point to another: count the sand it crossed.
export function rake(S, x0, y0, x1, y1) {
  const w = RAKE[S.level], d = S.done.split(''), n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 1.5));
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; for (let cy = Math.max(0, Math.floor((y - w) / CELL)); cy <= Math.min(ROWS - 1, Math.floor((y + w) / CELL)); cy++) for (let cx = Math.max(0, Math.floor((x - w) / CELL)); cx <= Math.min(COLS - 1, Math.floor((x + w) / CELL)); cx++) if (Math.hypot((cx + .5) * CELL - x, (cy + .5) * CELL - y) <= w + .6) d[cy * COLS + cx] = '1'; }
  S.done = d.join('');
  if (raked(S) >= .985) S.over = 1;
}
export function raked(S) {
  let n = 0, all = 0;
  for (let i = 0; i < S.done.length; i++) { const x = (i % COLS + .5) * CELL, y = (Math.floor(i / COLS) + .5) * CELL; if (inStone(S, x, y, 4)) continue; all++; if (S.done[i] === '1') n++; }
  return n / all;
}
