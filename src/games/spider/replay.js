// Spider replays: every won deal is kept with its opening layout and the
// list of moves that won it, so it can be watched back move by move.
//
// A move is logged as "from,idx,to" (column numbers 0-9 and the position in
// the source column the run was lifted from) and a deal from the stock as
// "d". Undo takes moves off the log, so a replay shows the winning line only.
// The last MAX wins are kept in `pp.spider.replays`, newest first; cloud
// sync merges the lists from two devices (core/sync-merge.js).
import { store } from '../../core/store.js';
// same as cards.js, kept here so this file has no browser-only imports
const suitOf = (id) => Math.floor(id / 13);
const rankOf = (id) => (id % 13) + 1;

export const SUIT_SETS = { 1: [0], 2: [0, 1], 3: [0, 1, 2], 4: [0, 1, 2, 3] };
export const COLS = [...Array(10).keys()].map(i => 't' + i);
export const MAX = 10;
const KEY = 'spider.replays';

// Card k's face (0..51) depends only on the number of suits: eight runs of
// King to Ace, cycling through the suits in play.
export function facesFor(suits) {
  const set = SUIT_SETS[suits] || SUIT_SETS[1];
  const faces = [];
  for (let n = 0; n < 8; n++) { const s = set[n % set.length]; for (let r = 0; r < 13; r++) faces.push(s * 13 + r); }
  return faces;
}

// A freshly shuffled opening: 6 cards on the first four columns, 5 on the
// rest, 50 in the stock. `random` is Math.random for an ordinary game, or a
// seeded one for a deal that must be the same for everybody.
export function openingPiles(random = Math.random) {
  const order = [...Array(104).keys()];
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const piles = { s: [], done: [] };
  COLS.forEach((k, i) => piles[k] = order.splice(0, i < 4 ? 6 : 5));
  piles.s = order; // 50 left = 5 deals
  return piles;
}

// mulberry32: small, fast, seedable
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clone = (piles) => Object.fromEntries(Object.entries(piles).map(([k, v]) => [k, v.slice()]));

// Plays the log from the opening layout. Returns one frame per step
// ({ piles, up, act }), the first being the deal itself.
export function buildFrames({ suits, start, log }) {
  const faces = facesFor(suits);
  const piles = clone(start);
  const up = Array(104).fill(false);
  COLS.forEach(k => { const p = piles[k]; if (p.length) up[p[p.length - 1]] = true; });
  const top = (k) => piles[k][piles[k].length - 1];
  const flipTop = (k) => { const t = top(k); if (t != null) up[t] = true; };
  // King to Ace in one suit at the end of a column goes to the done pile
  const complete = (k) => {
    const p = piles[k];
    if (p.length < 13) return;
    const s = p.length - 13;
    for (let i = s; i < p.length; i++) {
      const f = faces[p[i]];
      if (!up[p[i]] || rankOf(f) !== 13 - (i - s) || suitOf(f) !== suitOf(faces[p[s]])) return;
    }
    piles.done.push(...p.splice(s).reverse());
    flipTop(k);
  };
  const frames = [{ piles: clone(piles), up: up.slice(), act: null }];
  for (const act of log) {
    if (act === 'd') {
      COLS.forEach(k => { const c = piles.s.pop(); if (c == null) return; up[c] = true; piles[k].push(c); });
      COLS.forEach(complete);
    } else {
      const [f, idx, t] = act.split(',').map(Number);
      const from = COLS[f], to = COLS[t];
      if (!from || !to || idx < 0 || idx >= piles[from].length) throw new Error('bad move ' + act);
      piles[to].push(...piles[from].splice(idx));
      flipTop(from);
      complete(to);
    }
    frames.push({ piles: clone(piles), up: up.slice(), act });
  }
  return frames;
}

// True when the log really does clear the deal (an old save, or one edited
// by hand, may not have a whole log).
export function wins(rep) {
  try { const f = buildFrames(rep); return f[f.length - 1].piles.done.length === 104; }
  catch { return false; }
}

export const listReplays = () => { const v = store.get(KEY); return Array.isArray(v) ? v : []; };
export function addReplay(rep) {
  if (!wins(rep)) return null;
  const entry = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), at: new Date().toISOString(), ...rep };
  store.set(KEY, [entry, ...listReplays()].slice(0, MAX));
  return entry;
}
export function deleteReplay(id) { store.set(KEY, listReplays().filter(r => r.id !== id)); }
