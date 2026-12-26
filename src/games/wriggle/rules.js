// Wriggle rules, kept free of the DOM.
//
// A lawn full of worms. Each one can only leave head first, straight on, and
// only if there's nothing in its way. Tap them in the right order to clear
// the lawn. Taking a worm away never blocks another, so no lawn gets stuck.
import { pick, shuffled, sides } from '../../core/squares.js';

export const LEVELS = {
  easy:   { label: 'Easy',   sub: '7 × 8',   cols: 7,  rows: 8,  long: 5, slips: 3 },
  medium: { label: 'Medium', sub: '10 × 12', cols: 10, rows: 12, long: 7, slips: 3 },
  hard:   { label: 'Hard',   sub: '13 × 15', cols: 13, rows: 15, long: 8, slips: 3 },
};
export const STEP = (cols) => [-cols, 1, cols, -1]; // up, right, down, left
// the squares between a head and the edge of the lawn, going the way it faces
export function wayOut(head, dir, cols, rows) {
  const out = [], step = STEP(cols)[dir];
  for (let i = head, c = i % cols; ;) {
    i += step; c += dir === 1 ? 1 : dir === 3 ? -1 : 0;
    if (i < 0 || i >= cols * rows || c < 0 || c >= cols) return out;
    out.push(i);
  }
}
// worms: [{ at: [head, ..., tail], dir }]. The worm in the way of number k
// (the nearest one), or -1 if it can go.
export function inTheWay(G, k) {
  const own = new Map();
  G.worms.forEach((w, x) => { if (!G.gone[x] && x !== k) w.at.forEach(i => own.set(i, x)); });
  const at = wayOut(G.worms[k].at[0], G.worms[k].dir, G.cols, G.rows).find(i => own.has(i));
  return at === undefined ? -1 : own.get(at);
}
export const free = (G) => G.worms.map((_, k) => k).filter(k => !G.gone[k] && inTheWay(G, k) < 0);

// Built backwards: each new worm must be able to leave past the ones already
// there, so the last one in is the first one out.
export function newLawn(level) {
  const { cols, rows, long } = LEVELS[level], N = cols * rows;
  let best = null;
  for (let t = 0; t < 14; t++) {
    const own = Array(N).fill(-1), worms = [], blocks = Array(N).fill(0);
    const add = (min) => {
      const heads = shuffled([...own.keys()].filter(i => own[i] < 0)).slice(0, 26), opts = [];
      for (const head of heads) for (const dir of shuffled([0, 1, 2, 3])) {
        const way = wayOut(head, dir, cols, rows);
        if (way.some(i => own[i] >= 0)) continue;
        const no = new Set(way), want = min + Math.floor(Math.random() * (long - min + 1)), at = [head];
        // the neck goes straight back, so it's clear which way a worm faces
        const back = STEP(cols)[(dir + 2) % 4], neck = sides(head, cols, rows).find(j => j === head + back);
        if (neck === undefined || own[neck] >= 0 || no.has(neck)) continue;
        at.push(neck);
        while (at.length < want) {
          const on = sides(at.at(-1), cols, rows).filter(j => own[j] < 0 && !no.has(j) && !at.includes(j));
          if (!on.length) break;
          // hug what's there, and lie across other worms' ways out
          const score = (j) => blocks[j] * 1.5 + sides(j, cols, rows).filter(x => own[x] >= 0).length + Math.random() * 2;
          at.push(on.map(j => [score(j), j]).sort((a, b) => b[0] - a[0])[0][1]);
        }
        if (at.length < min) continue;
        opts.push({ at, dir, s: at.reduce((s, i) => s + blocks[i], 0) * 2 + at.length * .6 + way.length * .25 });
        break;
      }
      if (!opts.length) return false;
      const w = opts.sort((a, b) => b.s - a.s)[Math.floor(Math.random() * Math.min(3, opts.length))];
      w.at.forEach(i => { own[i] = worms.length; });
      wayOut(w.at[0], w.dir, cols, rows).forEach(i => { blocks[i]++; });
      worms.push({ at: w.at, dir: w.dir });
      return true;
    };
    for (let miss = 0; miss < 3;) if (!add(Math.min(long, 4))) miss++;
    for (let miss = 0; miss < 4;) if (!add(2)) miss++;
    const G = { cols, rows, worms: shuffled(worms), gone: worms.map(() => 0) };
    const full = own.filter(x => x >= 0).length / N, open = free(G).length / worms.length;
    const score = full * 2 - open;
    if (!best || score > best.score) best = { score, G };
  }
  return best.G;
}
