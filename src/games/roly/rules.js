// Roly Poly rules, kept free of the DOM.
//
// A hedgehog curled up in a ball, rolling round a maze. It rolls until it
// hits a wall and paints every square it passes. Paint them all.
// Mazes are made so that you can always get back to anywhere: no dead ends.
import { pick } from '../../core/squares.js';

export const LEVELS = {
  easy:   { label: 'Easy',   sub: '7 × 8',   cols: 7,  rows: 8,  least: 20, rolls: 10 },
  medium: { label: 'Medium', sub: '9 × 11',  cols: 9,  rows: 11, least: 40, rolls: 18 },
  hard:   { label: 'Hard',   sub: '11 × 14', cols: 11, rows: 14, least: 66, rolls: 28 },
};
export const DIRS = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
// open: 1 for each square of floor. The squares a roll passes, last one where it stops.
export function rollOut({ cols, rows, open }, from, dir) {
  const [dx, dy] = DIRS[dir], out = [];
  for (let x = from % cols + dx, y = Math.floor(from / cols) + dy; x >= 0 && y >= 0 && x < cols && y < rows && open[y * cols + x]; x += dx, y += dy) out.push(y * cols + x);
  return out;
}
const NAMES = Object.keys(DIRS);
// Every place it can stop, starting from `from`.
export function stops(maze, from) {
  const seen = new Set([from]), todo = [from], links = [];
  while (todo.length) {
    const i = todo.pop();
    for (const d of NAMES) { const way = rollOut(maze, i, d); if (!way.length) continue; const to = way.at(-1); links.push([i, to]); if (!seen.has(to)) { seen.add(to); todo.push(to); } }
  }
  return { seen, links };
}
function sound(maze, start) {
  const { seen, links } = stops(maze, start), painted = new Set([start]);
  for (const i of seen) for (const d of NAMES) rollOut(maze, i, d).forEach(j => painted.add(j));
  if (painted.size !== maze.open.reduce((a, b) => a + b, 0)) return false;
  // and back to the start from every stop
  const back = new Set([start]);
  for (let more = true; more;) { more = false; for (const [a, b] of links) if (back.has(b) && !back.has(a)) { back.add(a); more = true; } }
  return back.size === seen.size;
}

export function newMaze(level) {
  const { cols, rows, least, rolls } = LEVELS[level], N = cols * rows;
  for (;;) {
    const open = Array(N).fill(0), wall = new Set();
    const start = Math.floor(Math.random() * N);
    let at = start, last = null;
    open[at] = 1;
    for (let k = 0, tries = 0; k < rolls && tries < rolls * 6; tries++) {
      const dir = pick(NAMES.filter(d => !last || DIRS[d][0] !== DIRS[last][0] && DIRS[d][1] !== DIRS[last][1] || Math.random() < .1));
      const [dx, dy] = DIRS[dir], x0 = at % cols, y0 = Math.floor(at / cols), opts = [];
      // how far could this roll go, and still have something to stop it?
      for (let n = 1, path = []; ; n++) {
        const x = x0 + dx * n, y = y0 + dy * n, j = y * cols + x;
        if (x < 0 || y < 0 || x >= cols || y >= rows || wall.has(j)) break;
        path.push(j);
        const nx = x + dx, ny = y + dy, stop = ny * cols + nx, edge = nx < 0 || ny < 0 || nx >= cols || ny >= rows;
        if (edge || !open[stop]) opts.push({ path: path.slice(), stop: edge ? null : stop, fresh: path.filter(p => !open[p]).length, beside: path.filter(p => !open[p] && [p - 1, p + 1, p - cols, p + cols].filter(q => open[q]).length > 1).length });
      }
      // thin corridors look better than big empty rooms
      const good = opts.filter(o => o.path.length > 1 && o.beside <= 2);
      if (!good.length) { last = null; continue; }
      const o = pick(good.filter(o => o.fresh).length && Math.random() < .85 ? good.filter(o => o.fresh) : good);
      o.path.forEach(p => { open[p] = 1; });
      if (o.stop != null) wall.add(o.stop);
      at = o.path.at(-1); last = dir; k++;
    }
    const size = open.reduce((a, b) => a + b, 0), maze = { cols, rows, open };
    if (size < least || !sound(maze, start)) continue;
    return { ...maze, start, best: shortest(maze, start) };
  }
}

// A short way to paint what's left: a wide search that keeps the most
// promising few hundred positions after every roll. Null if none is found.
export function plan(maze, from, painted, width = 60, deep = 160) {
  const total = maze.open.reduce((a, b) => a + b, 0), spots = [...stops(maze, from).seen];
  const ways = new Map(spots.map(i => [i, NAMES.map(d => [d, rollOut(maze, i, d)]).filter(w => w[1].length)]));
  let beam = [{ at: from, done: new Uint8Array(painted), n: painted.reduce((a, b) => a + b, 0), way: null }];
  const trail = (b) => { const out = []; for (; b.way; b = b.from) out.unshift(b.way); return out; };
  if (beam[0].n === total) return [];
  const been = new Set();
  for (let k = 0; k < deep; k++) {
    const next = [];
    for (const b of beam) for (const [d, path] of ways.get(b.at)) {
      const to = path.at(-1);
      let n = b.n;
      for (const p of path) if (!b.done[p]) n++;
      const key = to + ':' + n + ':' + (n === b.n ? 0 : path.reduce((s, p) => (s * 31 + p * !b.done[p]) % 99991, 7)) + ':' + b.n;
      if (n === b.n && been.has(to + '|' + b.done.join(''))) continue;
      next.push({ from: b, at: to, n, d, path, key });
    }
    next.sort((a, b) => b.n - a.n);
    beam = []; const had = new Set();
    for (const x of next) {
      if (beam.length >= width) break;
      const done = x.from.done.slice();
      x.path.forEach(p => { done[p] = 1; });
      const id = x.at + '|' + done.join('');
      if (had.has(id) || been.has(id)) continue;
      had.add(id); been.add(id);
      const b = { at: x.at, n: x.n, done, way: x.d, from: x.from };
      if (x.n === total) return trail(b);
      beam.push(b);
    }
    if (!beam.length) return null;
  }
  return null;
}
export function shortest(maze, start) { const p = Array(maze.open.length).fill(0); p[start] = 1; return plan(maze, start, p, 90)?.length ?? null; }
