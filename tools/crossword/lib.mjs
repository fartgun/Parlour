// Shared by the crossword tools: the clue bank, grid patterns and the filler.
import fs from 'node:fs';
const dir = new URL('.', import.meta.url);
export function bank(files = ['bank-3-4.txt', 'bank-5.txt', 'bank-6-7.txt', 'bank-8-11.txt'], from = dir) {
  const out = new Map();
  for (const f of files)
    for (const line of fs.readFileSync(new URL(f, from), 'utf8').split('\n')) {
      if (!line.trim()) continue;
      const [w, plain, sly] = line.split('|');
      out.set(w, { w, plain, sly });
    }
  return out;
}
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
// Every word place in a grid of '#' and other letters: { dir, r, c, len, cells }
export function slots(rows) {
  const n = rows.length, out = [], white = (r, c) => r >= 0 && c >= 0 && r < n && c < n && rows[r][c] !== '#';
  for (const [dir, dr, dc] of [['a', 0, 1], ['d', 1, 0]])
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (!white(r, c) || white(r - dr, c - dc) || !white(r + dr, c + dc)) continue;
      const cells = []; for (let k = 0; white(r + dr * k, c + dc * k); k++) cells.push((r + dr * k) * n + c + dc * k);
      out.push({ dir, r, c, len: cells.length, cells });
    }
  return out;
}
// A blocked British-style pattern: a lattice with extra black squares, the
// same upside down, all joined up, no two-letter words, and at least half
// (or as near as an odd length allows) of every word's letters crossed.
export function pattern(n, r, { min, max, long }) {
  for (;;) {
    const g = Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => (y % 2 && x % 2 ? '#' : '.')));
    const extra = Math.floor(r() * n * .9) + 1;
    for (let k = 0; k < extra; k++) { const y = Math.floor(r() * n), x = Math.floor(r() * n); g[y][x] = '#'; g[n - 1 - y][n - 1 - x] = '#'; }
    const rows = g.map(x => x.join('')), s = slots(rows);
    if (s.length < min || s.length > max || s.some(w => w.len < 3) || s.filter(w => w.len > 8).length > long) continue;
    const times = new Map(); for (const w of s) for (const c of w.cells) times.set(c, (times.get(c) || 0) + 1);
    const white = []; rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '#') white.push(y * n + x); }));
    if (white.some(c => !times.has(c)) || s.some(w => w.cells.filter(c => times.get(c) === 2).length < Math.floor(w.len / 2))) continue;
    if (s.some(w => w.cells.some((c, i) => i && times.get(c) === 1 && times.get(w.cells[i - 1]) === 1))) continue;
    // all in one piece, and no wholly black edge
    const seen = new Set([white[0]]), todo = [white[0]];
    while (todo.length) { const c = todo.pop(), y = Math.floor(c / n), x = c % n; for (const [a, b] of [[y - 1, x], [y + 1, x], [y, x - 1], [y, x + 1]]) if (a >= 0 && b >= 0 && a < n && b < n && rows[a][b] !== '#' && !seen.has(a * n + b)) { seen.add(a * n + b); todo.push(a * n + b); } }
    if (seen.size !== white.length || !rows[0].includes('.') || !rows.some(row => row[0] === '.')) continue;
    return rows;
  }
}
// words too alike to share a grid (eat and eaten, sun and sunny)
const alike = (a, b) => { const s = a.length < b.length ? a : b, l = s === a ? b : a; return l.startsWith(s) || l.endsWith(s) || (s.length > 4 && l.slice(0, 5) === s.slice(0, 5)); };
// Fill a pattern from `words` (by length, best first), or null if it can't
// be done in `tries` steps. `cost(word)` says how much we'd rather not.
export function fill(rows, byLen, r, cost, tries = 4000) {
  const n = rows.length, S = slots(rows), at = Array(n * n).fill(null), put = Array(S.length).fill(null), used = [];
  let steps = 0;
  const fits = (s) => byLen[s.len].filter(w => { for (let i = 0; i < s.len; i++) { const l = at[s.cells[i]]; if (l && l !== w[i]) return false; } return !used.some(u => alike(u, w)); });
  const go = () => {
    if (++steps > tries) return false;
    let best = -1, opts = null;
    for (let k = 0; k < S.length; k++) { if (put[k]) continue; const o = fits(S[k]); if (!o.length) return false; if (!opts || o.length < opts.length) { best = k; opts = o; } }
    if (best < 0) return true;
    const s = S[best], order = opts.map(w => [w, cost(w) + r()]).sort((a, b) => a[1] - b[1]).slice(0, 14);
    for (const [w] of order) {
      const was = s.cells.map(c => at[c]); s.cells.forEach((c, i) => { at[c] = w[i]; }); put[best] = w; used.push(w);
      if (go()) return true;
      s.cells.forEach((c, i) => { at[c] = was[i]; }); put[best] = null; used.pop();
      if (steps > tries) return false;
    }
    return false;
  };
  if (!go()) return null;
  return { rows: rows.map((row, y) => [...row].map((ch, x) => (ch === '#' ? '#' : at[y * n + x])).join('')), words: put };
}
