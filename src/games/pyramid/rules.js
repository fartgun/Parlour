// Pyramid rules, kept free of the DOM so a solver can play deals quickly
// (to deal only winnable games, and to give real hints).
//
// 28 cards sit in a pyramid of seven rows. A card is free once both cards
// overlapping it from the row below are gone. Remove two free cards whose
// ranks add up to 13 (Q+A, J+2, 10+3 ...); a King goes on its own. The top
// card of the waste pile counts as free. When stuck, turn the next stock
// card onto the waste. Clear the pyramid to win.
//
// The 24 stock cards are kept in one list, `deck`, in the order they turn.
// Cards before `p` have been turned (the waste), cards from `p` on are still
// in the stock, and `gone` marks deck cards already paired away.
import { rankOf } from '../solitaire/cards.js';

export const N = 28;
export const ROWS = 7;
// slot i -> { row, col } where col counts half-card steps from the left edge
export const SLOTS = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c <= r; c++) SLOTS.push({ row: r, col: (ROWS - 1 - r) + 2 * c });
const idx = (r, c) => r * (r + 1) / 2 + c;
// the two cards that overlap each slot from the row below
export const COVERS = SLOTS.map((s, i) => {
  const r = s.row, c = i - idx(r, 0);
  return r === ROWS - 1 ? [] : [idx(r + 1, c), idx(r + 1, c + 1)];
});
export const ALL = 2 ** N - 1;
const bit = (i) => 2 ** i;
const has = (mask, i) => Math.floor(mask / bit(i)) % 2 === 1;

// Difficulty is how many times you may go through the stock.
export const LEVELS = {
  easy: { label: 'Easy', sub: '3 passes', passes: 3 },
  medium: { label: 'Medium', sub: '2 passes', passes: 2 },
  hard: { label: 'Hard', sub: '1 pass', passes: 1 },
};

export const isFree = (removed, i) => !has(removed, i) && COVERS[i].every(j => has(removed, j));
export const sums = (a, b) => rankOf(a) + rankOf(b) === 13;
export const isKing = (id) => rankOf(id) === 13;

// index in deck of the waste's top card, or -1
export function wasteTop(gone, p) {
  for (let k = p - 1; k >= 0; k--) if (!gone[k]) return k;
  return -1;
}
// index in deck of the next stock card, or -1
export function stockNext(gone, p, len) {
  for (let k = p; k < len; k++) if (!gone[k]) return k;
  return -1;
}

// Every move available: { a, b } with each side { k: 'p'|'w', i }, b null for a King.
export function moves(pyr, removed, deck, gone, p) {
  const out = [];
  const free = [];
  for (let i = 0; i < N; i++) if (isFree(removed, i)) free.push(i);
  const w = wasteTop(gone, p);
  for (const i of free) if (isKing(pyr[i])) out.push({ a: { k: 'p', i }, b: null });
  if (w >= 0 && isKing(deck[w])) out.push({ a: { k: 'w', i: w }, b: null });
  for (let x = 0; x < free.length; x++) for (let y = x + 1; y < free.length; y++)
    if (sums(pyr[free[x]], pyr[free[y]])) out.push({ a: { k: 'p', i: free[x] }, b: { k: 'p', i: free[y] } });
  if (w >= 0) for (const i of free) if (sums(pyr[i], deck[w])) out.push({ a: { k: 'p', i }, b: { k: 'w', i: w } });
  return out;
}

export function applyMove(st, m) {
  let removed = st.removed; const gone = st.gone.slice();
  for (const s of [m.a, m.b]) {
    if (!s) continue;
    if (s.k === 'p') removed += bit(s.i); else gone[s.i] = 1;
  }
  return { ...st, removed, gone };
}

// Depth-first search for a win. Returns a list of steps: a move object,
// 'draw' or 'redeal'; [] if already won; null if no win was found in time.
export function solve({ pyr, deck, removed, gone, p, pass, passes }, limit = 50000) {
  const seen = new Set();
  let nodes = 0;
  const path = [];
  const len = deck.length;
  function go(removed, gone, p, pass) {
    if (removed === ALL) return true;
    if (++nodes > limit) return false;
    let g = 0;
    for (let k = 0; k < len; k++) if (gone[k]) g += bit(k);
    const key = removed * 128 + p * 4 + (pass - 1) + ',' + g;
    if (seen.has(key)) return false;
    seen.add(key);
    // pairs that clear pyramid cards first, deeper rows first (they free more)
    const ms = moves(pyr, removed, deck, gone, p);
    ms.sort((x, y) => score(y) - score(x));
    for (const m of ms) {
      path.push(m);
      const n = applyMove({ removed, gone }, m);
      if (go(n.removed, n.gone, p, pass)) return true;
      path.pop();
    }
    const nx = stockNext(gone, p, len);
    if (nx >= 0) {
      path.push('draw');
      if (go(removed, gone, nx + 1, pass)) return true;
      path.pop();
    } else if (pass < passes && gone.some(g => !g)) {
      path.push('redeal');
      if (go(removed, gone, 0, pass + 1)) return true;
      path.pop();
    }
    return false;
  }
  function score(m) {
    let s = 0;
    for (const x of [m.a, m.b]) if (x && x.k === 'p') s += 10 + SLOTS[x.i].row;
    return s;
  }
  return go(removed, gone.slice(), p, pass) ? path : null;
}

function shuffled() {
  const a = [...Array(52).keys()];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// A fresh deal that the solver has proved can be won on this level, so a
// loss is always down to play and never to a hopeless deal.
// Only one or two shuffles in a hundred can be won with a single pass, so Hard needs
// far more tries than the others; 300 ran out on about one Hard deal in 30.
const LIMIT = { easy: 20000, medium: 12000, hard: 800 };
const TRIES = { easy: 300, medium: 300, hard: 4000 };
export function deal(level) {
  const { passes } = LEVELS[level];
  let d;
  for (let tries = 0; tries < TRIES[level]; tries++) {
    d = shuffled();
    const g = { pyr: d.slice(0, N), deck: d.slice(N), removed: 0, gone: Array(52 - N).fill(0), p: 0, pass: 1, passes };
    if (solve(g, LIMIT[level])) return { pyr: g.pyr, deck: g.deck };
  }
  return { pyr: d.slice(0, N), deck: d.slice(N) };
}
