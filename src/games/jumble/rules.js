// Jumble rules, kept free of the DOM.
//
// A picture cut into squares with one missing. Slide squares into the gap
// until the picture is whole. at[p] is the piece in place p; piece n*n-1 is
// the gap, and every piece belongs in the place of the same number.
import { shuffled } from '../../core/squares.js';

export const LEVELS = {
  easy:   { label: 'Easy',   sub: '3 × 3', n: 3 },
  medium: { label: 'Medium', sub: '4 × 4', n: 4 },
  hard:   { label: 'Hard',   sub: '5 × 5', n: 5 },
};
export const solved = (at) => at.every((t, p) => t === p);
export const home = (at) => at.filter((t, p) => t === p && t !== at.length - 1).length;
const far = (t, p, n) => Math.abs(t % n - p % n) + Math.abs(Math.floor(t / n) - Math.floor(p / n));
// Half of all arrangements can't be slid straight: count the swaps they'd take.
export function solvable(at, n) {
  let odd = far(n * n - 1, at.indexOf(n * n - 1), n) % 2;
  const seen = new Set();
  at.forEach((_, i) => { for (let j = i, len = 0; !seen.has(j); j = at[j]) { seen.add(j); if (len++) odd ^= 1; } });
  return !odd;
}
export function newPicture(level) {
  const { n } = LEVELS[level];
  for (;;) {
    const at = shuffled([...Array(n * n).keys()]);
    if (!solvable(at, n)) { const [a, b] = [0, 1, 2].filter(p => at[p] !== n * n - 1); [at[a], at[b]] = [at[b], at[a]]; }
    if (home(at) <= n - 2 && at.reduce((a, t, p) => a + (t === n * n - 1 ? 0 : far(t, p, n)), 0) >= n * n * 1.2) return { n, at };
  }
}
// The places whose pieces move, nearest the gap first, when p is pushed; empty if it can't be.
export function push(at, p, n) {
  const g = at.indexOf(n * n - 1), [gx, gy, x, y] = [g % n, Math.floor(g / n), p % n, Math.floor(p / n)];
  if (p === g || (gx !== x && gy !== y)) return [];
  const d = Math.sign(x - gx) + Math.sign(y - gy) * n, out = [];
  for (let q = g + d; ; q += d) { out.push(q); if (q === p) return out; }
}
export function slide(at, p, n) {
  const a = at.slice(); let g = a.indexOf(n * n - 1);
  for (const q of push(at, p, n)) { a[g] = a[q]; a[q] = n * n - 1; g = q; }
  return a;
}
const nextTo = (p, n) => [p >= n && p - n, p % n < n - 1 && p + 1, p < n * n - n && p + n, p % n && p - 1].filter(q => q !== false && q !== 0 || q === 0 && (p === 1 || p === n));

// Pieces in the order to place them, a few at a time: the top row, the left
// column, and so on in, until a 3 by 3 corner is left.
function groups(n) {
  const out = [];
  for (let k = 0; n - k > 3; k++) {
    const row = [], col = [];
    for (let j = k; j < n; j++) row.push(k * n + j);
    for (let j = k + 1; j < n; j++) col.push(j * n + k);
    for (const line of [row, col]) { line.slice(0, -2).forEach(t => out.push([t])); out.push(line.slice(-2)); }
  }
  return out;
}
// The next few places to push, to get some more pieces home. A short way to
// the next group for the big sizes, the shortest way of all for the last nine.
export function advice(at, n) {
  if (solved(at)) return [];
  const kept = new Set(), gap = n * n - 1;
  for (const g of groups(n)) { if (g.some(t => at[t] !== t)) return reach(at, n, g, kept); g.forEach(t => kept.add(t)); }
  return finish(at, n, kept, gap);
}
function reach(at, n, group, kept) {
  const N = n * n, code = (s) => s.reduce((a, v) => a * N + v, 0);
  const start = [at.indexOf(N - 1), ...group.map(t => at.indexOf(t))], from = new Map([[code(start), null]]);
  for (let list = [start]; list.length;) {
    const next = [];
    for (const s of list) {
      if (group.every((t, k) => s[k + 1] === t)) { const way = []; for (let c = code(s); from.get(c); c = from.get(c)[0]) way.unshift(from.get(c)[1]); return way; }
      for (const q of nextTo(s[0], n)) {
        if (kept.has(q)) continue;
        const t = s.map((v, k) => k ? (v === q ? s[0] : v) : q), c = code(t);
        if (!from.has(c)) { from.set(c, [code(s), q]); next.push(t); }
      }
    }
    list = next;
  }
  return [];
}
function finish(at, n, kept, gap) {
  const cost = (a) => a.reduce((s, t, p) => s + (t === gap ? 0 : far(t, p, n)), 0);
  const seen = new Map([[at.join(), 0]]), pile = [[{ a: at, g: at.indexOf(gap), k: 0, up: null, q: -1 }]];
  // pile[f] holds positions that can't finish in fewer than f more pushes
  for (let f = 0; f < pile.length; f++) {
    while (pile[f]?.length) {
      const s = pile[f].pop();
      if (solved(s.a)) { const way = []; for (let x = s; x.up; x = x.up) way.unshift(x.q); return way; }
      if (seen.get(s.a.join()) < s.k) continue;
      for (const q of nextTo(s.g, n)) {
        if (kept.has(q)) continue;
        const a = s.a.slice(); a[s.g] = a[q]; a[q] = gap;
        const key = a.join(), k = s.k + 1;
        if ((seen.get(key) ?? 1e9) <= k) continue;
        seen.set(key, k);
        const e = Math.round((k + cost(a) - cost(at)) / 2);
        (pile[e] ||= []).push({ a, g: q, k, up: s, q });
      }
    }
    if (!pile[f + 1] && f + 1 < pile.length) pile[f + 1] = [];
  }
  return [];
}
