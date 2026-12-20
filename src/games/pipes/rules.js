// Ink Pipes rules, kept free of the DOM.
//
// The board is a square grid of pipe pieces. Each piece is a set of arms
// (N=1, E=2, S=4, W=8). The pieces of a solved board join up into one tree
// that starts at the ink pot, with no arm left pointing at nothing. Boards
// are made by growing a random tree from the pot, then turning every piece.
export const N = 1, E = 2, S = 4, W = 8;
export const DIRS = [[N, -1, 0, S], [E, 0, 1, W], [S, 1, 0, N], [W, 0, -1, E]]; // arm, dr, dc, opposite arm

export const LEVELS = {
  easy: { label: 'Easy', sub: '5 × 5', n: 5 },
  medium: { label: 'Medium', sub: '7 × 7', n: 7 },
  hard: { label: 'Hard', sub: '9 × 9', n: 9 },
};

// turn a piece clockwise `t` quarter turns
export function turn(mask, t) {
  t = ((t % 4) + 4) % 4;
  for (let k = 0; k < t; k++) mask = ((mask << 1) | (mask >> 3)) & 15;
  return mask;
}
export const arms = (mask) => (mask & 1) + (mask >> 1 & 1) + (mask >> 2 & 1) + (mask >> 3 & 1);

// Grow a random spanning tree from the middle. Branchy trees make better
// puzzles than long corridors, so the frontier is picked at random (Prim)
// and pieces with four arms are kept rare.
export function makeTree(n, rnd = Math.random) {
  const src = Math.floor(n / 2) * n + Math.floor(n / 2);
  const mask = Array(n * n).fill(0);
  const inTree = Array(n * n).fill(false);
  inTree[src] = true;
  const edges = [];
  const addEdges = (i) => {
    const r = Math.floor(i / n), c = i % n;
    for (const [a, dr, dc, b] of DIRS) {
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
      edges.push([i, rr * n + cc, a, b]);
    }
  };
  addEdges(src);
  let count = 1;
  while (count < n * n) {
    const k = Math.floor(rnd() * edges.length);
    const [i, j, a, b] = edges[k];
    edges[k] = edges[edges.length - 1]; edges.pop();
    if (inTree[j]) continue;
    if (arms(mask[i]) >= 3 && edges.length && rnd() < 0.85) { edges.push([i, j, a, b]); continue; }
    mask[i] |= a; mask[j] |= b;
    inTree[j] = true; count++;
    addEdges(j);
  }
  return { mask, src };
}

// Which pieces are joined to the pot, and how many arms point at nothing
// (or at a piece that doesn't point back).
export function flow(masks, n, src) {
  const on = Array(n * n).fill(false);
  on[src] = true;
  const stack = [src];
  while (stack.length) {
    const i = stack.pop(), r = Math.floor(i / n), c = i % n;
    for (const [a, dr, dc, b] of DIRS) {
      if (!(masks[i] & a)) continue;
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
      const j = rr * n + cc;
      if (!on[j] && (masks[j] & b)) { on[j] = true; stack.push(j); }
    }
  }
  let loose = 0;
  for (let i = 0; i < n * n; i++) {
    const r = Math.floor(i / n), c = i % n;
    for (const [a, dr, dc, b] of DIRS) {
      if (!(masks[i] & a)) continue;
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || cc < 0 || rr >= n || cc >= n || !(masks[rr * n + cc] & b)) loose++;
    }
  }
  return { on, loose, solved: loose === 0 && on.every(Boolean) };
}

// A new board: the solved tree, plus a starting turn for every piece. No
// piece starts in a spot that already fits, unless it looks the same every
// way round (a cross).
export function newBoard(level) {
  const { n } = LEVELS[level];
  const { mask, src } = makeTree(n);
  const turns = mask.map(m => {
    const options = [1, 2, 3].filter(t => turn(m, t) !== m);
    return options.length ? options[Math.floor(Math.random() * options.length)] : 0;
  });
  // pieces are stored solved and shown turned by `turns`, which only ever
  // counts up so each tap animates a clockwise quarter turn
  return { n, src, sol: mask, turns };
}
export const current = (sol, turns) => sol.map((m, i) => turn(m, turns[i]));
