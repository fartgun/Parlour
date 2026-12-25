// Keepers rules, kept free of the DOM.
//
// A square of numbers with a total for every row and column. Cross out
// numbers until what's left in each line adds up to its total. Every square
// can be worked out line by line, with no guessing.
export const LEVELS = {
  easy:   { label: 'Easy',   sub: '4 × 4', n: 4, keep: .58 },
  medium: { label: 'Medium', sub: '6 × 6', n: 6, keep: .55 },
  hard:   { label: 'Hard',   sub: '8 × 8', n: 8, keep: .52 },
};
export const OPEN = 0, OUT = 1, KEEP = 2;
export const line = (k, n) => k < n ? Array.from({ length: n }, (_, c) => k * n + c) : Array.from({ length: n }, (_, r) => r * n + k - n);

// What a line proves: the squares that are kept, or crossed out, in every way
// of making its total that fits what's known. Null if there's no way at all.
export function weigh(nums, total, known) {
  const n = nums.length, some = Array(n).fill(0);
  let ways = 0;
  for (let m = 0; m < 1 << n; m++) {
    let sum = 0, ok = true;
    for (let i = 0; i < n && ok; i++) {
      const on = m >> i & 1;
      if (on) sum += nums[i];
      if (known[i] && (known[i] === KEEP) !== !!on) ok = false;
    }
    if (!ok || sum !== total) continue;
    ways++;
    for (let i = 0; i < n; i++) some[i] += m >> i & 1;
  }
  if (!ways) return null;
  return { ways, sure: some.map((k, i) => known[i] ? 0 : k === ways ? KEEP : k === 0 ? OUT : 0) };
}
// Work a square out as far as the lines allow. `one` stops after the first
// line that proves anything and says which it was.
export function reason({ n, nums, totals }, start, { one = false } = {}) {
  const cells = start.slice();
  let rounds = 0;
  for (let moved = true; moved;) {
    moved = false; rounds++;
    let best = null;
    for (let k = 0; k < 2 * n; k++) {
      const at = line(k, n), w = weigh(at.map(i => nums[i]), totals[k], at.map(i => cells[i]));
      if (!w) return { cells, broken: k };
      if (!w.sure.some(Boolean)) continue;
      if (one) { if (!best || w.ways < best.ways) best = { ways: w.ways, k, at, sure: w.sure }; continue; }
      w.sure.forEach((v, x) => { if (v) cells[at[x]] = v; }); moved = true;
    }
    if (one) return { cells, found: best };
  }
  return { cells, rounds, done: cells.every(Boolean) };
}
export const totalsOf = (n, nums, kept) => Array.from({ length: 2 * n }, (_, k) => line(k, n).reduce((s, i) => s + (kept(i) ? nums[i] : 0), 0));

export function newSquare(level) {
  const { n, keep } = LEVELS[level], N = n * n;
  for (;;) {
    const nums = Array.from({ length: N }, () => 1 + Math.floor(Math.random() * 9));
    const ans = nums.map(() => Math.random() < keep ? KEEP : OUT);
    // every line loses something and keeps something
    if (Array.from({ length: 2 * n }, (_, k) => line(k, n).filter(i => ans[i] === KEEP).length).some(x => x < 1 || x > n - 1)) continue;
    for (let t = 0; t < 40; t++) {
      const totals = totalsOf(n, nums, i => ans[i] === KEEP);
      const got = reason({ n, nums, totals }, Array(N).fill(OPEN));
      if (got.done) return { n, nums, totals, ans };
      // change a number the lines couldn't settle
      const stuck = got.cells.map((v, i) => v ? -1 : i).filter(i => i >= 0);
      nums[stuck[Math.floor(Math.random() * stuck.length)]] = 1 + Math.floor(Math.random() * 9);
    }
  }
}
export const solved = (G) => totalsOf(G.n, G.nums, i => G.cells[i] !== OUT).every((t, k) => t === G.totals[k]);
