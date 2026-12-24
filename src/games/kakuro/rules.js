// Kakuro rules and puzzle maker, kept free of the DOM.
//
// The board is a square grid. Row 0 and column 0 are always clue squares;
// other squares are either clue (black) squares or white squares to fill.
// A "run" is an unbroken line of white squares across or down. Each run
// has a sum printed in the clue square before it, and holds the digits
// 1 to 9 with none repeated. Every puzzle made here has exactly one answer.
export const LEVELS = {
  easy: { label: 'Easy', sub: '5 × 5', n: 6, maxRun: 4, black: 0.18 },
  medium: { label: 'Medium', sub: '7 × 7', n: 8, maxRun: 5, black: 0.22 },
  hard: { label: 'Hard', sub: '9 × 9', n: 10, maxRun: 6, black: 0.24 },
};

const bits = (m) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
const digitsOf = (m) => { const out = []; for (let d = 1; d <= 9; d++) if (m & (1 << d)) out.push(d); return out; };

// COMBOS[len][sum]: every set of `len` different digits adding to `sum`, as bitmasks
export const COMBOS = (() => {
  const t = Array.from({ length: 10 }, () => Array.from({ length: 46 }, () => []));
  for (let m = 0; m < 1024; m += 2) {
    const ds = digitsOf(m);
    t[ds.length][ds.reduce((a, b) => a + b, 0)].push(m);
  }
  return t;
})();
export const combosFor = (len, sum) => (COMBOS[len] && COMBOS[len][sum]) || [];

// Find the runs of a layout. white[i] is true for squares to fill.
export function runsOf(white, n) {
  const runs = [];
  for (const [dr, dc, dir] of [[0, 1, 'across'], [1, 0, 'down']]) {
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const i = r * n + c;
      if (white[i]) continue;
      const cells = [];
      let rr = r + dr, cc = c + dc;
      while (rr < n && cc < n && white[rr * n + cc]) { cells.push(rr * n + cc); rr += dr; cc += dc; }
      if (cells.length) runs.push({ clue: i, dir, cells, sum: 0 });
    }
  }
  return runs;
}

// A random layout with half-turn symmetry. Runs are 2 to maxRun long and
// every white square is joined to every other. Black squares only go where
// they leave no white square on its own, so the grid stays full.
function makeLayout(lv, rnd) {
  const { n, maxRun, black } = lv;
  const twin = (i) => { const r = Math.floor(i / n), c = i % n; return (n - r) * n + (n - c); };
  const noSingles = (w) => runsOf(w, n).every(r => r.cells.length >= 2);
  const tryBlack = (w, i) => {
    const t = w.slice(); t[i] = false; t[twin(i)] = false;
    return noSingles(t) ? t : null;
  };
  for (let tries = 0; tries < 200; tries++) {
    let white = Array(n * n).fill(false);
    for (let r = 1; r < n; r++) for (let c = 1; c < n; c++) white[r * n + c] = true;
    // a few blacks scattered first, so long runs don't all break the same way
    const inner = (n - 1) * (n - 1);
    for (let k = 0; k < inner * black * 2; k++) {
      if (white.filter(Boolean).length <= inner * (1 - black)) break;
      const i = (1 + Math.floor(rnd() * (n - 1))) * n + 1 + Math.floor(rnd() * (n - 1));
      if (!white[i]) continue;
      const t = tryBlack(white, i);
      if (t) white = t;
    }
    // then cut every run that's still too long
    let stuck = false;
    for (let guard = 0; guard < 60; guard++) {
      const long = runsOf(white, n).filter(r => r.cells.length > maxRun);
      if (!long.length) break;
      const run = long[Math.floor(rnd() * long.length)];
      const spots = run.cells.slice().sort(() => rnd() - .5);
      let done = false;
      for (const i of spots) { const t = tryBlack(white, i); if (t) { white = t; done = true; break; } }
      if (!done) { stuck = true; break; }
    }
    if (stuck || !valid(white, n, maxRun)) continue;
    return white;
  }
  return null;
}
function valid(white, n, maxRun) {
  const runs = runsOf(white, n);
  if (runs.some(r => r.cells.length < 2 || r.cells.length > maxRun)) return false;
  const cells = white.map((w, i) => w ? i : -1).filter(i => i >= 0);
    // every white square in exactly one across and one down run
  const seen = new Set([cells[0]]), stack = [cells[0]];
  while (stack.length) {
    const i = stack.pop(), r = Math.floor(i / n), c = i % n;
    for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const rr = r + dr, cc = c + dc, j = rr * n + cc;
      if (rr < 0 || cc < 0 || rr >= n || cc >= n || !white[j] || seen.has(j)) continue;
      seen.add(j); stack.push(j);
    }
  }
  return seen.size === cells.length;
}

// Fill the white squares with digits, no repeats in any run.
function fill(white, n, runs, rnd) {
  const cellRuns = new Map();
  runs.forEach((run, k) => run.cells.forEach(i => { if (!cellRuns.has(i)) cellRuns.set(i, []); cellRuns.get(i).push(k); }));
  const cells = [...cellRuns.keys()];
  const vals = Array(n * n).fill(0), used = runs.map(() => 0);
  const pol = runs.map(() => rnd() < 0.5 ? 1 : -1);
  let steps = 0;
  function go(k) {
    if (k === cells.length) return true;
    if (++steps > 20000) return false;
    const i = cells[k], [a, b] = cellRuns.get(i);
    const free = ~(used[a] | used[b]);
    // Each run leans low or high. Sums made of small (or large) digits have
    // few ways to make them, which is what gives a puzzle one answer.
    const lean = pol[a] + pol[b];
    const ds = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => free & (1 << d))
      .map(d => [d, lean * (d - 5) + (rnd() * 2 - 1) * 3]).sort((x, y) => x[1] - y[1]).map(x => x[0]);
    for (const d of ds) {
      vals[i] = d; used[a] |= 1 << d; used[b] |= 1 << d;
      if (go(k + 1)) return true;
      used[a] &= ~(1 << d); used[b] &= ~(1 << d);
    }
    vals[i] = 0;
    return false;
  }
  return go(0) ? vals : null;
}

// ALLOW[len][sum][used]: the digits that can still go in a run which already
// holds `used`, worked out once per length and sum, then kept.
const ALLOW = COMBOS.map(bySum => bySum.map(() => null));
function allowTable(len, sum) {
  if (!ALLOW[len][sum]) {
    const t = new Int16Array(1024), sets = combosFor(len, sum);
    for (let used = 0; used < 1024; used += 2) {
      let allow = 0;
      for (const m of sets) if ((m & used) === used) allow |= m;
      t[used] = allow & ~used;
    }
    ALLOW[len][sum] = t;
  }
  return ALLOW[len][sum];
}
const BITS = Uint8Array.from({ length: 1024 }, (_, m) => bits(m));

// Count answers to a puzzle (stopping at `limit`). Clues only: runs with
// sums. Pass `out` (an array) to collect the answers found. The maker calls
// this hundreds of times per puzzle, so it sticks to flat arrays.
export function countSolutions(n, runs, limit = 2, out = null) {
  const at = new Map();
  runs.forEach((run, k) => run.cells.forEach(i => { if (!at.has(i)) at.set(i, []); at.get(i).push(k); }));
  const cells = [...at.keys()], N = cells.length;
  const A = Int16Array.from(cells, i => at.get(i)[0]), B = Int16Array.from(cells, i => at.get(i)[1]);
  const allow = runs.map(r => allowTable(r.cells.length, r.sum));
  const used = new Int16Array(runs.length), vals = new Uint8Array(N);
  let found = 0, steps = 0, gaveUp = false;
  function go() {
    if (++steps > 40000) { gaveUp = true; return true; }
    let best = -1, bestMask = 0, bestCount = 10;
    for (let x = 0; x < N; x++) {
      if (vals[x]) continue;
      const a = A[x], b = B[x], m = allow[a][used[a]] & allow[b][used[b]], c = BITS[m];
      if (c === 0) return false;
      if (c < bestCount) { best = x; bestMask = m; bestCount = c; if (c === 1) break; }
    }
    if (best < 0) {
      found++;
      if (out) { const s = Array(n * n).fill(0); cells.forEach((i, x) => { s[i] = vals[x]; }); out.push(s); }
      return found >= limit;
    }
    const a = A[best], b = B[best];
    for (let d = 1; d <= 9; d++) {
      const bit = 1 << d;
      if (!(bestMask & bit)) continue;
      vals[best] = d; used[a] |= bit; used[b] |= bit;
      const stop = go();
      used[a] &= ~bit; used[b] &= ~bit;
      if (stop) return true;
    }
    vals[best] = 0;
    return false;
  }
  go();
  return gaveUp ? Infinity : found;
}

// Remove white squares left without a partner across or down.
function prune(white, n) {
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < n * n; i++) {
      if (!white[i]) continue;
      const r = Math.floor(i / n), c = i % n;
      const h = (c > 0 && white[i - 1]) || (c < n - 1 && white[i + 1]);
      const v = (r > 0 && white[i - n]) || (r < n - 1 && white[i + n]);
      if (!h || !v) { white[i] = false; changed = true; }
    }
  }
}

// A new puzzle: { n, white, runs, solution }. A random fill almost never
// has one answer, so the fill is nudged: a square where another answer
// differs gets a different digit, kept when the puzzle has no more answers
// than before. If that stalls, one of those squares turns black instead.
export function newPuzzle(level, rnd = Math.random) {
  const lv = LEVELS[level], n = lv.n, minWhite = Math.round((n - 1) * (n - 1) * 0.5);
  const sumUp = (white, vals) => { const runs = runsOf(white, n); runs.forEach(run => { run.sum = run.cells.reduce((a, i) => a + vals[i], 0); }); return runs; };
  for (let tries = 0; tries < 40; tries++) {
    let white = makeLayout(lv, rnd);
    if (!white) continue;
    let vals = fill(white, n, runsOf(white, n), rnd);
    if (!vals) continue;
    let runs = sumUp(white, vals), sols = [];
    let count = countSolutions(n, runs, 30, sols);
    let stale = 0;
    for (let step = 0; step < 400 && count !== 1; step++) {
      if (count === Infinity) break;
      const diff = new Set();
      for (const s of sols) s.forEach((v, i) => { if (white[i] && v !== vals[i]) diff.add(i); });
      const pick = [...diff];
      if (!pick.length) break;
      if (stale > 40) {
        // stuck: black out a square that differs
        let next = null;
        for (const i of pick.sort(() => rnd() - .5)) {
          const w = white.slice(); w[i] = false; prune(w, n);
          if (w.filter(Boolean).length >= minWhite && valid(w, n, lv.maxRun)) { next = w; break; }
        }
        if (!next) break;
        white = next; vals = vals.map((v, i) => white[i] ? v : 0);
        runs = sumUp(white, vals); sols = []; count = countSolutions(n, runs, 30, sols); stale = 0;
        continue;
      }
      const i = pick[Math.floor(rnd() * pick.length)];
      const mine = runsOf(white, n).filter(r => r.cells.includes(i));
      let used = 0;
      for (const r of mine) for (const j of r.cells) if (j !== i) used |= 1 << vals[j];
      const free = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => !(used & (1 << d)) && d !== vals[i]);
      if (!free.length) { stale++; continue; }
      const v2 = vals.slice(); v2[i] = free[Math.floor(rnd() * free.length)];
      const r2 = sumUp(white, v2), s2 = [];
      const c2 = countSolutions(n, r2, 30, s2);
      if (c2 <= count) { if (c2 < count) stale = 0; else stale++; vals = v2; runs = r2; sols = s2; count = c2; }
      else stale++;
    }
    if (count === 1) return { n, white, runs, solution: vals.map((v, i) => white[i] ? v : 0) };
  }
  return null;
}

// The clue numbers to print in each clue square: { [i]: { across, down } }.
export function cluesOf(runs) {
  const out = {};
  for (const r of runs) (out[r.clue] ||= {})[r.dir] = r.sum;
  return out;
}
