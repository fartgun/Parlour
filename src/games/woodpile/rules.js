// Woodpile: bundles of logs drop into the shed. Fill a row and it's carted
// off. The bundles are three to five logs, in our own mix for each level.
import { rnd } from '../../core/chance.js';

export const WIDE = 9, TALL = 16;
// each bundle is drawn in a square box, turned about its middle
const B = (n, rows) => ({ n, cells: rows.flatMap((r, y) => [...r].flatMap((c, x) => (c === '#' ? [[x, y]] : []))) });
export const BUNDLES = [
  B(3, ['...', '###', '...']), B(2, ['##', '#.']), B(2, ['##', '##']), B(3, ['.#.', '###', '...']),
  B(3, ['.##', '##.', '...']), B(3, ['##.', '.##', '...']), B(3, ['#..', '###', '...']), B(3, ['..#', '###', '...']),
  B(4, ['....', '####', '....', '....']), B(3, ['##.', '###', '...']), B(3, ['#.#', '###', '...']), B(3, ['.#.', '###', '.#.']),
];
export const LEVELS = {
  easy: { label: 'Easy', sub: '15 rows', goal: 15, pace: [1.1, 2.2], mix: [0, 0, 1, 1, 2, 3, 4, 5, 6, 7, 8] },
  medium: { label: 'Medium', sub: '25 rows', goal: 25, pace: [1.5, 4], mix: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] },
  hard: { label: 'Hard', sub: '40 rows', goal: 40, pace: [2, 6], mix: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
};
const LOCK = .45, BURN = .3;

export function newGame(level, seed) {
  const S = { r: seed, level, grid: '.'.repeat(WIDE * TALL), cur: null, next: 0, held: -1, swapped: 0, bag: [], rows: 0, t: 0, lock: 0, burn: null, id: 0, over: 0 };
  S.next = deal(S); bring(S); return S;
}
function deal(S) {
  if (!S.bag.length) { S.bag = LEVELS[S.level].mix.slice(); for (let i = S.bag.length - 1; i > 0; i--) { const j = Math.floor(rnd(S) * (i + 1)); [S.bag[i], S.bag[j]] = [S.bag[j], S.bag[i]]; } }
  return S.bag.pop();
}
export function shape(k, rot) {
  const { n, cells } = BUNDLES[k]; let c = cells;
  for (let i = 0; i < rot % 4; i++) c = c.map(([x, y]) => [n - 1 - y, x]);
  return c;
}
export const fits = (S, c) => shape(c.k, c.rot).every(([x, y]) => { const X = c.x + x, Y = c.y + y; return X >= 0 && X < WIDE && Y < TALL && (Y < 0 || S.grid[Y * WIDE + X] === '.'); });
function bring(S, k = null) {
  if (k == null) { k = S.next; S.next = deal(S); }
  const { n } = BUNDLES[k], top = Math.min(...shape(k, 0).map(c => c[1]));
  S.cur = { k, rot: 0, x: Math.floor((WIDE - n) / 2), y: -top }; S.t = 0; S.lock = 0; S.id++;
  if (!fits(S, S.cur)) { S.cur.y--; if (!fits(S, S.cur)) S.over = -1; }
}
const can = (S) => S.cur && !S.burn && !S.over;
export function side(S, d) { if (!can(S)) return false; const c = { ...S.cur, x: S.cur.x + d }; if (!fits(S, c)) return false; S.cur = c; S.lock = 0; return true; }
export function spin(S) {
  if (!can(S)) return false;
  for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0]]) { const c = { ...S.cur, rot: (S.cur.rot + 1) % 4, x: S.cur.x + dx, y: S.cur.y + dy }; if (fits(S, c)) { S.cur = c; S.lock = 0; return true; } }
  return false;
}
export function landing(S) { const c = { ...S.cur }; while (fits(S, { ...c, y: c.y + 1 })) c.y++; return c; }
export function drop(S) { if (!can(S)) return null; S.cur = landing(S); return land(S); }
// put the bundle by for later, and take the one that was there
export function swap(S) {
  if (!can(S) || S.swapped) return false;
  const was = S.held; S.held = S.cur.k; bring(S, was < 0 ? null : was); S.swapped = 1; return true;
}
export const pace = (S) => { const L = LEVELS[S.level]; return L.pace[0] + (L.pace[1] - L.pace[0]) * Math.min(1, S.rows / L.goal); };
function land(S) {
  const g = [...S.grid], cells = shape(S.cur.k, S.cur.rot).map(([x, y]) => [S.cur.x + x, S.cur.y + y]);
  for (const [x, y] of cells) if (y >= 0) g[y * WIDE + x] = S.cur.k.toString(36);
  S.grid = g.join('');
  const out = { e: 'land', cells, rows: [] };
  if (cells.some(c => c[1] < 0)) { S.over = -1; S.cur = null; return { ...out, e: 'lost' }; }
  for (let y = 0; y < TALL; y++) if (!S.grid.slice(y * WIDE, y * WIDE + WIDE).includes('.')) out.rows.push(y);
  S.swapped = 0; S.cur = null;
  if (out.rows.length) { S.rows += out.rows.length; S.burn = { rows: out.rows, t: BURN }; out.e = 'rows'; if (S.rows >= LEVELS[S.level].goal) { S.over = 1; out.e = 'won'; } }
  else { bring(S); if (S.over) out.e = 'lost'; }
  return out;
}
// One tick. Returns null or { e: 'land' | 'rows' | 'won' | 'lost', ... }.
export function step(S, dt, fast) {
  if (S.burn) {
    if ((S.burn.t -= dt) > 0) return null;
    let rows = Array.from({ length: TALL }, (_, y) => S.grid.slice(y * WIDE, y * WIDE + WIDE)).filter((_, y) => !S.burn.rows.includes(y));
    while (rows.length < TALL) rows.unshift('.'.repeat(WIDE));
    S.grid = rows.join(''); S.burn = null;
    if (!S.over) { bring(S); if (S.over) return { e: 'lost', cells: [], rows: [] }; }
    return null;
  }
  if (S.over || !S.cur) return null;
  const free = fits(S, { ...S.cur, y: S.cur.y + 1 });
  if (!free) { S.t = 0; S.lock += dt * (fast ? 3 : 1); return S.lock > LOCK ? land(S) : null; }
  S.t += dt * (fast ? Math.max(18, pace(S) * 2) : pace(S));
  if (S.t >= 1) { S.t -= 1; S.cur.y++; S.lock = 0; }
  return null;
}
