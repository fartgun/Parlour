// Dens rules, kept free of the DOM.
//
// An n x n wood split into n patches. One fox lives in each row, each column
// and each patch, and no two foxes touch, not even at a corner. Every wood
// has exactly one answer, and it can be reasoned out without ever guessing.
// sets: how many patches (or lines) a wood may ask you to weigh up together
export const LEVELS = {
  easy:   { label: 'Easy',   sub: '6 × 6', n: 6, sets: 1 },
  medium: { label: 'Medium', sub: '8 × 8', n: 8, sets: 2 },
  hard:   { label: 'Hard',   sub: '10 × 10', n: 10, sets: 3 },
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
function shuffled(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const sides = (i, n) => {
  const r = Math.floor(i / n), c = i % n, out = [];
  if (r) out.push(i - n); if (c) out.push(i - 1); if (c < n - 1) out.push(i + 1); if (r < n - 1) out.push(i + n);
  return out;
};

// Answers to a wood, as the fox's column in each row. Stops at `max`.
// `keep(answer)` can turn one down.
export function solve(patch, n, max = 2, keep = () => true) {
  const out = [], cols = [];
  let usedC = 0, usedP = 0;
  // patches that must have their fox by the time each row is done
  const due = Array(n + 1).fill(0);
  for (let p = 0; p < n; p++) due[Math.floor(patch.lastIndexOf(p) / n) + 1] |= 1 << p;
  for (let r = 1; r <= n; r++) due[r] |= due[r - 1];
  (function row(r) {
    if (due[r] & ~usedP) return;
    if (r === n) { if (keep(cols)) out.push(cols.slice()); return; }
    for (let c = 0; c < n && out.length < max; c++) {
      const p = patch[r * n + c];
      if (usedC >> c & 1 || usedP >> p & 1 || (r && Math.abs(cols[r - 1] - c) < 2)) continue;
      cols.push(c); usedC |= 1 << c; usedP |= 1 << p;
      row(r + 1);
      cols.pop(); usedC &= ~(1 << c); usedP &= ~(1 << p);
    }
  })(0);
  return out;
}

function randomAnswer(n) {
  for (;;) {
    const cols = shuffled([...Array(n).keys()]);
    if (cols.every((c, r) => !r || Math.abs(c - cols[r - 1]) > 1)) return cols;
  }
}
// is patch p still in one piece without cell i?
function holds(patch, n, p, i) {
  const cells = patch.map((q, j) => q === p && j !== i ? j : -1).filter(j => j >= 0);
  if (!cells.length) return false;
  const seen = new Set([cells[0]]), stack = [cells[0]];
  while (stack.length) for (const j of sides(stack.pop(), n)) if (patch[j] === p && j !== i && !seen.has(j)) { seen.add(j); stack.push(j); }
  return seen.size === cells.length;
}

// A wood for this level, dealt again until it can be reasoned out.
export function newWood(level) {
  const { n, sets } = LEVELS[level];
  for (let k = 0; ; k++) {
    const w = growWood(n);
    const done = (k) => reason(w.patch, n, [], [], { sets: k }).foxes.length === n;
    // a Hard wood should need the last kind of step (but don't look for ever)
    if (done(sets) && (sets < 3 || k > 4 || !done(1))) return w;
  }
}

// Grow a patch out from each fox, then, while a second answer exists, hand
// one of its cells to a neighbouring patch so that answer no longer works.
function growWood(n) {
  for (;;) {
    const ans = randomAnswer(n), home = ans.map((c, r) => r * n + c);
    const patch = Array(n * n).fill(-1), size = Array(n).fill(1);
    home.forEach((i, p) => { patch[i] = p; });
    // some patches stay small, which gives a way in
    const want = home.map(() => .25 + Math.random() * 1.4);
    for (let left = n * n - n; left;) {
      const edge = [];
      patch.forEach((p, i) => { if (p < 0) for (const j of sides(i, n)) if (patch[j] >= 0) edge.push([i, patch[j]]); });
      const low = Math.min(...edge.map(([, p]) => size[p] / want[p]));
      const [i, p] = pick(edge.filter(([, q]) => size[q] / want[q] <= low + 1));
      patch[i] = p; size[p]++; left--;
    }
    for (let k = 0; k < 160; k++) {
      const [alt] = solve(patch, n, 1, a => a.some((c, r) => c !== ans[r]));
      if (!alt) return { n, patch, ans: home };
      const moves = [];
      alt.forEach((c, r) => {
        const i = r * n + c;
        if (home.includes(i) || !holds(patch, n, patch[i], i)) return;
        for (const j of sides(i, n)) if (patch[j] !== patch[i]) moves.push([i, patch[j]]);
      });
      if (!moves.length) break;
      const [i, p] = pick(moves); patch[i] = p;
    }
  }
}

// ---- working it out ----------------------------------------------------------
// The rows, columns and patches of a wood, each a list of squares.
export function units(patch, n) {
  const out = [];
  for (let k = 0; k < n; k++) out.push({ kind: 'row', k, cells: Array.from({ length: n }, (_, c) => k * n + c) });
  for (let k = 0; k < n; k++) out.push({ kind: 'column', k, cells: Array.from({ length: n }, (_, r) => r * n + k) });
  for (let k = 0; k < n; k++) out.push({ kind: 'patch', k, cells: patch.map((p, i) => p === k ? i : -1).filter(i => i >= 0) });
  return out;
}

// Work forward from the foxes and crosses already down, the way a person
// would, by three kinds of step:
//   only: a row, column or patch has one square left, so its fox is there
//   rob:  a fox here would leave some row, column or patch with nowhere to go
//   set:  a few patches fit in just as many lines (or the other way round),
//         so nothing else can use those
// Returns the steps in order and every fox found. `one` stops at the next fox.
export function reason(patch, n, foxes = [], crosses = [], { sets = 3, one = false } = {}) {
  const open = Array(n * n).fill(true), U = units(patch, n), found = foxes.slice(), steps = [];
  crosses.forEach(i => { open[i] = false; });
  const settle = (i) => { shuts(patch, n, i).forEach(j => { open[j] = false; }); };
  foxes.forEach(settle);
  const left = () => U.filter(u => !u.cells.some(i => found.includes(i))).map(u => ({ ...u, room: u.cells.filter(i => open[i]) }));
  const cut = (how, why, gone) => { gone.forEach(i => { open[i] = false; }); steps.push({ how, why, gone }); };
  for (;;) {
    const todo = left();
    if (!todo.length || todo.some(u => !u.room.length)) break;
    const only = todo.filter(u => u.room.length === 1).sort((a, b) => b.k - a.k)[0];
    if (only) {
      const i = only.room[0];
      found.push(i); settle(i); steps.push({ how: 'only', why: [only], fox: i });
      if (one) break;
      continue;
    }
    if (rob(todo) || (sets > 1 && set(todo))) continue;
    break;
  }
  return { foxes: found, steps };

  function rob(todo) {
    for (const u of todo.sort((a, b) => a.room.length - b.room.length)) {
      const [a, ...rest] = u.room.map(i => shuts(patch, n, i).filter(j => open[j]));
      const gone = a.filter(j => !u.room.includes(j) && rest.every(s => s.includes(j)));
      if (gone.length) { cut('rob', [u], gone); return true; }
    }
    return false;
  }
  function set(todo) {
    const patches = todo.filter(u => u.kind === 'patch');
    for (let size = 2; size <= sets; size++) for (const kind of ['row', 'column']) {
      const lines = todo.filter(u => u.kind === kind);
      const line = (i) => kind === 'row' ? Math.floor(i / n) : i % n;
      // `size` patches in as many lines, then `size` lines in as many patches
      for (const [from, of] of [[patches, line], [lines, (i) => patch[i]]]) {
        for (const group of combos(from, size)) {
          const into = new Set(group.flatMap(u => u.room.map(of)));
          if (into.size !== size) continue;
          const mine = new Set(group.flatMap(u => u.room));
          const gone = open.map((o, i) => o && !mine.has(i) && into.has(of(i)) && !found.includes(i) ? i : -1).filter(i => i >= 0);
          if (gone.length) { cut('set', group, gone); return true; }
        }
      }
    }
    return false;
  }
}
function combos(a, k, from = 0) {
  if (!k) return [[]];
  const out = [];
  for (let i = from; i <= a.length - k; i++) for (const rest of combos(a, k - 1, i + 1)) out.push([a[i], ...rest]);
  return out;
}

// squares a fox at i rules out
export function shuts(patch, n, i) {
  const r = Math.floor(i / n), c = i % n, out = [];
  for (let j = 0; j < n * n; j++) {
    if (j === i) continue;
    const rr = Math.floor(j / n), cc = j % n;
    if (rr === r || cc === c || patch[j] === patch[i] || (Math.abs(rr - r) < 2 && Math.abs(cc - c) < 2)) out.push(j);
  }
  return out;
}
export function clashes(patch, n, foxes) {
  const bad = new Set();
  for (const i of foxes) { const s = new Set(shuts(patch, n, i)); for (const j of foxes) if (s.has(j)) { bad.add(i); bad.add(j); } }
  return bad;
}
