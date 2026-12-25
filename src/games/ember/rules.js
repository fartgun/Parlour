// Ember rules, kept free of the DOM.
//
// Orbs sit on a honeycomb: even rows hold COLS orbs, odd rows one fewer and
// half an orb to the right. Distances are in orb widths. The dragon sits
// under the grid and puffs one orb at a time; three or more of a colour
// joined together pop, and anything no longer hanging from the ceiling
// falls. Forest animals are caught in bubbles of their own: one floats free
// when an orb beside it pops or when it falls. Free them all to win.
export const COLS = 10;
export const H = Math.sqrt(3) / 2;
export const LIMIT = 12;              // rows above the line
export const ROWS = LIMIT + 2;
export const SX = COLS / 2, SY = LIMIT * H + 1.05; // where shots start
export const COLOURS = 5;
export const CRITTERS = ['bunny', 'fox', 'hedgehog', 'frog', 'owl', 'bear', 'deer', 'cat'];
const C0 = 10;                        // cell value of the first animal
export const isCritter = (v) => v >= C0;
export const critterOf = (v) => CRITTERS[v - C0];

// misses: puffs without a pop before the ceiling drops. mend: how many of
// those a pop wins back.
export const LEVELS = {
  easy:   { label: 'Easy',   sub: '4 animals', colours: 4, rows: 8, critters: 4, misses: 7, mend: 7, clump: .35, guide: 99 },
  medium: { label: 'Medium', sub: '6 animals', colours: 5, rows: 9, critters: 6, misses: 4, mend: 1, clump: .25, guide: 9 },
  hard:   { label: 'Hard',   sub: '8 animals', colours: 5, rows: 10, critters: 8, misses: 3, mend: 1, clump: .2, guide: 5 },
};

export const valid = (r, c) => r >= 0 && r < ROWS && c >= 0 && c < COLS - (r & 1);
export const posOf = (i, drop = 0) => {
  const r = Math.floor(i / COLS), c = i % COLS;
  return [c + .5 + (r & 1 ? .5 : 0), (r + drop) * H + .5];
};
export const NEAR = Array.from({ length: ROWS * COLS }, (_, i) => {
  const r = Math.floor(i / COLS), c = i % COLS, o = r & 1 ? 1 : 0;
  if (!valid(r, c)) return [];
  return [[r, c - 1], [r, c + 1], [r - 1, c - 1 + o], [r - 1, c + o], [r + 1, c - 1 + o], [r + 1, c + o]]
    .filter(([a, b]) => valid(a, b)).map(([a, b]) => a * COLS + b);
});

// cells joined to the ceiling
export function hanging(grid) {
  const on = new Set(), stack = [];
  for (let c = 0; c < COLS; c++) if (grid[c] >= 0) { on.add(c); stack.push(c); }
  while (stack.length) for (const j of NEAR[stack.pop()]) if (grid[j] >= 0 && !on.has(j)) { on.add(j); stack.push(j); }
  return on;
}

// Colours still on the board, so the dragon never puffs one with no use.
export function coloursLeft(grid, n) {
  const s = [...new Set(grid.filter(v => v >= 0 && v < C0))].sort();
  return s.length ? s : Array.from({ length: n }, (_, k) => k);
}
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// Outlines for a board: which cells are filled, by row and distance (0..1)
// from the middle.
const SHAPES = [
  () => true,
  (r, x, n) => r < n - 2 || x < .62 - (r - n + 2) * .16,   // a point in the middle
  (r, x, n) => r < n - 2 || x > .3 + (r - n + 2) * .16,    // two hanging sides
  (r, x, n) => r < 2 || Math.abs(x - .5) > .16,            // three columns
];

export function newBoard(level) {
  const L = LEVELS[level], shape = pick(SHAPES);
  const grid = Array(ROWS * COLS).fill(-1);
  for (let r = 0; r < L.rows; r++) for (let c = 0; c < COLS - (r & 1); c++) {
    const i = r * COLS + c, x = Math.abs(posOf(i)[0] - COLS / 2) / (COLS / 2);
    if (!shape(r, x, L.rows)) continue;
    // orbs like to match a neighbour, so there are clusters to aim at
    const near = NEAR[i].map(j => grid[j]).filter(v => v >= 0);
    grid[i] = near.length && Math.random() < L.clump ? pick(near) : Math.floor(Math.random() * L.colours);
  }
  // the animals: high up, never two side by side
  const spots = [];
  for (let i = 0; i < 3 * COLS; i++) if (grid[i] >= 0 && NEAR[i].length > 3) spots.push(i);
  const kinds = CRITTERS.map((_, k) => k);
  for (let k = 0; k < L.critters; k++) {
    let open = spots.filter(i => !isCritter(grid[i]) && !NEAR[i].some(j => isCritter(grid[j])));
    // spread over the rows: some near the front, some right at the ceiling
    const row = open.filter(i => Math.floor(i / COLS) === 2 - k % 3);
    if (!open.length) return newBoard(level);
    grid[pick(row.length ? row : open)] = C0 + kinds.splice(Math.floor(Math.random() * kinds.length), 1)[0];
  }
  const on = hanging(grid);
  grid.forEach((v, i) => { if (v >= 0 && !on.has(i)) grid[i] = -1; });
  if (crittersLeft(grid) < L.critters) return newBoard(level);
  const cols = coloursLeft(grid, L.colours);
  return { grid, cur: pick(cols), next: pick(cols), drop: 0, misses: 0 };
}

// Where a shot at `ang` (radians from straight up, right is positive) goes:
// the points it passes through, and the cell it settles in.
export function trace(grid, drop, ang) {
  let x = SX, y = SY, dx = Math.sin(ang), dy = -Math.cos(ang);
  const S = .06, pts = [[x, y]], top = drop * H + .5;
  let len = 0;
  // only the rows an orb could touch are checked at each step
  const hits = () => {
    const mid = Math.round((y - .5) / H) - drop;
    for (let r = Math.max(0, mid - 1); r <= Math.min(ROWS - 1, mid + 1); r++) {
      const off = r & 1 ? 1 : .5, b = (r + drop) * H + .5;
      for (let c = 0; c < COLS; c++) if (grid[r * COLS + c] >= 0 && (c + off - x) ** 2 + (b - y) ** 2 < .78) return true; // a little slimmer than an orb, so gaps can be threaded
    }
    return false;
  };
  for (let k = 0; k < 3000; k++) {
    x += dx * S; y += dy * S; len += S;
    if (x < .5) { x = 1 - x; dx = -dx; pts.push([.5, y]); }
    else if (x > COLS - .5) { x = 2 * COLS - 1 - x; dx = -dx; pts.push([COLS - .5, y]); }
    if (y <= top || hits()) break;
  }
  // settle in the nearest empty cell that touches an orb or the ceiling
  let best = -1, bd = 1e9;
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] >= 0 || !NEAR[i].length) continue;
    if (i >= COLS && !NEAR[i].some(j => grid[j] >= 0)) continue;
    const [a, b] = posOf(i, drop), d = (a - x) ** 2 + (b - y) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  pts.push(posOf(best, drop));
  return { pts, cell: best, len };
}

// Put an orb of colour v at `cell` and see what pops, floats free and falls.
export function settle(grid, cell, v) {
  const g = grid.slice(); g[cell] = v;
  const group = [cell], seen = new Set(group);
  for (let k = 0; k < group.length; k++) for (const j of NEAR[group[k]]) if (g[j] === v && !seen.has(j)) { seen.add(j); group.push(j); }
  if (group.length < 3) return { grid: g, popped: [], freed: [], fell: [] };
  const freed = [...new Set(group.flatMap(i => NEAR[i]).filter(j => isCritter(g[j])))];
  group.forEach(i => { g[i] = -1; }); freed.forEach(i => { g[i] = -1; });
  const on = hanging(g), fell = [];
  g.forEach((x, i) => { if (x >= 0 && !on.has(i)) fell.push(i); });
  fell.forEach(i => { g[i] = -1; });
  return { grid: g, popped: group, freed, fell };
}
export const crittersLeft = (grid) => grid.filter(isCritter).length;
export const overLine = (grid, drop) => grid.some((v, i) => v >= 0 && Math.floor(i / COLS) + drop >= LIMIT);

// One whole shot. Changes S ({ grid, cur, next, drop, misses, level }) and
// returns what happened.
export function shoot(S, ang) {
  const L = LEVELS[S.level], colour = S.cur;
  const t = trace(S.grid, S.drop, ang);
  const res = settle(S.grid, t.cell, colour);
  const before = S.grid;
  S.grid = res.grid;
  let dropped = false;
  if (res.popped.length) S.misses = Math.max(0, S.misses - L.mend);
  else if (++S.misses >= L.misses) { S.misses = 0; S.drop++; dropped = true; }
  const cols = coloursLeft(S.grid, L.colours);
  S.cur = cols.includes(S.next) ? S.next : pick(cols);
  S.next = pick(cols);
  return { ...t, ...res, before, colour, dropped, won: !crittersLeft(S.grid), lost: overLine(S.grid, S.drop) };
}

// The best angle for a colour: what it frees counts most, then what it
// clears, then building a pair to pop later.
export function bestShot(grid, drop, colour) {
  let best = null;
  for (let a = -1.32; a <= 1.32; a += .02) {
    const t = trace(grid, drop, a), r = settle(grid, t.cell, colour);
    const freed = r.freed.length + r.fell.filter(i => isCritter(grid[i])).length;
    let s = freed * 14 + r.popped.length + r.fell.length * 1.4;
    if (!r.popped.length) {
      const same = NEAR[t.cell].filter(j => grid[j] === colour).length;
      s = same * .9 - 1.5 - Math.floor(t.cell / COLS) * .12;
    } else if (!freed) { // clearing a way up to an animal
      const cs = grid.map((v, i) => isCritter(v) ? posOf(i) : null).filter(Boolean);
      s += Math.max(0, ...r.popped.map(i => { const [x, y] = posOf(i); return 4 - Math.min(...cs.map(([p, q]) => Math.hypot(p - x, q - y))); }));
    }
    if (!best || s > best.s) best = { a, s, cell: t.cell };
  }
  return best;
}
