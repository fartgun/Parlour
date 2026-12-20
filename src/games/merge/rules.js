// Doubles rules, kept free of the DOM.
//
// A square board of numbered tiles. A slide pushes every tile as far as it
// goes one way; two equal tiles that meet merge into one of double the
// value, once per slide. After each slide that moves anything, a 2 (or now
// and then a 4) is printed on an empty square. Values are stored as powers
// of two: 1 is a 2, 2 is a 4, 11 is 2048.
export const LEVELS = {
  easy: { label: 'Easy', sub: '5×5 · 512', n: 5, target: 9, four: 0.1 },
  medium: { label: 'Medium', sub: '4×4 · 1024', n: 4, target: 10, four: 0.1 },
  hard: { label: 'Hard', sub: '4×4 · 2048', n: 4, target: 11, four: 0.15 },
};
export const DIRS = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
export const val = (e) => 2 ** e;

// tiles: [{ id, e, r, c }]. Returns { tiles, moved, gained, merged: [id] }
// where merged tiles are new ones and `from` on each tile says where it slid
// from (and `into` on tiles that were swallowed by a merge).
export function slide(tiles, n, dir, nextId) {
  const [dr, dc] = DIRS[dir];
  const grid = Array.from({ length: n }, () => Array(n).fill(null));
  tiles.forEach(t => { grid[t.r][t.c] = t; });
  const out = [], gone = [];
  let moved = false, gained = 0, id = nextId;
  const merged = [];
  for (let k = 0; k < n; k++) {
    // square number s of line k, counted from the side tiles slide towards
    const pos = (s) => {
      const far = (d) => (d > 0 ? n - 1 - s : s);
      return [dr ? far(dr) : k, dc ? far(dc) : k];
    };
    const line = [];
    for (let s = 0; s < n; s++) { const [r, c] = pos(s); if (grid[r][c]) line.push(grid[r][c]); }
    let slot = 0;
    for (let x = 0; x < line.length; x++) {
      const [r, c] = pos(slot);
      const a = line[x], b = line[x + 1];
      if (b && b.e === a.e) {
        const t = { id: id++, e: a.e + 1, r, c, born: 'merge' };
        gone.push({ ...a, from: [a.r, a.c], r, c }, { ...b, from: [b.r, b.c], r, c });
        out.push(t); merged.push(t.id);
        gained += val(t.e);
        moved = true; x++;
      } else {
        if (a.r !== r || a.c !== c) moved = true;
        out.push({ id: a.id, e: a.e, r, c, from: [a.r, a.c] });
      }
      slot++;
    }
  }
  return { tiles: out, gone, moved, gained, merged, nextId: id };
}

export function empties(tiles, n) {
  const used = new Set(tiles.map(t => t.r * n + t.c));
  const out = [];
  for (let i = 0; i < n * n; i++) if (!used.has(i)) out.push(i);
  return out;
}

export function spawn(tiles, n, nextId, four, rnd = Math.random) {
  const free = empties(tiles, n);
  if (!free.length) return null;
  const i = free[Math.floor(rnd() * free.length)];
  return { id: nextId, e: rnd() < four ? 2 : 1, r: Math.floor(i / n), c: i % n, born: 'spawn' };
}

export function canMove(tiles, n) {
  if (tiles.length < n * n) return true;
  const g = Array.from({ length: n }, () => Array(n).fill(0));
  tiles.forEach(t => { g[t.r][t.c] = t.e; });
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (c + 1 < n && g[r][c] === g[r][c + 1]) return true;
    if (r + 1 < n && g[r][c] === g[r + 1][c]) return true;
  }
  return false;
}

// Board score for the hint: empty squares, big tiles in a corner, and rows
// and columns that run smoothly up or down.
function judge(tiles, n) {
  const g = Array.from({ length: n }, () => Array(n).fill(0));
  tiles.forEach(t => { g[t.r][t.c] = t.e; });
  let mono = 0, smooth = 0, max = 0;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    max = Math.max(max, g[r][c]);
    if (c + 1 < n && g[r][c] && g[r][c + 1]) smooth -= Math.abs(g[r][c] - g[r][c + 1]);
    if (r + 1 < n && g[r][c] && g[r + 1][c]) smooth -= Math.abs(g[r][c] - g[r + 1][c]);
  }
  for (let k = 0; k < n; k++) {
    let up = 0, down = 0, left = 0, right = 0;
    for (let s = 0; s + 1 < n; s++) {
      const a = g[k][s], b = g[k][s + 1], c = g[s][k], d = g[s + 1][k];
      if (a > b) left += a - b; else right += b - a;
      if (c > d) up += c - d; else down += d - c;
    }
    mono -= Math.min(left, right) + Math.min(up, down);
  }
  const corner = Math.max(g[0][0], g[0][n - 1], g[n - 1][0], g[n - 1][n - 1]) === max ? max : 0;
  return empties(tiles, n).length * 2.7 + mono * 1.0 + smooth * 0.1 + corner * 1.5;
}

// The slide that looks best one step ahead, averaging where the new tile
// could land.
export function bestSlide(tiles, n) {
  let best = null, bestScore = -Infinity;
  for (const dir of Object.keys(DIRS)) {
    const s = slide(tiles, n, dir, 1e6);
    if (!s.moved) continue;
    const free = empties(s.tiles, n);
    let total = 0;
    for (const i of free) {
      // with a 2 there, how good is the best slide after that?
      let next = -Infinity;
      const t = [...s.tiles, { id: -1, e: 1, r: Math.floor(i / n), c: i % n }];
      for (const d2 of Object.keys(DIRS)) {
        const s2 = slide(t, n, d2, 2e6);
        if (s2.moved) next = Math.max(next, judge(s2.tiles, n));
      }
      total += next === -Infinity ? -1000 : next;
    }
    const score = (free.length ? total / free.length : judge(s.tiles, n)) + s.gained * 0.002;
    if (score > bestScore) { bestScore = score; best = dir; }
  }
  return best;
}
