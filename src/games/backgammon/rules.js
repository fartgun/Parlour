// Backgammon rules and the animals' play. Points are numbered 0 to 23 the way
// you travel: you run from 23 down to 0 and off, they run from 0 up to 23.
// pts holds your pieces as positive numbers and theirs as negative.
import { checked, die, pick } from '../../core/dice.js';

export const LEVELS = {
  easy:   { label: 'Easy',   sub: 'Frog',   foe: 'Frog',   art: 'frog',   slip: .45 },
  medium: { label: 'Medium', sub: 'Red panda', foe: 'Red panda', art: 'redpanda', slip: .12, rough: 14 },
  hard:   { label: 'Hard',   sub: 'Dragon', foe: 'Dragon', art: 'dragon', slip: 0, rough: 0 },
  pair:   { label: '2P', sub: 'One phone', casual: true },
};
export const BAR = 24, OFF = -1; // where a move starts from the bar, and ends off the board
// phase: 'roll' before the dice, 'move' while `left` still has numbers to play
export function newGame(seed) {
  const p = Array(24).fill(0);
  for (const [i, n] of [[23, 2], [12, 5], [7, 3], [5, 5]]) { p[i] += n; p[23 - i] -= n; }
  return { p, bar: [0, 0], off: [0, 0], turn: 0, phase: 'roll', dice: null, left: [], seed, last: null, over: null };
}
const sign = (who) => who ? -1 : 1;
const own = (S, who, i) => S.p[i] * sign(who);
// how many steps piece i still has to take to be off
const steps = (who, i) => i === BAR ? 25 : who ? 24 - i : i + 1;
export const pips = (S, who) => S.p.reduce((n, v, i) => n + (v * sign(who) > 0 ? v * sign(who) * steps(who, i) : 0), S.bar[who] * 25);
const allHome = (S, who) => { if (S.bar[who]) return false; for (let i = 0; i < 24; i++) if (own(S, who, i) > 0 && steps(who, i) > 6) return false; return true; };

function single(S, d) {
  const who = S.turn, out = [], dir = who ? 1 : -1;
  const land = (from, to) => { if (own(S, who, to) > -2) out.push({ from, to, die: d }); };
  if (S.bar[who]) { land(BAR, who ? d - 1 : 24 - d); return out; }
  const home = allHome(S, who);
  for (let i = 0; i < 24; i++) {
    if (own(S, who, i) <= 0) continue;
    const s = steps(who, i);
    if (s > d) land(i, i + d * dir);
    else if (home && (s === d || !behind(S, who, s))) out.push({ from: i, to: OFF, die: d });
  }
  return out;
}
const behind = (S, who, s) => { for (let i = 0; i < 24; i++) if (own(S, who, i) > 0 && steps(who, i) > s) return true; return false; };
function shift(S, m) {
  const who = S.turn, X = { ...S, p: S.p.slice(), bar: S.bar.slice(), off: S.off.slice(), left: S.left.slice() };
  if (m.from === BAR) X.bar[who]--; else X.p[m.from] -= sign(who);
  X.hit = false;
  if (m.to === OFF) X.off[who]++; else {
    if (own(X, 1 - who, m.to) === 1) { X.p[m.to] = 0; X.bar[1 - who]++; X.hit = true; }
    X.p[m.to] += sign(who);
  }
  X.left.splice(X.left.indexOf(m.die), 1);
  return X;
}
const nums = (S) => [...new Set(S.left)];
// the most dice that can still be used from here
function most(S) {
  if (!S.left.length) return 0;
  let best = 0;
  for (const d of nums(S)) for (const m of single(S, d)) { best = Math.max(best, 1 + most(shift(S, m))); if (best === S.left.length) return best; }
  return best;
}
// You must use as many of the dice as you can, and the bigger one if only one
// will go.
function steps1(S) {
  const all = nums(S).flatMap(d => single(S, d));
  if (S.left.length < 2 || !all.length) return all;
  const can = most(S);
  if (S.left[0] === S.left[1]) return all; // doubles use as many as they can anyway
  const keep = all.filter(m => 1 + most(shift(S, m)) === can);
  if (can === 1) { const big = Math.max(...keep.map(m => m.die)); return keep.filter(m => m.die === big); }
  return keep;
}
export function moves(S) {
  if (S.over) return [];
  if (S.phase === 'roll') return [{ roll: 1 }];
  if (S.phase === 'done') return [{ end: 1 }];
  const list = steps1(S);
  return list.length ? list : [{ pass: 1 }];
}
function apply(S, m) {
  if (m.roll) {
    const X = { ...S, phase: 'move', last: null }, a = die(X), b = die(X);
    X.dice = [a, b]; X.left = a === b ? [a, a, a, a] : [a, b];
    return X;
  }
  if (m.pass || m.end) return { ...S, phase: 'roll', turn: 1 - S.turn, left: [], last: null, hit: false };
  const X = shift(S, m), who = S.turn;
  X.last = m;
  if (X.off[who] === 15) { X.over = { win: who, gammon: !X.off[1 - who] }; return X; }
  // played what could be played: the turn waits to be handed over, so it can
  // still be taken back
  if (!X.left.length || !steps1(X).length) X.phase = 'done';
  return X;
}
export const play = checked(moves, apply);

// ---- choosing a move ---------------------------------------------------------
// Good for `who`: being ahead, points made in a row, few lone pieces in reach.
function judge(S, who) {
  const foe = 1 - who; let s = 0;
  const race = pips(S, foe) - pips(S, who);
  s += race * .9 + S.off[who] * 9 - S.off[foe] * 9 + S.bar[foe] * 16 - S.bar[who] * 20;
  // is anyone still in anyone's way?
  let far = S.bar[who] ? 25 : 0, theirs = S.bar[foe] ? 25 : 0;
  for (let i = 0; i < 24; i++) { if (own(S, who, i) > 0) far = Math.max(far, steps(who, i)); if (own(S, foe, i) > 0) theirs = Math.max(theirs, steps(foe, i)); }
  const contact = far + theirs > 25;
  if (!contact) { let wasted = 0; for (let i = 0; i < 24; i++) { const n = own(S, who, i); if (n > 0) wasted += n * Math.max(0, steps(who, i) - 6); } return s - wasted * .7; }
  let run = 0;
  for (let k = 1; k <= 24; k++) { // k: steps from home, for `who`
    const i = who ? 24 - k : k - 1, n = own(S, who, i);
    if (n >= 2) { run++; s += (k <= 6 ? [0, 5, 6, 8, 12, 14, 11][k] : k <= 8 ? 9 : k >= 18 ? 9 : 4) + run * run * .9; if (n > 3) s -= (n - 3) * 3.5; }
    else {
      run = 0;
      if (n === 1) { // how many of the 36 rolls hit it, roughly
        let shots = 0;
        for (let d = 1; d <= 12; d++) { const j = who ? i + d : i - d; const from = j < 0 || j > 23 ? (S.bar[foe] && (who ? j === 24 : j === -1)) : own(S, foe, j) > 0; if (from) shots += d <= 6 ? 11 + (d - 1) : [0, 6, 6, 5, 3, 2, 3][d - 6]; }
        s -= Math.min(36, shots) / 36 * (10 + (25 - k) * 1.1);
      }
    }
  }
  // stuck far back behind a wall
  for (let k = 19; k <= 24; k++) { const n = own(S, who, who ? 24 - k : k - 1); if (n > 0) s -= n * 1.6; }
  return s;
}
// every way the rest of the dice can be played, by the position it ends in
function finals(S) {
  const seen = new Map();
  const walk = (X, first) => {
    const key = X.p.join() + X.bar + X.left;
    if (seen.has(key)) return;
    const next = X.over || X.phase !== 'move' ? [] : steps1(X);
    seen.set(key, { X, first, end: !next.length });
    for (const m of next) { const N = shift(X, m); if (N.off[S.turn] === 15) N.over = { win: S.turn }; walk(N, first || m); }
  };
  walk(S, null);
  return [...seen.values()].filter(x => x.end && x.first);
}
export function bot(S, level, rnd) {
  const can = moves(S);
  if (can.length === 1) return can[0];
  const { slip, rough } = level === 'best' ? { slip: 0, rough: 0 } : LEVELS[level], who = S.turn;
  if (rnd() < slip) return pick(can, rnd);
  let best = -Infinity, move = can[0];
  for (const { X, first } of finals(S)) {
    const v = (X.over ? 1e6 : judge(X, who) - (level === 'easy' ? 0 : judge(X, 1 - who) * .35)) + (rough || (level === 'easy' ? 20 : 0)) * rnd();
    if (v > best) { best = v; move = first; }
  }
  return move;
}
