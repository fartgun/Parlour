// Wordsearch rules, kept free of the DOM: building a board from a theme.
import { THEMES } from './lists.js';

// directions as [dr, dc]
const ACROSS = [0, 1], DOWN = [1, 0], DIAG = [1, 1], RISE = [-1, 1];
const back = ([r, c]) => [-r, -c];
export const LEVELS = {
  easy: { label: 'Easy', sub: '8 × 8', n: 8, words: 6, dirs: [ACROSS, DOWN] },
  medium: { label: 'Medium', sub: '10 × 10', n: 10, words: 8, dirs: [ACROSS, DOWN, DIAG, RISE] },
  hard: { label: 'Hard', sub: '12 × 12', n: 12, words: 10, dirs: [ACROSS, DOWN, DIAG, RISE].flatMap(d => [d, back(d)]) },
};

// the squares a straight line from a to b passes through, or null if a and
// b aren't on a row, column or diagonal
export function line(n, a, b) {
  const r0 = Math.floor(a / n), c0 = a % n, r1 = Math.floor(b / n), c1 = b % n;
  const dr = Math.sign(r1 - r0), dc = Math.sign(c1 - c0);
  const len = Math.max(Math.abs(r1 - r0), Math.abs(c1 - c0));
  if (r0 !== r1 && c0 !== c1 && Math.abs(r1 - r0) !== Math.abs(c1 - c0)) return null;
  return Array.from({ length: len + 1 }, (_, k) => (r0 + dr * k) * n + c0 + dc * k);
}

const pick = (a) => a[Math.floor(Math.random() * a.length)];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// Common letters fill the gaps, weighted roughly like English, so the
// grid reads like words without spelling extra ones on purpose.
const FILL = 'EEEEEEAAAARRRIIIOOOTTTNNNSSSLLLCCUUDDPPMMHHGGBBFYWKVXZJQ';

export function newBoard(level) {
  const { n, words: count, dirs } = LEVELS[level];
  for (let attempt = 0; attempt < 60; attempt++) {
    const theme = pick(Object.keys(THEMES));
    const pool = shuffle(THEMES[theme].split(' ').filter(w => w.length <= n && w.length >= 3));
    const grid = Array(n * n).fill('');
    const placed = [];
    // longest words first: they're hardest to fit
    const chosen = pool.slice(0, count + 4).sort((a, b) => b.length - a.length);
    for (const word of chosen) {
      if (placed.length === count) break;
      // no word inside another (ROSE in PRIMROSE would be found twice)
      const rev = [...word].reverse().join('');
      if (placed.some(p => p.word.includes(word) || word.includes(p.word) || p.word.includes(rev) || rev.includes(p.word))) continue;
      const spot = place(grid, n, word, dirs);
      if (spot) placed.push({ word, cells: spot });
    }
    if (placed.length < count) continue;
    for (let i = 0; i < grid.length; i++) if (!grid[i]) grid[i] = pick(FILL);
    // the list reads alphabetically, like a printed puzzle
    placed.sort((a, b) => a.word.localeCompare(b.word));
    return { n, theme, grid, words: placed };
  }
  throw new Error('could not build a wordsearch');
}

function place(grid, n, word, dirs) {
  const tries = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) for (const d of dirs) tries.push([r, c, d]);
  shuffle(tries);
  // prefer spots that cross a word already down: grids feel denser that way
  let best = null, bestCross = -1;
  for (const [r, c, [dr, dc]] of tries) {
    const er = r + dr * (word.length - 1), ec = c + dc * (word.length - 1);
    if (er < 0 || ec < 0 || er >= n || ec >= n) continue;
    let ok = true, cross = 0;
    const cells = [];
    for (let k = 0; k < word.length; k++) {
      const i = (r + dr * k) * n + c + dc * k;
      if (grid[i] && grid[i] !== word[k]) { ok = false; break; }
      if (grid[i]) cross++;
      cells.push(i);
    }
    if (!ok) continue;
    if (cross > bestCross) { best = cells; bestCross = cross; }
    if (bestCross >= 1 && Math.random() < 0.5) break;
  }
  if (!best) return null;
  best.forEach((i, k) => { grid[i] = word[k]; });
  return best;
}
