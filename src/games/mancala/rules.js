// Mancala (the Kalah way of playing it) and the animals' play.
// Pits 0-5 are yours, 6 is your store, 7-12 theirs and 13 their store. Acorns
// are sown one to a pit, on past your own store and never into the other one.
import { checked, pick } from '../../core/dice.js';

export const LEVELS = {
  easy:   { label: 'Easy',   sub: 'Hedgehog', foe: 'Hedgehog', art: 'hedgehog', each: 3, ahead: 1, slip: .4 },
  medium: { label: 'Medium', sub: 'Squirrel', foe: 'Squirrel', art: 'squirrel', each: 4, ahead: 2, slip: .22 },
  hard:   { label: 'Hard',   sub: 'Raccoon', foe: 'Raccoon', art: 'raccoon', each: 4, ahead: 5, slip: .08 },
  pair:   { label: '2P', sub: 'One phone', casual: true, each: 4 },
};
export const STORE = [6, 13];
export const newGame = (seed, level) => ({ p: Array.from({ length: 14 }, (_, i) => i % 7 === 6 ? 0 : LEVELS[level].each), turn: 0, over: null });
const base = (who) => who * 7;
export const moves = (S) => S.over ? [] : [0, 1, 2, 3, 4, 5].map(k => k + base(S.turn)).filter(i => S.p[i]);

// Sows pit i. `path` lists the pits acorns fell in, `grab` what was captured.
export function sow(p, turn, i) {
  p = p.slice();
  let n = p[i], at = i; const path = [], skip = STORE[1 - turn];
  p[i] = 0;
  while (n) { at = (at + 1) % 14; if (at === skip) continue; p[at]++; n--; path.push(at); }
  const again = at === STORE[turn], across = 12 - at;
  let grab = null;
  // the last acorn in an empty pit of your own takes everything opposite
  if (!again && at >= base(turn) && at < base(turn) + 6 && p[at] === 1 && p[across]) {
    grab = { at, across, n: p[across] + 1 };
    p[STORE[turn]] += grab.n; p[at] = p[across] = 0;
  }
  return { p, path, grab, again };
}
const row = (p, who) => { let n = 0; for (let k = 0; k < 6; k++) n += p[base(who) + k]; return n; };
function apply(S, i) {
  const { p, again } = sow(S.p, S.turn, i), N = { p, turn: again ? S.turn : 1 - S.turn, over: null };
  if (row(p, 0) && row(p, 1)) return N;
  // a side has run out: what's left on the board goes to whoever it sits by
  N.swept = p.slice();
  for (const who of [0, 1]) { p[STORE[who]] += row(p, who); for (let k = 0; k < 6; k++) p[base(who) + k] = 0; }
  N.over = { win: p[6] === p[13] ? -1 : p[6] > p[13] ? 0 : 1 };
  return N;
}
export const play = checked(moves, apply);

// ---- choosing a move ---------------------------------------------------------
function search(p, turn, depth, lo, hi) {
  if (!row(p, 0) || !row(p, 1)) return (p[STORE[turn]] + row(p, turn) - p[STORE[1 - turn]] - row(p, 1 - turn)) * 10;
  if (depth <= 0) return (p[STORE[turn]] - p[STORE[1 - turn]]) * 10 + row(p, turn) - row(p, 1 - turn);
  for (let k = 5; k >= 0; k--) {
    const i = base(turn) + k; if (!p[i]) continue;
    const s = sow(p, turn, i);
    const v = s.again ? search(s.p, turn, depth - .5, lo, hi) : -search(s.p, 1 - turn, depth - 1, -hi, -lo);
    if (v > lo) { lo = v; if (lo >= hi) break; }
  }
  return lo;
}
export function bot(S, level, rnd) {
  const { ahead, slip } = level === 'best' ? { ahead: 7, slip: 0 } : LEVELS[level], can = moves(S);
  if (can.length === 1 || rnd() < slip) return pick(can, rnd);
  let best = -Infinity, top = [];
  for (const i of can) {
    const s = sow(S.p, S.turn, i);
    const v = s.again ? search(s.p, S.turn, ahead - .5, -1e9, 1e9) : -search(s.p, 1 - S.turn, ahead - 1, -1e9, -(best - 1));
    if (v > best) { best = v; top = [i]; } else if (v === best) top.push(i);
  }
  return pick(top, rnd);
}
