// The animals, woodland things and dragons that Ink Belt prints once a player
// reaches the newer levels, and that Ink Jars prints a strip at a time. Each
// is drawn from the same shapes as pictures.js. A seeded random picks the
// colours and what's behind them, so the same animal comes back looking a
// little different.
import { PICTURES, R, T, M, L, K, BG, circle, ellipse, rect, ring, poly, and, not, heart } from './pictures.js';
import { rng, generated } from './scenes.js';

export const G = 6, P = 7, N = 8, S = 9; // moss, rose, brown, sky

const both = (s) => (x, y) => s(x, y) || s(1 - x, y); // the same on the other side
const top = (y0) => rect(0, 0, 1, y0), under = (y0) => rect(0, y0, 1, 1);
const tilt = (s, a, cx = .5, cy = .5) => (x, y) => { const c = Math.cos(a), d = Math.sin(a), u = x - cx, v = y - cy; return s(cx + u * c + v * d, cy - u * d + v * c); };

// ---------- what's behind ----------
const BACK = {
  plain: () => [],
  day: (r) => [[L, rect(0, 0, 1, 1)], [M, circle(r() < .5 ? .13 : .87, .12, .1)], [G, (x, y) => y > .84 + .03 * Math.sin(x * 7)]],
  night: (r) => [[K, rect(0, 0, 1, 1)], ...Array.from({ length: 7 }, () => [M, circle(r.range(.04, .96), r.range(.04, .6), .024)]), [L, under(.88)]],
  snow: (r) => [[S, rect(0, 0, 1, 1)], ...Array.from({ length: 9 }, () => [BG, circle(r.range(.04, .96), r.range(.04, .75), .024)]), [BG, (x, y) => y > .84 + .03 * Math.sin(x * 6 + 1)]],
  wood: (r) => [[T, rect(0, 0, 1, 1)], ...[.06, .3, .7, .94].map(x => [N, rect(x - .035 + r.range(-.03, .03), 0, x + .035, 1)]), [G, under(.86)]],
  rose: () => [[P, rect(0, 0, 1, 1)], [G, (x, y) => y > .85 + .025 * Math.sin(x * 9)]],
  pond: (r) => [[T, rect(0, 0, 1, 1)], ...Array.from({ length: 5 }, (_, k) => { const x = r.range(.05, .75), y = .08 + k * .2; return [S, rect(x, y, x + .22, y + .035)]; })],
  gold: () => [[M, rect(0, 0, 1, 1)]],
  hearts: () => [[P, rect(0, 0, 1, 1)], ...[[.12, .14], [.88, .14], [.12, .86], [.88, .86]].map(([x, y]) => [R, heart(x, y, .09)])],
};
const eyes = (dx, y, s = .045) => [[K, both(circle(.5 - dx, y, s))]];
const blush = (dx, y) => [[P, both(ellipse(.5 - dx, y, .06, .035))]];

// ---------- who's in front ----------
// (random) => { layers, back: [names of backgrounds that suit] }
const ANIMALS = {
  Fox: () => ({ back: ['wood', 'day', 'snow', 'night'], layers: [
    [R, both(poly(.14, .06, .44, .32, .16, .5))], [K, both(poly(.19, .15, .32, .3, .2, .36))],
    [R, poly(.1, .42, .3, .24, .7, .24, .9, .42, .72, .72, .5, .92, .28, .72)],
    [BG, both(poly(.12, .46, .36, .52, .5, .74, .5, .9, .28, .7))], ...eyes(.18, .43, .052), [K, ellipse(.5, .86, .07, .055)] ] }),
  Owl: (r) => { const b = r.pick([N, L]); return { back: ['night', 'plain', 'day'].slice(0, b === L ? 2 : 3), layers: [
    [b, both(poly(.16, .04, .46, .22, .2, .36))], [b, ellipse(.5, .54, .36, .42)], [BG, ellipse(.5, .72, .2, .2)],
    [b, (x, y) => Math.hypot(x - .5, y - .74) < .2 && Math.floor(y * 14) % 2 === 0 && Math.floor(x * 14) % 2 === 0],
    [BG, both(circle(.33, .38, .15))], [K, both(circle(.35, .38, .075))], [M, poly(.42, .46, .58, .46, .5, .62)], [M, both(rect(.34, .93, .44, .98))] ] }; },
  Frog: () => ({ back: ['pond', 'rose', 'day'], layers: [
    [G, both(circle(.27, .26, .16))], [G, ellipse(.5, .56, .42, .32)], [BG, both(circle(.27, .25, .1))], [K, both(circle(.28, .25, .055))],
    [K, and(ellipse(.5, .54, .3, .16), and(under(.56), not(ellipse(.5, .5, .3, .15))))], ...blush(.29, .58) ] }),
  Bear: (r) => { const b = r.pick([N, N, BG]); return { back: b === BG ? ['snow', 'night'] : ['day', 'wood', 'snow', 'gold'], layers: [
    [b, both(circle(.22, .22, .14))], [P, both(circle(.22, .22, .07))], [b, ellipse(.5, .52, .4, .37)],
    [b === BG ? L : BG, ellipse(.5, .66, .19, .15)], ...eyes(.18, .46), [K, ellipse(.5, .59, .075, .045)], [K, rect(.485, .6, .515, .72)], [K, rect(.42, .72, .58, .75)] ] }; },
  Rabbit: (r) => { const b = r.pick([BG, L, N]); return { back: b === L ? ['rose', 'night'] : ['day', 'rose', 'night'], layers: [
    [b, both(ellipse(.33, .24, .1, .24))], [P, both(ellipse(.33, .25, .045, .16))], [b, ellipse(.5, .64, .34, .3)], ...eyes(.15, .6), ...blush(.23, .72),
    [R, poly(.44, .67, .56, .67, .5, .74)], [K, rect(.485, .74, .515, .81)], [K, rect(.42, .81, .58, .84)] ] }; },
  Hedgehog: () => ({ back: ['day', 'wood', 'plain'], layers: [
    [N, (x, y) => { const a = Math.atan2(y - .56, x - .44); return y < .84 && Math.hypot(x - .44, (y - .56) * 1.15) < .35 + .06 * (Math.floor(a * 5) % 2 === 0 ? 1 : -.3); }],
    [K, (x, y) => Math.hypot(x - .42, y - .54) < .27 && (Math.floor(x * 12) + Math.floor(y * 12)) % 4 === 0],
    [M, poly(.56, .42, .74, .48, .96, .68, .9, .76, .74, .84, .56, .84)], [K, circle(.71, .59, .04)], [K, circle(.94, .69, .045)], [P, ellipse(.68, .72, .05, .035)], [M, rect(.24, .82, .36, .9)], [M, rect(.6, .82, .72, .9)] ] }),
  Snail: (r) => { const c = r.pick([[R, M], [L, P], [T, M]]); return { back: ['plain', 'day', 'rose'].slice(0, c[0] === L ? 1 : 2), layers: [
    [N, rect(.08, .76, .86, .88)], [N, ellipse(.82, .66, .1, .2)], [N, rect(.75, .3, .79, .55)], [N, rect(.87, .3, .91, .55)], [K, circle(.77, .29, .045)], [K, circle(.89, .29, .045)],
    [c[0], circle(.42, .5, .3)], [c[1], ring(.42, .5, .15, .22)], [c[1], circle(.42, .5, .07)], [K, circle(.85, .62, .03)] ] }; },
  Bee: () => ({ back: ['plain', 'rose', 'day'], layers: [
    [S, ellipse(.36, .28, .13, .2)], [S, ellipse(.58, .26, .13, .2)], [M, ellipse(.48, .6, .36, .26)],
    [K, and(ellipse(.48, .6, .36, .26), (x) => (x > .24 && x < .33) || (x > .43 && x < .53))], [K, poly(.02, .6, .14, .53, .14, .67)],
    [K, circle(.72, .54, .045)], [K, rect(.74, .24, .78, .4)], [K, circle(.79, .23, .045)], [P, ellipse(.68, .68, .055, .035)] ] }),
  Butterfly: (r) => { const [a, b] = r.shuffle([R, L, T, P, S]); return { back: ['plain', 'gold'], layers: [
    [a, both(ellipse(.25, .3, .22, .24))], [b, both(ellipse(.29, .7, .17, .2))], [M, both(circle(.24, .29, .1))], [BG, both(circle(.29, .71, .07))],
    [K, ellipse(.5, .52, .06, .32)], [K, both(tilt(rect(.4, .04, .435, .24), -.4, .42, .15))] ] }; },
  Ladybird: () => ({ back: ['plain', 'day'], layers: [
    [K, both(rect(.04, .42, .2, .47))], [K, both(rect(.04, .66, .2, .71))], [K, circle(.5, .24, .19)], [BG, both(circle(.42, .19, .045))], [R, ellipse(.5, .58, .38, .36)],
    [K, rect(.48, .26, .52, .94)], [K, both(circle(.33, .5, .06))], [K, both(circle(.36, .74, .055))] ] }),
  Squirrel: () => ({ back: ['wood', 'day', 'plain'], layers: [
    [R, (x, y) => ellipse(.2, .5, .17, .4)(x, y) || circle(.29, .2, .15)(x, y)], [M, ellipse(.19, .46, .07, .22)], [R, rect(.18, .74, .5, .9)],
    [R, ellipse(.6, .72, .2, .22)], [BG, ellipse(.67, .74, .1, .15)], [R, poly(.46, .1, .6, .2, .5, .36)], [R, poly(.8, .1, .84, .3, .68, .22)], [R, ellipse(.67, .38, .22, .18)],
    [K, circle(.6, .36, .042)], [K, circle(.77, .36, .042)], [K, circle(.69, .44, .03)], [N, ellipse(.69, .64, .1, .08)] ] }),
  Mouse: (r) => { const b = r.pick([L, BG]); return { back: b === L ? ['gold', 'plain', 'night'] : ['rose', 'day', 'night'], layers: [
    [b, both(circle(.22, .28, .2))], [P, both(circle(.22, .28, .12))], [b, ellipse(.5, .6, .32, .28)], ...eyes(.14, .55), [R, circle(.5, .7, .05)], [K, both(rect(.1, .68, .3, .7))], [K, rect(.44, .78, .56, .81)] ] }; },
  'Sleeping cat': (r) => { const b = r.pick([M, K, L]); return { back: b === K ? ['rose', 'gold'] : ['night', 'rose', 'plain'].slice(b === M ? 0 : 1), layers: [
    [b, ellipse(.52, .64, .42, .26)], [b, circle(.3, .52, .22)], [b, poly(.1, .22, .28, .32, .12, .5)], [b, poly(.5, .22, .32, .32, .48, .5)],
    [b === K ? M : K, rect(.17, .52, .26, .555)], [b === K ? M : K, rect(.34, .52, .43, .555)], [P, circle(.3, .61, .035)],
    [b === M ? R : BG, and(ellipse(.52, .64, .42, .26), (x) => (x > .6 && x < .67) || (x > .76 && x < .83))], [BG, ellipse(.42, .84, .2, .055)] ] }; },
  Duckling: () => ({ back: ['pond', 'plain', 'day'], layers: [
    [M, ellipse(.42, .68, .36, .22)], [M, poly(.02, .44, .22, .56, .12, .74)], [M, circle(.64, .36, .2)], [R, poly(.8, .32, .98, .38, .8, .46)], [K, circle(.68, .32, .045)],
    [R, ellipse(.38, .66, .17, .09)], [P, circle(.6, .44, .035)] ] }),
  Penguin: (r) => ({ back: ['snow', 'plain', 'rose'], layers: [
    [K, ellipse(.5, .52, .32, .43)], [K, both(tilt(ellipse(.18, .56, .07, .22), .3, .18, .56))], [BG, ellipse(.5, .62, .22, .3)], [BG, both(circle(.4, .36, .12))],
    ...eyes(.09, .35, .04), [M, poly(.42, .42, .58, .42, .5, .53)], [M, both(ellipse(.38, .94, .1, .045))], ...(r() < .6 ? [[R, rect(.24, .55, .76, .63)], [R, rect(.58, .6, .68, .8)]] : []) ] }),
  Turtle: (r) => { const c = r.pick([[N, M], [T, S], [R, M]]); return { back: ['plain', 'gold', 'rose'].filter(b => !(b === 'gold' && c[1] === M)), layers: [
    [G, ellipse(.85, .52, .13, .12)], [G, rect(.18, .72, .32, .88)], [G, rect(.56, .72, .7, .88)], [G, poly(.02, .74, .16, .62, .16, .76)],
    [c[0], and(ellipse(.44, .72, .36, .46), top(.74))], ...[[.44, .42], [.26, .58], [.62, .58], [.44, .62]].map(([x, y]) => [c[1], circle(x, y, .065)]), [K, circle(.89, .49, .035)] ] }; },
  Whale: () => ({ back: ['plain', 'rose', 'gold'], layers: [
    [S, ellipse(.42, .62, .38, .26)], [S, poly(.7, .62, .86, .36, .74, .24, .9, .28, .98, .2, .97, .42, .84, .74)], [BG, and(ellipse(.42, .62, .38, .26), under(.74))],
    [K, circle(.2, .58, .045)], [T, rect(.36, .16, .41, .36)], [T, ellipse(.29, .16, .09, .05)], [T, ellipse(.48, .16, .09, .05)], [P, ellipse(.26, .68, .05, .03)] ] }),
  Deer: () => ({ back: ['day', 'snow', 'rose'], layers: [
    [M, both(tilt(rect(.27, .02, .32, .34), -.25, .3, .2))], [M, both(rect(.13, .14, .3, .185))], [M, both(rect(.12, .04, .17, .18))],
    [N, both(ellipse(.17, .43, .13, .07))], [N, poly(.28, .32, .72, .32, .76, .56, .62, .9, .38, .9, .24, .56)], [BG, ellipse(.5, .8, .13, .12)], ...eyes(.15, .54), [K, ellipse(.5, .77, .07, .05)],
    [BG, circle(.5, .4, .03)], [BG, both(circle(.4, .44, .025))] ] }),
  Badger: () => ({ back: ['wood', 'day', 'gold'], layers: [
    [K, both(circle(.2, .26, .1))], [BG, both(circle(.2, .26, .045))], [BG, poly(.2, .26, .5, .12, .8, .26, .86, .5, .62, .88, .38, .88, .14, .5)],
    [K, both(poly(.24, .2, .4, .16, .43, .5, .38, .72, .18, .54))], [M, both(circle(.33, .46, .04))], [K, ellipse(.5, .84, .1, .07)], [P, both(ellipse(.3, .7, .05, .03))] ] }),
  Pig: () => ({ back: ['day', 'gold', 'plain'], layers: [
    [P, both(poly(.12, .1, .4, .24, .16, .44))], [P, ellipse(.5, .54, .4, .36)], [R, ellipse(.5, .62, .17, .12)], [K, both(ellipse(.44, .62, .035, .055))], ...eyes(.2, .44), [K, rect(.4, .8, .6, .83)] ] }),
  Panda: () => ({ back: ['rose', 'day', 'plain'], layers: [
    [K, both(circle(.2, .2, .14))], [BG, ellipse(.5, .54, .4, .37)], [K, both(tilt(ellipse(.32, .48, .09, .13), .5, .32, .48))], [BG, both(circle(.345, .46, .035))],
    [K, ellipse(.5, .64, .07, .045)], [K, rect(.42, .74, .58, .77)], ...[[G, tilt(rect(.62, .8, .98, .86), -.5, .8, .83)]], ...blush(.28, .66) ] }),
  Robin: (r) => ({ back: r() < .5 ? ['snow'] : ['day', 'plain'], layers: [
    [N, ellipse(.46, .54, .32, .3)], [N, poly(.02, .5, .3, .5, .2, .72)], [N, circle(.62, .34, .2)], [R, ellipse(.64, .56, .19, .22)], [BG, ellipse(.52, .77, .15, .08)],
    [M, poly(.8, .3, .97, .36, .8, .42)], [K, circle(.67, .31, .042)], [K, rect(.42, .82, .455, .95)], [K, rect(.56, .82, .595, .95)] ] }),
  Koala: () => ({ back: ['day', 'gold', 'rose'].slice(1), layers: [
    [L, both(circle(.18, .34, .18))], [BG, both(circle(.18, .34, .09))], [L, ellipse(.5, .52, .33, .36)], ...eyes(.16, .46), [K, ellipse(.5, .58, .075, .12)], ...blush(.21, .64), [K, rect(.44, .76, .56, .79)] ] }),
  Bat: () => ({ back: ['gold', 'rose', 'plain'], layers: [
    [K, both((x, y) => x < .42 && y > .3 + Math.abs(x - .18) * .35 && y < .66 - .09 * Math.abs(Math.sin(x * 22)))],
    [L, both(poly(.32, .1, .46, .32, .32, .42))], [L, ellipse(.5, .52, .2, .27)], [BG, both(circle(.42, .45, .065))], [K, both(circle(.43, .46, .035))], [BG, both(poly(.42, .6, .48, .6, .45, .7))], [P, ellipse(.5, .56, .04, .025)] ] }),
};

const WOODS = {
  Acorn: () => ({ back: ['wood', 'plain', 'rose'], layers: [
    [K, rect(.47, .04, .54, .2)], [M, and(ellipse(.5, .46, .3, .46), under(.4))], [R, and(ellipse(.6, .5, .08, .26), under(.46))], [N, ellipse(.5, .32, .38, .18)],
    [K, (x, y) => ellipse(.5, .32, .36, .16)(x, y) && (Math.floor(x * 13) + Math.floor(y * 13)) % 3 === 0] ] }),
  'Toadstool house': (r) => ({ back: ['day', 'night', 'wood'], layers: [
    [BG, rect(.28, .48, .72, .94)], [r.pick([R, P]), and(ellipse(.5, .5, .46, .42), top(.53))], [M, circle(.32, .32, .07)], [M, circle(.56, .2, .06)], [M, circle(.74, .38, .065)],
    [N, and(ellipse(.5, .78, .1, .16), rect(0, 0, 1, .94))], [M, both(rect(.31, .62, .38, .71))] ] }),
  'Old oak': (r) => ({ back: ['day', 'rose', 'gold'], layers: [
    [N, poly(.4, .5, .6, .5, .62, .84, .74, .94, .26, .94, .38, .84)], [G, circle(.5, .3, .26)], [G, both(circle(.24, .44, .18))], [G, rect(.24, .4, .76, .6)],
    [K, ellipse(.5, .74, .055, .08)], ...Array.from({ length: 6 }, (_, k) => [r.pick([R, M]), circle(.2 + k * .12, .3 + .16 * Math.abs(Math.sin(k * 2.3)), .035)]) ] }),
  Campfire: () => ({ back: ['night'], layers: [
    [R, poly(.5, .06, .66, .34, .76, .26, .78, .6, .66, .78, .34, .78, .22, .6, .24, .32, .38, .42)], [M, poly(.5, .34, .62, .56, .6, .76, .4, .76, .36, .56)], [BG, ellipse(.5, .7, .06, .08)],
    [N, tilt(rect(.16, .78, .84, .87), .18, .5, .82)], [N, tilt(rect(.16, .78, .84, .87), -.18, .5, .82)] ] }),
  Lantern: () => ({ back: ['night', 'wood'], layers: [
    [K, ring(.5, .18, .1, .14)], [R, poly(.3, .26, .7, .26, .78, .36, .22, .36)], [M, rect(.27, .36, .73, .82)], [BG, ellipse(.5, .62, .1, .15)], [R, ellipse(.5, .66, .045, .08)], [R, rect(.22, .82, .78, .92)], [K, both(rect(.36, .36, .39, .82))] ] }),
};

// Each dragon colour: body, belly and wings, spikes
export const DRAGONS = [
  { name: 'Moss dragon', c: [G, M, R] }, { name: 'Rose dragon', c: [P, BG, L] }, { name: 'Ember dragon', c: [R, M, K] },
  { name: 'Lilac dragon', c: [L, BG, T] }, { name: 'Tide dragon', c: [T, M, P] }, { name: 'Honey dragon', c: [M, BG, R] },
];
const face = ([a, b, c]) => [
  [c, both(poly(.24, .02, .4, .24, .24, .3))], [c, both(poly(.02, .34, .22, .4, .12, .62))], [a, ellipse(.5, .46, .36, .3)], [a, ellipse(.5, .68, .28, .22)], [b, ellipse(.5, .72, .2, .14)],
  [BG === b ? c : BG, both(circle(.33, .42, .085))], [K, both(circle(.345, .42, .055))], [K, both(circle(.44, .67, .028))], [K, rect(.4, .78, .6, .81)], [c, poly(.42, .18, .5, .04, .58, .18)] ];
// curled up small, looking out at you, wings half open
const sitting = ([a, b, c]) => [
  [c, both(poly(.32, .66, .02, .34, .04, .56, .1, .56, .1, .74, .18, .72, .3, .84))], [a, ellipse(.5, .78, .25, .2)], [b, ellipse(.5, .82, .15, .15)], [a, both(ellipse(.32, .94, .1, .05))],
  [c, both(poly(.3, .02, .42, .16, .26, .22))], [a, ellipse(.5, .34, .3, .24)], [a, ellipse(.5, .46, .25, .15)], [b, ellipse(.5, .5, .17, .09)],
  [b === BG ? c : BG, both(circle(.36, .32, .075))], [K, both(circle(.37, .32, .05))], [K, both(circle(.45, .47, .026))] ];
// wings right out, seen from below
const flying = ([a, b, c]) => [
  [c, both((x, y) => x < .46 && y > .16 + Math.abs(x - .2) * .5 && y < .66 - .1 * Math.abs(Math.sin(x * 17)) && x > .02)],
  [a, poly(.44, .7, .56, .7, .6, .86, .74, .96, .52, .95)], [a, ellipse(.5, .58, .15, .24)], [b, ellipse(.5, .62, .085, .17)],
  [c, both(poly(.36, .02, .45, .12, .35, .18))], [a, ellipse(.5, .24, .2, .16)], [b, ellipse(.5, .33, .11, .06)], [K, both(circle(.41, .23, .042))] ];

// ---------- the running order ----------
const FRONT = { ...ANIMALS, ...WOODS, 'Baby dragon': null, 'Sitting dragon': null, 'Flying dragon': null };
const NAMES = Object.keys(FRONT);
export const ANIMAL_NAMES = Object.keys(ANIMALS);

export function draw(name, r) {
  if (name.endsWith('ragon')) {
    const d = r.pick(DRAGONS), body = d.c[0];
    const back = { [M]: ['night', 'plain'], [L]: ['night', 'gold'], [T]: ['gold', 'rose'], [P]: ['night', 'gold'], [G]: ['rose', 'night'], [R]: ['plain', 'snow'] }[body];
    return { name: d.name, outline: true, layers: (name === 'Baby dragon' ? face : name === 'Sitting dragon' ? sitting : flying)(d.c), bg: BACK[r.pick(back)](r) };
  }
  const a = FRONT[name](r);
  return { name, outline: true, layers: a.layers, bg: BACK[r.pick(a.back)](r) };
}

// Every tenth level is a dragon's egg: two prints, one under the other. The
// shell is the picture you start on; `under` is what's beneath it.
export function eggScene(k, r = rng(k * 7717 + 3)) {
  const d = DRAGONS[k % DRAGONS.length], [a, , c] = d.c;
  const shell = ellipse(.5, .5, .4, .46);
  const spots = [[.36, .3, .07], [.62, .24, .055], [.55, .46, .08], [.3, .56, .06], [.7, .6, .07], [.44, .72, .06], [.6, .82, .05]];
  const nest = [[k % 2 ? L : S, rect(0, 0, 1, 1)], [N, (x, y) => y > .8 - .5 * Math.max(0, Math.abs(x - .5) - .3)], [M, (x, y) => y > .82 && (Math.floor(x * 11 + y * 9)) % 3 === 0]];
  const fit = (s) => (x, y) => s((x - .5) / .74 + .5, (y - .5) / .8 + .5);
  return {
    name: d.name, egg: true, outline: true, bg: nest,
    layers: [[a === M ? P : BG, shell], ...spots.map(([x, y, s]) => [a, circle(x + r.range(-.02, .02), y, s)]), [c === K ? M : c, and(shell, (x, y) => Math.abs(y - .62 - .04 * Math.sin(x * 26)) < .018)]],
    under: { outline: true, layers: face(d.c).map(([ink, sh]) => [ink, and(shell, fit(sh))]), bg: [...nest, [a === M ? T : M, shell]] },
  };
}

// The picture for the `rel`th newer level (counting from 0). `salt` keeps the
// difficulties out of step with each other. The drawn ones go round in
// shuffled blocks, with an old favourite now and then.
const shuffled = (salt, block) => rng(block * 6151 + salt * 389 + 11).shuffle(NAMES);
function inOrder(salt, i) {
  const n = NAMES.length, block = Math.floor(i / n), list = shuffled(salt, block);
  // never the same one twice running where two blocks meet
  if (block && shuffled(salt, block - 1)[n - 1] === list[0]) [list[0], list[1]] = [list[1], list[0]];
  return list[i % n];
}
export function newScene(rel, salt = 0) {
  const page = Math.floor(rel / 10), at = rel % 10, r = rng((rel + 1) * 2654435761 + salt * 7919);
  if (at === 9) return eggScene(page + salt * 2);
  if (at === 5) return page % 2 ? PICTURES[(page + salt * 5) % PICTURES.length] : generated(page + salt * 3, r);
  return draw(inOrder(salt, page * 8 + at - (at > 5 ? 1 : 0)), r);
}

// One picture per page of ten levels, for Ink Jars.
export const pagePrint = (page, salt = 0) => draw(inOrder(salt + 7, page), rng(page * 104729 + salt * 31 + 1));
