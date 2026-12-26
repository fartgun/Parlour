// Archery against an animal: three rounds of three arrows each, most points
// wins. Allow for the wind, and don't hold the string for too long.
import { rnd, wobble } from '../../core/chance.js';

export const WIDE = 100, TALL = 128, TX = 50, TY = 46, BIG = 28, ROUNDS = 3, DRIFT = 2.5;
// sway: how unsteady your hand is; wind: the strongest; swing: how far the
// target rocks while you draw; miss: how far off the animal's arrows land
export const LEVELS = {
  easy: { label: 'Easy', sub: 'a breeze', sway: 3, wind: 2, swing: 0, miss: 13 },
  medium: { label: 'Medium', sub: 'gusty', sway: 4.2, wind: 4, swing: 0, miss: 8.5 },
  hard: { label: 'Hard', sub: 'swinging', sway: 5, wind: 5, swing: 9, miss: 5.4 },
  pair: { label: '2 players', sub: 'One phone', casual: true, sway: 3.6, wind: 4, swing: 0 },
};
export const FOES = { easy: ['hedgehog', 'Hedgehog'], medium: ['squirrel', 'Squirrel'], hard: ['fox', 'Fox'] };
export const FLY = 40, REST = 150, PONDER = 110; // ticks

export function newGame(level, seed) {
  const S = { r: seed, level, score: [0, 0], shots: [0, 0], turn: 0, phase: 'aim', arrows: [], ends: [[], []], wind: 0, held: 0, wait: 0, over: 0, mood: 0 };
  blow(S); return S;
}
const onAuto = (S) => S.turn === 1 && !LEVELS[S.level].casual;
function blow(S) { const w = LEVELS[S.level].wind; let n; do n = Math.round((rnd(S) * 2 - 1) * w); while (n === S.wind && w > 1); S.wind = n; S.mood = rnd(S) * 6; S.held = 0; }
// how many ticks you may hold before your arm starts to shake
export const tired = (S) => Math.max(0, S.held / 120 - 2.6);
export const steady = (S) => { const t = S.held / 120; return LEVELS[S.level].sway * (1.5 - Math.min(1, t / .9) * .75 + Math.min(1.6, tired(S) * .8)); };
export const swing = (S) => LEVELS[S.level].swing * Math.sin(S.held / 120 * 1.5 + S.mood);
export const points = (x, y) => { const d = Math.hypot(x, y); return d >= BIG ? 0 : 10 - Math.floor(d / (BIG / 10)); };

// (x, y) is where the sight was, measured from the middle of the target
export function loose(S, x, y) {
  if (S.over || (S.phase !== 'aim' && S.phase !== 'think')) return false;
  const ax = x + S.wind * DRIFT + wobble(S) * .5, ay = y + wobble(S) * .5;
  S.arrows.push({ x: ax, y: ay, n: points(ax, ay) }); S.at = swing(S); S.phase = 'fly'; S.wait = 0; return true;
}
export const sudden = (S) => S.shots[0] >= ROUNDS * 3 && S.shots[1] >= ROUNDS * 3;
export function step(S) {
  if (S.over || S.phase === 'aim') return null;
  const L = LEVELS[S.level], who = S.turn; S.wait++;
  if (S.phase === 'think') {
    S.held++;
    if (S.wait < PONDER) return null;
    loose(S, -S.wind * DRIFT + wobble(S) * L.miss, wobble(S) * L.miss); return { e: 'shoot' };
  }
  if (S.phase === 'fly') {
    if (S.wait < FLY) return null;
    const a = S.arrows[S.arrows.length - 1], extra = sudden(S);
    S.score[who] += a.n; S.shots[who]++; S.ends[who].push(a.n); S.wait = 0;
    const turnOver = extra || S.shots[who] % 3 === 0;
    S.phase = turnOver ? 'rest' : onAuto(S) ? 'think' : 'aim'; if (!turnOver) blow(S);
    const all = S.shots[0] === S.shots[1] && S.shots[0] >= ROUNDS * 3;
    if (all && S.score[0] !== S.score[1]) { S.over = S.score[0] > S.score[1] ? 1 : -1; S.phase = 'over'; return { e: 'over', who, a }; }
    return { e: 'hit', who, a, tie: all };
  }
  if (S.phase === 'rest' && S.wait > REST) { S.turn = 1 - who; S.arrows = []; S.wait = 0; blow(S); S.phase = onAuto(S) ? 'think' : 'aim'; return { e: 'turn' }; }
  return null;
}
