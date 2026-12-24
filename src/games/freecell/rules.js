// FreeCell rules with no DOM: dealing, legal moves, safe auto-play to the
// foundations and a best-first solver (for hints, and to deal only games
// that can be won).
import { knownDeal } from './deals.js';

export const suitOf = (id) => Math.floor(id / 13);
export const rankOf = (id) => (id % 13) + 1;
export const isRed = (id) => { const s = suitOf(id); return s === 1 || s === 2; };

export const LEVELS = {
  easy:   { label: 'Easy',   cells: 4, maxNodes: 4000 },  // only deals the solver wins quickly
  medium: { label: 'Medium', cells: 4, maxNodes: 40000 },
  hard:   { label: 'Hard',   cells: 3, maxNodes: 60000 },
};

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// state: { cols: [8][], cells: [n] (id or -1), found: [4] (top rank, 0 = empty) }
export function deal(seed, cells = 4) {
  const r = rng(seed);
  const d = [...Array(52).keys()];
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  const cols = Array.from({ length: 8 }, () => []);
  d.forEach((id, i) => cols[i % 8].push(id));
  return { cols, cells: Array(cells).fill(-1), found: [0, 0, 0, 0] };
}
export const clone = (s) => ({ cols: s.cols.map(c => c.slice()), cells: s.cells.slice(), found: s.found.slice() });
const last = (a) => a[a.length - 1];

export const canFound = (s, id) => s.found[suitOf(id)] === rankOf(id) - 1;
export const canStack = (top, id) => top == null || (isRed(top) !== isRed(id) && rankOf(top) === rankOf(id) + 1);
export const won = (s) => s.found.every(f => f === 13);

// How many cards can move at once with the free cells and empty columns
// available (an empty target column doesn't count as a helper).
export function maxRun(s, toEmpty = false) {
  const free = s.cells.filter(c => c < 0).length;
  const empty = s.cols.filter(c => !c.length).length - (toEmpty ? 1 : 0);
  return (free + 1) * 2 ** Math.max(0, empty);
}
// length of the ordered run at the bottom of a column
export function runLen(col) {
  if (!col.length) return 0;
  let n = 1;
  while (n < col.length && canStack(col[col.length - 1 - n], col[col.length - n])) n++;
  return n;
}

// A card is safe to play up when nothing could still need it: both
// foundations of the other colour are at least one rank below it.
function safe(s, id) {
  const r = rankOf(id);
  if (r <= 2) return true;
  const red = isRed(id);
  return [0, 1, 2, 3].filter(k => (k === 1 || k === 2) !== red).every(k => s.found[k] >= r - 1);
}
// Play every safe card up; returns the list of [from, id] it moved.
export function autoPlay(s) {
  const moved = [];
  let again = true;
  while (again) {
    again = false;
    for (let i = 0; i < s.cells.length; i++) {
      const id = s.cells[i];
      if (id >= 0 && canFound(s, id) && safe(s, id)) { s.found[suitOf(id)]++; s.cells[i] = -1; moved.push(['c' + i, id]); again = true; }
    }
    for (let c = 0; c < 8; c++) {
      const id = last(s.cols[c]);
      if (id != null && canFound(s, id) && safe(s, id)) { s.found[suitOf(id)]++; s.cols[c].pop(); moved.push(['t' + c, id]); again = true; }
    }
  }
  return moved;
}

// Single-card moves for the solver: [from, to] with from/to like 't3', 'c1', 'f'.
function singleMoves(s) {
  const out = [];
  const emptyCell = s.cells.indexOf(-1);
  const emptyCol = s.cols.findIndex(c => !c.length);
  const srcs = [];
  s.cells.forEach((id, i) => { if (id >= 0) srcs.push(['c' + i, id]); });
  s.cols.forEach((c, i) => { if (c.length) srcs.push(['t' + i, last(c)]); });
  for (const [from, id] of srcs) {
    if (canFound(s, id)) out.push([from, 'f', 0]);
    for (let c = 0; c < 8; c++) {
      if (from === 't' + c) continue;
      const col = s.cols[c];
      if (col.length && canStack(last(col), id)) out.push([from, 't' + c, 1]);
    }
    if (emptyCol >= 0 && !(from[0] === 't' && s.cols[+from.slice(1)].length === 1)) out.push([from, 't' + emptyCol, 3]);
    if (from[0] === 't' && emptyCell >= 0) out.push([from, 'c' + emptyCell, 4]);
  }
  return out;
}
export function take(s, from) {
  if (from[0] === 'c') { const i = +from.slice(1), id = s.cells[i]; s.cells[i] = -1; return id; }
  return s.cols[+from.slice(1)].pop();
}
export function put(s, to, id) {
  if (to === 'f' || to[0] === 'f') s.found[suitOf(id)]++;
  else if (to[0] === 'c') s.cells[+to.slice(1)] = id;
  else s.cols[+to.slice(1)].push(id);
}

// A position's key: the same whichever order the columns and cells stand in.
// Two 26-bit hashes packed into one number, which is far quicker to build
// and look up than a string when a search visits tens of thousands of them.
function keyOf(s) {
  let a = 0, b = 0;
  const add = (x, y) => { a = (a + Math.imul(x ^ (x >>> 15), 0x2c1b3c6d)) | 0; b = (b + Math.imul(y ^ (y >>> 13), 0x297a2d39)) | 0; };
  for (let i = 0; i < 4; i++) add(Math.imul(s.found[i] + 1, 7919 * (i + 1)), Math.imul(s.found[i] + 1, 104729 * (i + 3)));
  for (const c of s.cells) if (c >= 0) add(Math.imul(c + 101, 0x9e3779b1), Math.imul(c + 211, 0x85ebca6b));
  for (const col of s.cols) {
    let x = 0x811c9dc5, y = 0x1b873593;
    for (let i = 0; i < col.length; i++) { x = Math.imul(x ^ (col[i] + 1), 16777619); y = Math.imul(y ^ (col[i] + 7), 0x5bd1e995); y ^= y >>> 15; }
    add(x, y);
  }
  return (a >>> 6) * 2 ** 26 + (b >>> 6);
}

function score(s) {
  let h = 0;
  const fs = s.found.reduce((a, b) => a + b, 0);
  h += (52 - fs) * 3;
  // cards sitting on top of a lower card of the same suit, or any lower card
  for (const col of s.cols) {
    let minR = 99;
    for (const id of col) { const r = rankOf(id); if (r > minR) h += 1; minR = Math.min(minR, r); }
    h -= runLen(col) * 0.5;
  }
  h += s.cells.filter(c => c >= 0).length * 1;
  h -= s.cols.filter(c => !c.length).length * 2;
  return h;
}

// Greedy best-first search. Returns a list of single-card moves [from, to]
// (auto-play moves are left out; replay with autoPlay after each move), or
// null when nothing turned up within the node budget.
export function solve(start, maxNodes = 40000) {
  const s0 = clone(start); autoPlay(s0);
  if (won(s0)) return [];
  const heap = [];
  const push = (n) => { heap.push(n); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p].f <= heap[i].f) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], end = heap.pop(); if (heap.length) { heap[0] = end; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l].f < heap[m].f) m = l; if (r < heap.length && heap[r].f < heap[m].f) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const seen = new Set([keyOf(s0)]);
  push({ s: s0, f: score(s0), path: null, depth: 0 });
  let nodes = 0;
  while (heap.length && nodes++ < maxNodes) {
    const n = pop();
    for (const [from, to] of singleMoves(n.s)) {
      const s = clone(n.s);
      put(s, to, take(s, from));
      autoPlay(s);
      const k = keyOf(s);
      if (seen.has(k)) continue;
      seen.add(k);
      const path = { m: [from, to], prev: n.path };
      if (won(s)) { const out = []; for (let p = path; p; p = p.prev) out.unshift(p.m); return out; }
      push({ s, f: score(s) + (n.depth + 1) * 0.05, path, depth: n.depth + 1 });
    }
  }
  return null;
}

// A deal the solver can win at this difficulty. Same number, same deal.
// Finding one means solving a few, which can hold a phone up for seconds, so
// the numbers people reach soonest were worked out ahead (deals.js).
export function newGame(level, number) {
  const known = knownDeal(level, number);
  if (known) { const seed = seedFor(level, number, known.k); return { state: deal(seed, LEVELS[level].cells), seed, par: known.par }; }
  return findDeal(level, number);
}
const seedFor = (level, number, k) => (number * 2654435761 + k * 40503 + LEVELS[level].cells * 7) >>> 0;
export function findDeal(level, number) {
  const L = LEVELS[level];
  // Easy looks at a few winnable deals and keeps the shortest one
  const want = level === 'easy' ? 5 : 1;
  let best = null;
  for (let k = 0, found = 0; k < 40 && found < want; k++) {
    const seed = seedFor(level, number, k);
    const s = deal(seed, L.cells);
    const sol = solve(s, L.maxNodes);
    if (!sol) continue;
    found++;
    if (!best || sol.length < best.par) best = { state: s, seed, par: sol.length, k };
  }
  if (best) return best;
  const s = deal(number, L.cells);
  return { state: s, seed: number, par: null };
}
