// Inkgram rules, with no DOM: pictures become puzzles, number clues, and a
// line-by-line solver that proves each puzzle can be finished by logic
// alone (no guessing). Pictures come from Ink Belt's scene printer.
import { pictureGrid, BG } from '../inkbelt/pictures.js';
import { sceneFor, rng } from '../inkbelt/scenes.js';

export const LEVELS = {
  easy:   { label: 'Easy',   n: 8,  mistakes: null },
  medium: { label: 'Medium', n: 12, mistakes: 5 },
  hard:   { label: 'Hard',   n: 15, mistakes: 3 },
};
// cell states while solving: -1 unknown, 0 empty, 1 filled
export const UNK = -1;

export function clueOf(line) {
  const out = [];
  let run = 0;
  for (const v of line) { if (v === 1) run++; else if (run) { out.push(run); run = 0; } }
  if (run) out.push(run);
  return out;
}

// For one line: which cells are filled (or empty) in every arrangement of
// the clue that agrees with what's known. Returns the improved line, or
// null when no arrangement fits (a contradiction).
export function solveLine(clue, known) {
  const n = known.length, k = clue.length;
  // canFill[i][j]: cells i.. can hold blocks j.. ; memoised both ways
  const memo = new Map();
  const canEmpty = (i) => known[i] !== 1;
  const canFillRun = (i, len) => {
    if (i + len > n) return false;
    for (let t = i; t < i + len; t++) if (known[t] === 0) return false;
    return i + len === n || known[i + len] !== 1;
  };
  function ok(i, j) {
    if (i >= n) return j === k;
    const key = i * 64 + j;
    if (memo.has(key)) return memo.get(key);
    let r = false;
    if (canEmpty(i) && ok(i + 1, j)) r = true;
    if (!r && j < k && canFillRun(i, clue[j]) && ok(Math.min(n, i + clue[j] + 1), j + 1)) r = true;
    memo.set(key, r);
    return r;
  }
  if (!ok(0, 0)) return null;
  const fill = new Array(n).fill(false), empty = new Array(n).fill(false);
  // walk every valid path once, marking what each cell can be
  const seen = new Set();
  function mark(i, j) {
    const key = i * 64 + j;
    if (i >= n || seen.has(key)) return;
    seen.add(key);
    if (canEmpty(i) && ok(i + 1, j)) { empty[i] = true; mark(i + 1, j); }
    if (j < k && canFillRun(i, clue[j]) && ok(Math.min(n, i + clue[j] + 1), j + 1)) {
      for (let t = i; t < i + clue[j]; t++) fill[t] = true;
      if (i + clue[j] < n) empty[i + clue[j]] = true;
      mark(i + clue[j] + 1, j + 1);
    }
  }
  mark(0, 0);
  return known.map((v, i) => v !== UNK ? v : fill[i] && !empty[i] ? 1 : empty[i] && !fill[i] ? 0 : UNK);
}

const rowOf = (g, n, r) => g.slice(r * n, r * n + n);
const colOf = (g, n, c) => Array.from({ length: n }, (_, r) => g[r * n + c]);

// Solve as far as line logic goes. Returns the grid (with -1 where stuck),
// or null on a contradiction.
export function logicSolve(rows, cols, start) {
  const n = rows.length;
  const g = start.slice();
  let changed = true;
  while (changed) {
    changed = false;
    for (let r = 0; r < n; r++) {
      const res = solveLine(rows[r], rowOf(g, n, r)); if (!res) return null;
      res.forEach((v, c) => { if (g[r * n + c] !== v) { g[r * n + c] = v; changed = true; } });
    }
    for (let c = 0; c < n; c++) {
      const res = solveLine(cols[c], colOf(g, n, c)); if (!res) return null;
      res.forEach((v, r) => { if (g[r * n + c] !== v) { g[r * n + c] = v; changed = true; } });
    }
  }
  return g;
}

// One cell the player could work out now from what they've marked, with
// the line that proves it: { i, v, line: ['r', 3] }.
export function nextDeduction(rows, cols, marks) {
  const n = rows.length;
  for (let r = 0; r < n; r++) {
    const known = rowOf(marks, n, r), res = solveLine(rows[r], known);
    if (res) for (let c = 0; c < n; c++) if (known[c] === UNK && res[c] !== UNK) return { i: r * n + c, v: res[c], line: ['r', r] };
  }
  for (let c = 0; c < n; c++) {
    const known = colOf(marks, n, c), res = solveLine(cols[c], known);
    if (res) for (let r = 0; r < n; r++) if (known[r] === UNK && res[r] !== UNK) return { i: r * n + c, v: res[r], line: ['c', c] };
  }
  return null;
}

// The scene squared up around its inked part, leaving a sliver of margin,
// so a small picture fills the grid instead of floating in empty lines.
function cropScene(scene, bg) {
  const M = 48, g = pictureGrid(scene, M, true);
  let x0 = M, y0 = M, x1 = -1, y1 = -1;
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
    const v = g[y * M + x];
    if (v === bg || v === BG) continue;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (x1 < 0) return scene;
  const side = Math.min(M, Math.max(x1 - x0, y1 - y0) + 3);
  const cx = (x0 + x1 + 1) / 2, cy = (y0 + y1 + 1) / 2;
  const ox = Math.max(0, Math.min(M - side, cx - side / 2)) / M, oy = Math.max(0, Math.min(M - side, cy - side / 2)) / M, w = side / M;
  if (w > .94) return scene;
  return { ...scene, layers: scene.layers.map(([ink, shape]) => [ink, (u, v) => shape(ox + u * w, oy + v * w)]) };
}

// Puzzle for level `number`: the picture's inks (for the reveal), the
// solution, the clues, and any squares given at the start so it never
// needs a guess.
export function newGame(level, number) {
  const n = LEVELS[level].n;
  for (let k = 0; k < 12; k++) {
    const scene = sceneFor(number * 3 + Object.keys(LEVELS).indexOf(level) * 101 + k * 977);
    const whole = pictureGrid(scene, n, true);
    // the background is the most common ink around the edge
    const edge = new Map();
    for (let i = 0; i < n; i++) for (const j of [i, (n - 1) * n + i, i * n, i * n + n - 1]) edge.set(whole[j], (edge.get(whole[j]) || 0) + 1);
    const bg = [...edge].sort((a, b) => b[1] - a[1])[0][0];
    // zoom in on the picture so the grid isn't spent on blank rows and columns
    const inks = pictureGrid(cropScene(scene, bg), n, true);
    const sol = inks.map(v => v === bg || v === BG ? 0 : 1);
    const dens = sol.reduce((a, b) => a + b, 0) / sol.length;
    if (dens < 0.3 || dens > 0.75) continue;
    const rows = Array.from({ length: n }, (_, r) => clueOf(rowOf(sol, n, r)));
    const cols = Array.from({ length: n }, (_, c) => clueOf(colOf(sol, n, c)));
    // give squares until logic alone finishes it
    const r = rng(number * 7 + k);
    const given = new Array(n * n).fill(UNK);
    let g = logicSolve(rows, cols, given);
    let gifts = 0;
    while (g.includes(UNK)) {
      const open = g.map((v, i) => v === UNK ? i : -1).filter(i => i >= 0);
      // prefer a filled square: it tells you more
      const filled = open.filter(i => sol[i]);
      const pick = (filled.length ? filled : open)[Math.floor(r() * (filled.length || open.length))];
      given[pick] = sol[pick]; gifts++;
      g = logicSolve(rows, cols, given);
    }
    return { name: scene.name, n, inks, bg, sol, rows, cols, given, gifts };
  }
  // a plain fallback: a frame
  const sol = Array.from({ length: n * n }, (_, i) => { const r = Math.floor(i / n), c = i % n; return r === 0 || c === 0 || r === n - 1 || c === n - 1 ? 1 : 0; });
  const rows = Array.from({ length: n }, (_, r) => clueOf(rowOf(sol, n, r)));
  const cols = Array.from({ length: n }, (_, c) => clueOf(colOf(sol, n, c)));
  return { name: 'Frame', n, inks: sol.map(v => v ? 4 : BG), bg: BG, sol, rows, cols, given: new Array(n * n).fill(UNK), gifts: 0 };
}
