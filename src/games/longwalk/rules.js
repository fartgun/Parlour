// Long Walk rules, kept free of the DOM.
//
// A board of squares and bushes. Starting from one square, step from square
// to square until you've stood on every one of them once.
import { pick, sides } from '../../core/squares.js';

export const LEVELS = {
  easy:   { label: 'Easy',   sub: '5 × 5', cols: 5, rows: 5, min: 17, max: 21 },
  medium: { label: 'Medium', sub: '6 × 7', cols: 6, rows: 7, min: 29, max: 35 },
  hard:   { label: 'Hard',   sub: '8 × 9', cols: 8, rows: 9, min: 48, max: 60 },
};

// A walk that wanders about until it has gone far enough. What it never
// stepped on becomes bushes, so there's always a way round.
export function newWood(level) {
  const { cols, rows, min, max } = LEVELS[level], N = cols * rows;
  const want = min + Math.floor(Math.random() * (max - min + 1));
  for (;;) {
    const walk = [Math.floor(Math.random() * N)], been = new Set(walk);
    let dir = 0;
    while (walk.length < want) {
      const at = walk.at(-1), open = sides(at, cols, rows).filter(j => !been.has(j));
      if (!open.length) break;
      // squares with few ways out first, or they'd be left behind; some
      // chance in it so walks differ, and a turn is better than straight on
      const score = (j) => sides(j, cols, rows).filter(x => !been.has(x)).length + Math.random() * 1.7 + (j - at === dir ? .5 : 0);
      const to = open.map(j => [score(j), j]).sort((a, b) => a[0] - b[0])[0][1];
      dir = to - at; walk.push(to); been.add(to);
    }
    if (walk.length < want) continue;
    // with too few forks along the way there's nothing to work out
    const forks = walk.filter((i, k) => sides(i, cols, rows).filter(j => been.has(j) && walk.indexOf(j) > k).length > 1).length;
    if (forks < want * .42) continue;
    return { cols, rows, open: Array.from({ length: N }, (_, i) => been.has(i) ? 1 : 0), ans: walk };
  }
}

// The rest of the walk from here, or null if there's no way (or `limit`
// steps weren't enough to find one).
export function finish(G, path, limit = 60000) {
  const been = new Set(path), walk = [], total = G.open.reduce((a, b) => a + b, 0);
  const free = (i) => sides(i, G.cols, G.rows).filter(j => G.open[j] && !been.has(j));
  let steps = 0;
  function whole(at) {
    // everything left must still be in one piece, with at most one dead end
    const first = free(at);
    if (!first.length) return false;
    const seen = new Set([first[0]]), todo = [first[0]];
    let ends = 0;
    while (todo.length) {
      const i = todo.pop(), f = free(i);
      if (f.length + (first.includes(i) ? 1 : 0) < 2) ends++;
      for (const j of f) if (!seen.has(j)) { seen.add(j); todo.push(j); }
    }
    return seen.size === total - been.size && ends < 2;
  }
  function go(at) {
    if (been.size === total) return true;
    if (++steps > limit || !whole(at)) return false;
    for (const j of free(at).map(j => [free(j).length, j]).sort((a, b) => a[0] - b[0]).map(x => x[1])) {
      been.add(j); walk.push(j);
      if (go(j)) return true;
      been.delete(j); walk.pop();
    }
    return false;
  }
  return go(path.at(-1)) ? walk : null;
}
// Where to go next: how much of the path to keep, and the square after it.
export function advice(G, path) {
  const on = finish(G, path);
  if (on) return { keep: path.length, next: on[0] };
  // back to the last spot that still works out
  for (let k = path.length - 1; k > 0; k--) {
    const ok = finish(G, path.slice(0, k), 4000);
    if (ok) return { keep: k, next: ok[0] };
  }
  return { keep: 1, next: G.ans[1] };
}
