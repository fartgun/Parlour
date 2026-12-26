// Pileup rules, kept free of the DOM.
//
// Five columns. A numbered block drops onto one; if it lands touching blocks
// with the same number, below or beside it, they all join into one, doubled
// for each block that joined. What was on top falls, and may join again.
// Numbers are kept as powers of two: 1 is a 2, 2 is a 4, 10 is 1024.
import { roll } from '../../core/squares.js';

export const COLS = 5, ROWS = 7;
export const LEVELS = {
  easy:   { label: 'Easy',   sub: 'Make 512',  target: 9 },
  medium: { label: 'Medium', sub: 'Make 1024', target: 10 },
  hard:   { label: 'Hard',   sub: 'Make 2048', target: 11 },
};
export const val = (e) => 2 ** e;
export const highest = (stacks) => Math.max(0, ...stacks.flat().map(b => b.e));

// The next block: small ones mostly, bigger as the pile grows.
export function nextBlock(G) {
  const top = Math.min(6, Math.max(4, highest(G.stacks) - 3)), x = roll(G);
  return 1 + Math.floor(top * x ** 1.15);
}
export const canDrop = (stacks, c, e) => stacks[c].length < ROWS || stacks[c].at(-1).e === e;
export const stuck = (stacks, e) => stacks.every((_, c) => !canDrop(stacks, c, e));

const beside = (stacks, c, k) => {
  const e = stacks[c][k].e, out = [];
  for (const [x, y] of [[c, k - 1], [c - 1, k], [c + 1, k], [c, k + 1]]) if (stacks[x]?.[y]?.e === e) out.push([x, y]);
  return out;
};
// Drop block { id, e } on column c. Returns the settled stacks and every step
// on the way: { stacks, id (the block that grew), gone: [ids that joined it] }.
export function drop(stacks, c, block) {
  let now = stacks.map(s => s.slice()), id = block.id, gained = 0;
  now[c].push(block);
  const steps = [{ stacks: now.map(s => s.slice()), id, gone: [] }];
  for (;;) {
    // the block that just moved joins first, then anything that fell into place
    let at = null;
    now.forEach((s, x) => s.forEach((b, y) => { if (b.id === id && beside(now, x, y).length) at = [x, y]; }));
    if (!at) now.forEach((s, x) => s.forEach((_, y) => { if (!at && beside(now, x, y).length) at = [x, y]; }));
    if (!at) break;
    const [x, y] = at, me = now[x][y], near = beside(now, x, y), gone = near.map(([a, b]) => now[a][b].id);
    const grown = { id: me.id, e: me.e + near.length };
    gained += val(grown.e); id = me.id;
    now = now.map(s => s.filter(b => !gone.includes(b.id)).map(b => b.id === me.id ? grown : b));
    steps.push({ stacks: now.map(s => s.slice()), id, gone });
  }
  return { stacks: now, steps, gained };
}

// How comfortable a pile is: low, few blocks, and like next to like.
export function judge(stacks) {
  let s = 0;
  stacks.forEach((col, x) => {
    s -= col.length * 3 + Math.max(0, col.length - 4) ** 2 * 6;
    col.forEach((b, y) => {
      for (const o of [stacks[x][y + 1], stacks[x + 1]?.[y]]) if (o) s -= Math.abs(o.e - b.e) * .9;
      if (stacks[x][y + 1] && stacks[x][y + 1].e > b.e) s -= (stacks[x][y + 1].e - b.e) * 1.6; // buried under something bigger
    });
  });
  return s;
}
// the best column for this block, looking at the one after it too
export function bestColumn(stacks, e, then) {
  let best = null;
  for (let c = 0; c < COLS; c++) {
    if (!canDrop(stacks, c, e)) continue;
    const one = drop(stacks, c, { id: -1, e });
    let s = judge(one.stacks);
    if (then) { let two = -1e9; for (let d = 0; d < COLS; d++) if (canDrop(one.stacks, d, then)) two = Math.max(two, judge(drop(one.stacks, d, { id: -2, e: then }).stacks)); s = two; }
    if (!best || s > best.s) best = { c, s };
  }
  return best?.c ?? null;
}
