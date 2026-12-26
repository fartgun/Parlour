// Finds a way to win a Spider table, knowing every card. The hint never uses
// this (it would give away face-down cards). It answers "can this still be
// won?" for the stuck helper, and it picked the deals in won-deals.js.
//
// A beam search: from every position it keeps, it tries every move, then
// keeps only the most promising ones for the next step. It can miss a win,
// so no answer means "didn't find one", never "impossible".
//
// No browser imports, so it runs in a worker and in Node.
import { COLS, facesFor } from './replay.js';

const suit = (f) => (f / 13) | 0, rank = (f) => f % 13;

// One column: faces from the bottom of the pile up, the first `down` of them
// face down. Columns never change once made, so each is scored once, and the
// columns made from it (cut short, or with a run landed on it) are kept.
let nextId = 1;
function column(cards, down) {
  const n = cards.length;
  if (n && down >= n) down = n - 1; // turn the new top card
  let score = 0, a = down + 1, b = down + 77, run = n - 1;
  for (let i = 0; i < n; i++) {
    a = (Math.imul(a, 1000003) ^ (cards[i] + 7)) | 0;
    b = Math.imul(b ^ (cards[i] + 3), 0x5bd1e995); b ^= b >>> 15;
  }
  if (!n) { score = 38; run = 0; }
  else {
    while (run > down && suit(cards[run - 1]) === suit(cards[run]) && rank(cards[run - 1]) === rank(cards[run]) + 1) run--;
    score -= down * 10;
    let len = 1;
    for (let i = down + 1; i < n; i++) {
      if (rank(cards[i - 1]) === rank(cards[i]) + 1) {
        if (suit(cards[i - 1]) === suit(cards[i])) { len++; score += 3 + len * 0.6; } else { len = 1; score -= 1.5; }
      } else { len = 1; score -= 7; }
    }
    if (down === 0 && rank(cards[0]) === 12) score += 8;
  }
  a ^= a >>> 13;
  return { id: nextId++, cards, n, end: n ? cards[n - 1] : -1, down, run, score, a: Math.imul(a, 0x9E3779B1) | 0, b: b | 0, done: 0, cuts: null, lands: null };
}
const cut = (c, i) => (c.cuts ||= [])[i] ||= column(c.cards.slice(0, i), c.down);
// a column with cards put on it, minus a finished King-to-Ace run
function landing(cards, down) {
  let c = column(cards, down);
  if (cards.length - c.run === 13) { c = column(cards.slice(0, c.run), c.down); c.done = 1; }
  return c;
}
function land(to, from, i) {
  const key = from.id * 128 + i;
  let c = (to.lands ||= new Map()).get(key);
  if (!c) to.lands.set(key, c = landing(to.cards.concat(from.cards.slice(i)), to.down));
  return c;
}

const SET = 95;

function node(cols, sets, prev, act) {
  let value = sets * SET, a = 0, b = 0;
  for (const c of cols) { value += c.score; a = (a + c.a) | 0; b = (b + c.b) | 0; }
  return { cols, sets, prev, act, value, a, b, empties: cols.reduce((n, c) => n + !c.n, 0) };
}

// Positions already met, as a flat hash table (a Set of numbers took most of
// the solving time). `add` says whether the position is new.
class Seen {
  constructor(bits) { this.mask = (1 << bits) - 1; this.keys = new Int32Array(2 << bits); this.n = 0; }
  clear() { this.keys.fill(0); this.n = 0; }
  add(a, b) {
    b ||= 1; // 0 marks a free place
    if (this.n > this.mask * 0.7) this.clear();
    const { keys, mask } = this;
    for (let i = (a ^ (b >>> 7)) & mask; ; i = (i + 1) & mask) {
      if (!keys[2 * i + 1]) { keys[2 * i] = a; keys[2 * i + 1] = b; this.n++; return true; }
      if (keys[2 * i] === a && keys[2 * i + 1] === b) return false;
    }
  }
}

// Every new position one move away from `s`, with its columns left to be
// filled in later (see `open`), since most are thrown away unseen.
function expand(s, seen, out) {
  const firstEmpty = s.empties ? s.cols.findIndex(c => !c.n) : -1; // empties are all alike
  const wide = s.cols.length;
  for (let f = 0; f < wide; f++) {
    const from = s.cols[f];
    for (let i = from.run; i < from.n; i++) {
      const card = from.cards[i], r = rank(card);
      for (let t = 0; t < wide; t++) {
        const to = s.cols[t], end = to.end;
        if (end < 0) { if (t !== firstEmpty || i === 0) continue; }
        // splitting a run only helps if it goes onto its own suit
        else if (end % 13 !== r + 1 || t === f || (i > from.run && suit(end) !== suit(card))) continue;
        const cf = cut(from, i), ct = land(to, from, i);
        const a = (s.a - from.a - to.a + cf.a + ct.a) | 0, b = (s.b - from.b - to.b + cf.b + ct.b) | 0;
        if (!seen.add(a, b)) continue;
        out.push({
          cols: null, sets: s.sets + ct.done, prev: s, act: [f, i, t], cf, ct,
          value: s.value - from.score - to.score + cf.score + ct.score + ct.done * SET,
          a, b, empties: s.empties + !cf.n + !ct.n - (end < 0),
        });
      }
    }
  }
}
function open(s) {
  if (s.cols) return;
  s.cols = s.prev.cols.slice();
  s.cols[s.act[0]] = s.cf; s.cols[s.act[2]] = s.ct;
  s.cf = s.ct = null;
}
const better = (x, y) => y.value - x.value;
// the best `n` of a list, best first
function top(list, n) {
  if (list.length > n * 2) {
    const values = Float64Array.from(list, s => s.value).sort(), least = values[values.length - n];
    list = list.filter(s => s.value >= least);
  }
  return list.sort(better).slice(0, n);
}

// A table is { cols: [{ cards: faces, down }], stock: faces, sets, goal }: ten
// columns and a goal of 8 sets for Spider, fewer of both for Spiderette.
// `strict`: no dealing while a column is empty. `depth`: moves looked at
// before each deal. `stop()` can end the search early.
// Returns { log, sets }: the moves of a win (in the replay log's form) or
// null, and the most sets any line cleared.
export function solve({ cols, stock, sets = 0, goal = 8 }, { width = 200, depth = 70, strict = false, stop = null } = {}) {
  let beam = [node(cols.map(c => column(c.cards, c.down)), sets, null, null)], most = sets, last = -1e9;
  const wide = cols.length;
  const finish = (s) => { const log = []; for (; s.prev; s = s.prev) log.push(s.act === 'd' ? 'd' : s.act.join()); return log.reverse(); };
  if (sets === goal) return { log: [], sets };
  const seen = new Seen(width > 500 ? 21 : width > 100 ? 20 : 18);
  for (let left = stock.length; ; left = Math.max(0, left - wide)) {
    const pool = left ? beam.slice() : null;
    seen.clear();
    for (const s of beam) seen.add(s.a, s.b);
    for (let d = 0; d < (left ? depth : depth * 3) && beam.length; d++) {
      if (stop?.()) return { log: null, sets: most };
      const next = [];
      for (const s of beam) expand(s, seen, next);
      for (const s of next) { if (s.sets > most) most = s.sets; if (s.sets === goal) return { log: finish(s), sets: goal }; }
      beam = top(next, width);
      if (!left && beam.length) last = Math.max(last, beam[0].value);
      beam.forEach(open);
      if (left) for (let i = 0, n = Math.min(60, beam.length); i < n; i++) pool.push(beam[i]);
      if (left && !d) pool.push(...beam);
    }
    if (!left) return { log: null, sets: most, value: last };
    // deal onto the most promising tables and carry on from those
    const dealt = stock.slice(Math.max(0, left - wide), left).reverse();
    beam = pool.filter(s => !strict || !s.empties).sort(better).slice(0, width * 2).map(s => {
      let n = s.sets;
      const cols = s.cols.map((c, i) => { if (i >= dealt.length) return c; // a short last deal
        const k = landing(c.cards.concat(dealt[i]), c.down); n += k.done; return k; });
      return node(cols, n, s, 'd');
    }).sort(better).slice(0, width);
    for (const s of beam) { if (s.sets > most) most = s.sets; if (s.sets === goal) return { log: finish(s), sets: goal }; }
    if (!beam.length) return { log: null, sets: most };
  }
}

// A game's piles as a table for solve().
export function tableOf({ piles, up, faces }) {
  return {
    cols: COLS.map(k => ({ cards: piles[k].map(c => faces[c]), down: piles[k].filter(c => !up[c]).length })),
    stock: piles.s.map(c => faces[c]),
    sets: piles.done.length / 13,
  };
}
export const openingTable = (piles, suits) => {
  const faces = facesFor(suits);
  return { cols: COLS.map(k => ({ cards: piles[k].map(c => faces[c]), down: piles[k].length - 1 })), stock: piles.s.map(c => faces[c]), sets: 0 };
};
