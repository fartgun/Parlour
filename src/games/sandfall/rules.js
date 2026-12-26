// Sandfall: blocks of coloured sand that crumble where they land. A colour
// that reaches from one wall to the other washes away. Every grain is one
// square of a fine grid; the rules move them, nothing here knows how they look.
import { rnd } from '../../core/chance.js';
import { BUNDLES, shape } from '../woodpile/rules.js';

export const FINE = 8, WIDE = 9 * FINE, TALL = 14 * FINE; // grains to a block, and to the box
export const LEVELS = {
  easy: { label: 'Easy', sub: '3 colours', goal: 8, inks: 3, pace: [26, 40] },
  medium: { label: 'Medium', sub: '4 colours', goal: 8, inks: 4, pace: [30, 50] },
  hard: { label: 'Hard', sub: '5 colours', goal: 8, inks: 5, pace: [34, 60] },
};
const PIECES = [0, 1, 2, 3, 4, 5, 6, 7, 8];
export const WASH = .45; // seconds a finished colour glows before it goes

export function newGame(level, seed) {
  const S = { r: seed, level, sand: pack(new Uint8Array(WIDE * TALL)), cur: null, next: null, washes: 0, chain: 0, wash: null, id: 0, over: 0, tick: 0 };
  S.next = deal(S); bring(S); return S;
}
// the box as text: a letter for the colour, then how many of it, in a run
export function pack(g) { let s = '', i = 0; while (i < g.length) { let j = i; while (j < g.length && g[j] === g[i]) j++; s += 'abcdefg'[g[i]] + (j - i > 1 ? j - i : ''); i = j; } return s; }
export function unpack(s) { const g = new Uint8Array(WIDE * TALL); let i = 0; for (const [, c, n] of s.matchAll(/([a-g])(\d*)/g)) { const k = +n || 1; g.fill(c.charCodeAt(0) - 97, i, i + k); i += k; } return g; }

const deal = (S) => ({ k: PIECES[Math.floor(rnd(S) * PIECES.length)], c: 1 + Math.floor(rnd(S) * LEVELS[S.level].inks) });
function bring(S) {
  const p = S.next; S.next = deal(S);
  const top = Math.min(...shape(p.k, 0).map(c => c[1]));
  S.cur = { ...p, rot: 0, x: Math.floor((9 - BUNDLES[p.k].n) / 2) * FINE, y: -top * FINE }; S.id++;
}
const fits = (g, c) => shape(c.k, c.rot).every(([bx, by]) => {
  const x0 = c.x + bx * FINE, y0 = Math.floor(c.y) + by * FINE;
  if (x0 < 0 || x0 + FINE > WIDE || y0 + FINE > TALL) return false;
  for (let y = Math.max(0, y0); y < y0 + FINE; y++) for (let x = x0; x < x0 + FINE; x++) if (g[y * WIDE + x]) return false;
  return true;
});
export function side(S, g, d) { if (!S.cur || S.over) return false; const c = { ...S.cur, x: S.cur.x + d * FINE }; if (!fits(g, c)) return false; S.cur = c; return true; }
export function spin(S, g) {
  if (!S.cur || S.over) return false;
  for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0]]) { const c = { ...S.cur, rot: (S.cur.rot + 1) % 4, x: S.cur.x + dx * FINE, y: S.cur.y + dy * FINE }; if (fits(g, c)) { S.cur = c; return true; } }
  return false;
}
export function drop(S, g) { if (!S.cur || S.over) return null; while (fits(g, { ...S.cur, y: S.cur.y + 1 })) S.cur.y++; return crumble(S, g); }
export const pace = (S) => { const L = LEVELS[S.level]; return L.pace[0] + (L.pace[1] - L.pace[0]) * Math.min(1, S.washes / L.goal); };
function crumble(S, g) {
  const c = S.cur; let high = false;
  for (const [bx, by] of shape(c.k, c.rot)) for (let y = 0; y < FINE; y++) for (let x = 0; x < FINE; x++) { const Y = Math.floor(c.y) + by * FINE + y; if (Y < 0) high = true; else g[Y * WIDE + c.x + bx * FINE + x] = c.c; }
  S.cur = null; S.chain = 0;
  if (high) { S.over = -1; return { e: 'lost' }; }
  bring(S);
  if (!fits(g, S.cur)) { S.over = -1; return { e: 'lost' }; }
  return { e: 'land', c: c.c, x: c.x, y: c.y };
}
// Every loose grain falls a square, or slides off to a side. True if any did.
export function flow(g, flip) {
  let any = false;
  for (let y = TALL - 2; y >= 0; y--) {
    const row = y * WIDE, under = row + WIDE;
    for (let i = 0; i < WIDE; i++) {
      const x = flip ? WIDE - 1 - i : i, v = g[row + x];
      if (!v) continue;
      if (!g[under + x]) { g[under + x] = v; g[row + x] = 0; any = true; continue; }
      const a = flip ? 1 : -1;
      for (const d of [a, -a]) { const X = x + d; if (X >= 0 && X < WIDE && !g[under + X] && !g[row + X]) { g[under + X] = v; g[row + x] = 0; any = true; break; } }
    }
  }
  return any;
}
// A colour joined from wall to wall (corners count): its grains, or null.
export function across(g) {
  const seen = new Uint8Array(g.length), stack = [];
  for (let y = TALL - 1; y >= 0; y--) {
    const s = y * WIDE, c = g[s];
    if (!c || seen[s]) continue;
    const mine = []; let wide = false; stack.push(s); seen[s] = 1;
    while (stack.length) {
      const i = stack.pop(), x = i % WIDE, yy = (i - x) / WIDE; mine.push(i); if (x === WIDE - 1) wide = true;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = yy + dy; if (X < 0 || Y < 0 || X >= WIDE || Y >= TALL) continue; const j = Y * WIDE + X; if (!seen[j] && g[j] === c) { seen[j] = 1; stack.push(j); } }
    }
    if (wide) return { c, cells: mine };
  }
  return null;
}
// One tick (60 a second). `g` is the unpacked box; the caller keeps it.
export function step(S, g, dt, fast) {
  S.tick++;
  if (S.wash) {
    if ((S.wash.t -= dt) > 0) return null;
    for (const i of S.wash.cells) g[i] = 0;
    const o = { e: 'washed', cells: S.wash.cells, c: S.wash.c }; S.wash = null;
    return o;
  }
  if (S.over) { flow(g, S.tick % 2); return null; }
  let out = null;
  if (S.cur) {
    const c = S.cur; let go = (fast ? 150 : pace(S)) * dt + (c.part || 0);
    while (go >= 1) { go--; if (!fits(g, { ...c, y: c.y + 1 })) { out = crumble(S, g); go = 0; break; } c.y++; }
    if (S.cur === c) c.part = go;
  }
  flow(g, S.tick % 2); flow(g, S.tick % 2);
  if (!S.over && S.tick % 5 === 0) {
    const w = across(g);
    if (w) { S.washes++; S.chain++; S.wash = { t: WASH, c: w.c, cells: w.cells }; out = { e: 'wash', n: w.cells.length, c: w.c, cells: w.cells }; if (S.washes >= LEVELS[S.level].goal) { S.over = 1; out.e = 'won'; } }
  }
  return out;
}
