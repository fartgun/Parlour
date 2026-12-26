// Darts against an animal: count down to exactly nothing, three darts a turn.
// Go past it and the whole turn counts for nothing. On Hard you must finish
// on a double (the thin outer ring, or the bull).
import { rnd, wobble } from '../../core/chance.js';

export const WIDE = 96, TALL = 122, CX = 48, CY = 48;
export const RING = { bull: 2.7, outer: 6, treble: [22.5, 26.5], double: [36, 40] };
export const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
// sway: how far your hand drifts; miss: how far off the animal's darts land
export const LEVELS = {
  easy: { label: 'Easy', sub: '101', from: 101, sway: 2.4, miss: 9.5, double: false },
  medium: { label: 'Medium', sub: '201', from: 201, sway: 3.8, miss: 6, double: false },
  hard: { label: 'Hard', sub: '301', from: 301, sway: 4.6, miss: 3.4, double: true },
  pair: { label: '2 players', sub: 'One phone', casual: true, from: 201, sway: 3.2, double: false },
};
export const FOES = { easy: ['redpanda', 'Panda'], medium: ['cat', 'Cat'], hard: ['dragon', 'Dragon'] };
export const FLY = 26, REST = 130, PONDER = 95; // ticks

export function newGame(level, seed) {
  const n = LEVELS[level].from;
  return { r: seed, level, left: [n, n], start: n, turn: 0, phase: 'aim', darts: [], thrown: [0, 0], wait: 0, over: 0, bust: false, turnSeed: seed % 100 };
}
const onAuto = (S) => S.turn === 1 && !LEVELS[S.level].casual;

// What a dart at (x, y) scores: { n, times, score }
export function value(x, y) {
  const dx = x - CX, dy = y - CY, d = Math.hypot(dx, dy);
  if (d <= RING.bull) return { n: 25, times: 2, score: 50 };
  if (d <= RING.outer) return { n: 25, times: 1, score: 25 };
  if (d > RING.double[1]) return { n: 0, times: 0, score: 0 };
  const n = ORDER[((Math.round(Math.atan2(dx, -dy) / (Math.PI / 10)) % 20) + 20) % 20];
  const times = d >= RING.double[0] ? 2 : d >= RING.treble[0] && d <= RING.treble[1] ? 3 : 1;
  return { n, times, score: n * times };
}
export const nameOf = (v) => !v.score ? 'Miss' : v.score === 50 ? 'Bull!' : v.times === 3 ? `Treble ${v.n}` : v.times === 2 ? `Double ${v.n}` : String(v.score);
// the middle of a bed
export function bed(n, times) {
  if (n === 25) return [CX, CY];
  const a = ORDER.indexOf(n) * Math.PI / 10, r = times === 3 ? 24.5 : times === 2 ? 38 : 31;
  return [CX + Math.sin(a) * r, CY - Math.cos(a) * r];
}
// What to aim for with `left` to go: [number, times]
export function best(left, double) {
  if (double) {
    if (left === 50) return [25, 2];
    if (left <= 40 && left % 2 === 0) return [left / 2, 2];
    if (left <= 60) { for (const leave of [32, 40, 36, 16, 24, 20, 8, 12, 4, 2]) if (left - leave > 0 && left - leave <= 20) return [left - leave, 1]; return [20, 1]; }
    return left - 60 === 1 || left === 60 ? [19, 3] : [20, 3];
  }
  if (left <= 20) return [left, 1];
  if (left === 50) return [25, 2];
  if (left < 40) return [left - 20 > 20 ? 20 : Math.min(20, left - 1), 1];
  return left >= 60 ? [20, 3] : [20, 1];
}

export function toss(S, x, y) {
  if (S.over || (S.phase !== 'aim' && S.phase !== 'think')) return false;
  S.darts.push({ x, y, ...value(x, y) }); S.thrown[S.turn]++; S.phase = 'fly'; S.wait = 0; return true;
}
// One tick (a 120th of a second): null, or what happened.
export function step(S) {
  if (S.over || S.phase === 'aim') return null;
  const L = LEVELS[S.level], who = S.turn; S.wait++;
  if (S.phase === 'think') {
    if (S.wait < PONDER) return null;
    // it aims where you would, with a paw that isn't steady
    const [x, y] = bed(...best(S.left[1], L.double));
    toss(S, x + wobble(S) * L.miss * .72, y + wobble(S) * L.miss * .72); return { e: 'throw' };
  }
  if (S.phase === 'fly') {
    if (S.wait < FLY) return null;
    const d = S.darts[S.darts.length - 1], now = S.left[who] - d.score, last = S.darts.length === 3; S.wait = 0;
    if (now === 0 && (!L.double || d.times === 2)) { S.left[who] = 0; S.over = who ? -1 : 1; S.phase = 'over'; return { e: 'over', who, d }; }
    if (now < (L.double ? 2 : 1)) { S.left[who] = S.start; S.bust = true; S.phase = 'rest'; return { e: 'bust', who, d }; }
    S.left[who] = now; S.phase = last ? 'rest' : onAuto(S) ? 'think' : 'aim';
    return { e: 'hit', who, d, total: last ? S.start - now : null };
  }
  if (S.phase === 'rest' && S.wait > REST) {
    S.turn = 1 - who; S.start = S.left[S.turn]; S.darts = []; S.bust = false; S.wait = 0; S.phase = onAuto(S) ? 'think' : 'aim'; S.turnSeed = rnd(S) * 100;
    return { e: 'turn' };
  }
  return null;
}
