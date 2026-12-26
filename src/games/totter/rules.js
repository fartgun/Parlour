// Totter: pile up wooden animals on a log without one falling off. This is a
// small stiff-body physics: convex blocks, contacts found by separating axes
// and solved with impulses that carry over from one tick to the next, which
// is what lets a pile stand still.
import { rnd } from '../../core/chance.js';

export const WIDE = 100, TALL = 150, LOG = 128; // the log's top
// [x, y] corners about the block's middle, clockwise on screen. `face` is
// where its head is drawn: x, y, size.
export const BLOCKS = {
  bear: { pts: [[-12, -8], [-9, -11], [9, -11], [12, -8], [12, 11], [-12, 11]], face: [0, 0, 20] },
  cat: { pts: [[-18, -5], [-14, -8], [14, -8], [18, -5], [18, 8], [-18, 8]], face: [-8.5, 0, 15.5] },
  bunny: { pts: [[-7, -14], [7, -14], [9, -9], [9, 14], [-9, 14], [-9, -9]], face: [0, -4, 17] },
  hedgehog: { pts: [[-15, 8], [-15, -1], [-9, -8], [9, -8], [15, -1], [15, 8]], face: [0, .5, 16] },
  fox: { pts: [[-16, 9], [-16, -2], [-3, -9], [13, -9], [16, -6], [16, 9]], face: [5.5, 0, 17] },
  owl: { pts: [[-8, -13], [8, -13], [11, -4], [9, 13], [-9, 13], [-11, -4]], face: [0, -2, 18] },
  frog: { pts: [[-14, 7], [-17, 1], [-12, -7], [12, -7], [17, 1], [14, 7]], face: [0, -.5, 15] },
  redpanda: { pts: [[-20, -6], [20, -6], [20, 6], [-20, 6]], face: [-12, 0, 13] },
};
export const LEVELS = {
  easy: { label: 'Easy', sub: '8 animals', goal: 8, log: 33, mix: ['bear', 'cat', 'bunny', 'hedgehog', 'redpanda', 'cat', 'bear'] },
  medium: { label: 'Medium', sub: '12 animals', goal: 12, log: 28, mix: ['bear', 'cat', 'bunny', 'hedgehog', 'fox', 'redpanda', 'owl', 'cat'] },
  hard: { label: 'Hard', sub: '16 animals', goal: 16, log: 24, mix: ['bear', 'cat', 'bunny', 'hedgehog', 'fox', 'owl', 'frog', 'redpanda'] },
};
const G = 150, GRIP = .75, SLOP = .06, ITER = 14;

// mass and turning weight from the corners, once for each kind
const SOLID = {};
for (const [k, b] of Object.entries(BLOCKS)) {
  let a = 0, i = 0; b.pts.forEach((p, n) => { const q = b.pts[(n + 1) % b.pts.length], c = p[0] * q[1] - p[1] * q[0]; a += c / 2; i += c * (p[0] ** 2 + p[0] * q[0] + q[0] ** 2 + p[1] ** 2 + p[1] * q[1] + q[1] ** 2) / 12; });
  // the corners are given clockwise on screen, which counts as positive here
  const s = Math.sign(a), pts = s < 0 ? b.pts.slice().reverse() : b.pts;
  SOLID[k] = { pts, im: 1 / Math.abs(a), ii: 1 / Math.abs(i), r: Math.max(...b.pts.map(p => Math.hypot(...p))) };
}

export function newGame(level, seed) {
  const S = { r: seed, level, done: [], held: null, next: null, placed: 0, still: 0, falling: false, over: 0, high: LOG };
  S.next = draw(S); hand(S); return S;
}
const draw = (S) => { const m = LEVELS[S.level].mix; let k; do k = m[Math.floor(rnd(S) * m.length)]; while (S.next && k === S.next); return k; };
function hand(S) { S.held = { k: S.next, x: WIDE / 2, turn: 0 }; S.next = draw(S); S.falling = false; S.still = 0; }
export const top = (S) => Math.min(LOG, ...S.done.map(b => Math.min(...corners(b).map(p => p[1]))));
export const heldAt = (S) => ({ k: S.held.k, x: S.held.x, y: S.high - 34, a: S.held.turn * Math.PI / 4 });
export function turn(S) { if (S.held && !S.over) { S.held.turn = (S.held.turn + 1) % 8; return true; } }
export function drop(S) {
  if (!S.held || S.over) return false;
  const h = heldAt(S); S.done.push({ ...h, vx: 0, vy: 0, w: 0 }); S.held = null; S.falling = true; S.still = 0; return true;
}
export function corners(b) { const c = Math.cos(b.a), s = Math.sin(b.a); return SOLID[b.k].pts.map(([x, y]) => [b.x + x * c - y * s, b.y + x * s + y * c]); }

// the deepest of one block's sides against another: how far apart they are
function widest(A, B) {
  let best = -Infinity, side = 0;
  for (let i = 0; i < A.length; i++) {
    const p = A[i], q = A[(i + 1) % A.length]; let nx = q[1] - p[1], ny = p[0] - q[0]; const l = Math.hypot(nx, ny); nx /= l; ny /= l;
    let least = Infinity; for (const v of B) { const d = (v[0] - p[0]) * nx + (v[1] - p[1]) * ny; if (d < least) least = d; }
    if (least > best) { best = least; side = i; }
  }
  return [best, side];
}
// Where two blocks touch: up to two points, with the way out (n, from a to b).
function touch(A, B) {
  const [da, ia] = widest(A, B); if (da > 0) return null;
  const [db, ib] = widest(B, A); if (db > 0) return null;
  const swap = db > da + .02, R = swap ? B : A, O = swap ? A : B, i = swap ? ib : ia;
  const p = R[i], q = R[(i + 1) % R.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), tx = (q[0] - p[0]) / l, ty = (q[1] - p[1]) / l, nx = ty, ny = -tx;
  // the other block's side that faces this one most squarely
  let j = 0, worst = Infinity;
  for (let k = 0; k < O.length; k++) { const a = O[k], b = O[(k + 1) % O.length], m = Math.hypot(b[0] - a[0], b[1] - a[1]), d = ((b[1] - a[1]) * nx + (a[0] - b[0]) * ny) / m; if (d < worst) { worst = d; j = k; } }
  let seg = [[...O[j], j * 2], [...O[(j + 1) % O.length], j * 2 + 1]];
  for (const [ox, oy, sx, sy] of [[p[0], p[1], tx, ty], [q[0], q[1], -tx, -ty]]) {
    const d = seg.map(v => (v[0] - ox) * sx + (v[1] - oy) * sy), out = [];
    if (d[0] >= 0) out.push(seg[0]); if (d[1] >= 0) out.push(seg[1]);
    if (d[0] * d[1] < 0) { const t = d[0] / (d[0] - d[1]); out.push([seg[0][0] + (seg[1][0] - seg[0][0]) * t, seg[0][1] + (seg[1][1] - seg[0][1]) * t, d[0] < 0 ? seg[0][2] : seg[1][2]]); }
    seg = out; if (seg.length < 2) break;
  }
  const pts = [];
  for (const v of seg) { const d = (v[0] - p[0]) * nx + (v[1] - p[1]) * ny; if (d <= 0) pts.push({ x: v[0], y: v[1], d, key: `${swap ? 1 : 0}.${i}.${v[2]}` }); }
  return pts.length ? { nx: swap ? -nx : nx, ny: swap ? -ny : ny, pts } : null;
}

const memo = new WeakMap(); // last tick's impulses, for each game
// One tick. Returns null, { e: 'thud', hard }, 'settled', 'won' or 'lost' as e.
export function step(S, dt) {
  const L = LEVELS[S.level], bs = S.done; let hard = 0;
  if (!S.falling && !S.over) return null;
  for (const b of bs) { b.vy += G * dt; }
  const shapes = bs.map(corners), log = [[50 - L.log, LOG], [50 + L.log, LOG], [50 + L.log - 2, LOG + 9], [50 - L.log + 2, LOG + 9]];
  const was = memo.get(S) || new Map(), now = new Map(), cs = [];
  for (let j = 0; j < bs.length; j++) for (let i = -1; i < j; i++) {
    const a = i < 0 ? null : bs[i], b = bs[j];
    if (a) { const r = SOLID[a.k].r + SOLID[b.k].r; if (Math.abs(a.x - b.x) > r || Math.abs(a.y - b.y) > r) continue; } else if (b.y < LOG - 25) continue;
    const t = touch(a ? shapes[i] : log, shapes[j]); if (!t) continue;
    const A = a ? SOLID[a.k] : { im: 0, ii: 0 }, B = SOLID[b.k];
    for (const p of t.pts) {
      const ax = a ? p.x - a.x : 0, ay = a ? p.y - a.y : 0, bx = p.x - b.x, by = p.y - b.y, { nx, ny } = t, tx = -ny, ty = nx;
      const kn = A.im + B.im + A.ii * (ax * ny - ay * nx) ** 2 + B.ii * (bx * ny - by * nx) ** 2, kt = A.im + B.im + A.ii * (ax * ty - ay * tx) ** 2 + B.ii * (bx * ty - by * tx) ** 2;
      const key = `${i}.${j}.${p.key}`, old = was.get(key), vn = (b.vx - b.w * by - (a ? a.vx - a.w * ay : 0)) * nx + (b.vy + b.w * bx - (a ? a.vy + a.w * ax : 0)) * ny;
      const c = { a, b, A, B, ax, ay, bx, by, nx, ny, tx, ty, mn: 1 / kn, mt: 1 / kt, bias: Math.min(18, Math.max(0, -p.d - SLOP) * .16 / dt), pn: old ? old.pn : 0, pt: old ? old.pt : 0 };
      if (!old && -vn > hard) hard = -vn;
      push(c, c.pn * nx + c.pt * tx, c.pn * ny + c.pt * ty); cs.push(c); now.set(key, c);
    }
  }
  for (let n = 0; n < ITER; n++) for (const c of cs) {
    const { a, b } = c;
    let vx = b.vx - b.w * c.by - (a ? a.vx - a.w * c.ay : 0), vy = b.vy + b.w * c.bx - (a ? a.vy + a.w * c.ax : 0);
    const pn = Math.max(0, c.pn + c.mn * (c.bias - vx * c.nx - vy * c.ny)), d = pn - c.pn; c.pn = pn; push(c, d * c.nx, d * c.ny);
    vx = b.vx - b.w * c.by - (a ? a.vx - a.w * c.ay : 0); vy = b.vy + b.w * c.bx - (a ? a.vy + a.w * c.ax : 0);
    const most = GRIP * c.pn, pt = Math.max(-most, Math.min(most, c.pt - c.mt * (vx * c.tx + vy * c.ty))), e = pt - c.pt; c.pt = pt; push(c, e * c.tx, e * c.ty);
  }
  memo.set(S, now);
  let calm = true;
  for (const b of bs) {
    // a touch of drag, so a pile comes to rest instead of creeping for ever
    b.w *= .996; b.vx *= .999;
    b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt;
    if (Math.hypot(b.vx, b.vy) > 1.6 || Math.abs(b.w) > .07) calm = false;
    if (b.y > TALL + 25) { if (!S.over) { S.over = -1; return { e: 'lost', k: b.k }; } }
  }
  if (S.over) { S.done = bs.filter(b => b.y < TALL + 300); return null; }
  S.still = calm && cs.length ? S.still + dt : 0;
  // a pile that only ever trembles counts as standing in the end
  S.wait = (S.wait || 0) + dt;
  if (S.still > .45 || (S.wait > 9 && cs.length)) {
    S.wait = 0;
    for (const b of bs) b.vx = b.vy = b.w = 0;
    S.placed = bs.length; S.high = top(S);
    if (S.placed >= L.goal) { S.over = 1; S.falling = false; return { e: 'won' }; }
    hand(S); return { e: 'settled' };
  }
  return hard > 9 ? { e: 'thud', hard } : null;
}
function push(c, x, y) {
  const { a, b, A, B } = c;
  if (a) { a.vx -= x * A.im; a.vy -= y * A.im; a.w -= (c.ax * y - c.ay * x) * A.ii; }
  b.vx += x * B.im; b.vy += y * B.im; b.w += (c.bx * y - c.by * x) * B.ii;
}
