// Dots and Boxes rules and the animals' play. Lines are numbered: the ones
// going across first, row by row, then the ones going down.
import { checked, rng, pick, shuffled } from '../../core/dice.js';

export const LEVELS = {
  easy:   { label: 'Easy',   sub: 'Hedgehog', foe: 'Hedgehog', art: 'hedgehog', n: 4 },
  medium: { label: 'Medium', sub: 'Fox', foe: 'Fox', art: 'fox', n: 5 },
  hard:   { label: 'Hard',   sub: 'Owl', foe: 'Owl', art: 'owl', n: 6 },
  pair:   { label: '2P', sub: 'One phone', casual: true, n: 5 },
};
const SHAPES = {};
// the four lines round each box, and the one or two boxes beside each line
export function shape(n) {
  if (SHAPES[n]) return SHAPES[n];
  const across = n * (n + 1), sides = [], beside = Array.from({ length: across * 2 }, () => []);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const l = [r * n + c, (r + 1) * n + c, across + r * (n + 1) + c, across + r * (n + 1) + c + 1];
    l.forEach(e => beside[e].push(sides.length)); sides.push(l);
  }
  return (SHAPES[n] = { across, sides, beside, lines: across * 2 });
}
// lines: 0 not drawn, 1 or 2 who drew it, 3 there from the start. own: the same for boxes
export function newGame(seed, level) {
  const { n } = LEVELS[level], T = shape(n), rnd = rng(seed);
  const S = { n, lines: Array(T.lines).fill(0), own: Array(n * n).fill(0), turn: 0, last: -1, over: null };
  // a few hedges are already there, so no two games open the same way
  let left = n + 1;
  for (const e of shuffled([...S.lines.keys()], rnd)) {
    if (!left) break;
    if (T.beside[e].some(b => sidesOf(S, T, b) > 0)) continue;
    S.lines[e] = 3; left--;
  }
  return S;
}
const sidesOf = (S, T, b) => { let k = 0; for (const e of T.sides[b]) if (S.lines[e]) k++; return k; };
export const count = (S, who) => S.own.reduce((k, v) => k + (v === who + 1), 0);
export const moves = (S) => S.over ? [] : S.lines.flatMap((v, e) => v ? [] : [e]);
export const closes = (S, e) => { const T = shape(S.n); return T.beside[e].filter(b => sidesOf(S, T, b) === 3); };

function apply(S, e) {
  const got = closes(S, e), N = { ...S, lines: S.lines.slice(), own: S.own.slice(), last: e };
  N.lines[e] = S.turn + 1;
  for (const b of got) N.own[b] = S.turn + 1;
  if (!got.length) N.turn = 1 - S.turn; // closing a box earns another go
  if (N.own.every(Boolean)) { const a = count(N, 0), f = count(N, 1); N.over = { win: a === f ? -1 : a > f ? 0 : 1 }; }
  return N;
}
export const play = checked(moves, apply);

// ---- choosing a move ---------------------------------------------------------
const takes = (S) => moves(S).filter(e => closes(S, e).length);
// a line that doesn't leave a box with three sides
const safe = (S) => { const T = shape(S.n); return moves(S).filter(e => T.beside[e].every(b => sidesOf(S, T, b) < 2)); };
// how many boxes whoever is to play could take in a row
function haul(S) {
  let k = 0;
  for (let t; !S.over && (t = takes(S)).length;) { k += closes(S, t[0]).length; S = apply(S, t[0]); }
  return { k, S };
}
function cheapest(S, rnd) {
  let best = Infinity, top = [];
  for (const e of moves(S)) { const { k } = haul(apply(S, e)); if (k < best) { best = k; top = [e]; } else if (k === best) top.push(e); }
  return { e: pick(top, rnd), cost: best };
}
// With only long runs left, taking all but the last two boxes makes the other
// side open the next run. Returns the line that leaves those two, if it pays.
function leaveTwo(S, rnd) {
  const { k, S: after } = haul(S);
  if (k !== 2 || after.over || safe(after).length || cheapest(after, rnd).cost < 3) return null;
  return moves(S).find(e => { if (closes(S, e).length) return false; const N = apply(S, e), t = takes(N); return t.length && haul(N).k === 2 && t.some(x => closes(N, x).length === 2); }) ?? null;
}
export function bot(S, level, rnd) {
  const t = takes(S);
  if (level === 'easy') {
    if (t.length && rnd() < .85) return pick(t, rnd);
    const s = safe(S);
    return s.length && rnd() < .6 ? pick(s, rnd) : pick(moves(S), rnd);
  }
  if (level === 'medium') {
    if (t.length) return pick(t, rnd);
    const s = safe(S);
    return s.length && rnd() < .93 ? pick(s, rnd) : cheapest(S, rnd).e;
  }
  if (t.length) { const e = leaveTwo(S, rnd); return e ?? t[0]; }
  const s = safe(S);
  return s.length ? pick(s, rnd) : cheapest(S, rnd).e;
}
