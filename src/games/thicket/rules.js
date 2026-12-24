// Thicket rules, kept free of the DOM.
//
// A board of animals, some standing in undergrowth. Swap two neighbours to
// line up three or more of a kind: they scamper off, clearing a layer of
// undergrowth beneath them, and the rest drop down. Clear it all before the
// swaps run out. Longer lines leave a special animal behind.
export const W = 7, H = 8, SIZE = W * H;
export const KINDS = ['fox', 'owl', 'frog', 'bear', 'bunny', 'hedgehog'];
export const LEVELS = {
  easy:   { label: 'Easy',   sub: '25 swaps', kinds: 5, patch: 16, deep: 0, swaps: 25 },
  medium: { label: 'Medium', sub: '37 swaps', kinds: 6, patch: 20, deep: 4, swaps: 37 },
  hard:   { label: 'Hard',   sub: '40 swaps', kinds: 6, patch: 24, deep: 12, swaps: 40 },
};
// What a special does when it goes: its row, its column, the squares round
// it. A pinwheel (kind -1) takes every animal of the kind it's swapped with.
export const ROW = 1, COL = 2, BURST = 3, WHEEL = 4;

// The random numbers live in the state, so an undone swap plays out the same
// and a daily deals everyone the same animals.
function roll(S) {
  S.r = (S.r + 0x6D2B79F5) >>> 0;
  let t = Math.imul(S.r ^ (S.r >>> 15), S.r | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const xy = (i) => [i % W, Math.floor(i / W)];
export const beside = (a, b) => { const [x, y] = xy(a), [p, q] = xy(b); return Math.abs(x - p) + Math.abs(y - q) === 1; };

// every run of three or more, as lists of squares
export function runs(cells) {
  const out = [];
  const scan = (line) => {
    for (let s = 0; s < line.length;) {
      const k = cells[line[s]]?.k; let e = s + 1;
      while (e < line.length && k >= 0 && cells[line[e]]?.k === k) e++;
      if (k >= 0 && e - s >= 3) out.push(line.slice(s, e));
      s = e;
    }
  };
  for (let y = 0; y < H; y++) scan(Array.from({ length: W }, (_, x) => y * W + x));
  for (let x = 0; x < W; x++) scan(Array.from({ length: H }, (_, y) => y * W + x));
  return out;
}
const swapped = (cells, a, b) => { const c = cells.slice(); [c[a], c[b]] = [c[b], c[a]]; return c; };
// would swapping do anything?
export function works(cells, a, b) {
  const p = cells[a], q = cells[b];
  if (p.s === WHEEL || q.s === WHEEL || (p.s && q.s)) return true;
  if (p.k === q.k) return false;
  return runs(swapped(cells, a, b)).length > 0;
}
export function allSwaps(cells) {
  const out = [];
  for (let i = 0; i < SIZE; i++) {
    if (i % W < W - 1 && works(cells, i, i + 1)) out.push([i, i + 1]);
    if (i + W < SIZE && works(cells, i, i + W)) out.push([i, i + W]);
  }
  return out;
}

function fill(S) {
  const n = LEVELS[S.level].kinds;
  do {
    S.cells = [];
    for (let i = 0; i < SIZE; i++) {
      let k;
      do k = Math.floor(roll(S) * n);
      while ((i % W > 1 && S.cells[i - 1].k === k && S.cells[i - 2].k === k) || (i >= 2 * W && S.cells[i - W].k === k && S.cells[i - 2 * W].k === k));
      S.cells.push({ id: S.id++, k, s: 0 });
    }
  } while (allSwaps(S.cells).length < 3);
}
export function newBoard(level, seed) {
  const L = LEVELS[level], S = { level, r: seed >>> 0, id: 1, under: Array(SIZE).fill(0), swaps: L.swaps };
  fill(S);
  // undergrowth in a mirrored pattern, grown outwards from a few seeds
  const mirror = (i) => { const [x, y] = xy(i); return y * W + W - 1 - x; };
  const lay = (i) => { S.under[i] = S.under[mirror(i)] = 1; };
  lay(Math.floor(roll(S) * SIZE)); lay(Math.floor(roll(S) * SIZE));
  const count = () => S.under.filter(Boolean).length;
  while (count() < L.patch) {
    const edge = []; S.under.forEach((u, i) => { if (!u && S.under.some((v, j) => v && beside(i, j))) edge.push(i); });
    lay(edge[Math.floor(roll(S) * edge.length)]);
  }
  const on = S.under.map((u, i) => u && i % W <= 3 ? i : -1).filter(i => i >= 0);
  for (let d = 0; d < L.deep && on.length;) {
    const [i] = on.splice(Math.floor(roll(S) * on.length), 1);
    S.under[i] = S.under[mirror(i)] = 2; d += i === mirror(i) ? 1 : 2;
  }
  return S;
}

// Overlapping runs of one kind go together. Works out what each leaves
// behind and where: under the swapped animal if it's part of it.
function groups(cells, at) {
  const list = [];
  for (const r of runs(cells)) {
    const joined = list.filter(g => g.k === cells[r[0]].k && r.some(i => g.set.has(i)));
    const g = { k: cells[r[0]].k, set: new Set(r), long: r.length, row: r[1] - r[0] === 1, bent: joined.length > 0 };
    for (const j of joined) { j.set.forEach(i => g.set.add(i)); if (j.long > g.long) { g.long = j.long; g.row = j.row; } list.splice(list.indexOf(j), 1); }
    list.push(g);
  }
  return list.map(g => {
    const cellsIn = [...g.set];
    const s = g.long >= 5 ? WHEEL : g.bent ? BURST : g.long === 4 ? (g.row ? ROW : COL) : 0;
    return { cells: cellsIn, s, at: at.find(i => g.set.has(i)) ?? cellsIn[Math.floor(cellsIn.length / 2)], k: g.k };
  });
}
function reach(cells, i, s, kind) {
  const [x, y] = xy(i), out = [];
  for (let j = 0; j < SIZE; j++) {
    const [p, q] = xy(j);
    if ((s === ROW && q === y) || (s === COL && p === x) || (s === BURST && Math.abs(p - x) < 2 && Math.abs(q - y) < 2) || (s === WHEEL && cells[j]?.k === kind)) out.push(j);
  }
  return out;
}

// Make a swap. Changes S and returns the steps to show: each has the squares
// cleared, the specials set off, and the board after clearing and dropping.
export function swap(S, a, b) {
  S.swaps--;
  const p = S.cells[a], q = S.cells[b];
  S.cells = swapped(S.cells, a, b);
  const steps = [], n = LEVELS[S.level].kinds;
  let first = true;
  for (;;) {
    const found = groups(S.cells, first ? [b, a] : []);
    const gone = new Set(), fired = [], queue = [];
    const hit = (i) => { if (!gone.has(i) && S.cells[i]) { gone.add(i); if (S.cells[i].s) queue.push(i); } };
    if (first && (p.s === WHEEL || q.s === WHEEL)) {
      const wheel = p.s === WHEEL ? b : a, mate = p.s === WHEEL ? q : p;
      gone.add(wheel); fired.push({ i: wheel, s: WHEEL });
      if (mate.s === WHEEL) for (let i = 0; i < SIZE; i++) hit(i);
      else {
        // swapped with a special, the wheel turns the whole kind into it
        if (mate.s) S.cells = S.cells.map(c => c.k === mate.k ? { ...c, s: mate.s } : c);
        reach(S.cells, wheel, WHEEL, mate.k).forEach(hit);
      }
    } else if (first && p.s && q.s) { hit(a); hit(b); }
    found.forEach(g => g.cells.forEach(hit));
    while (queue.length) {
      const i = queue.shift(), c = S.cells[i];
      fired.push({ i, s: c.s });
      // a wheel caught in someone else's blast takes a kind at random
      reach(S.cells, i, c.s, c.s === WHEEL ? Math.floor(roll(S) * n) : 0).forEach(hit);
    }
    if (!gone.size) break;
    S.under = S.under.map((u, i) => gone.has(i) && u ? u - 1 : u);
    const cleared = [...gone];
    S.cells = S.cells.map((c, i) => gone.has(i) ? null : c);
    for (const g of found) if (g.s) S.cells[g.at] = { id: S.id++, k: g.s === WHEEL ? -1 : g.k, s: g.s };
    const step = { cleared, fired, mid: S.cells, under: S.under };
    // drop, then new animals come in over the top
    const next = Array(SIZE).fill(null); step.from = {};
    for (let x = 0; x < W; x++) {
      let y = H - 1;
      for (let r = H - 1; r >= 0; r--) { const c = S.cells[r * W + x]; if (c) next[y-- * W + x] = c; }
      for (let k = 0; y >= 0; y--, k++) { const c = { id: S.id++, k: Math.floor(roll(S) * n), s: 0 }; next[y * W + x] = c; step.from[c.id] = -1 - k; }
    }
    S.cells = next; step.end = next;
    steps.push(step); first = false;
  }
  const won = S.under.every(u => !u);
  let stirred = false;
  if (!won && !allSwaps(S.cells).length) { fill(S); stirred = true; }
  return { steps, won, lost: !won && S.swaps <= 0, stirred };
}

// The most useful swap in sight, going only by what's on the board.
export function bestSwap(S) {
  let best = null, bs = -1;
  for (const [a, b] of allSwaps(S.cells)) {
    const T = { ...S }, { steps } = swap(T, a, b), f = steps[0];
    const under = S.under.reduce((n, u, i) => n + u - f.under[i], 0);
    const made = f.mid.filter((c, i) => c && c.s && !S.cells.some(o => o.id === c.id)).length;
    const s = under * 4 + made * 5 + f.cleared.length * .4 + Math.max(...f.cleared) / SIZE;
    if (s > bs) { bs = s; best = [a, b]; }
  }
  return best;
}
