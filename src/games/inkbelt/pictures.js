// Ink Belt pictures. Each scene is drawn from simple shapes (circles,
// ellipses, polygons, bands) and printed onto a square grid of any size, so
// the same scene works at 16, 20 or 24 squares across. Shapes drawn later sit
// on top. `outline: true` inks the edge of every shape, like a pixel print.
//
// Inks: 0 tomato · 1 teal · 2 mustard · 3 lilac · 4 ink · 5 paper (background)
// and, for the animals in animals.js: 6 moss · 7 rose · 8 brown · 9 sky
export const INK_VARS = ['var(--tomato)', 'var(--teal)', 'var(--mustard)', 'var(--lilac)', 'var(--ink)', 'var(--paper-3)', 'var(--moss)', 'var(--rose)', 'var(--brown)', 'var(--sky)'];
export const INK_NAMES = ['tomato', 'teal', 'mustard', 'lilac', 'ink', 'paper', 'moss', 'rose', 'brown', 'sky'];
export const BG = 5;
export const R = 0, T = 1, M = 2, L = 3, K = 4;

// ---- shapes: each answers "is (x, y) inside?" for x, y in 0..1 ----------
export const circle = (cx, cy, r) => (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
export const ellipse = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
export const rect = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
export const ring = (cx, cy, r0, r1) => (x, y) => { const d = Math.hypot(x - cx, y - cy); return d >= r0 && d <= r1; };
export function poly(...pts) {
  return (x, y) => {
    let inside = false;
    for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
      const xi = pts[i], yi = pts[i + 1], xj = pts[j], yj = pts[j + 1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
}
export const and = (a, b) => (x, y) => a(x, y) && b(x, y);
export const not = (a) => (x, y) => !a(x, y);
export const heart = (cx, cy, s) => (x, y) => {
  const u = (x - cx) / s, v = (cy - y) / s + 0.25;
  return (u * u + v * v - 1) ** 3 - u * u * v * v * v <= 0;
};

export const PICTURES = [
  { name: 'Heart', outline: true, layers: [
    [R, heart(.5, .5, .4)], [M, circle(.36, .34, .07)], [L, circle(.66, .3, .04)] ] },
  { name: 'Sunset', layers: [
    [L, rect(0, 0, 1, .62)], [R, rect(0, .42, 1, .62)], [M, circle(.5, .62, .24)],
    [T, rect(0, .62, 1, 1)], [M, rect(.34, .68, .66, .71)], [M, rect(.4, .77, .6, .8)], [M, rect(.45, .86, .55, .88)],
    [K, poly(.08, .2, .14, .16, .2, .2, .14, .19)], [K, poly(.72, .12, .78, .08, .84, .12, .78, .11)] ] },
  { name: 'Watermelon', outline: true, layers: [
    [T, and(circle(.5, .22, .54), rect(0, .22, 1, 1))], [M, and(circle(.5, .22, .47), rect(0, .22, 1, 1))],
    [R, and(circle(.5, .22, .42), rect(0, .22, 1, 1))],
    ...[[.3, .4], [.5, .5], [.7, .4], [.4, .58], [.6, .58], [.5, .34], [.2, .3], [.8, .3]].map(([x, y]) => [K, ellipse(x, y, .025, .04)]) ] },
  { name: 'Toadstool', outline: true, layers: [
    [L, rect(.38, .5, .62, .9)], [R, and(ellipse(.5, .5, .44, .38), rect(0, 0, 1, .52))],
    [M, circle(.33, .32, .07)], [M, circle(.58, .24, .06)], [M, circle(.72, .4, .06)], [M, circle(.46, .43, .04)],
    [T, rect(0, .9, 1, 1)] ] },
  { name: 'Planet', layers: [
    [K, rect(0, 0, 1, 1)], ...[[.12, .15], [.85, .2], [.2, .82], [.8, .85], [.5, .08], [.92, .55]].map(([x, y]) => [M, circle(x, y, .025)]),
    [T, circle(.5, .5, .27)], [L, ellipse(.42, .4, .1, .06)], [L, ellipse(.6, .6, .08, .05)],
    [R, and(and(ellipse(.5, .5, .46, .12), not(ellipse(.5, .5, .36, .07))), (x, y) => y > .47 || Math.hypot(x - .5, y - .5) > .27)] ] },
  { name: 'Fish', outline: true, layers: [
    [M, poly(.04, .2, .3, .5, .04, .8)], [R, ellipse(.56, .5, .4, .3)], [M, poly(.42, .22, .62, .06, .72, .24)],
    [M, poly(.48, .78, .6, .92, .68, .76)], [L, ellipse(.52, .5, .06, .24)], [L, ellipse(.34, .5, .05, .18)], [K, circle(.78, .44, .05)],
    [T, ring(.15, .15, .02, .045)], [T, ring(.24, .3, .015, .03)], [T, ring(.85, .8, .02, .04)] ] },
  { name: 'Rainbow', layers: [
    [L, rect(0, 0, 1, .7)], [R, and(ring(.5, .7, .36, .46), rect(0, 0, 1, .7))], [M, and(ring(.5, .7, .27, .36), rect(0, 0, 1, .7))],
    [T, and(ring(.5, .7, .18, .27), rect(0, 0, 1, .7))], [K, rect(0, .7, 1, 1)],
    [BG, ellipse(.15, .68, .14, .07)], [BG, ellipse(.85, .68, .14, .07)] ] },
  { name: 'Cat', outline: true, layers: [
    [M, poly(.16, .12, .4, .32, .16, .45)], [M, poly(.84, .12, .6, .32, .84, .45)],
    [M, ellipse(.5, .55, .38, .33)], [R, poly(.2, .2, .32, .32, .22, .36)], [R, poly(.8, .2, .68, .32, .78, .36)],
    [T, ellipse(.36, .5, .07, .08)], [T, ellipse(.64, .5, .07, .08)], [K, ellipse(.36, .5, .025, .07)], [K, ellipse(.64, .5, .025, .07)],
    [R, poly(.45, .62, .55, .62, .5, .68)], [K, rect(.49, .68, .51, .74)], [K, rect(.42, .74, .58, .76)] ] },
  { name: 'Apple tree', layers: [
    [L, rect(0, 0, 1, 1)], [T, rect(0, .86, 1, 1)], [K, rect(.44, .5, .56, .88)],
    [T, circle(.5, .36, .3)], [T, circle(.28, .48, .16)], [T, circle(.72, .48, .16)],
    ...[[.38, .28], [.62, .3], [.5, .46], [.28, .5], [.72, .52], [.46, .18]].map(([x, y]) => [R, circle(x, y, .045)]),
    [M, circle(.86, .12, .07)] ] },
  { name: 'Sailboat', layers: [
    [L, rect(0, 0, 1, .72)], [M, circle(.18, .16, .08)], [K, rect(.49, .12, .52, .7)],
    [R, poly(.53, .14, .53, .64, .86, .64)], [M, poly(.48, .22, .48, .64, .2, .64)],
    [K, poly(.1, .7, .9, .7, .78, .82, .22, .82)], [T, rect(0, .78, 1, 1)], [BG, rect(.1, .88, .3, .9)], [BG, rect(.6, .93, .85, .95)] ] },
  { name: 'Flower', layers: [
    [T, rect(.47, .45, .53, 1)], [T, ellipse(.34, .76, .14, .05)], [T, ellipse(.66, .68, .14, .05)],
    ...[0, 1, 2, 3, 4, 5, 6, 7].map(k => { const a = k * Math.PI / 4; return [k % 2 ? L : R, circle(.5 + Math.cos(a) * .19, .34 + Math.sin(a) * .19, .12)]; }),
    [M, circle(.5, .34, .12)], [K, circle(.46, .31, .025)], [K, circle(.55, .36, .025)] ] },
  { name: 'Lighthouse', layers: [
    [K, rect(0, 0, 1, 1)], [M, poly(.5, .2, 1, .05, 1, .3)], [M, poly(.5, .2, 0, .08, 0, .26)],
    [R, poly(.4, .3, .6, .3, .66, .86, .34, .86)], [BG, and(poly(.4, .3, .6, .3, .66, .86, .34, .86), (x, y) => Math.floor(y * 9) % 2 === 0)],
    [K, rect(.41, .14, .59, .3)], [M, rect(.44, .17, .56, .28)], [R, poly(.38, .14, .62, .14, .5, .05)],
    [T, rect(0, .86, 1, 1)], [L, ellipse(.22, .88, .14, .03)], [L, ellipse(.8, .92, .12, .03)] ] },
];

// Print a scene onto an n×n grid of ink numbers, -1 for empty. With `fill`
// the empty squares get the background ink, so the whole grid is printed.
// A scene can bring its own background (`bg`, layers printed only where the
// picture itself is empty, after its outline).
export function pictureGrid(p, n, fill = false) {
  const g = new Array(n * n).fill(-1);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x + .5) / n, v = (y + .5) / n;
    for (const [ink, shape] of p.layers) if (shape(u, v)) g[y * n + x] = ink;
  }
  if (p.outline) {
    const src = g.slice();
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const k = y * n + x;
      if (src[k] < 0 || src[k] === K) continue;
      const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const xx = x + dx, yy = y + dy;
        return xx < 0 || yy < 0 || xx >= n || yy >= n || src[yy * n + xx] < 0;
      });
      if (edge) g[k] = K;
    }
  }
  if (p.bg) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (g[y * n + x] >= 0) continue;
    const u = (x + .5) / n, v = (y + .5) / n;
    for (const [ink, shape] of p.bg) if (shape(u, v)) g[y * n + x] = ink;
  }
  if (fill) for (let k = 0; k < g.length; k++) if (g[k] < 0) g[k] = BG;
  return g;
}
