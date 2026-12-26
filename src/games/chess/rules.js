// Chess: the full rules, and the animals' play. Squares count from the top
// left, a8 = 0 to h1 = 63. A position keeps the board as 64 letters the way
// chess players write it: capitals are White, '.' is empty.
import { checked, pick } from '../../core/dice.js';

// depth: moves the animal looks ahead, slip: how often it plays without
// looking, sway: how far (in hundredths of a pawn) its judgement wanders
export const LEVELS = {
  easy:   { label: 'Easy',   sub: 'Bunny', foe: 'Bunny', art: 'bunny', depth: 1, slip: .3, sway: 90 },
  medium: { label: 'Medium', sub: 'Fox',   foe: 'Fox',   art: 'fox',   depth: 2, slip: .13, sway: 45, swaps: true },
  hard:   { label: 'Hard',   sub: 'Owl',   foe: 'Owl',   art: 'owl',   depth: 4, slip: 0, sway: 10, swaps: true },
  pair:   { label: '2P', sub: 'One phone', casual: true },
};
const LETTERS = '.PNBRQK', P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
const WORTH = [0, 100, 320, 330, 500, 900, 0];
export const read = (text) => Int8Array.from(text, c => { const k = LETTERS.indexOf(c.toUpperCase()); return c === c.toUpperCase() ? k : -k; });
const write = (b) => { let s = ''; for (let i = 0; i < 64; i++) s += b[i] < 0 ? LETTERS[-b[i]].toLowerCase() : LETTERS[b[i]]; return s; };

// ---- where pieces can go -------------------------------------------------------
const ray = (dr, dc, n) => Array.from({ length: 64 }, (_, i) => { const out = []; for (let k = 1; k <= n; k++) { const r = (i >> 3) + dr * k, c = (i & 7) + dc * k; if (r < 0 || c < 0 || r > 7 || c > 7) break; out.push(r * 8 + c); } return out; });
const STRAIGHT = [[0, 1], [0, -1], [1, 0], [-1, 0]], SLANT = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const rays = (dirs, n) => { const all = dirs.map(([r, c]) => ray(r, c, n)); return Array.from({ length: 64 }, (_, i) => all.map(d => d[i]).filter(l => l.length)); };
const ROOK = rays(STRAIGHT, 7), BISHOP = rays(SLANT, 7);
const KING = rays([...STRAIGHT, ...SLANT], 1).map(l => l.flat());
const KNIGHT = rays([[1, 2], [1, -2], [-1, 2], [-1, -2], [2, 1], [2, -1], [-2, 1], [-2, -1]], 1).map(l => l.flat());

export function attacked(b, sq, by) { // by: 1 White, -1 Black
  const c = sq & 7, back = sq + 8 * by; // a White pawn attacks from the row below
  if (back >= 0 && back < 64) { if (c && b[back - 1] === P * by) return true; if (c < 7 && b[back + 1] === P * by) return true; }
  for (const j of KNIGHT[sq]) if (b[j] === N * by) return true;
  for (const j of KING[sq]) if (b[j] === K * by) return true;
  for (const l of ROOK[sq]) for (const j of l) { const v = b[j]; if (v) { if (v === R * by || v === Q * by) return true; break; } }
  for (const l of BISHOP[sq]) for (const j of l) { const v = b[j]; if (v) { if (v === B * by || v === Q * by) return true; break; } }
  return false;
}
// Moves are packed into a number: from, to, and what a pawn turns into.
const pack = (f, t, p = 0) => f | t << 6 | p << 12;
const F = (m) => m & 63, T = (m) => m >> 6 & 63, U = (m) => m >> 12;
// a game being looked at: g = { b, side: 1 or -1, castle: bits 1 K, 2 Q, 4 k, 8 q, ep, kings: [white, black] }
function pseudo(g, takesOnly) {
  const { b, side } = g, out = [];
  for (let i = 0; i < 64; i++) {
    const v = b[i] * side; if (v <= 0) continue;
    if (v === P) {
      const r = i >> 3, c = i & 7, up = i - 8 * side, last = side > 0 ? 1 : 6;
      const add = (t) => { if (r === last) { out.push(pack(i, t, Q)); if (!takesOnly) out.push(pack(i, t, N), pack(i, t, R), pack(i, t, B)); } else out.push(pack(i, t)); };
      if (!b[up] && (!takesOnly || r === last)) { add(up); if (r === (side > 0 ? 6 : 1) && !b[up - 8 * side]) out.push(pack(i, up - 8 * side)); }
      if (c && (b[up - 1] * side < 0 || up - 1 === g.ep)) add(up - 1);
      if (c < 7 && (b[up + 1] * side < 0 || up + 1 === g.ep)) add(up + 1);
    } else if (v === N || v === K) {
      for (const j of (v === N ? KNIGHT : KING)[i]) if (takesOnly ? b[j] * side < 0 : b[j] * side <= 0) out.push(pack(i, j));
      if (v === K && !takesOnly && g.castle) {
        const home = side > 0 ? 60 : 4, bits = side > 0 ? g.castle : g.castle >> 2;
        if (i === home && !attacked(b, i, -side)) {
          if (bits & 1 && !b[i + 1] && !b[i + 2] && !attacked(b, i + 1, -side)) out.push(pack(i, i + 2));
          if (bits & 2 && !b[i - 1] && !b[i - 2] && !b[i - 3] && !attacked(b, i - 1, -side)) out.push(pack(i, i - 2));
        }
      }
    } else {
      for (const set of v === R ? [ROOK] : v === B ? [BISHOP] : [ROOK, BISHOP]) for (const l of set[i]) for (const j of l) {
        const o = b[j] * side;
        if (o > 0) break;
        if (o < 0) { out.push(pack(i, j)); break; }
        if (!takesOnly) out.push(pack(i, j));
      }
    }
  }
  return out;
}
const LOSES = new Uint8Array(64); LOSES[60] = 3; LOSES[63] = 1; LOSES[56] = 2; LOSES[4] = 12; LOSES[7] = 4; LOSES[0] = 8;
// makes a move; false (and nothing changed) if it leaves the king in check
function make(g, m) {
  const { b, side } = g, f = F(m), t = T(m), v = b[f] * side, k = side > 0 ? 0 : 1;
  const u = { m, took: b[t], castle: g.castle, ep: g.ep, king: g.kings[k], piece: b[f] };
  b[f] = 0; b[t] = U(m) ? U(m) * side : u.piece;
  if (v === P && t === g.ep) { u.epAt = t + 8 * side; b[u.epAt] = 0; }
  if (v === K) { g.kings[k] = t; if (t - f === 2) { b[t + 1] = 0; b[t - 1] = R * side; } else if (f - t === 2) { b[t - 2] = 0; b[t + 1] = R * side; } }
  g.castle &= ~(LOSES[f] | LOSES[t]);
  g.ep = v === P && Math.abs(t - f) === 16 ? (t + f) >> 1 : -1;
  g.side = -side;
  if (attacked(b, g.kings[k], -side)) { undo(g, u); return null; }
  return u;
}
function undo(g, u) {
  const side = -g.side, f = F(u.m), t = T(u.m), { b } = g;
  g.side = side; g.castle = u.castle; g.ep = u.ep; g.kings[side > 0 ? 0 : 1] = u.king;
  b[f] = u.piece; b[t] = u.took;
  if (u.epAt != null) b[u.epAt] = -P * side;
  if (u.piece * side === K) { if (t - f === 2) { b[t + 1] = R * side; b[t - 1] = 0; } else if (f - t === 2) { b[t - 2] = R * side; b[t + 1] = 0; } }
}
const checkOn = (g) => attacked(g.b, g.kings[g.side > 0 ? 0 : 1], -g.side);
export const legal = (g) => pseudo(g).filter(m => { const u = make(g, m); if (u) undo(g, u); return u; });

// ---- positions -----------------------------------------------------------------
const START = 'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR';
const bits = (c) => [...'KQkq'].reduce((n, x, i) => n | (c.includes(x) ? 1 << i : 0), 0);
// White's turn when the side to play is the one with the white pieces
const sideOf = (S) => S.turn === S.white ? 1 : -1;
export const open = (S) => { const b = read(S.b); return { b, side: sideOf(S), castle: bits(S.castle), ep: S.ep, kings: [b.indexOf(K), b.indexOf(-K)] }; };
export const words = (m) => ({ from: F(m), to: T(m), ...(U(m) ? { promo: LETTERS[U(m)] } : {}) });
const packed = (m) => pack(m.from, m.to, m.promo ? LETTERS.indexOf(m.promo) : 0);
// a short number that stands for a position, to notice one that comes back
function mark(S) { let h = 2166136261; for (const c of S.b + S.castle + S.ep + (sideOf(S) > 0 ? 'w' : 'b')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

// `black` gives side 0 the dark pieces
export function newGame(seed, level, { black = false } = {}) {
  const white = black ? 1 : 0, S = { b: START, white, turn: white, castle: 'KQkq', ep: -1, quiet: 0, n: 0, last: null, check: false, over: null };
  S.been = [mark(S)];
  return S;
}
// a position from FEN, with side 0 to play
export function fromFen(fen) {
  const [rows, who, castle, ep] = fen.split(' ');
  const S = { b: rows.replace(/\//g, '').replace(/\d/g, d => '.'.repeat(+d)), white: who === 'w' ? 0 : 1, turn: 0, castle: castle === '-' ? '' : castle, ep: ep && ep !== '-' ? 'abcdefgh'.indexOf(ep[0]) + (8 - ep[1]) * 8 : -1, quiet: 0, n: 0, last: null, over: null };
  S.been = [mark(S)]; S.check = checkOn(open(S));
  return S;
}
export const moves = (S) => S.over ? [] : legal(open(S)).map(words);
function tooFew(b) { // kings alone, or with one knight or bishop between them
  let small = 0;
  for (const v of b) { const k = Math.abs(v); if (k === P || k === R || k === Q) return false; if (k === N || k === B) small++; }
  return small < 2;
}
function apply(S, m) {
  const g = open(S), pawn = Math.abs(g.b[m.from]) === P, took = !!g.b[m.to] || (pawn && m.to === S.ep);
  make(g, packed(m));
  const X = { ...S, b: write(g.b), turn: 1 - S.turn, castle: [...'KQkq'].filter((_, i) => g.castle >> i & 1).join(''), ep: g.ep, quiet: pawn || took ? 0 : S.quiet + 1, n: S.n + 1, last: { from: m.from, to: m.to } };
  X.check = checkOn(g);
  X.been = [...(X.quiet ? S.been : []), mark(X)];
  if (!legal(g).length) X.over = X.check ? { win: S.turn, why: 'mate' } : { win: -1, why: 'stalemate' };
  else if (X.quiet >= 100) X.over = { win: -1, why: 'fifty' };
  else if (tooFew(g.b)) X.over = { win: -1, why: 'few' };
  else if (X.been.filter(k => k === X.been.at(-1)).length >= 3) X.over = { win: -1, why: 'repeat' };
  return X;
}
export const play = checked(moves, apply);
// how much more one side's pieces are worth, in pawns, counted for side 0
export function lead(S) { let n = 0; for (const v of read(S.b)) n += Math.sign(v) * [0, 1, 3, 3, 5, 9, 0][Math.abs(v)]; return S.white === 0 ? n : -n; }

// ---- judging and searching -------------------------------------------------------
// where each piece likes to stand, from White's side, a8 first
const LIKES = [null,
  '99999999 55667755 11234211 00125100 00023000 01000010 01100110 00000000',
  '00000000 00122100 01244210 02355320 02355320 01244210 00122100 00000000',
  '00000000 01111110 01122110 01233210 02233220 02222220 03111130 00000000',
  '22222222 44444444 00000000 00000000 00000000 00000000 00011000 00133100',
  '00111100 01222210 01233210 01233210 01233210 01222210 00111100 00010000',
  '00000000 00000000 00000000 00000000 00000000 00000000 22000022 34100143',
].map((t, k) => t && Int16Array.from(t.replace(/ /g, ''), d => d * [0, 9, 11, 8, 5, 5, 13][k]));
const END_KING = Int16Array.from('0011110001233210123443211245542112455421123443210123321000111100', d => d * 9);
function judge(g) {
  const { b } = g; let s = 0, heavy = 0;
  for (let i = 0; i < 64; i++) { const k = b[i] < 0 ? -b[i] : b[i]; if (k > 1 && k < 6) heavy += WORTH[k]; }
  const end = heavy < 2600;
  for (let i = 0; i < 64; i++) {
    const v = b[i]; if (!v) continue;
    const k = v < 0 ? -v : v, at = v > 0 ? i : i ^ 56, w = WORTH[k] + (k === K && end ? END_KING : LIKES[k])[at];
    s += v > 0 ? w : -w;
  }
  if (end) { // drive the losing king to the edge, and bring ours up to it
    const lead = s > 200 ? 1 : s < -200 ? -1 : 0;
    if (lead) { const a = g.kings[0], z = g.kings[1], lost = lead > 0 ? z : a; const mid = Math.abs((lost >> 3) * 2 - 7) + Math.abs((lost & 7) * 2 - 7), gap = Math.abs((a >> 3) - (z >> 3)) + Math.abs((a & 7) - (z & 7)); s += lead * (mid * 5 + (14 - gap) * 4); }
  }
  return s * g.side;
}
let nodes = 0, cap = Infinity, killers = [];
const MATE = 100000;
function sorted(g, list, ply) {
  const { b } = g, k = killers[ply];
  return list.map(m => { const t = Math.abs(b[T(m)]), p = Math.abs(b[F(m)]); return [m, (t ? 10000 + WORTH[t] * 10 - WORTH[p] : 0) + (U(m) === Q ? 9000 : 0) + (m === k ? 5000 : 0) + (LIKES[p][g.side > 0 ? T(m) : T(m) ^ 56] - LIKES[p][g.side > 0 ? F(m) : F(m) ^ 56])]; }).sort((x, y) => y[1] - x[1]);
}
function calm(g, lo, hi) { // play out the swaps before judging
  nodes++;
  const stand = judge(g);
  if (stand >= hi) return stand;
  if (stand > lo) lo = stand;
  for (const [m] of sorted(g, pseudo(g, true), 0)) {
    if (stand + WORTH[Math.abs(g.b[T(m)])] + (U(m) ? 900 : 0) + 200 < lo) continue;
    const u = make(g, m); if (!u) continue;
    const v = -calm(g, -hi, -lo); undo(g, u);
    if (v > lo) { lo = v; if (lo >= hi) return lo; }
  }
  return lo;
}
function search(g, depth, lo, hi, ply, swaps) {
  const check = checkOn(g);
  if (check && ply < 12) depth++;
  if (depth <= 0) return swaps ? calm(g, lo, hi) : (nodes++, judge(g));
  if (++nodes > cap) return judge(g);
  let any = false;
  for (const [m] of sorted(g, pseudo(g), ply)) {
    const u = make(g, m); if (!u) continue;
    any = true;
    const v = -search(g, depth - 1, -hi, -lo, ply + 1, swaps); undo(g, u);
    if (v > lo) { lo = v; if (lo >= hi) { if (!u.took) killers[ply] = m; return lo; } }
  }
  return any ? lo : check ? -MATE + ply : 0;
}
export function bot(S, level, rnd) {
  const { depth, slip, sway, swaps } = level === 'best' ? { depth: 4, slip: 0, sway: 0, swaps: true } : LEVELS[level];
  const g = open(S), can = legal(g);
  if (can.length === 1) return words(can[0]);
  // it always takes a checkmate, however sleepy it is
  for (const m of can) { const u = make(g, m), won = checkOn(g) && !legal(g).length; undo(g, u); if (won) return words(m); }
  if (rnd() < slip) return words(pick(can, rnd));
  killers = []; nodes = 0; cap = 220000;
  let order = sorted(g, can, 0).map(x => x[0]), best = order[0];
  const wander = new Map(can.map(m => [m, (rnd() - .5) * 2 * sway]));
  const ahead = [...S.been];
  for (let d = Math.min(2, depth); d <= depth; d++) {
    let top = -Infinity; const scores = [];
    for (const m of order) {
      const u = make(g, m);
      let v = -search(g, d - 1, -1e9, -(top - 2 * sway - 1), 1, swaps);
      undo(g, u);
      // going round in circles is no way to win
      if (v > 60 && S.quiet > 3 && ahead.filter(k => k === mark({ ...S, ...after(S, m) })).length) v = 0;
      scores.push([m, v + (Math.abs(v) < MATE / 2 ? wander.get(m) : 0)]);
      if (v > top) top = v;
      if (nodes > cap) break;
    }
    if (nodes > cap && d > 2) break; // ran out of time part way: keep the last full look
    scores.sort((x, y) => y[1] - x[1]);
    best = scores[0][0];
    const rest = new Set(order); scores.forEach(x => rest.delete(x[0]));
    order = [...scores.map(x => x[0]), ...rest];
  }
  return words(best);
}
function after(S, m) { const g = open(S); make(g, m); return { b: write(g.b), turn: 1 - S.turn, castle: [...'KQkq'].filter((_, i) => g.castle >> i & 1).join(''), ep: g.ep }; }

// ---- forced checkmates, for the puzzles --------------------------------------------
// can the side to play force mate in n moves or fewer? `checks` only tries checks
export function mates(g, n, checks = false) {
  const list = pseudo(g);
  for (const m of list) { const u = make(g, m); if (!u) continue; const ok = (n > 1 && !checks) || checkOn(g) ? held(g, n - 1, checks) : false; undo(g, u); if (ok) return m; }
  return 0;
}
// the side to play is mated in n more moves whatever it does
export function held(g, n, checks = false) {
  let any = false;
  if (!n && !checkOn(g)) return false;
  for (const m of pseudo(g)) {
    const u = make(g, m); if (!u) continue;
    any = true;
    const ok = n > 0 && mates(g, n, checks); undo(g, u);
    if (!ok) return false;
  }
  return any || checkOn(g);
}
export { make, undo, packed, checkOn };
