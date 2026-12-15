// Ink Jars rules, with no DOM: dealing, pouring and a solver (for hints and
// to prove every deal can be finished).
export const CAP = 4;
export const LEVELS = {
  easy:   { label: 'Easy',   from: 4, to: 6,  empty: 2 },
  medium: { label: 'Medium', from: 6, to: 8,  empty: 2 },
  hard:   { label: 'Hard',   from: 6, to: 8,  empty: 1 },
};
// colours grow by one every 6 levels until the level's top
export const coloursFor = (level, number) => { const L = LEVELS[level]; return Math.min(L.to, L.from + Math.floor((number - 1) / 6)); };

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

const top = (j) => j[j.length - 1];
// how many layers of the top colour sit together at the top
export function topRun(j) {
  if (!j.length) return 0;
  let n = 1;
  while (n < j.length && j[j.length - 1 - n] === top(j)) n++;
  return n;
}
export const done = (j, cap = CAP) => j.length === 0 || (j.length === cap && topRun(j) === cap);
export const solved = (jars, cap = CAP) => jars.every(j => done(j, cap));

export function canPour(jars, a, b, cap = CAP) {
  if (a === b) return false;
  const A = jars[a], B = jars[b];
  if (!A.length || B.length >= cap) return false;
  return !B.length || top(B) === top(A);
}
// pour as much of the top run as fits; returns new jars and the amount
export function pour(jars, a, b, cap = CAP) {
  const out = jars.map(j => j.slice());
  const n = Math.min(topRun(out[a]), cap - out[b].length);
  for (let k = 0; k < n; k++) out[b].push(out[a].pop());
  return { jars: out, n };
}

// Moves worth trying, best first. Skips moves that can't help: emptying a
// single-colour jar into an empty one, or pouring out of a finished jar.
export function moves(jars, cap = CAP) {
  const out = [];
  jars.forEach((A, a) => {
    if (!A.length || done(A, cap)) return;
    const run = topRun(A), uniform = run === A.length;
    let triedEmpty = false;
    jars.forEach((B, b) => {
      if (!canPour(jars, a, b, cap)) return;
      if (!B.length) {
        if (uniform || triedEmpty) return;
        triedEmpty = true;
        out.push([a, b, 0]);
      } else {
        const n = Math.min(run, cap - B.length);
        // whole run lands = good; landing on a jar that's already one colour = better
        out.push([a, b, (n === run ? 2 : 0) + (topRun(B) === B.length ? 2 : 0) + (B.length + n === cap ? 1 : 0)]);
      }
    });
  });
  return out.sort((x, y) => y[2] - x[2]).map(([a, b]) => [a, b]);
}

const keyOf = (jars) => jars.map(j => j.join(',')).sort().join('|');

// Depth-first search with a visited set. Returns the list of moves, or null
// if none was found within `limit` positions.
export function solve(jars, cap = CAP, limit = 60000) {
  const seen = new Set();
  const path = [];
  let count = 0;
  function dfs(s) {
    if (solved(s, cap)) return true;
    if (++count > limit) return false;
    const k = keyOf(s);
    if (seen.has(k)) return false;
    seen.add(k);
    for (const [a, b] of moves(s, cap)) {
      path.push([a, b]);
      if (dfs(pour(s, a, b, cap).jars)) return true;
      path.pop();
      if (count > limit) return false;
    }
    return false;
  }
  return dfs(jars) ? path : null;
}

// A deal for level `number` on a difficulty: the same number always gives
// the same jars. Shuffled, then checked with the solver.
export function newGame(level, number) {
  const colours = coloursFor(level, number), L = LEVELS[level];
  // a rare deal that can't be done with the level's empty jars gets one more
  for (const empties of [L.empty, L.empty + 1])
  for (let attempt = 0; attempt < 300; attempt++) {
    const r = rng(number * 2654435761 + attempt * 97 + level.length * 13);
    const pool = [];
    for (let c = 0; c < colours; c++) for (let k = 0; k < CAP; k++) pool.push(c);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const jars = [];
    for (let c = 0; c < colours; c++) jars.push(pool.slice(c * CAP, c * CAP + CAP));
    for (let e = 0; e < empties; e++) jars.push([]);
    // no jar starts finished, and no jar starts with 3 of a kind
    if (jars.some(j => j.length && topRun(j) >= 3)) continue;
    const sol = solve(jars);
    if (sol) return { jars, par: sol.length };
  }
  // never reached in practice, but a deal must always come back
  const jars = Array.from({ length: colours }, (_, c) => Array(CAP).fill(c));
  jars[0][3] = 1; jars[1][3] = 0;
  jars.push([]);
  return { jars, par: 3 };
}
