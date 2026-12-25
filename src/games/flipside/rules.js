// Flipside rules and the animals' play, kept free of the DOM.
//
// An 8x8 board. A move must trap a line of the other side's discs between
// the new disc and one already there; every trapped disc turns over. Stones
// belong to nobody and stop a line. Most discs at the end wins.
export const N = 8;
export const EMPTY = 0, SUN = 1, MOON = 2, STONE = 3; // you are the sun
export const other = (s) => 3 - s;

// ahead: turns the animal looks ahead. finish: squares left when it plays the
// board out exactly. slip: how often it just plays anywhere.
export const LEVELS = {
  easy:   { label: 'Easy',   sub: 'Frog', foe: 'Frog', art: 'frog', stones: 1 },
  medium: { label: 'Medium', sub: 'Fox',  foe: 'Fox',  art: 'fox',  stones: 2, ahead: 2, finish: 4, slip: .3 },
  hard:   { label: 'Hard',   sub: 'Owl',  foe: 'Owl',  art: 'owl',  stones: 2, ahead: 3, finish: 6, slip: .2 },
};

// the squares met going out from each square, one list per direction
const RAYS = Array.from({ length: 64 }, (_, i) => {
  const out = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const ray = [];
    for (let r = (i >> 3) + dr, c = (i & 7) + dc; r >= 0 && c >= 0 && r < 8 && c < 8; r += dr, c += dc) ray.push(r * 8 + c);
    if (ray.length > 1) out.push(ray);
  }
  return out;
});

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Stones come in pairs, opposite each other, so neither side is favoured.
export function newBoard(seed, pairs) {
  const b = Array(64).fill(EMPTY), rnd = rng(seed);
  b[27] = b[36] = MOON; b[28] = b[35] = SUN;
  const mid = new Set([18, 19, 20, 21, 26, 27, 28, 29, 34, 35, 36, 37, 42, 43, 44, 45]);
  for (let k = 0; k < pairs;) {
    const i = Math.floor(rnd() * 64);
    if (mid.has(i) || b[i] || [0, 7, 56, 63].includes(i)) continue;
    b[i] = b[63 - i] = STONE; k++;
  }
  return b;
}

// the discs a move turns over, nearest first along each line
export function flips(b, i, me) {
  if (b[i]) return [];
  const foe = 3 - me, out = [];
  for (const ray of RAYS[i]) {
    let k = 0;
    while (k < ray.length && b[ray[k]] === foe) k++;
    if (k && k < ray.length && b[ray[k]] === me) for (let j = 0; j < k; j++) out.push(ray[j]);
  }
  return out;
}
export function moves(b, me) {
  const out = [];
  for (let i = 0; i < 64; i++) if (!b[i] && flips(b, i, me).length) out.push(i);
  return out;
}
export function play(b, i, me) {
  const n = b.slice(); n[i] = me;
  for (const j of flips(b, i, me)) n[j] = me;
  return n;
}
export const count = (b, s) => b.reduce((n, v) => n + (v === s), 0);

// ---- choosing a move ---------------------------------------------------------
const CORNERS = [[0, 1, 8, 9], [7, 6, 15, 14], [56, 57, 48, 49], [63, 62, 55, 54]];
// How good a position looks for `me`: corners, then room to move, then not
// handing over a corner. Counting discs matters only at the very end.
function judge(b, me) {
  const foe = 3 - me;
  let s = 0;
  for (const [c, e1, e2, x] of CORNERS) {
    if (b[c] === me) s += 90; else if (b[c] === foe) s -= 90;
    else {
      if (b[x] === me) s -= 40; else if (b[x] === foe) s += 40;
      for (const e of [e1, e2]) if (b[e] === me) s -= 14; else if (b[e] === foe) s += 14;
    }
  }
  let edge = 0, open = 0;
  for (let i = 0; i < 64; i++) {
    const v = b[i]; if (v !== me && v !== foe) continue;
    const r = i >> 3, c = i & 7, sign = v === me ? 1 : -1;
    if (r === 0 || c === 0 || r === 7 || c === 7) edge += sign;
    // discs beside empty squares give the other side moves
    for (const ray of RAYS[i]) if (!b[ray[0]]) { open += sign; break; }
  }
  return s + edge * 4 - open * 3 + (moves(b, me).length - moves(b, foe).length) * 6;
}
const ORDER = [...Array(64).keys()].sort((a, b) => rank(b) - rank(a));
function rank(i) { return CORNERS.some(c => c[0] === i) ? 9 : CORNERS.some(c => c[3] === i) ? -9 : CORNERS.some(c => c.includes(i)) ? -5 : 0; }

function search(b, me, depth, lo, hi, passed, exact) {
  if (depth === 0) return judge(b, me);
  let any = false;
  for (const i of ORDER) {
    if (b[i]) continue;
    const f = flips(b, i, me); if (!f.length) continue;
    any = true;
    const n = b.slice(); n[i] = me; for (const j of f) n[j] = me;
    const v = -search(n, 3 - me, depth - 1, -hi, -lo, false, exact);
    if (v > lo) { lo = v; if (lo >= hi) return lo; }
  }
  if (any) return lo;
  if (passed) { const d = count(b, me) - count(b, 3 - me); return exact ? d : d * 1000; }
  return -search(b, 3 - me, depth, -hi, -lo, true, exact);
}
// The best move looking `depth` turns ahead, or right to the end once
// `finish` or fewer squares are left.
export function think(b, me, depth, finish = 0) {
  const left = count(b, EMPTY), exact = left <= finish;
  let best = -1, bv = -Infinity;
  for (const i of ORDER) {
    if (b[i] || !flips(b, i, me).length) continue;
    const v = -search(play(b, i, me), 3 - me, exact ? 99 : depth - 1, -1e9, -bv, false, exact);
    if (v > bv) { bv = v; best = i; }
  }
  return best;
}
export const WIDE_AWAKE = { ahead: 5, finish: 10, slip: 0 };
export function animalMove(b, level, rnd, sharp = false) {
  const can = moves(b, MOON);
  if (level === 'easy') {
    // Frog likes turning over lots of discs, and is easily distracted
    if (rnd() < .45) return can[Math.floor(rnd() * can.length)];
    return can.reduce((x, y) => flips(b, y, MOON).length > flips(b, x, MOON).length ? y : x);
  }
  const { ahead, finish, slip } = sharp && level === 'hard' ? WIDE_AWAKE : LEVELS[level];
  // it never slips past a corner, which would look silly
  const corner = can.some(i => CORNERS.some(c => c[0] === i));
  return !corner && rnd() < slip ? can[Math.floor(rnd() * can.length)] : think(b, MOON, ahead, finish);
}
