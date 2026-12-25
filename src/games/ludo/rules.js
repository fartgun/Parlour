// Ludo for two, from opposite corners, four pieces each. Each piece counts
// the steps it has taken: -1 is in the yard, 0 its own start square, 50 the
// last square of the lap, 51 to 55 the home straight and 56 home.
import { checked, die, pick } from '../../core/dice.js';

export const LEVELS = {
  easy:   { label: 'Easy',   sub: 'Bunny',   foe: 'Bunny',   art: 'bunny',   slip: .75 },
  medium: { label: 'Medium', sub: 'Penguin', foe: 'Penguin', art: 'penguin', slip: .25 },
  hard:   { label: 'Hard',   sub: 'Raccoon', foe: 'Raccoon', art: 'raccoon', slip: 0 },
  pair:   { label: '2P', sub: 'One phone', casual: true },
};
export const HOME = 56, LAP = 52;
const START = [0, 26];
// squares of the lap where nobody can be sent back: the starts and the stars
export const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
export const spot = (who, at) => at < 0 || at > 50 ? -1 : (START[who] + at) % LAP;

// each side starts with one piece already out, to get going sooner
export const newGame = (seed) => ({ at: [[0, -1, -1, -1], [0, -1, -1, -1]], turn: 0, phase: 'roll', die: 0, sixes: 0, seed, last: null, over: null });
export function moves(S) {
  if (S.over) return [];
  if (S.phase === 'roll') return [{ roll: 1 }];
  const mine = S.at[S.turn], out = [];
  mine.forEach((at, k) => {
    if (at === HOME || (at < 0 ? S.die !== 6 : at + S.die > HOME)) return;
    out.push({ token: k });
  });
  return out.length ? out : [{ pass: 1 }];
}
// what a move does: where it lands and who it sends home
export function look(S, k) {
  const who = S.turn, was = S.at[who][k], to = was < 0 ? 0 : was + S.die, sq = spot(who, to);
  const sent = sq < 0 || SAFE.has(sq) ? [] : S.at[1 - who].flatMap((a, j) => spot(1 - who, a) === sq ? [j] : []);
  return { was, to, sent, sq };
}
function apply(S, m) {
  if (m.roll) {
    const X = { ...S, phase: 'move', last: null }; X.die = die(X);
    X.sixes = X.die === 6 ? S.sixes + 1 : 0;
    // a third six in a row is too many: the turn is over
    if (X.sixes === 3) return { ...X, sixes: 0, phase: 'roll', turn: 1 - S.turn, last: { burnt: S.turn } };
    return X;
  }
  const who = S.turn, pass = { phase: 'roll', turn: 1 - who, sixes: 0 };
  if (m.pass) return S.die === 6 ? { ...S, phase: 'roll', last: null } : { ...S, ...pass, last: null };
  const { was, to, sent } = look(S, m.token), at = S.at.map(a => a.slice());
  at[who][m.token] = to; sent.forEach(j => { at[1 - who][j] = -1; });
  const X = { ...S, at, last: { who, token: m.token, was, to, sent } };
  if (at[who].every(a => a === HOME)) return { ...X, over: { win: who } };
  // a six, sending someone back or getting home earns another roll
  return S.die === 6 || sent.length || to === HOME ? { ...X, phase: 'roll' } : { ...X, ...pass };
}
export const play = checked(moves, apply);

// ---- choosing a move ---------------------------------------------------------
// how likely a piece is to be sent back before its side's next turn
function danger(at, who, a) {
  const sq = spot(who, a);
  if (a < 0 || sq < 0 || SAFE.has(sq)) return 0;
  let n = 0;
  for (const f of at[1 - who]) { const g = f < 0 ? -1 : (sq - spot(1 - who, f) + LAP) % LAP; if (f >= 0 && f <= 50 && g > 0 && f + g <= 50) n += g <= 6 ? 1 : g <= 12 ? .3 : 0; }
  return Math.min(1, n * .19);
}
export function bot(S, level, rnd) {
  const can = moves(S);
  if (can.length === 1) return can[0];
  if (level !== 'best' && rnd() < LEVELS[level].slip) return pick(can, rnd);
  const who = S.turn, now = S.at[who].reduce((n, a) => n + danger(S.at, who, a) * (a + 8), 0);
  let best = -Infinity, move = can[0];
  for (const m of can) {
    const { was, to, sent } = look(S, m.token), at = S.at.map(a => a.slice());
    at[who][m.token] = to; sent.forEach(j => { at[1 - who][j] = -1; });
    const risk = at[who].reduce((n, a) => n + danger(at, who, a) * (a + 8), 0);
    const v = sent.reduce((n, j) => n + S.at[1 - who][j] + 14, 0) + (was < 0 ? 13 : 0) + (to === HOME ? 12 : 0) + (to > 50 && was <= 50 ? 7 : 0) + (now - risk) + (SAFE.has(spot(who, to)) ? 3 : 0) + to * .03 + (sent.length || to === HOME || S.die === 6 ? 4 : 0);
    if (v > best) { best = v; move = m; }
  }
  return move;
}
