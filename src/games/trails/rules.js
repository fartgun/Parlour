// Trails rules, kept free of the DOM.
//
// Pairs of animals on an n x n board. Join each pair with a trail that goes
// from square to square; trails never cross, and together they use up every
// square. The boards come ready made (boards.js), each with one answer.
import { BOARDS } from './boards.js';
import { pick, shuffled, sides } from '../../core/squares.js';

export const LEVELS = {
  easy:   { label: 'Easy',   sub: '5 × 5', n: 5 },
  medium: { label: 'Medium', sub: '7 × 7', n: 7 },
  hard:   { label: 'Hard',   sub: '9 × 9', n: 9 },
};
const CODE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function unpack(s, n) {
  const links = Array.from({ length: n * n }, () => []);
  for (let i = 0; i < n * n; i++) {
    const b = CODE.indexOf(s[Math.floor(i / 3)]) >> (i % 3) * 2 & 3;
    for (const [bit, j] of [[1, i + 1], [2, i + n]]) if (b & bit) { links[i].push(j); links[j].push(i); }
  }
  const out = [], seen = new Set();
  links.forEach((l, i) => {
    if (l.length !== 1 || seen.has(i)) return;
    const t = [i]; seen.add(i);
    for (let at = i, to; (to = links[at].find(j => !seen.has(j))) !== undefined; at = to) { t.push(to); seen.add(to); }
    out.push(t);
  });
  return out;
}
const list = Object.fromEntries(Object.entries(BOARDS).map(([k, v]) => [k, v.split(' ')]));

// a board, turned or flipped one of eight ways, with its colours dealt out
export function newBoard(level, colours = 9) {
  const { n } = LEVELS[level], turn = Math.floor(Math.random() * 8);
  const move = (i) => {
    let r = Math.floor(i / n), c = i % n;
    if (turn & 1) c = n - 1 - c;
    if (turn & 2) r = n - 1 - r;
    if (turn & 4) [r, c] = [c, r];
    return r * n + c;
  };
  const ans = shuffled(unpack(pick(list[level]), n)).map(t => t.map(move));
  const ink = shuffled([...Array(colours).keys()]).slice(0, ans.length);
  return { n, ans, ink, ends: ans.map(t => [t[0], t.at(-1)]) };
}

export const joined = (path, [a, b]) => path.length > 1 && ((path[0] === a && path.at(-1) === b) || (path[0] === b && path.at(-1) === a));
export const covered = (paths) => paths.reduce((k, p) => k + (p.length > 1 ? p.length : 0), 0);
export const solved = (G) => G.paths.every((p, k) => joined(p, G.ends[k])) && covered(G.paths) === G.n * G.n;

// Take trail k one square further, on to j. Returns the new paths, or null if
// it can't go there. Going back over itself shortens it; crossing another
// trail cuts that one off.
export function step(G, k, j) {
  const path = G.paths[k], tip = path.at(-1);
  if (!path.length || !sides(tip, G.n, G.n).includes(j)) return null;
  const back = path.indexOf(j);
  if (back >= 0) return G.paths.map((p, x) => x === k ? p.slice(0, back + 1) : p);
  if (joined(path, G.ends[k])) return null;
  if (G.ends.some((e, x) => x !== k && e.includes(j))) return null;
  return G.paths.map((p, x) => { if (x === k) return [...p, j]; const at = p.indexOf(j); return at < 0 ? p : at < 2 ? [] : p.slice(0, at); });
}
