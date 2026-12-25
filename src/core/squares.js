// Sums and chance for puzzles on a grid, kept free of the DOM so that rules
// files (and the bots that test them) can use them outside a browser.
export const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];
export function shuffled(a, r = Math.random) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// Chance that lives in the save: one number in [0, 1) from G.rng, which moves
// on. Undo and the daily both depend on it repeating exactly.
export const newSeed = () => Math.floor(Math.random() * 2 ** 31);
export function roll(G) {
  G.rng = (G.rng + 0x6D2B79F5) >>> 0;
  let t = G.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
// the squares beside square i, in reading order
export function sides(i, cols, rows) {
  const r = Math.floor(i / cols), c = i % cols, out = [];
  if (r) out.push(i - cols); if (c) out.push(i - 1); if (c < cols - 1) out.push(i + 1); if (r < rows - 1) out.push(i + cols);
  return out;
}

export const colOf = (i, n) => i % n;
export const rowOf = (i, n) => Math.floor(i / n);
export const spot = (i, n) => `Row ${rowOf(i, n) + 1}, column ${colOf(i, n) + 1}`;
