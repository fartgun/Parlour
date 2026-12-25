// Endless Ink Belt pictures. Level N always gets the same picture: a seeded
// random generator picks a scene type and lays it out (where the sun sits,
// how many balloons, which colours). Every fourth level is one of the
// hand-drawn pictures instead, so the classics keep coming round.
import { PICTURES, R, T, M, L, K, BG, circle, ellipse, rect, ring, poly, and, not, heart } from './pictures.js';

// small, fast, seedable random numbers (mulberry32)
export function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (a, b) => a + next() * (b - a);
  next.int = (a, b) => Math.floor(next.range(a, b + 1));
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  next.shuffle = (arr) => { const c = arr.slice(); for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c; };
  return next;
}

const line = (x0, y0, x1, y1, w) => (x, y) => {
  const dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / len2));
  return Math.hypot(x - (x0 + t * dx), y - (y0 + t * dy)) <= w / 2;
};
const below = (f) => (x, y) => y >= f(x);
const COLORS = [R, T, M, L];

// Each scene type: (random) -> { name, layers, outline? }
const SCENES = [
  function hills(r) {
    const [sky, sun, a, b] = r.shuffle([L, M, T, R]);
    const layers = [[sky, rect(0, 0, 1, 1)], [sun === sky ? M : sun, circle(r.range(.2, .8), r.range(.15, .35), r.range(.1, .17))]];
    const bands = r.int(2, 3), cols = [a, T, b, K];
    for (let i = 0; i < bands; i++) {
      const base = .45 + i * .17, amp = r.range(.04, .09), f = r.range(4, 9), ph = r.range(0, 6);
      layers.push([cols[i % cols.length], below(x => base + amp * Math.sin(f * x + ph))]);
    }
    if (r() < .7) for (let k = 0; k < r.int(1, 3); k++) {
      const x = r.range(.15, .85), y = r.range(.72, .82);
      layers.push([K, rect(x - .015, y - .06, x + .015, y + .06)], [T, circle(x, y - .1, r.range(.05, .08))]);
    }
    return { name: 'Rolling hills', layers };
  },
  function night(r) {
    const layers = [[K, rect(0, 0, 1, 1)]];
    for (let k = 0; k < r.int(5, 9); k++) layers.push([r.pick([M, L]), circle(r.range(.05, .95), r.range(.05, .5), r.range(.015, .03))]);
    const mx = r.range(.2, .8), my = r.range(.15, .3), mr = r.range(.1, .15);
    layers.push([M, and(circle(mx, my, mr), not(circle(mx + mr * .45, my - mr * .25, mr * .9)))]);
    for (let k = 0; k < r.int(2, 3); k++) { const x = r.range(.1, .9), w = r.range(.2, .35), h = r.range(.25, .4);
      layers.push([r.pick([L, T]), poly(x - w, .8, x, .8 - h, x + w, .8)]); }
    layers.push([T, rect(0, .78, 1, 1)]);
    if (r() < .6) layers.push([M, and(rect(mx - .04, .82, mx + .04, .98), (x, y) => Math.floor(y * 40) % 2 === 0)]);
    return { name: 'Night sky', layers };
  },
  function balloons(r) {
    const sky = r.pick([L, T]), layers = [[sky, rect(0, 0, 1, 1)]];
    const n = r.int(3, 5), cols = r.shuffle([R, M, K, sky === L ? T : L]);
    for (let k = 0; k < n; k++) {
      const x = (k + .5) / n, rx = Math.min(.14, .46 / n), y = r.range(.26, .36) + (k % 2) * .1;
      layers.push([K, line(x, y + rx * 1.2, .5 + (x - .5) * .3, .86, .035)]);
      layers.push([cols[k % cols.length], ellipse(x, y, rx, rx * 1.25)], [cols[k % cols.length], poly(x - .02, y + rx * 1.2, x + .02, y + rx * 1.2, x, y + rx * 1.2 - .04)]);
      layers.push([BG, ellipse(x - rx * .35, y - rx * .45, rx * .18, rx * .28)]);
    }
    layers.push([M, poly(.42, .86, .58, .86, .55, .98, .45, .98)]);
    return { name: 'Balloons', layers };
  },
  function bouquet(r) {
    const layers = [], n = r.int(4, 6), pts = [];
    for (let k = 0; k < n; k++) { const a = -Math.PI / 2 + (k - (n - 1) / 2) * .55; pts.push([.5 + Math.cos(a) * .24 + r.range(-.03, .03), .5 + Math.sin(a) * .26 + r.range(-.03, .03)]); }
    pts.forEach(([x, y]) => layers.push([T, line(x, y, .5, .8, .03)]));
    layers.push([T, ellipse(.36, .62, .08, .035)], [T, ellipse(.64, .66, .08, .035)]);
    layers.push([M, poly(.34, .74, .66, .74, .6, .98, .4, .98)], [R, rect(.36, .8, .64, .84)]);
    pts.forEach(([x, y], i) => {
      const pc = [R, L, M, R, L, M][i], petals = r.int(5, 7), pr = r.range(.07, .09);
      for (let j = 0; j < petals; j++) { const a = j / petals * Math.PI * 2; layers.push([pc, circle(x + Math.cos(a) * pr, y + Math.sin(a) * pr, pr * .62)]); }
      layers.push([pc === M ? R : M, circle(x, y, pr * .55)]);
    });
    return { name: 'Bouquet', outline: true, layers };
  },
  function quilt(r) {
    const cols = r.shuffle([R, T, M, L, K]).slice(0, r.int(3, 4));
    const kind = r.int(0, 2), bands = r.int(5, 9), cx = .5, cy = .5;
    const dist = [(x, y) => Math.max(Math.abs(x - cx), Math.abs(y - cy)), (x, y) => Math.abs(x - cx) + Math.abs(y - cy), (x, y) => Math.hypot(x - cx, y - cy)][kind];
    const max = [.5, 1, .71][kind];
    return { name: ['Square quilt', 'Diamond quilt', 'Ripples'][kind], layers: cols.map((c, i) => [c, (x, y) => Math.floor(dist(x, y) / max * bands) % cols.length === i]) };
  },
  function fishTank(r) {
    const layers = [[T, rect(0, 0, 1, 1)], [M, below(x => .86 + .03 * Math.sin(x * 9))]];
    for (let k = 0; k < r.int(2, 4); k++) { const x = r.range(.08, .92);
      layers.push([r.pick([K, L]), (xx, y) => y > .45 && Math.abs(xx - x - .03 * Math.sin(y * 20)) < .02]); }
    for (let k = 0; k < r.int(2, 3); k++) {
      const x = r.range(.25, .75), y = .15 + k * .25 + r.range(0, .05), s = r.range(.1, .15), dir = r() < .5 ? 1 : -1, c = r.pick([R, M, L]);
      layers.push([c, poly(x - dir * s * 1.6, y - s * .6, x - dir * s, y, x - dir * s * 1.6, y + s * .6)], [c, ellipse(x, y, s * 1.1, s * .65)], [K, circle(x + dir * s * .6, y - s * .15, s * .14)]);
    }
    for (let k = 0; k < 4; k++) layers.push([L, ring(r.range(.1, .9), r.range(.05, .4), .008, .022)]);
    return { name: 'Fish tank', layers };
  },
  function street(r) {
    const layers = [[r.pick([L, T]), rect(0, 0, 1, 1)], [M, circle(r.range(.1, .9), .12, .07)], [K, rect(0, .86, 1, 1)]];
    const n = r.int(3, 4), w = 1 / n;
    for (let k = 0; k < n; k++) {
      const x0 = k * w + .02, x1 = (k + 1) * w - .02, top = r.range(.4, .55), c = r.pick([R, M, BG, L]);
      layers.push([r.pick([K, R, T]), poly(x0 - .01, top, (x0 + x1) / 2, top - r.range(.1, .18), x1 + .01, top)]);
      layers.push([c, rect(x0, top, x1, .86)]);
      layers.push([T, rect(x0 + (x1 - x0) * .2, top + .06, x0 + (x1 - x0) * .42, top + .14)], [T, rect(x0 + (x1 - x0) * .58, top + .06, x0 + (x1 - x0) * .8, top + .14)]);
      layers.push([K, rect(x0 + (x1 - x0) * .38, .72, x0 + (x1 - x0) * .62, .86)]);
    }
    return { name: 'Little street', layers };
  },
  function cacti(r) {
    const layers = [[r.pick([M, L]), rect(0, 0, 1, 1)], [R, circle(r.range(.15, .85), .15, .08)], [BG, rect(0, .82, 1, 1)]];
    const n = r.int(1, 3);
    for (let k = 0; k < n; k++) {
      const x = (k + .5) / n + r.range(-.05, .05), h = r.range(.3, .45), w = .055;
      layers.push([T, rect(x - w, .82 - h, x + w, .82)], [T, circle(x, .82 - h, w)]);
      const ay = .82 - h * r.range(.4, .7);
      layers.push([T, rect(x - w * 3.2, ay - .02, x, ay + .02)], [T, rect(x - w * 3.2, ay - .14, x - w * 2.2, ay)], [T, circle(x - w * 2.7, ay - .14, w * .55)]);
      layers.push([R, poly(x - w * 1.8, .78, x + w * 1.8, .78, x + w * 1.4, .92, x - w * 1.4, .92)]);
      layers.push([L, circle(x, .82 - h - w * .6, w * .5)]);
    }
    return { name: 'Cactus garden', outline: false, layers };
  },
  function mandala(r) {
    const cols = r.shuffle([R, T, M, L, K]);
    const k = r.int(5, 9), layers = [];
    const rad = [.46, .36, .26, .16, .07];
    rad.forEach((rr, i) => {
      const petals = i % 2 ? k : k * 2, amp = r.range(.03, .07);
      layers.push([cols[i % cols.length], (x, y) => { const dx = x - .5, dy = y - .5, a = Math.atan2(dy, dx);
        return Math.hypot(dx, dy) <= rr + amp * Math.cos(petals * a); }]);
    });
    return { name: 'Mandala', layers };
  },
  function monster(r) {
    const body = r.pick([R, T, L, M]), layers = [];
    const hr = r.range(.3, .38);
    if (r() < .5) layers.push([K, poly(.3, .35, .22, .05, .4, .25)], [K, poly(.7, .35, .78, .05, .6, .25)]);
    else layers.push([body, circle(.24, .25, .09)], [body, circle(.76, .25, .09)]);
    layers.push([body, ellipse(.5, .55, hr, hr * r.range(.9, 1.1))]);
    const eyes = r.int(1, 3);
    for (let i = 0; i < eyes; i++) { const x = .5 + (i - (eyes - 1) / 2) * .2, er = eyes === 1 ? .12 : .07;
      layers.push([BG, circle(x, .48, er)], [K, circle(x + .015, .49, er * .45)]); }
    layers.push([K, and(ellipse(.5, .66, .16, .09), rect(0, .66, 1, 1))]);
    if (r() < .7) layers.push([BG, poly(.42, .66, .46, .66, .44, .71)], [BG, poly(.54, .66, .58, .66, .56, .71)]);
    return { name: 'Monster', outline: true, layers };
  },
  function hearts(r) {
    const bg = r.pick([L, M, T]), layers = [[bg, rect(0, 0, 1, 1)]];
    const cols = r.int(2, 3), rows = cols, cs = [R, K, BG, bg === L ? M : L];
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const s = .3 / cols, x = (j + .5) / cols, y = (i + .5) / rows + .02;
      layers.push([cs[(i + j + (i % 2)) % cs.length], heart(x, y, s * r.range(.85, 1.05))]);
    }
    return { name: 'Hearts', layers };
  },
  function rocket(r) {
    const layers = [[K, rect(0, 0, 1, 1)]];
    for (let k = 0; k < 8; k++) layers.push([r.pick([M, L, BG]), circle(r.range(.05, .95), r.range(.05, .95), r.range(.012, .025))]);
    if (r() < .6) layers.push([L, circle(r.range(.1, .3), r.range(.65, .85), .1)]);
    const x = r.range(.45, .6), c = r.pick([R, BG]);
    layers.push([M, poly(x - .07, .72, x + .07, .72, x, .96)], [R, poly(x - .04, .72, x + .04, .72, x, .86)]);
    layers.push([R, poly(x - .09, .52, x - .2, .74, x - .09, .7)], [R, poly(x + .09, .52, x + .2, .74, x + .09, .7)]);
    layers.push([c, rect(x - .09, .28, x + .09, .72)], [c === R ? BG : R, poly(x - .09, .3, x, .08, x + .09, .3)]);
    layers.push([T, circle(x, .42, .05)], [K, ring(x, .42, .05, .065)]);
    return { name: 'Rocket', layers };
  },
];

// The picture for level `number`: every fourth level is a hand-drawn one,
// the rest are generated. Neighbouring levels never share a scene type.
export function sceneFor(number) {
  if (number % 4 === 1) return PICTURES[Math.floor(number / 4) % PICTURES.length];
  const r = rng(number * 2654435761);
  const kind = (number * 7 + Math.floor(number / SCENES.length)) % SCENES.length;
  return SCENES[kind](r);
}
export const SCENE_COUNT = SCENES.length;
// one of the generated kinds by number, for the newer levels' own order
export const generated = (k, r) => SCENES[k % SCENES.length](r);
