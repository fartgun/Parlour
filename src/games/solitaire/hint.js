// Solitaire's hint: looks a few moves ahead at the cards the player can see.
//
// Like Spider's (../spider/hint.js), a face-down card turned over on the way
// counts as a gain but stays unknown, so a hint never gives one away. It
// returns the line of moves that ends best, or [] when it's time to draw.
//
// No browser imports, so tests can play whole deals with it in Node.
const TAB = [...Array(7).keys()].map(i => 't' + i);
const suitOf = (id) => Math.floor(id / 13);
const rankOf = (id) => (id % 13) + 1;
const isRed = (id) => { const s = suitOf(id); return s === 1 || s === 2; };
const HIDDEN = -1;
const WIDTH = 24, DEPTH = 6;
export const W = {
  down: 10,   // a card turned over
  deep: 2,    // ... more for one in a tall stack
  waste: 4,   // a waste card brought into play
  up: 3,      // a card on a foundation
  early: 1,   // ... less for each rank it runs ahead of the lowest pile
  empty: 5,   // an empty column with a King ready to fill it
  bare: 0,    // ... and with no King in sight
  king: 2,    // a King at the head of its column, not on face-down cards
  step: 0.3,  // each move spent
};

const canStack = (top, id) => top !== HIDDEN && isRed(top) !== isRed(id) && rankOf(top) === rankOf(id) + 1;

// state: cols [{ d: cards face down, u: faces showing }], w: the waste, f: top rank per suit
function moves(n) {
  const out = [], { cols, w, f } = n, top = w[w.length - 1];
  const empty = cols.findIndex(c => !c.d && !c.u.length);
  const spots = (id, from) => cols.forEach((c, b) => {
    if (b === from) return;
    if (c.u.length ? canStack(c.u[c.u.length - 1], id) : b === empty && rankOf(id) === 13) out.push([from, 0, b]);
  });
  if (top != null) { if (f[suitOf(top)] === rankOf(top) - 1) out.push([-1, 0, 'f']); spots(top, -1); }
  cols.forEach((c, a) => {
    const last = c.u[c.u.length - 1];
    if (last == null || last === HIDDEN) return;
    if (f[suitOf(last)] === rankOf(last) - 1) out.push([a, c.u.length - 1, 'f']);
    for (let i = 0; i < c.u.length; i++) {
      const at = out.length;
      if (!i && !c.d && rankOf(c.u[0]) === 13) continue; // a King already in place
      spots(c.u[i], a);
      for (let k = at; k < out.length; k++) out[k][1] = i;
    }
  });
  return out;
}
function play(n, [a, i, b]) {
  const cols = n.cols.slice(), f = n.f.slice();
  let w = n.w, gain = 0, run;
  if (a < 0) { run = w.slice(-1); w = w.slice(0, -1); gain += W.waste; }
  else {
    const c = cols[a]; run = c.u.slice(i);
    cols[a] = { d: c.d, u: c.u.slice(0, i) };
    if (!i && c.d) { gain += W.down + c.d * W.deep; cols[a] = { d: c.d - 1, u: [HIDDEN] }; }
  }
  if (b === 'f') {
    const r = rankOf(run[0]);
    gain += W.up - W.early * Math.max(0, r - Math.min(...f) - 2);
    f[suitOf(run[0])]++;
  } else cols[b] = { d: cols[b].d, u: cols[b].u.concat(run) };
  return { cols, w, f, gain: n.gain + gain };
}
// what the layout itself is worth, on top of what was gained getting there
function shape({ cols, w }) {
  let v = 0, kings = w.length && rankOf(w[w.length - 1]) === 13 ? 1 : 0, empties = 0;
  for (const c of cols) {
    if (!c.d && !c.u.length) empties++;
    else if (c.d && c.u[0] !== HIDDEN && rankOf(c.u[0]) === 13) kings++;
    else if (!c.d && c.u[0] !== HIDDEN && rankOf(c.u[0]) === 13) v += W.king;
  }
  return v + empties * W.bare + Math.min(empties, kings) * W.empty;
}
const keyOf = (n) => n.cols.map(c => c.d + ':' + c.u.join()).join('|') + '/' + n.w.length + '/' + n.f.join();

export function readState({ piles, up }) {
  return {
    cols: TAB.map(k => { const p = piles[k], d = p.filter(id => !up[id]).length; return { d, u: p.slice(d) }; }),
    w: piles.w.slice(), gain: 0,
    f: [0, 1, 2, 3].map(s => { for (let k = 0; k < 4; k++) { const t = piles['f' + k]; if (t.length && suitOf(t[0]) === s) return t.length; } return 0; }),
  };
}

export function bestLine(state) {
  const start = readState(state), base = shape(start), seen = new Set([keyOf(start)]);
  let beam = [{ n: start, line: null }], best = null;
  for (let depth = 1; depth <= DEPTH && beam.length; depth++) {
    const next = [];
    for (const b of beam) for (const m of moves(b.n)) {
      const n = play(b.n, m), key = keyOf(n);
      if (seen.has(key)) continue;
      seen.add(key);
      const node = { n, line: { m, idx: m[0] < 0 ? b.n.w.length - 1 : b.n.cols[m[0]].d + m[1], card: m[0] < 0 ? b.n.w[b.n.w.length - 1] : b.n.cols[m[0]].u[m[1]], prev: b.line } };
      node.score = n.gain + shape(n) - depth * W.step;
      next.push(node);
      if (node.score > base + 0.5 && (!best || node.score > best.score)) best = node;
    }
    beam = next.sort((a, b) => b.score - a.score).slice(0, WIDTH);
  }
  const out = [];
  for (let l = best?.line; l; l = l.prev) {
    const to = l.m[2] === 'f' ? foundationFor(state, l.card) : TAB[l.m[2]];
    out.unshift({ from: l.m[0] < 0 ? 'w' : TAB[l.m[0]], idx: l.idx, to, card: l.card });
  }
  return out;
}
// foundations take any suit, so use the one its suit is on, else a free one
function foundationFor({ piles }, id) {
  const keys = ['f0', 'f1', 'f2', 'f3'];
  return keys.find(k => piles[k].length && suitOf(piles[k][0]) === suitOf(id)) || keys.find(k => !piles[k].length);
}

// ---------- playing a deal out ----------
const FND = ['f0', 'f1', 'f2', 'f3'];
const canPlay = ({ piles, up }, id) => {
  const f = piles[FND.find(k => piles[k].length && suitOf(piles[k][0]) === suitOf(id))] || [];
  return f.length === rankOf(id) - 1 || TAB.some(k => { const t = piles[k][piles[k].length - 1]; return t == null ? rankOf(id) === 13 : up[t] && canStack(t, id); });
};
function draw(st, n, passes) {
  const { piles, up } = st;
  if (piles.s.length) { for (let i = 0; i < n && piles.s.length; i++) { const c = piles.s.pop(); up[c] = true; piles.w.push(c); } return true; }
  if (!piles.w.length || (passes && st.pass >= passes)) return false;
  piles.s = piles.w.reverse(); piles.w = []; piles.s.forEach(c => { up[c] = false; }); st.pass++;
  return true;
}
const copy = (S) => ({ piles: Object.fromEntries(Object.entries(S.piles).map(([k, v]) => [k, v.slice()])), up: S.up.slice(), pass: S.pass || 1 });

// Does any card still to come round from the stock have somewhere to go?
export function stockHelps(S, n, passes) {
  const st = copy(S);
  for (let turns = 0; turns < 2 && draw(st, n, passes);) {
    if (!st.piles.w.length) { turns++; continue; }
    if (canPlay(st, st.piles.w[st.piles.w.length - 1])) return true;
  }
  return false;
}

// Plays a deal through by its own hints, never looking at a hidden card. True
// if that clears it, so a player who sees the same cards can clear it too.
export function hintsWin(S, n, passes) {
  const st = copy(S);
  for (let idle = 0, steps = 0; steps < 600; steps++) {
    if (FND.every(k => st.piles[k].length === 13)) return true;
    const line = bestLine(st);
    if (!line.length) { if (++idle > 60 || !draw(st, n, passes)) return false; continue; }
    idle = 0;
    for (const m of line) {
      const from = st.piles[m.from];
      st.piles[m.to].push(...from.splice(m.idx));
      const t = from[from.length - 1];
      if (m.from !== 'w' && t != null && !st.up[t]) { st.up[t] = true; break; } // new card: think again
    }
  }
  return false;
}
