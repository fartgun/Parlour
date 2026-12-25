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

// Later levels put odd jars on the shelf. `X` says which, by jar number:
//   caps   how many layers fit (a flask holds two, so it can never be finished)
//   tags   the only colour a labelled jar takes
//   corks  how many jars must be finished before this one's cork comes out
// A plain level has no X at all. Jars added later have no entry and are plain.
export const capOf = (X, i) => X?.caps?.[i] ?? CAP;
export const tagOf = (X, i) => X?.tags?.[i] ?? null;
export const finished = (jars) => jars.filter(j => j.length === CAP && done(j)).length;
export const corkLeft = (X, jars, i) => X?.corks?.[i] ? Math.max(0, X.corks[i] - finished(jars)) : 0;

export function canPour(jars, a, b, X = null) {
  if (a === b) return false;
  const A = jars[a], B = jars[b];
  if (!A.length || B.length >= capOf(X, b)) return false;
  if (X) {
    if (corkLeft(X, jars, a) || corkLeft(X, jars, b)) return false;
    const tag = tagOf(X, b);
    if (tag != null && tag !== top(A)) return false;
  }
  return !B.length || top(B) === top(A);
}
// pour as much of the top run as fits; returns new jars and the amount
export function pour(jars, a, b, X = null) {
  const out = jars.map(j => j.slice());
  const n = Math.min(topRun(out[a]), capOf(X, b) - out[b].length);
  for (let k = 0; k < n; k++) out[b].push(out[a].pop());
  return { jars: out, n };
}

// Two jars of the same kind are interchangeable; a plain jar's kind is ''.
const kindOf = (X, i) => !X ? '' : (capOf(X, i) === CAP ? '' : 'f' + capOf(X, i)) + (tagOf(X, i) == null ? '' : 't' + tagOf(X, i));

// Moves worth trying, best first. Skips moves that can't help: emptying a
// single-colour jar into an empty one of the same kind, or pouring out of a
// finished jar.
export function moves(jars, X = null) {
  const out = [];
  jars.forEach((A, a) => {
    if (!A.length || done(A)) return;
    const run = topRun(A), uniform = run === A.length;
    const triedEmpty = new Set();
    jars.forEach((B, b) => {
      if (!canPour(jars, a, b, X)) return;
      const cap = capOf(X, b);
      if (!B.length) {
        const kind = kindOf(X, b);
        if (triedEmpty.has(kind) || (uniform && (kind === kindOf(X, a) || cap < CAP))) return;
        triedEmpty.add(kind);
        // into its own labelled jar is always worth a try; a flask is a stopgap
        out.push([a, b, tagOf(X, b) != null ? 4 : 0]);
      } else {
        const n = Math.min(run, cap - B.length);
        // whole run lands = good; landing on a jar that's already one colour = better
        out.push([a, b, (n === run ? 2 : 0) + (topRun(B) === B.length ? 2 : 0) + (B.length + n === cap ? 1 : 0)]);
      }
    });
  });
  return out.sort((x, y) => y[2] - x[2]).map(([a, b]) => [a, b]);
}

// corks count finished jars, so a corked jar's number belongs in the key
const keyOf = (jars, X) => jars.map((j, i) => (X ? kindOf(X, i) + (X.corks?.[i] ? 'c' + X.corks[i] : '') + ':' : '') + j.join(',')).sort().join('|');

// Depth-first search with a visited set. Returns the list of moves, or null
// if none was found within `limit` positions.
export function solve(jars, X = null, limit = 60000) {
  const seen = new Set();
  const path = [];
  let count = 0;
  function dfs(s) {
    if (solved(s)) return true;
    if (++count > limit) return false;
    const k = keyOf(s, X);
    if (seen.has(k)) return false;
    seen.add(k);
    for (const [a, b] of moves(s, X)) {
      path.push([a, b]);
      if (dfs(pour(s, a, b, X).jars)) return true;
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

// ---------- the twists ----------
// Levels past `from` (where the player stood when twists arrived) bring in
// one new idea at a time, with plain levels between, then mix them. Every
// tenth level finishes a page and carries two at once.
export const TWISTS = {
  hidden: { name: 'Hidden ink', note: 'Layers marked ? show their colour once they reach the top.' },
  tag:    { name: 'Labelled jar', note: 'A jar with a label only takes the colour on it.' },
  flask:  { name: 'Little flask', note: 'The flask holds two layers. It has to be empty at the end.' },
  cork:   { name: 'Corked jar', note: 'A cork comes out once you have finished as many jars as it says.' },
};
export const PAGE = 10;
const COURSE = [['hidden'], ['hidden'], [], ['tag'], ['tag'], [], ['flask'], ['flask'], [], ['cork'], ['cork'], []];
export function twistsFor(level, number, from) {
  if (from == null || number < from) return [];
  // a new player gets three plain levels first
  const rel = number - from, t = Math.min(rel, number - 4);
  if (t < 0) return [];
  const r = rng(rel * 40503 + level.length * 977 + 5);
  const known = Object.keys(TWISTS).filter(k => COURSE.findIndex(c => c.includes(k)) <= t);
  const some = (n) => { const bag = known.slice(), out = []; while (out.length < n && bag.length) out.push(bag.splice(Math.floor(r() * bag.length), 1)[0]); return out; };
  if (rel % PAGE === PAGE - 1) return some(2);
  if (t < COURSE.length) return COURSE[t];
  const x = r();
  return some(x < .25 ? 0 : x < .8 ? 1 : 2);
}

// A level with twists. Same number, same jars, for as long as `from` stands.
export function twistGame(level, number, from) {
  const twists = twistsFor(level, number, from);
  if (!twists.length) return newGame(level, number);
  const colours = coloursFor(level, number), L = LEVELS[level], hard = level === 'hard';
  const has = (k) => twists.includes(k);
  for (let attempt = 0; attempt < 400; attempt++) {
    const r = rng(number * 2654435761 + attempt * 97 + level.length * 13 + 71);
    const pool = [];
    for (let c = 0; c < colours; c++) for (let k = 0; k < CAP; k++) pool.push(c);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const jars = [];
    for (let c = 0; c < colours; c++) jars.push(pool.slice(c * CAP, c * CAP + CAP));
    if (jars.some(j => topRun(j) >= 3)) continue;
    const X = {};
    // the flask and the labelled jar stand in for one of the empty jars, or
    // on Hard, which has only one, beside it
    let plain = L.empty;
    const extra = [];
    if (has('tag')) extra.push('tag');
    if (has('flask')) extra.push('flask');
    if (extra.length && !hard) plain = 1;
    // after a good few tries, one more empty jar
    if (attempt >= 200) plain++;
    for (let e = 0; e < plain; e++) jars.push([]);
    for (const k of extra) {
      if (k === 'tag') (X.tags = X.tags || {})[jars.length] = Math.floor(r() * colours);
      else (X.caps = X.caps || {})[jars.length] = 2;
      jars.push([]);
    }
    if (has('cork')) {
      const at = Math.floor(r() * colours);
      X.corks = { [at]: hard ? 2 : 1 };
      if (hard && r() < .5) X.corks[(at + 1 + Math.floor(r() * (colours - 1))) % colours] = 1;
    }
    const sol = solve(jars, X, 15000);
    if (!sol) continue;
    if (has('hidden')) {
      // how many layers at the bottom of each jar start out covered
      X.hidden = jars.map((j) => !j.length ? 0 : level === 'easy' ? (r() < .5 ? 2 : 0) : level === 'medium' ? 2 : 3);
      if (!X.hidden.some(Boolean)) X.hidden[0] = 2;
      X.hidden = X.hidden.map((n, i) => shown(jars[i], n));
    }
    return { jars, par: sol.length, X, twists };
  }
  return newGame(level, number);
}
// covered layers left in a jar: the top one, and any of its colour joined on
// below it, always show
export const shown = (j, hidden) => Math.min(hidden, Math.max(0, j.length - topRun(j)));
