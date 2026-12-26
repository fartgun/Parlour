// Spider's hint: looks a few moves ahead instead of only at the next card.
//
// It plays with what the player can see. A face-down card that gets turned
// over on the way counts as a gain, but stays unknown, so a hint never gives
// away a hidden card. The search keeps the most promising positions after
// each move (a beam search) and returns the line that ends best.
//
// No browser imports, so tests can play whole deals with it in Node.
import { COLS } from './replay.js';

const suitOf = (id) => Math.floor(id / 13);
const rankOf = (id) => (id % 13) + 1;
const HIDDEN = -1;
// Tuned by playing whole deals on hints alone (160 Hard, 80 Tricky, 60 Medium
// and Easy): it wins about 23%, 40%, 68% and 98% of them. Depth and width
// matter most, then valuing same-suit links well above mixed ones.
const WIDTH = 300, DEPTH = 24;
export const W = {
  down: 18,     // each face-down card still buried
  empty: 12,    // an empty column
  suited: 10,   // a card sitting on the next rank of its own suit
  mixed: 1,     // ... or of another suit
  clash: 5,     // a card sitting on one it doesn't follow
  king: 6,      // a King at the very top of its column
  set: 200,     // a finished King to Ace run (more than its links were worth)
  step: 0.15,   // each move spent, so shorter lines win ties
};

// A column is { d: cards face down, u: faces showing, v: its worth, h: hash }
function column(d, u) {
  let v = 0, h = 7 + d * 31;
  if (!d && !u.length) v = W.empty;
  else {
    v = -W.down * d;
    if (!d && rankOf(u[0]) === 13) v += W.king;
    for (let i = 0; i < u.length; i++) {
      h = Math.imul(h ^ (u[i] + 2), 16777619);
      if (!i || u[i] === HIDDEN) continue;
      if (rankOf(u[i - 1]) !== rankOf(u[i]) + 1) v -= W.clash;
      else v += suitOf(u[i - 1]) === suitOf(u[i]) ? W.suited : W.mixed;
    }
  }
  return { d, u, v, h: Math.imul(h ^ (h >>> 13), 2654435761 | 0) };
}
// where the movable run at the end of a column starts
function runStart(u) {
  let i = u.length - 1;
  while (i > 0 && u[i - 1] !== HIDDEN && suitOf(u[i - 1]) === suitOf(u[i]) && rankOf(u[i - 1]) === rankOf(u[i]) + 1) i--;
  return i;
}
// turn over the next card when a column has nothing left showing
const settle = (d, u) => (!u.length && d ? column(d - 1, [HIDDEN]) : column(d, u));

function play(cols, a, i, b) {
  const from = cols[a], to = cols[b], next = cols.slice();
  next[a] = settle(from.d, from.u.slice(0, i));
  let u = to.u.concat(from.u.slice(i)), sets = 0;
  const s = u.length - 13;
  if (s >= 0 && rankOf(u[u.length - 1]) === 1 && runStart(u) <= s) { u = u.slice(0, s); sets = 1; }
  next[b] = settle(to.d, u);
  return { cols: next, sets };
}

// every move worth looking at from here: [from, index in the shown cards, to]
function movesFrom(cols) {
  const out = [];
  const empty = cols.findIndex(c => !c.d && !c.u.length); // all empties are the same
  for (let a = 0; a < cols.length; a++) {
    const { d, u } = cols[a];
    if (!u.length || u[u.length - 1] === HIDDEN) continue;
    const start = runStart(u);
    for (let i = u.length - 1; i >= start; i--) {
      for (let b = 0; b < cols.length; b++) {
        if (b === a) continue;
        const t = cols[b].u;
        if (!t.length) { if (b === empty && (i > 0 || d > 0)) out.push([a, i, b]); continue; }
        const top = t[t.length - 1];
        if (top === HIDDEN || rankOf(top) !== rankOf(u[i]) + 1) continue;
        // splitting a run only makes sense to join a run of the same suit
        if (i > start && suitOf(top) !== suitOf(u[i])) continue;
        out.push([a, i, b]);
      }
    }
  }
  return out;
}

const worth = (cols) => { let v = 0; for (const c of cols) v += c.v; return v; };
const hashOf = (cols) => { let h = 0; for (const c of cols) h = (h + c.h) | 0; return h; };

// The best line of moves from a position, or [] when nothing improves it.
// Each move is { from, idx, to } like the game's own. `seen` holds keys (see
// keyOf) of positions already played, which the line must not go back to.
export function bestLine(state, seen = new Set()) {
  const line = search(state, seen, WIDTH, DEPTH);
  if (line.length || state.piles.s.length) return line;
  // with the stock gone there's no deal to fall back on
  return search(state, seen, WIDTH, DEPTH, true);
}
// `any`: settle for a line that doesn't improve things rather than give up
function search(state, seen, width, maxDepth, any = false) {
  const cols = columnsOf(state), base = worth(cols);
  const been = new Set([...seen, hashOf(cols)]);
  let beam = [{ cols, bonus: 0, line: null }], best = null;
  for (let depth = 1; depth <= maxDepth && beam.length; depth++) {
    const next = [];
    for (const n of beam) for (const m of movesFrom(n.cols)) {
      const r = play(n.cols, m[0], m[1], m[2]);
      const h = hashOf(r.cols);
      if (been.has(h)) continue;
      been.add(h);
      const bonus = n.bonus + r.sets * W.set;
      const node = { cols: r.cols, bonus, score: worth(r.cols) + bonus - depth * W.step, line: { m, idx: n.cols[m[0]].d + m[1], prev: n.line } };
      next.push(node);
      if ((any || node.score > base + 0.5) && (!best || node.score > best.score)) best = node;
    }
    beam = next.sort((a, b) => b.score - a.score).slice(0, width);
  }
  const out = [];
  for (let l = best?.line; l; l = l.prev) out.unshift({ from: COLS[l.m[0]], idx: l.idx, to: COLS[l.m[2]] });
  return out;
}

// Spiderette has seven columns where Spider has ten
const columnsOf = ({ piles, up, faces }) => COLS.filter(k => piles[k]).map(k => {
  const p = piles[k], d = p.filter(c => !up[c]).length;
  return column(d, p.slice(d).map(c => faces[c]));
});
// a position's key: the same whichever order the columns stand in
export const keyOf = (state) => hashOf(columnsOf(state));

// True when nothing left on the table can turn a card over or finish a set,
// however the cards are shuffled about. Only asked once the stock is gone.
// It looks at every position in reach, and says false if there are too many.
export function isDead(state, limit = 4000) {
  if (state.piles.s.length) return false;
  const first = columnsOf(state), seen = new Set([hashOf(first)]), todo = [first];
  while (todo.length) {
    const cols = todo.pop();
    const empty = cols.findIndex(c => !c.d && !c.u.length);
    for (let a = 0; a < cols.length; a++) {
      const { d, u } = cols[a];
      for (let i = u.length - 1, start = runStart(u); i >= start && i >= 0; i--) for (let b = 0; b < cols.length; b++) {
        const t = cols[b].u;
        if (b === a || (t.length ? rankOf(t[t.length - 1]) !== rankOf(u[i]) + 1 : b !== empty || (i === 0 && !d))) continue;
        if (i === 0 && d) return false; // turns a card over
        const r = play(cols, a, i, b);
        if (r.sets) return false;
        const h = hashOf(r.cols);
        if (seen.has(h)) continue;
        if (seen.size >= limit) return false;
        seen.add(h); todo.push(r.cols);
      }
    }
  }
  return true;
}
