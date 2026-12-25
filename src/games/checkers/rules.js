// Checkers on the 32 dark squares of an 8x8 board, and the animals' play.
// You move up the board; jumps must be taken, and a jump that can go on must.
import { checked, pick } from '../../core/dice.js';

export const LEVELS = {
  easy:   { label: 'Easy',   sub: 'Bunny', foe: 'Bunny', art: 'bunny', ahead: 1, slip: .3 },
  medium: { label: 'Medium', sub: 'Squirrel', foe: 'Squirrel', art: 'squirrel', ahead: 3, slip: .12 },
  hard:   { label: 'Hard',   sub: 'Bear', foe: 'Bear', art: 'bear', ahead: 5, slip: .07 },
  pair:   { label: '2P', sub: 'One phone', casual: true },
};
export const QUIET = 80; // moves without a jump or a man moving before it's a draw
// b: 0 empty, 1 and 2 are your man and king, -1 and -2 the other side's
export function newGame() {
  const b = Array(64).fill(0);
  for (let i = 0; i < 64; i++) if (((i >> 3) + i) % 2) { if (i < 24) b[i] = -1; else if (i >= 40) b[i] = 1; }
  return { b, turn: 0, chain: -1, quiet: 0, last: null, over: null };
}
const sideOf = (v) => v > 0 ? 0 : 1;
const STEPS = Array.from({ length: 64 }, (_, i) => [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([dr, dc]) => {
  const at = (k) => { const r = (i >> 3) + dr * k, c = (i & 7) + dc * k; return r < 0 || c < 0 || r > 7 || c > 7 ? -1 : r * 8 + c; };
  return { up: dr < 0, one: at(1), two: at(2) };
}));
function from(b, i, jump, out) {
  const v = b[i];
  for (const s of STEPS[i]) {
    if (s.one < 0 || ((v === 1 && !s.up) || (v === -1 && s.up))) continue;
    if (jump) { if (s.two >= 0 && b[s.one] && b[s.one] > 0 !== v > 0 && !b[s.two]) out.push({ from: i, to: s.two, over: s.one }); }
    else if (!b[s.one]) out.push({ from: i, to: s.one });
  }
}
export function moves(S) {
  if (S.over) return [];
  return legal(S.b, S.turn, S.chain);
}
function legal(b, turn, chain) {
  const out = [];
  if (chain >= 0) { from(b, chain, true, out); return out; }
  for (let i = 0; i < 64; i++) if (b[i] && sideOf(b[i]) === turn) from(b, i, true, out);
  if (!out.length) for (let i = 0; i < 64; i++) if (b[i] && sideOf(b[i]) === turn) from(b, i, false, out);
  return out;
}
// makes a move on the board and says whether the same piece must jump again
function make(b, m) {
  const v = b[m.from]; let king = false;
  b[m.from] = 0; b[m.to] = v;
  if (m.over != null) b[m.over] = 0;
  if ((v === 1 && m.to < 8) || (v === -1 && m.to > 55)) { b[m.to] = v * 2; king = true; }
  if (m.over == null || king) return false;
  const more = []; from(b, m.to, true, more);
  return more.length > 0;
}
function apply(S, m) {
  const b = S.b.slice(), man = Math.abs(b[m.from]) === 1, on = make(b, m);
  const N = { b, turn: on ? S.turn : 1 - S.turn, chain: on ? m.to : -1, quiet: man || m.over != null ? 0 : S.quiet + 1, last: { from: m.from, to: m.to }, over: null };
  if (!legal(b, N.turn, N.chain).length) N.over = { win: 1 - N.turn };
  else if (N.quiet >= QUIET) N.over = { win: -1 };
  return N;
}
export const play = checked(moves, apply);
export const left = (S, who) => S.b.reduce((n, v) => n + (v && sideOf(v) === who ? 1 : 0), 0);

// ---- choosing a move ---------------------------------------------------------
function judge(b, me) {
  let s = 0, mine = 0, theirs = 0;
  for (let i = 0; i < 64; i++) {
    const v = b[i]; if (!v) continue;
    const r = i >> 3, c = i & 7, up = v > 0 ? 7 - r : r, own = sideOf(v) === me;
    // men are worth more as they get on, and for guarding the back row
    const w = Math.abs(v) === 2 ? 165 + (c > 1 && c < 6 && r > 1 && r < 6 ? 8 : 0) : 100 + up * 3 + (up === 0 ? 9 : 0) + (c > 1 && c < 6 ? 3 : 0);
    if (own) { mine++; s += w; } else { theirs++; s -= w; }
  }
  // the side that's ahead wants to swap pieces off
  if (mine !== theirs) s += Math.round((mine - theirs) * 60 / (mine + theirs));
  return s;
}
let nodes = 0;
function search(b, turn, chain, depth, lo, hi) {
  const can = legal(b, turn, chain);
  if (!can.length) return -9000 - depth;
  // never stop in the middle of a swap
  if ((depth <= 0 && can[0].over == null) || ++nodes > 400000) return judge(b, turn);
  for (const m of can) {
    const n = b.slice(), on = make(n, m);
    const v = on ? search(n, turn, m.to, depth, lo, hi) : -search(n, 1 - turn, -1, depth - 1, -hi, -lo);
    if (v > lo) { lo = v; if (lo >= hi) break; }
  }
  return lo;
}
export function bot(S, level, rnd) {
  const { ahead, slip } = level === 'best' ? { ahead: 7, slip: 0 } : LEVELS[level], can = moves(S);
  if (can.length === 1) return can[0];
  if (rnd() < slip) return pick(can, rnd);
  nodes = 0;
  let best = -Infinity, top = [];
  for (const m of can) {
    const b = S.b.slice(), on = make(b, m);
    const v = on ? search(b, S.turn, m.to, ahead, -1e9, 1e9) : -search(b, 1 - S.turn, -1, ahead - 1, -1e9, -(best - 1));
    if (v > best) { best = v; top = [m]; } else if (v === best) top.push(m);
  }
  return pick(top, rnd);
}
