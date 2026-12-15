// Blockprint rules, with no DOM: shapes, placing, line clears, scoring,
// the deal and a greedy bot (used for hints and to tune the targets).
export const N = 8;

// Every shape as [row, col] cells, normalised to start at 0,0.
const norm = (cells) => {
  const r0 = Math.min(...cells.map(c => c[0])), c0 = Math.min(...cells.map(c => c[1]));
  return cells.map(([r, c]) => [r - r0, c - c0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};
const rot = (cells) => norm(cells.map(([r, c]) => [c, -r]));
const flip = (cells) => norm(cells.map(([r, c]) => [r, -c]));
const key = (cells) => cells.map(c => c.join(',')).join(';');
function turns(cells, mirror = false) {
  const out = new Map();
  let s = norm(cells);
  for (let i = 0; i < 4; i++) {
    out.set(key(s), s);
    if (mirror) { const f = flip(s); out.set(key(f), f); }
    s = rot(s);
  }
  return [...out.values()];
}
const line = (n) => Array.from({ length: n }, (_, i) => [0, i]);
const box = (h, w) => Array.from({ length: h * w }, (_, i) => [Math.floor(i / w), i % w]);

// families: id -> orientations. `w` is how often the family is dealt.
const FAMILIES = {
  dot:   { cells: [[0, 0]] },
  two:   { cells: line(2), turn: true },
  three: { cells: line(3), turn: true },
  four:  { cells: line(4), turn: true },
  five:  { cells: line(5), turn: true },
  sq2:   { cells: box(2, 2) },
  sq3:   { cells: box(3, 3) },
  rect:  { cells: box(2, 3), turn: true },
  elbow: { cells: [[0, 0], [1, 0], [1, 1]], turn: true },
  ell:   { cells: [[0, 0], [1, 0], [2, 0], [2, 1]], turn: true, mirror: true },
  tee:   { cells: [[0, 0], [0, 1], [0, 2], [1, 1]], turn: true },
  zed:   { cells: [[0, 0], [0, 1], [1, 1], [1, 2]], turn: true, mirror: true },
  big:   { cells: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], turn: true },
  diag2: { cells: [[0, 0], [1, 1]], turn: true },
  diag3: { cells: [[0, 0], [1, 1], [2, 2]], turn: true },
};
// every orientation gets an id like "ell.3"
export const SHAPES = {};
for (const [id, f] of Object.entries(FAMILIES)) {
  (f.turn ? turns(f.cells, f.mirror) : [norm(f.cells)]).forEach((cells, i) => { SHAPES[`${id}.${i}`] = cells; });
}
const ofFamily = (fam) => Object.keys(SHAPES).filter(k => k.startsWith(fam + '.'));

// mix: family -> weight. fit: how kind the deal is.
//   'all'  every piece dealt fits the board as it stands
//   'one'  at least one piece fits
//   'none' pure luck
export const LEVELS = {
  easy:   { label: 'Easy',   target: 1200, fit: 'all',
    mix: { dot: 2, two: 4, three: 4, four: 2, sq2: 4, elbow: 4, ell: 3, tee: 3, rect: 1 } },
  medium: { label: 'Medium', target: 2000, fit: 'one',
    mix: { dot: 1, two: 2, three: 3, four: 3, five: 2, sq2: 3, sq3: 1, elbow: 3, ell: 4, tee: 3, zed: 3, rect: 2, big: 2 } },
  hard:   { label: 'Hard',   target: 2500, fit: 'one',
    mix: { two: 1, three: 2, four: 3, five: 3, sq2: 2, sq3: 2, elbow: 2, ell: 4, tee: 3, zed: 4, rect: 3, big: 3, diag2: 2, diag3: 2 } },
};
export const INKS = 5;

// small seeded generator, so a deal never changes on undo
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const blankBoard = () => Array(N * N).fill(-1);

export function fits(board, shape, r, c) {
  for (const [dr, dc] of SHAPES[shape]) {
    const rr = r + dr, cc = c + dc;
    if (rr < 0 || cc < 0 || rr >= N || cc >= N || board[rr * N + cc] >= 0) return false;
  }
  return true;
}
export function spots(board, shape) {
  const out = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (fits(board, shape, r, c)) out.push([r, c]);
  return out;
}
export const fitsAnywhere = (board, shape) => {
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (fits(board, shape, r, c)) return true;
  return false;
};

// rows and columns that would be full after a placement
export function fullLines(board) {
  const rows = [], cols = [];
  for (let i = 0; i < N; i++) {
    let rf = true, cf = true;
    for (let j = 0; j < N; j++) { if (board[i * N + j] < 0) rf = false; if (board[j * N + i] < 0) cf = false; }
    if (rf) rows.push(i);
    if (cf) cols.push(i);
  }
  return { rows, cols };
}

// Place a piece: returns the new board, the cells placed, the cells cleared
// and the points scored. `combo` is the clear streak before this move.
export function place(board, shape, r, c, ink, combo = 0) {
  const b = board.slice();
  const placed = SHAPES[shape].map(([dr, dc]) => (r + dr) * N + (c + dc));
  placed.forEach(i => { b[i] = ink; });
  const { rows, cols } = fullLines(b);
  const lines = rows.length + cols.length;
  const cleared = new Set();
  rows.forEach(rr => { for (let j = 0; j < N; j++) cleared.add(rr * N + j); });
  cols.forEach(cc => { for (let j = 0; j < N; j++) cleared.add(j * N + cc); });
  const was = [...cleared].map(i => [i, b[i]]);
  cleared.forEach(i => { b[i] = -1; });
  const run = lines ? combo + 1 : combo;
  let points = placed.length;
  if (lines) points += cleared.size * 10 * lines * (1 + (run - 1) * 0.5);
  const empty = lines && b.every(x => x < 0);
  if (empty) points += 300;
  return { board: b, placed, cleared: was, rows, cols, lines, points: Math.round(points), run, empty };
}

// Deal three pieces for deal number `n` of a game. The deal depends only on
// the seed, the deal number and the board, so undo can't reroll it.
export function deal(level, seed, n, board) {
  const L = LEVELS[level];
  const r = rng(seed * 7919 + n * 104729);
  const fams = Object.entries(L.mix);
  const total = fams.reduce((a, [, w]) => a + w, 0);
  const pick = () => {
    let x = r() * total;
    for (const [f, w] of fams) { x -= w; if (x < 0) { const o = ofFamily(f); return o[Math.floor(r() * o.length)]; } }
    return 'dot.0';
  };
  const ink = () => Math.floor(r() * INKS);
  for (let tries = 0; tries < 40; tries++) {
    const tray = [0, 1, 2].map(() => ({ shape: pick(), ink: ink() }));
    const ok = tray.map(p => fitsAnywhere(board, p.shape));
    if (L.fit === 'none' || (L.fit === 'one' && ok.some(Boolean)) || (L.fit === 'all' && ok.every(Boolean))) return tray;
  }
  // a kind fallback: small pieces that fit somewhere if anything can
  const small = ['dot.0', 'two.0', 'two.1', 'elbow.0', 'three.0', 'three.1'];
  return [0, 1, 2].map(() => ({ shape: small.find(s => fitsAnywhere(board, s)) || 'dot.0', ink: ink() }));
}

export const anyMove = (board, tray) => tray.some(p => p && fitsAnywhere(board, p.shape));

// How tidy a board is: penalise lonely holes and ragged edges, reward room
// for the awkward shapes. Higher is better.
export function tidy(board) {
  let s = 0;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const i = r * N + c;
    if (board[i] >= 0) continue;
    let walls = 0;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || cc < 0 || rr >= N || cc >= N || board[rr * N + cc] >= 0) walls++;
    }
    if (walls >= 3) s -= 6; else if (walls === 2) s -= 1;
  }
  // transitions between filled and empty along rows and columns
  for (let r = 0; r < N; r++) for (let c = 0; c < N - 1; c++) {
    if ((board[r * N + c] < 0) !== (board[r * N + c + 1] < 0)) s -= 0.5;
    if ((board[c * N + r] < 0) !== (board[(c + 1) * N + r] < 0)) s -= 0.5;
  }
  if (fitsAnywhere(board, 'sq3.0')) s += 8;
  if (fitsAnywhere(board, 'five.0')) s += 3;
  if (fitsAnywhere(board, 'five.1')) s += 3;
  return s;
}

// Best single move for the tray: [slot, r, c] or null.
export function bestMove(board, tray, combo = 0) {
  let best = null, bestScore = -Infinity;
  tray.forEach((p, slot) => {
    if (!p) return;
    for (const [r, c] of spots(board, p.shape)) {
      const res = place(board, p.shape, r, c, p.ink, combo);
      // look one piece ahead: can the rest of the tray still go down?
      const rest = tray.filter((q, k) => q && k !== slot);
      const stuck = rest.filter(q => !fitsAnywhere(res.board, q.shape)).length;
      const score = res.lines * 60 + tidy(res.board) - stuck * 80 + res.points * 0.05;
      if (score > bestScore) { bestScore = score; best = [slot, r, c]; }
    }
  });
  return best;
}

// A whole game played by the bot, for tuning targets.
export function botGame(level, seed, cap = 100000) {
  let board = blankBoard(), score = 0, combo = 0, dry = 0, n = 0;
  let tray = deal(level, seed, n++, board);
  for (let moves = 0; moves < 3000 && score < cap; moves++) {
    if (tray.every(p => !p)) tray = deal(level, seed, n++, board);
    const m = bestMove(board, tray, combo);
    if (!m) break;
    const [slot, r, c] = m;
    const res = place(board, tray[slot].shape, r, c, tray[slot].ink, combo);
    board = res.board; score += res.points;
    if (res.lines) { combo = res.run; dry = 0; } else if (++dry >= 3) { combo = 0; dry = 0; }
    tray = tray.map((p, k) => k === slot ? null : p);
  }
  return score;
}
