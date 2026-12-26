// Peekaboo: animals hiding in pairs behind bushes. Take turns to look behind
// two. Find a pair and you go again. A move is the bush to look behind.
import { checked, pick, shuffled, rng } from '../../core/dice.js';

export const LEVELS = {
  easy:   { label: 'Easy',   sub: 'Frog', foe: 'Frog', art: 'frog', cols: 3, rows: 4, keep: .66 },
  medium: { label: 'Medium', sub: 'Cat',  foe: 'Cat',  art: 'cat',  cols: 4, rows: 5, keep: .8 },
  hard:   { label: 'Hard',   sub: 'Owl',  foe: 'Owl',  art: 'owl',  cols: 5, rows: 6, keep: .88 },
  pair:   { label: '2P', sub: 'One phone', casual: true, cols: 4, rows: 5 },
};
export const HIDERS = 18; // different animals there are to draw from

// who: what hides behind each bush. won: whose it is now (-1 while hidden).
// up: the bush looked behind so far this turn. seen: every look, oldest first.
export function newGame(seed, level) {
  const { cols, rows } = LEVELS[level], rnd = rng(seed), n = cols * rows / 2;
  const kinds = shuffled([...Array(HIDERS).keys()], rnd).slice(0, n);
  return { cols, rows, who: shuffled([...kinds, ...kinds], rnd), won: Array(n * 2).fill(-1), up: -1, seen: [], pairs: [0, 0], turn: 0, done: null, over: null };
}
export const moves = (S) => S.over ? [] : S.who.map((_, i) => i).filter(i => S.won[i] < 0 && i !== S.up);
function apply(S, i) {
  const seen = [...S.seen, i];
  if (S.up < 0) return { ...S, up: i, seen, done: null };
  const a = S.up, hit = S.who[a] === S.who[i], done = { at: [a, i], hit, by: S.turn };
  if (!hit) return { ...S, up: -1, seen, done, turn: 1 - S.turn };
  const won = S.won.slice(), pairs = S.pairs.slice();
  won[a] = won[i] = S.turn; pairs[S.turn]++;
  const left = won.some(w => w < 0), [x, y] = pairs;
  return { ...S, up: -1, seen, won, pairs, done, over: left ? null : { win: x === y ? -1 : x > y ? 0 : 1 } };
}
export const play = checked(moves, apply);

// An animal only knows what has been turned over, and forgets: the longer
// ago a look was, the hazier it is. It never peeks at S.who for the rest.
export function bot(S, level, rnd) {
  const keep = level === 'best' ? 1 : LEVELS[level].keep ?? 1, can = moves(S), known = new Map();
  S.seen.slice().reverse().forEach((i, ago) => { if (S.won[i] < 0 && !known.has(i)) known.set(i, rnd() < keep ** ago); });
  const knows = (i) => i === S.up || known.get(i), sure = can.filter(knows);
  const news = can.filter(i => !known.has(i)), blank = news.length ? news : can.filter(i => !knows(i));
  if (S.up >= 0) return sure.find(i => S.who[i] === S.who[S.up]) ?? pick(blank.length ? blank : can, rnd);
  const twin = sure.find(i => sure.some(j => j !== i && S.who[j] === S.who[i]));
  return twin ?? pick(blank.length ? blank : can, rnd);
}
