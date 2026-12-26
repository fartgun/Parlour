// Spiderette: Spider with one deck and seven columns. Rules kept free of the
// DOM. Card k (0..51) has a face that depends on how many suits are in play.
import { seeded } from '../spider/replay.js';
import { DEALS } from './deals.js';

export const LEVELS = {
  easy:   { label: 'Easy',   sub: '1 suit', suits: [0] },
  medium: { label: 'Medium', sub: '2 suits', suits: [0, 1] },
  hard:   { label: 'Hard',   sub: '4 suits', suits: [0, 1, 2, 3] },
};
export const COLS = ['t0', 't1', 't2', 't3', 't4', 't5', 't6'];
export const SETS = 4;
export const suit = (f) => Math.floor(f / 13), rank = (f) => f % 13; // 0 = ace
const faces = {};
export const facesFor = (level) => faces[level] ||= Array.from({ length: 52 }, (_, k) => LEVELS[level].suits[Math.floor(k / 13) % LEVELS[level].suits.length] * 13 + k % 13);

// One card on the first column, two on the next, up to seven; 24 left over.
export function opening(seed) {
  const rnd = seeded(seed), order = [...Array(52).keys()];
  for (let i = 51; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const piles = { done: [] };
  COLS.forEach((k, i) => { piles[k] = order.splice(0, i + 1); });
  piles.s = order;
  const up = Array(52).fill(false);
  COLS.forEach(k => { up[piles[k].at(-1)] = true; });
  return { piles, up };
}
// A deal that the solver has won, avoiding the ones dealt lately.
export function pickSeed(level, late, rnd = Math.random) {
  const { first, count, skip } = DEALS[level], out = new Set([...skip.map(k => first + k), ...late]);
  const left = Array.from({ length: count }, (_, i) => first + i).filter(s => !out.has(s));
  return left[Math.floor(rnd() * left.length)];
}
// S is { level, piles, up }.
const face = (S, k) => facesFor(S.level)[k];
export function runOK(S, key, idx) {
  const p = S.piles[key];
  if (!S.up[p[idx]]) return false;
  for (let i = idx; i < p.length - 1; i++) { const a = face(S, p[i]), b = face(S, p[i + 1]); if (suit(a) !== suit(b) || rank(a) !== rank(b) + 1) return false; }
  return true;
}
export function canDrop(S, k, to) { const t = S.piles[to].at(-1); return t == null || rank(face(S, t)) === rank(face(S, k)) + 1; }
function flipTop(S, key) { const t = S.piles[key].at(-1); if (t == null || S.up[t]) return false; S.up[t] = true; return true; }
// takes a finished King-to-Ace run off a column: the cards, Ace first, or null
export function complete(S, key) {
  const p = S.piles[key], at = p.length - 13;
  if (at < 0 || rank(face(S, p[at])) !== 12 || !runOK(S, key, at)) return null;
  const set = p.splice(at).reverse();
  S.piles.done.push(...set); flipTop(S, key);
  return set;
}
// Returns whether a card was turned over.
export function move(S, from, idx, to) { S.piles[to].push(...S.piles[from].splice(idx)); return flipTop(S, from); }
// A card onto each column, left to right; the last deal only has three.
export function deal(S) {
  const got = [];
  for (const k of COLS) { const c = S.piles.s.pop(); if (c == null) break; S.up[c] = true; S.piles[k].push(c); got.push(c); }
  return got;
}
export const won = (S) => S.piles.done.length === 52;
// this table in the form spider/solver.js and spider/hint.js take
export const table = (S) => ({ cols: COLS.map(k => ({ cards: S.piles[k].map(c => face(S, c)), down: S.piles[k].filter(c => !S.up[c]).length })), stock: S.piles.s.map(c => face(S, c)), sets: S.piles.done.length / 13, goal: SETS });
export const forHint = (S) => ({ piles: S.piles, up: S.up, faces: facesFor(S.level) });
