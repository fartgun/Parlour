// Larder's woods. Each is a 9 by 11 grid. `trails` are the ways the bugs
// walk, corner to corner in whole squares, from off the edge to the larder;
// `flight` is the way moths come, over everything. Nobody can sit on a trail,
// a stone or water. A stump is a perch: whoever sits on it reaches further.
// A lily pad holds a frog and nobody else. `first` is the order the harder
// bugs turn up in, so each wood asks for a different plan, and `tough`
// evens out woods whose trail is longer or shorter than most.
export const COLS = 9, ROWS = 11;

export const MAPS = [
  { id: 'oak', name: 'Old Oak', note: 'One long winding trail. A good place to start.',
    trails: [[[-1, 1], [7, 1], [7, 4], [1, 4], [1, 7], [6, 7], [6, 9]]],
    flight: [[-1, 9], [3, 5.5], [6, 9]],
    stones: [[3, 2], [8, 8], [0, 10]], stumps: [[4, 3], [3, 6], [8, 2]], water: [], lilies: [],
    first: ['beetle', 'moth', 'snail', 'stick', 'ladybird', 'caterpillar'], boss: ['stag', 'queen', 'moonmoth'], tough: 1 },
  { id: 'pond', name: 'Lily Pond', note: 'Water in the middle. Only the frog can sit on the pads.',
    trails: [[[4, -1], [4, 1], [1, 1], [1, 9], [7, 9], [7, 2]]],
    flight: [[-1, 8], [4, 5], [7, 2]],
    stones: [[0, 0], [5, 2]], stumps: [[2, 7], [6, 7]],
    water: [[3, 3], [4, 3], [3, 4], [4, 4], [5, 4], [3, 5], [4, 5], [5, 5], [3, 6], [4, 6], [5, 6]], lilies: [[3, 4], [5, 5], [3, 6], [4, 3]],
    first: ['moth', 'snail', 'beetle', 'caterpillar', 'stick', 'ladybird'], boss: ['queen', 'moonmoth', 'stag'], tough: 1 },
  { id: 'cross', name: 'Crossroads', note: 'The trail crosses itself. Hold the middle.',
    trails: [[[1, -1], [1, 2], [4, 2], [4, 9], [1, 9], [1, 5], [7, 5], [7, 1]]],
    flight: [[9, 10], [5.5, 6], [7, 1]],
    stones: [[3, 4], [6, 8], [8, 3]], stumps: [[5, 4], [3, 7]], water: [], lilies: [],
    first: ['snail', 'beetle', 'stick', 'moth', 'ladybird', 'caterpillar'], boss: ['stag', 'moonmoth', 'queen'], tough: .98 },
  { id: 'trails', name: 'Two Trails', note: 'They come from both sides and meet in the middle.',
    trails: [[[-1, 1], [2, 1], [2, 5], [4, 5], [4, 7], [1, 7], [1, 9], [7, 9]], [[9, 1], [6, 1], [6, 5], [4, 5], [4, 7], [1, 7], [1, 9], [7, 9]]],
    flight: [[4, -1], [5, 4], [7, 9]],
    stones: [[0, 3], [8, 4], [3, 10]], stumps: [[4, 3], [3, 8]], water: [], lilies: [],
    first: ['beetle', 'stick', 'moth', 'ladybird', 'snail', 'caterpillar'], boss: ['queen', 'stag', 'moonmoth'], tough: .92 },
  { id: 'shell', name: 'Snail Shell', note: 'Round and round to a larder in the middle.',
    trails: [[[-1, 1], [7, 1], [7, 9], [1, 9], [1, 3], [5, 3], [5, 7], [3, 7], [3, 5]]],
    flight: [[9, 10], [6, 8], [3, 5]],
    stones: [[4, 2], [2, 6], [8, 6]], stumps: [[6, 5]], water: [], lilies: [],
    first: ['snail', 'caterpillar', 'beetle', 'ladybird', 'moth', 'stick'], boss: ['stag', 'queen', 'moonmoth'], tough: 1.3 },
  { id: 'narrows', name: 'The Narrows', note: 'The trail splits in two. The best spots are few.',
    trails: [[[4, -1], [4, 1], [0, 1], [0, 4], [3, 4], [3, 7], [0, 7], [0, 9], [4, 9]], [[4, -1], [4, 1], [8, 1], [8, 4], [5, 4], [5, 7], [8, 7], [8, 9], [4, 9]]],
    flight: [[-1, -1], [1.5, 5.5], [4, 9]],
    stones: [[4, 3], [2, 2]], stumps: [[4, 6]], water: [[1, 10], [2, 10], [6, 10], [7, 10]], lilies: [[2, 10], [6, 10]],
    first: ['moth', 'beetle', 'ladybird', 'snail', 'caterpillar', 'stick'], boss: ['moonmoth', 'queen', 'stag'], tough: .83 },
];
export const mapById = (id) => MAPS.find(m => m.id === id) || MAPS[0];

// A way as points a twentieth of a square apart, with its corners rounded,
// so walking along it is one lookup.
const FINE = 20;
function smooth(corners, round) {
  const pts = corners.map(([x, y]) => [x + .5, y + .5]), line = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i - 1], [x, y] = pts[i], [bx, by] = pts[i + 1];
    const la = Math.hypot(ax - x, ay - y), lb = Math.hypot(bx - x, by - y), c = Math.min(round, la / 2, lb / 2);
    const p = [x + (ax - x) / la * c, y + (ay - y) / la * c], q = [x + (bx - x) / lb * c, y + (by - y) / lb * c];
    for (let k = 0; k <= 10; k++) { const t = k / 10, u = 1 - t; line.push([u * u * p[0] + 2 * u * t * x + t * t * q[0], u * u * p[1] + 2 * u * t * y + t * t * q[1]]); }
  }
  line.push(pts.at(-1));
  const xs = [], ys = [];
  let left = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i], len = Math.hypot(bx - ax, by - ay);
    if (!len) continue;
    for (; left <= len; left += 1 / FINE) { xs.push(ax + (bx - ax) * left / len); ys.push(ay + (by - ay) * left / len); }
    left -= len;
  }
  return { xs, ys, len: (xs.length - 1) / FINE };
}
export function along(way, d) {
  const f = Math.max(0, Math.min(way.xs.length - 1.001, d * FINE)), i = Math.floor(f), t = f - i;
  return [way.xs[i] + (way.xs[i + 1] - way.xs[i]) * t, way.ys[i] + (way.ys[i + 1] - way.ys[i]) * t];
}

// Everything about a wood that can be worked out once: its ways, what each
// square is ('trail', 'stone', 'stump', 'water', 'lily', 'grass') and the
// larder's square.
const cache = new Map();
export function wood(id) {
  if (cache.has(id)) return cache.get(id);
  const m = mapById(id), kind = Array.from({ length: ROWS }, () => Array(COLS).fill('grass'));
  const put = (list, k) => list.forEach(([x, y]) => { kind[y][x] = k; });
  put(m.stones, 'stone'); put(m.stumps, 'stump'); put(m.water, 'water'); put(m.lilies, 'lily');
  for (const t of m.trails) for (let i = 1; i < t.length; i++) {
    let [x, y] = t[i - 1]; const [bx, by] = t[i];
    for (;;) { if (kind[y]?.[x]) kind[y][x] = 'trail'; if (x === bx && y === by) break; x += Math.sign(bx - x); y += Math.sign(by - y); }
  }
  const w = { ...m, kind, ways: m.trails.map(t => smooth(t, .5)), air: smooth(m.flight, 2), larder: m.trails[0].at(-1) };
  cache.set(id, w);
  return w;
}
export const canSit = (w, animal, x, y) => { const k = w.kind[y]?.[x]; return k === 'grass' || k === 'stump' || (k === 'lily' && animal === 'frog'); };
