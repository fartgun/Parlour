// Plots rules, kept free of the DOM.
//
// Split an n x n garden into rectangular beds. Every bed holds exactly one
// number, and covers that many squares. Every garden has one answer.
import { pick, shuffled } from '../../core/squares.js';

export const LEVELS = {
  easy:   { label: 'Easy',   sub: '6 × 6', n: 6, most: 6 },
  medium: { label: 'Medium', sub: '8 × 8', n: 8, most: 9 },
  hard:   { label: 'Hard',   sub: '10 × 10', n: 10, most: 14 },
};
// a bed is { r, c, w, t }: its top left square, width and height
export const area = (b) => b.w * b.t;
export const holds = (b, i, n) => { const r = Math.floor(i / n), c = i % n; return r >= b.r && r < b.r + b.t && c >= b.c && c < b.c + b.w; };
export const squares = (b, n) => Array.from({ length: area(b) }, (_, k) => (b.r + Math.floor(k / b.w)) * n + b.c + k % b.w);
export const meets = (a, b) => a.r < b.r + b.t && b.r < a.r + a.t && a.c < b.c + b.w && b.c < a.c + a.w;
export const same = (a, b) => a.r === b.r && a.c === b.c && a.w === b.w && a.t === b.t;
// clues: [[square, number], ...]
export const cluesIn = (b, clues, n) => clues.filter(([i]) => holds(b, i, n));
export const right = (b, clues, n) => { const k = cluesIn(b, clues, n); return k.length === 1 && k[0][1] === area(b); };

// every bed a number could have, whatever the others do
export function choices([i, size], clues, n) {
  const r = Math.floor(i / n), c = i % n, out = [];
  for (let w = 1; w <= n; w++) {
    if (size % w || size / w > n) continue;
    const t = size / w;
    for (let r0 = Math.max(0, r - t + 1); r0 <= Math.min(r, n - t); r0++)
      for (let c0 = Math.max(0, c - w + 1); c0 <= Math.min(c, n - w); c0++) {
        const b = { r: r0, c: c0, w, t };
        if (cluesIn(b, clues, n).length === 1) out.push(b);
      }
  }
  return out;
}

// Answers to a garden (a bed for each clue, in order), up to `max` of them.
// Gives up and returns null after `limit` steps.
export function solve(clues, n, max = 2, limit = 20000) {
  const all = clues.map(k => choices(k, clues, n).map(b => ({ b, sq: squares(b, n) })));
  const taken = new Uint8Array(n * n), got = Array(clues.length).fill(null), out = [];
  let steps = 0;
  (function next(left) {
    if (out.length >= max || steps > limit) return;
    if (!left) { out.push(got.map(g => g.b)); return; }
    steps++;
    // the number, or the empty square, with the fewest beds to choose from
    let best = null;
    const cover = new Uint16Array(n * n);
    for (let k = 0; k < all.length; k++) {
      if (got[k]) continue;
      const fit = all[k].filter(o => o.sq.every(i => !taken[i]));
      if (!fit.length) return;
      fit.forEach(o => o.sq.forEach(i => cover[i]++));
      if (!best || fit.length < best.fit.length) best = { k, fit };
    }
    for (let i = 0; i < n * n; i++) if (!taken[i] && !cover[i]) return;
    for (const o of best.fit) {
      got[best.k] = o; o.sq.forEach(i => { taken[i] = 1; });
      next(left - 1);
      got[best.k] = null; o.sq.forEach(i => { taken[i] = 0; });
    }
  })(clues.length);
  return steps > limit ? null : out;
}

function split(n, most) {
  const own = Array(n * n).fill(-1), beds = [];
  for (let i = 0; i < n * n; i++) {
    if (own[i] >= 0) continue;
    const r = Math.floor(i / n), c = i % n;
    let room = 0;
    while (c + room < n && own[i + room] < 0) room++;
    const opts = [];
    for (let w = 1; w <= room; w++) for (let t = 1; r + t <= n && w * t <= most; t++) {
      if (w * t < 2 || w > 6 || t > 6) continue;
      // squarish beds are more fun to find than long strips
      const strip = Math.min(w, t) === 1 && w * t > 4;
      for (let k = 0; k < (strip ? 1 : 1 + Math.min(4, w * t >> 1)); k++) opts.push({ r, c, w, t });
    }
    if (!opts.length) return null;
    const b = pick(opts);
    squares(b, n).forEach(j => { own[j] = beds.length; });
    beds.push(b);
  }
  return beds;
}

export function newGarden(level) {
  const { n, most } = LEVELS[level];
  for (;;) {
    let beds = split(n, most);
    if (!beds) continue;
    if (Math.random() < .5) beds = beds.map(b => ({ r: b.c, c: b.r, w: b.t, t: b.w }));
    beds = shuffled(beds);
    let clues = beds.map(b => [pick(squares(b, n)), area(b)]);
    // two answers: move a number that has a different bed in each, and look again
    for (let k = 0; k < 24; k++) {
      const got = solve(clues, n);
      if (!got) break;
      if (got.length === 1) return { n, clues, ans: got[0] };
      const loose = clues.map((_, j) => j).filter(j => !same(got[0][j], got[1][j]));
      const j = pick(loose);
      clues = clues.map((c, x) => x === j ? [pick(squares(beds[j], n)), c[1]] : c);
    }
  }
}
