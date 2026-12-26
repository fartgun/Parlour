// Dominoes, the draw game with a double-six set. Tiles are numbered 0 to 27.
// Win a round by going out, or by holding less when nobody can go, and score
// what the other side is left with.
import { checked, draw, pick } from '../../core/dice.js';

export const TILES = [];
for (let a = 0; a < 7; a++) for (let b = a; b < 7; b++) TILES.push([a, b]);
export const LEVELS = {
  easy:   { label: 'Easy',   sub: 'Squirrel', foe: 'Squirrel', art: 'squirrel', goal: 50, slip: .95 },
  medium: { label: 'Medium', sub: 'Cat',  foe: 'Cat',  art: 'cat',  goal: 75, slip: .25 },
  hard:   { label: 'Hard',   sub: 'Bear', foe: 'Bear', art: 'bear', goal: 100, slip: 0 },
};
export const spots = (hand) => hand.reduce((n, t) => n + TILES[t][0] + TILES[t][1], 0);

// phase: 'play', or 'count' between rounds. line: [{ t, flip }] from left to
// right, and mid says which of them was first. ends: the two open numbers. lacks[who]: numbers they've been seen to
// have none of.
function dealt(S, first) {
  const pack = [...Array(28).keys()];
  for (let i = 27; i > 0; i--) { const j = Math.floor(draw(S) * (i + 1)); [pack[i], pack[j]] = [pack[j], pack[i]]; }
  S.hands = [pack.slice(0, 7), pack.slice(7, 14)]; S.stock = pack.slice(14);
  S.line = []; S.mid = 0; S.ends = null; S.lacks = [[], []]; S.passed = 0; S.result = null; S.last = null; S.phase = 'play';
  // the highest double starts the first round, then the winner of the last
  if (first == null) {
    const top = (h) => Math.max(...h.map(t => TILES[t][0] === TILES[t][1] ? 100 + TILES[t][0] : TILES[t][0] + TILES[t][1]));
    first = top(S.hands[1]) > top(S.hands[0]) ? 1 : 0;
  }
  S.turn = first;
  return S;
}
export const newGame = (seed, level) => dealt({ seed, goal: LEVELS[level].goal, score: [0, 0], round: 1, over: null });

const joins = (t, n) => TILES[t].includes(n);
function plays(S, hand) {
  if (!S.ends) return hand.map(t => ({ tile: t, side: 'R' }));
  const out = [];
  for (const t of hand) {
    if (joins(t, S.ends[0])) out.push({ tile: t, side: 'L' });
    if (joins(t, S.ends[1]) && (S.ends[0] !== S.ends[1])) out.push({ tile: t, side: 'R' });
    else if (joins(t, S.ends[1])) out.push({ tile: t, side: 'R' });
  }
  return out;
}
export function moves(S) {
  if (S.over) return [];
  if (S.phase === 'count') return [{ next: 1 }];
  const list = plays(S, S.hands[S.turn]);
  return list.length ? list : S.stock.length ? [{ draw: 1 }] : [{ pass: 1 }];
}
function settle(S, who, how) {
  const left = S.hands.map(spots), win = who ?? (left[0] === left[1] ? -1 : left[0] < left[1] ? 0 : 1);
  const got = win < 0 ? 0 : how === 'out' ? left[1 - win] : left[1 - win] - left[win];
  S.score = S.score.slice(); if (win >= 0) S.score[win] += got;
  S.result = { win, got, how }; S.phase = 'count';
  S.turn = 0; // you ask for the next round
  if (win >= 0 && S.score[win] >= S.goal) S.over = { win };
  return S;
}
function apply(S, m) {
  const X = { ...S, last: null };
  if (m.next) { X.round++; return dealt(X, S.result.win < 0 ? null : S.result.win); }
  const who = S.turn;
  if (m.draw || m.pass) {
    X.lacks = S.lacks.slice(); X.lacks[who] = [...new Set([...S.lacks[who], ...S.ends])];
    if (m.draw) { X.stock = S.stock.slice(0, -1); X.hands = S.hands.slice(); X.hands[who] = [...S.hands[who], S.stock.at(-1)]; X.last = { who, drew: 1 }; return X; }
    X.passed = S.passed + 1; X.turn = 1 - who; X.last = { who, passed: 1 };
    return X.passed === 2 ? settle(X, null, 'stuck') : X;
  }
  const [a, b] = TILES[m.tile]; X.passed = 0;
  X.hands = S.hands.slice(); X.hands[who] = S.hands[who].filter(t => t !== m.tile);
  if (!S.ends) { X.line = [{ t: m.tile, flip: false }]; X.ends = [a, b]; }
  else if (m.side === 'L') { const flip = b !== S.ends[0]; X.line = [{ t: m.tile, flip }, ...S.line]; X.mid = S.mid + 1; X.ends = [flip ? b : a, S.ends[1]]; }
  else { const flip = a !== S.ends[1]; X.line = [...S.line, { t: m.tile, flip }]; X.ends = [S.ends[0], flip ? a : b]; }
  X.last = { who, tile: m.tile, side: m.side };
  if (!X.hands[who].length) return settle(X, who, 'out');
  X.turn = 1 - who;
  return X;
}
export const play = checked(moves, apply);

// ---- choosing a move ---------------------------------------------------------
// The animals know their own hand, the line, and what you've had to draw for.
export function bot(S, level, rnd) {
  const can = moves(S);
  if (can.length === 1) return can[0];
  if (level !== 'best' && rnd() < LEVELS[level].slip) return pick(can, rnd);
  const who = S.turn, hand = S.hands[who], sharp = level === 'hard' || level === 'best';
  const seen = [...S.line.map(x => x.t), ...hand];
  let best = -Infinity, move = can[0];
  for (const m of can) {
    const [a, b] = TILES[m.tile], rest = hand.filter(t => t !== m.tile), N = apply(S, m), ends = N.ends;
    let v = a + b + (a === b ? 5 : 0) + rnd();
    if (!rest.length) v += 1000;
    // keep a spread of numbers, and ends you can follow
    v += new Set(rest.flatMap(t => TILES[t])).size * (sharp ? 1.6 : 1) + rest.filter(t => joins(t, ends[0]) || joins(t, ends[1])).length * 2.2;
    if (sharp) for (const e of new Set(ends)) {
      if (S.lacks[1 - who].includes(e)) v += 7; // they had none of these when last seen
      v += TILES.filter((x, t) => seen.includes(t) && x.includes(e)).length * .9; // few left that could answer
    }
    if (v > best) { best = v; move = m; }
  }
  return move;
}
