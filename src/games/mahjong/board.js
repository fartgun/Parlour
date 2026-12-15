// Mahjong boards shared by Mahjong and Tile Smash: layouts, which tiles are
// free, a solver for hints, and a dealer that always deals a clearable board.
import { matchKey } from './tiles.js';

// ---------- layouts ----------
// Built from rectangles and little pictures of tiles, in tile units (halves
// allowed for offset layers). Shaped tall rather than wide so they fit a phone
// held upright: Easy boards are at most 6 x 8 tiles, the rest 8 x 10. Each
// difficulty has several shapes and a new deal picks one at random. Every deal
// is clearable whatever the shape (see `assign`), and qa/layouts checks each
// shape deals, has an even tile count and no floating tiles.
export function rect(z, x, y, w, h, cutCorners = false) {
  const out = [];
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    if (cutCorners && (r === 0 || r === h - 1) && (c === 0 || c === w - 1)) continue;
    out.push({ z, x: (x + c) * 2, y: (y + r) * 2 });
  }
  return out;
}
// One layer drawn as rows of '#' (tile) and '.' (gap), separated by spaces.
export function art(z, x, y, rows) {
  const out = [];
  rows.trim().split(/\s+/).forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === '#') out.push({ z, x: (x + c) * 2, y: (y + r) * 2 });
  }));
  return out;
}
// Rows of `w` tiles that step half a tile left and right, like brickwork.
function bricks(z, x, y, w, h) {
  const out = [];
  for (let r = 0; r < h; r++) out.push(...rect(z, x + (r % 2) * 0.5, y + r, w, 1));
  return out;
}

export const LAYOUTS = {
  easy: {
    label: 'Easy', dim: true,
    shapes: {
      Pagoda: () => [...rect(0, 0, 0, 6, 8), ...rect(1, 1, 1, 4, 6), ...rect(2, 2, 3, 2, 2)], // 76
      Diamond: () => [...art(0, 0, 0, '..##.. .####. ###### ###### ###### ###### .####. ..##..'),
        ...art(1, 1, 1, '.##. #### #### #### #### .##.'), ...rect(2, 2, 2, 2, 4), ...rect(3, 2, 3, 2, 2)], // 68
      Hourglass: () => [...art(0, 0, 0, '###### ###### .####. ..##.. ..##.. .####. ###### ######'),
        ...rect(1, 1, 0.5, 4, 2), ...rect(1, 1, 5.5, 4, 2), ...rect(1, 2, 3, 2, 2), ...rect(2, 2, 1, 2, 1), ...rect(2, 2, 6, 2, 1)], // 60
      Lantern: () => [...art(0, 0, 0, '.####. ###### ###### ##..## ##..## ###### ###### .####.'),
        ...rect(1, 0.5, 1, 5, 2), ...rect(1, 0.5, 5, 5, 2), ...rect(2, 1.5, 1.5, 3, 1), ...rect(2, 1.5, 5.5, 3, 1)], // 66
      Bow: () => [...art(0, 0, 0, '##..## ###### .####. ..##.. .####. ###### ##..##'),
        ...art(1, 0, 0, '#....# ...... ...... ...... ...... ...... #....#'), ...rect(1, 0.5, 1, 5, 1), ...rect(1, 0.5, 5, 5, 1),
        ...rect(1, 2, 3, 2, 1), ...rect(2, 1.5, 1, 3, 1), ...rect(2, 1.5, 5, 3, 1)], // 52
      Stairs: () => [...rect(0, 0, 0, 6, 8), ...rect(1, 0, 0, 4, 2), ...rect(1, 2, 3, 4, 2), ...rect(1, 0, 6, 4, 2),
        ...rect(2, 0, 0, 2, 2), ...rect(2, 4, 3, 2, 2), ...rect(2, 0, 6, 2, 2)], // 84
    },
  },
  medium: {
    label: 'Medium', dim: true,
    shapes: {
      'Twin Towers': () => [...rect(0, 0, 0, 8, 10, true), ...rect(1, 1, 2, 3, 6), ...rect(1, 4, 2, 3, 6),
        ...rect(2, 1.5, 3, 2, 4), ...rect(2, 4.5, 3, 2, 4)], // 128
      Castle: () => [...art(0, 0, 0, '##....## ######## .######. .######. .######. .######. .######. .######. ######## ##....##'),
        ...rect(1, 0, 0, 2, 2), ...rect(1, 6, 0, 2, 2), ...rect(1, 0, 8, 2, 2), ...rect(1, 6, 8, 2, 2), ...rect(1, 2, 2, 4, 6, true),
        ...rect(2, 0.5, 0.5, 1, 1), ...rect(2, 6.5, 0.5, 1, 1), ...rect(2, 0.5, 8.5, 1, 1), ...rect(2, 6.5, 8.5, 1, 1), ...rect(2, 3, 3, 2, 4)], // 108
      Crown: () => [...art(0, 0, 0, '#..##..# ##.##.## ######## ######## ######## ######## ######## ######## .######. ..####..'),
        ...rect(1, 0, 1, 1, 2), ...rect(1, 7, 1, 1, 2), ...rect(1, 3, 0, 2, 2), ...rect(1, 1, 3, 6, 5), ...rect(2, 2, 4, 4, 3),
        ...rect(3, 3, 4.5, 2, 2)], // 122
      Bridge: () => [...rect(0, 0, 0, 8, 4), ...rect(0, 0, 6, 8, 4), ...rect(0, 1, 4, 2, 2), ...rect(0, 5, 4, 2, 2),
        ...rect(1, 0.5, 0.5, 7, 3), ...rect(1, 0.5, 6.5, 7, 3), ...rect(1, 1, 4, 2, 2), ...rect(1, 5, 4, 2, 2),
        ...rect(2, 2.5, 1, 3, 2), ...rect(2, 2.5, 7, 3, 2)], // 134
      Ring: () => [...art(0, 0, 0, '.######. ######## ######## ###..### ###..### ###..### ###..### ######## ######## .######.'),
        ...art(1, 0.5, 0.5, '####### #.....# #.....# #.....# #.....# #.....# #.....# #.....# #######'),
        ...rect(2, 2, 1, 4, 1), ...rect(2, 2, 8, 4, 1), ...rect(2, 1, 2.5, 1, 4), ...rect(2, 6, 2.5, 1, 4)], // 112
    },
  },
  hard: {
    label: 'Hard', dim: false,
    shapes: {
      Fortress: () => [...rect(0, 0, 0, 8, 10, true), ...rect(1, 1, 1, 6, 8), ...rect(2, 2, 3, 4, 4), ...rect(3, 3, 4, 2, 2)], // 144
      Spire: () => [...rect(0, 0, 0, 8, 10, true), ...rect(1, 1, 1, 6, 8, true), ...rect(2, 2, 3, 4, 4, true),
        ...rect(3, 3, 3.5, 2, 3), ...rect(4, 3, 4.5, 2, 1)], // 140
      Citadel: () => [...rect(0, 0, 0, 8, 10), ...art(1, 0.5, 0.5, '####### #.....# #.....# #.....# #.....# #.....# #.....# #.....# #######'),
        ...rect(1, 2.5, 3, 3, 4), ...rect(2, 3, 3.5, 2, 3),
        ...[[0.5, 0.5], [6.5, 0.5], [0.5, 8.5], [6.5, 8.5], [3.5, 0.5], [3.5, 8.5], [0.5, 4.5], [6.5, 4.5]].flatMap(([x, y]) => rect(2, x, y, 1, 1)),
        ...rect(3, 3, 4, 2, 2)], // 138
      'Twin Peaks': () => [...rect(0, 0, 0, 8, 10, true), ...rect(1, 1, 0.5, 6, 4), ...rect(1, 1, 5.5, 6, 4),
        ...rect(2, 2, 1.5, 4, 2), ...rect(2, 2, 6.5, 4, 2), ...rect(3, 3, 2, 2, 1), ...rect(3, 3, 7, 2, 1)], // 144
      Hive: () => [...bricks(0, 0, 0, 7, 10), ...bricks(1, 0.5, 1, 6, 8), ...bricks(2, 1.5, 2, 4, 6), ...rect(3, 2.5, 4, 2, 1)], // 144
    },
  },
};
// what each difficulty button says under its name, e.g. "6 boards"
for (const L of Object.values(LAYOUTS)) L.sub = Object.keys(L.shapes).length + ' boards';

// ---------- geometry ----------
const overlaps = (a, b) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;
// Who sits on top of, left of and right of each tile. Positions never change
// during a game, so this is worked out once per layout.
const NEIGH = new WeakMap();
function neighbours(pos) {
  let n = NEIGH.get(pos);
  if (n) return n;
  n = pos.map(() => ({ above: [], left: [], right: [] }));
  pos.forEach((t, i) => pos.forEach((o, j) => {
    if (i === j) return;
    if (o.z === t.z + 1 && overlaps(o, t)) n[i].above.push(j);
    if (o.z === t.z && Math.abs(o.y - t.y) < 2) {
      if (o.x === t.x - 2) n[i].left.push(j);
      if (o.x === t.x + 2) n[i].right.push(j);
    }
  }));
  NEIGH.set(pos, n);
  return n;
}
export function isFree(i, pos, alive) {
  const n = neighbours(pos)[i];
  if (n.above.some(j => alive[j])) return false;
  return !(n.left.some(j => alive[j]) && n.right.some(j => alive[j]));
}

// How many tiles each tile is holding down (the ones underneath it). Taking
// heavy tiles first opens the board up fastest.
const UNDER = new WeakMap();
function weight(pos) {
  let w = UNDER.get(pos);
  if (w) return w;
  w = pos.map((t, i) => pos.filter((o, j) => j !== i && o.z < t.z && Math.abs(o.x - t.x) < 2 && Math.abs(o.y - t.y) < 2).length);
  UNDER.set(pos, w);
  return w;
}

// Look for a full clear from here with a depth-first search, trying the safe
// moves first (every remaining copy of a face is free), then pairs that sit
// high and hold the most tiles down. Returns { done: true, line } where line
// is the first pair of a winning line or null if there is provably none, or
// { done: false, guess } if it ran out of budget. `jitter` shuffles
// near-equal moves, for a second try in a new order.
function search(pos, faces, alive, budget, jitter) {
  const live = alive.slice(), seen = new Set(), W = weight(pos);
  let nodes = 0, first = null, guess = null;
  function dfs(depth) {
    if (++nodes > budget) throw 'budget';
    const key = live.map(a => a ? 1 : 0).join('');
    if (seen.has(key)) return false;
    const groups = {};
    let left = 0;
    for (let i = 0; i < pos.length; i++) {
      if (!live[i]) continue;
      left++;
      const g = (groups[matchKey(faces[i])] ||= { all: 0, free: [] });
      g.all++;
      if (isFree(i, pos, live)) g.free.push(i);
    }
    if (!left) return true;
    const moves = [];
    for (const g of Object.values(groups)) {
      const f = g.free;
      if (f.length < 2) continue;
      const safe = f.length === g.all;
      for (let x = 0; x < f.length; x++) for (let y = x + 1; y < f.length; y++) {
        const a = f[x], b = f[y];
        moves.push({ a, b, safe, s: W[a] + W[b] + (pos[a].z + pos[b].z) * 2 + (jitter ? Math.random() * jitter : 0) });
      }
    }
    moves.sort((m, n) => n.safe - m.safe || n.s - m.s);
    if (depth === 0 && moves.length) guess = [moves[0].a, moves[0].b];
    for (const m of moves) {
      live[m.a] = live[m.b] = false;
      const ok = dfs(depth + 1);
      live[m.a] = live[m.b] = true;
      if (ok) { if (depth === 0) first = [m.a, m.b]; return true; }
      if (m.safe) break; // a safe move never hurts, so no other move can do better
    }
    seen.add(key);
    return false;
  }
  try { return { done: true, line: dfs(0) ? first : null }; } catch { return { done: false, guess }; }
}

// The pair to point a hint at: one that keeps the board clearable when the
// search can find it, else its best guess. `dead` means no clear is possible.
export function bestPair(pos, faces, alive) {
  let guess = null;
  for (const jitter of [0, 6]) {
    const r = search(pos, faces, alive, 20000, jitter);
    if (r.done) return { pair: r.line, dead: !r.line };
    guess ||= r.guess;
  }
  return { pair: guess, dead: false };
}

// Deal faces by playing the game backwards: repeatedly take two tiles that
// are free right now and give them a matching pair. Played forwards, that
// order is a guaranteed solution.
export function assign(pos, alive, pairs) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const live = alive.slice();
    const faces = Array(pos.length).fill(-1);
    const queue = pairs.slice().sort(() => Math.random() - 0.5);
    let ok = true;
    while (queue.length) {
      const free = [];
      for (let i = 0; i < pos.length; i++) if (live[i] && isFree(i, pos, live)) free.push(i);
      if (free.length < 2) { ok = false; break; }
      // favour high tiles so stacks don't strand the last few pairs
      free.sort((a, b) => pos[b].z - pos[a].z + (Math.random() - 0.5) * 2.2);
      const a = free[0];
      const b = free.slice(1)[Math.floor(Math.random() * Math.min(free.length - 1, 6))];
      const [fa, fb] = queue.pop();
      faces[a] = fa; faces[b] = fb; live[a] = false; live[b] = false;
    }
    if (ok) return faces;
  }
  return null;
}

export function makePairs(count) {
  const groups = [];
  for (let k = 0; k < 34; k++) groups.push([[k, k], [k, k]]);
  groups.push([[34, 35], [36, 37]], [[38, 39], [40, 41]]);
  groups.sort(() => Math.random() - 0.5);
  return groups.flat().slice(0, count);
}


// A new board for `level`: a random shape, never the same one twice running
// when `last` is given.
export function newBoard(level, last) {
  const names = Object.keys(LAYOUTS[level].shapes);
  const pool = names.length > 1 ? names.filter(n => n !== last) : names;
  const shape = pool[Math.floor(Math.random() * pool.length)];
  const pos = LAYOUTS[level].shapes[shape]();
  const alive = pos.map(() => true);
  const faces = assign(pos, alive, makePairs(pos.length / 2));
  // qa/layouts.mjs deals every shape thousands of times without a miss, but
  // never hand out an unclearable board if one ever does
  if (!faces) return newBoard(level, shape);
  return { shape, pos, faces, alive };
}
