// Dens rules, kept free of the DOM.
//
// An n x n wood split into n patches. One fox lives in each row, each column
// and each patch, and no two foxes touch, not even at a corner. Every wood
// has exactly one answer.
export const LEVELS = {
  easy:   { label: 'Easy',   sub: '6 × 6', n: 6 },
  medium: { label: 'Medium', sub: '8 × 8', n: 8 },
  hard:   { label: 'Hard',   sub: '10 × 10', n: 10 },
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

// Grow a patch out from each fox, then, while a second answer exists, hand
// one of its cells to a neighbouring patch so that answer no longer works.
export function newWood(level) {
  const { n } = LEVELS[level];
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
