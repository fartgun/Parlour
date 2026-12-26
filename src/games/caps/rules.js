// Caps rules, kept free of the DOM.
//
// Mushroom caps threaded on stalks. Move the top cap, and any of the same
// colour right under it, onto an empty stalk or onto a cap of that colour.
// A stalk that's full of one colour is done. Some stalks are short, and on
// harder levels a cap's colour can't be seen until it has been on top.
import { pick, shuffled } from '../../core/squares.js';

export const LEVELS = {
  easy:   { label: 'Easy',   sub: '5 colours', colours: 5, high: 4, spare: [4, 4], hide: 0 },
  medium: { label: 'Medium', sub: '7 colours', colours: 7, high: 4, spare: [4, 2], hide: .4 },
  hard:   { label: 'Hard',   sub: '8 colours', colours: 8, high: 5, spare: [5, 3], hide: .75 },
};
const top = (s) => s[s.length - 1];
export function run(s) { let n = s.length ? 1 : 0; while (n && n < s.length && s[s.length - 1 - n] === top(s)) n++; return n; }
export const whole = (G, i, s = G.stalks) => s[i].length === G.high && run(s[i]) === G.high;
export const solved = (G, s = G.stalks) => s.every((c, i) => !c.length || whole(G, i, s));
// how many caps would move from a to b (0 if they can't)
export function fits(G, a, b, s = G.stalks) {
  const A = s[a], B = s[b];
  if (a === b || !A.length || whole(G, a, s) || (B.length && top(B) !== top(A))) return 0;
  return Math.min(run(A), G.room[b] - B.length);
}
// Caps that are seen come off as a run, but a hidden one of the same colour
// stops it: nobody knew it was there.
export function lift(G, a) {
  const A = G.stalks[a];
  let n = 1;
  while (n < run(A) && !G.hid[a][A.length - 1 - n]) n++;
  return A.length ? n : 0;
}
export const canMove = (G, a, b) => Math.min(fits(G, a, b), lift(G, a));
export function move(G, a, b) {
  const n = canMove(G, a, b), stalks = G.stalks.map(s => s.slice()), hid = G.hid.map(s => s.slice());
  for (let k = 0; k < n; k++) { stalks[b].push(stalks[a].pop()); hid[a].pop(); hid[b].push(0); }
  const found = hid[a].length && hid[a].at(-1) ? hid[a].length - 1 : -1;
  if (found >= 0) hid[a][found] = 0;
  return { stalks, hid, n, found };
}
export const stuck = (G) => !G.stalks.some((_, a) => G.stalks.some((B, b) => canMove(G, a, b) && !(run(G.stalks[a]) === G.stalks[a].length && !B.length)));

// Depth-first with a memory of where it has been. It may look under hidden
// caps, so it's only for making deals and giving hints.
export function solve(G, limit = 25000) {
  const seen = new Set(), path = [];
  let steps = 0;
  const go = (s) => {
    if (solved(G, s)) return true;
    if (++steps > limit) return false;
    const key = s.map((c, i) => G.room[i] + ':' + c.join('')).sort().join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    const opts = [];
    s.forEach((A, a) => {
      const tried = new Set();
      s.forEach((B, b) => {
        const n = fits(G, a, b, s), all = run(A);
        if (!n) return;
        if (!B.length) { if (all === A.length && G.room[b] <= G.room[a] || tried.has(G.room[b])) return; tried.add(G.room[b]); }
        opts.push([(n === all ? 4 : 0) + (B.length ? 3 : 0) + (run(B) === B.length && B.length ? 2 : 0) + (all === A.length ? 2 : 0), a, b, n]);
      });
    });
    for (const [, a, b, n] of opts.sort((x, y) => y[0] - x[0])) {
      const t = s.map(c => c.slice());
      for (let k = 0; k < n; k++) t[b].push(t[a].pop());
      path.push([a, b, n]);
      if (go(t)) return true;
      path.pop();
      if (steps > limit) return false;
    }
    return false;
  };
  return go(G.stalks) ? path : null;
}

// Hints stick to one plan for as long as it's followed. Working out a new way
// after every move could lead round in circles.
const where = (G) => JSON.stringify(G.stalks);
export function advice(G, plan) {
  if (plan?.at === where(G) && plan.way.length) return plan;
  const way = solve(G);
  return way?.length ? { at: where(G), way } : null;
}
// The plan after n caps went from a to b, or null if that wasn't the plan.
// A hidden cap can cut a move short, and then the same move comes again.
export function followed(plan, a, b, n, G) {
  const [first, ...rest] = plan?.way || [];
  if (!first || first[0] !== a || first[1] !== b) return null;
  return { at: where(G), way: n < first[2] ? [[a, b, first[2] - n], ...rest] : rest };
}

export function newPatch(level) {
  const { colours, high, spare, hide } = LEVELS[level];
  for (;;) {
    const caps = shuffled(Array.from({ length: colours * high }, (_, i) => i % colours));
    const stalks = Array.from({ length: colours }, (_, c) => caps.slice(c * high, c * high + high));
    if (stalks.some(s => run(s) > 2)) continue;
    const G = { high, room: [...stalks.map(() => high), ...spare], stalks: [...stalks, ...spare.map(() => [])] };
    if (!solve(G, 6000)) continue;
    G.hid = G.stalks.map(s => s.map((_, k) => k < s.length - 1 && Math.random() < hide ? 1 : 0));
    G.ink = shuffled([...Array(8).keys()]).slice(0, colours);
    return G;
  }
}
