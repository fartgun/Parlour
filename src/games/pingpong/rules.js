// Ping pong seen from above. You are at the bottom. The ball flies from bat to
// bat along a path fixed when it's hit: where on the bat it lands decides the
// direction, and a moving bat adds curve. First to a set number of points.
import { rnd, wobble, clamp } from '../../core/chance.js';

export const W = 60, H = 96, OUT = 5; // OUT: how far behind the table a bat plays
// bat: half your bat's width; foe: half the animal's. leg: how long the ball
// takes to cross, and least: the quickest it gets. run: how fast the animal
// moves, off: how badly it judges the ball, sly: how much it plays away from you
export const LEVELS = {
  easy: { label: 'Easy', sub: 'first to 5', to: 5, bat: 8, foe: 6.5, leg: 1.15, least: .72, run: 42, off: 3.9, sly: .15 },
  medium: { label: 'Medium', sub: 'first to 7', to: 7, bat: 7, foe: 6.5, leg: 1, least: .58, run: 58, off: 3.3, sly: .45 },
  hard: { label: 'Hard', sub: 'first to 9', to: 9, bat: 6, foe: 6.5, leg: .9, least: .51, run: 69, off: 3, sly: .7 },
  pair: { label: '2 players', sub: 'One phone', casual: true, to: 7, bat: 7.5, foe: 7.5, leg: 1.1, least: .6 },
};
export const FOES = { easy: ['frog', 'Frog'], medium: ['raccoon', 'Raccoon'], hard: ['cat', 'Cat'] };
const FAST = 300; // how fast a bat follows a finger

export function newGame(level, seed) {
  const S = { r: seed, level, score: [0, 0], bats: [{ x: W / 2, to: W / 2, v: 0 }, { x: W / 2, to: W / 2, v: 0 }], serve: 0, phase: 'serve', wait: 0, rally: 0, longest: 0, over: 0, b: null };
  return S;
}
const lineOf = (side) => side ? -OUT : H + OUT;
// where the ball is: { x, y, z } with z its height over the table
export function ballAt(S) {
  const b = S.b;
  if (!b || S.phase === 'serve') { const s = S.serve; return { x: S.bats[s].x, y: lineOf(s) + (s ? 3.5 : -3.5), z: 1 }; }
  const t = b.t, x = b.x0 + (b.x1 - b.x0) * t + b.curve * 4 * t * (1 - t), y = b.y0 + (b.y1 - b.y0) * t;
  const z = t < .64 ? 7 * Math.sin(Math.PI * (t + .18) / .82) : 5.5 * Math.sin(Math.PI * Math.min(1, (t - .64) / .5));
  return { x, y, z: Math.max(0, z) };
}
function send(S, from, x0, x1, curve, quick = 1) {
  const L = LEVELS[S.level], T = Math.max(L.least, L.leg * .955 ** S.rally) * quick;
  S.b = { from, x0, y0: lineOf(from), x1: clamp(x1, 4, W - 4), y1: lineOf(1 - from), curve, t: 0, T, up: false };
  if (from === 0 && !L.casual) S.guess = S.b.x1 + wobble(S) * L.off * (1 + (L.leg / T - 1) * .9 + Math.abs(curve) * .05);
}
// One tick (a 120th of a second): null, or what happened.
export function step(S, dt) {
  if (S.over) return null;
  const L = LEVELS[S.level]; S.wait += dt;
  S.bats.forEach((q, i) => {
    let to = q.to, most = FAST;
    if (i && !L.casual) { most = L.run; to = S.phase === 'fly' && S.b.from === 0 ? (S.b.t > .16 ? S.guess : q.x) : W / 2 + (S.bats[0].x - W / 2) * -.12; }
    const was = q.x; q.x = clamp(was + clamp(to - was, -most * dt, most * dt), 3, W - 3); q.v += ((q.x - was) / dt - q.v) * .12;
  });
  if (S.phase === 'serve') {
    if (S.wait < 1) return null;
    S.phase = 'fly'; S.rally = 0; S.wait = 0;
    send(S, S.serve, S.bats[S.serve].x, W / 2 + (rnd(S) - .5) * 26, (rnd(S) - .5) * 8, 1.08); return { e: 'hit', side: S.serve };
  }
  if (S.phase === 'miss') {
    S.b.t += dt / S.b.T;
    if (S.wait < .9) return null;
    const w = S.b.from; S.score[w]++; S.b = null; S.wait = 0;
    if (S.score[w] >= L.to) { S.over = w ? -1 : 1; S.phase = 'over'; return { e: 'over', side: w }; }
    S.serve = Math.floor((S.score[0] + S.score[1]) / 2) % 2; S.phase = 'serve'; return { e: 'point', side: w };
  }
  const b = S.b; b.t += dt / b.T;
  if (!b.up && b.t >= .64) { b.up = true; return { e: 'bounce' }; }
  if (b.t < 1) return null;
  const side = 1 - b.from, q = S.bats[side], off = b.x1 - q.x, half = side ? L.foe : L.bat;
  if (Math.abs(off) > half + 1.4) { S.phase = 'miss'; S.wait = 0; return { e: 'miss', side }; }
  S.rally++; S.longest = Math.max(S.longest, S.rally);
  if (side && !L.casual) {
    // the animal picks a side of the table, away from you if it's sly
    const far = S.bats[0].x > W / 2 ? 4 + rnd(S) * 14 : W - 4 - rnd(S) * 14;
    send(S, 1, b.x1, rnd(S) < L.sly ? far : 6 + rnd(S) * (W - 12), wobble(S) * (3 + L.sly * 5)); return { e: 'hit', side };
  }
  const sweet = Math.abs(off) < half * .28, dir = side ? -1 : 1;
  send(S, side, b.x1, b.x1 * .55 + W * .225 + off * 3.4 + q.v * .14, clamp(q.v * -.05, -13, 13), sweet ? .84 : 1);
  return { e: 'hit', side, sweet, dir };
}
