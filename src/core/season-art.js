// Drawings for the quests (src/quests-screen.js): a clearing for each season
// and the animals that earn a place in it. Pure strings in the theme's own
// inks, built with the same pens as the forest (forest-art.js).
import { animalParts, eye, cheeks, smile } from './cardbacks.js';
import { pens, mix } from './forest-art.js';

const { I, P, LINE, fill, flat, line, body, head, dragon, trees } = pens;
// between an ink and the pale fill, so it holds up in dark themes too
const pale = (c, n) => `color-mix(in srgb, ${c} ${n}%, ${P})`;
const snow = P, grey = pale(I, 38), fawn = pale('var(--brown)', 38);
const scarf = (ink) => `<path d="M15 50Q30 58 45 50L45 57Q30 65 15 57z" ${fill(ink, 'stroke-width:2')}/><path d="M36 58l9 1 0 14-8-1z" ${fill(ink, 'stroke-width:2')}/><path d="M37 68l8 1" ${line(P, 1.8)}/>`;
const feet = (ink) => `<ellipse cx="21" cy="85" rx="6.5" ry="4" ${fill(ink, 'stroke-width:2')}/><ellipse cx="39" cy="85" rx="6.5" ry="4" ${fill(ink, 'stroke-width:2')}/>`;
const sat = (ink, belly = P) => `<path d="M18 48Q9 86 21 86H39Q51 86 42 48z" ${fill(ink)}/><ellipse cx="30" cy="70" rx="8.5" ry="11" ${flat(belly)}/>`;
const nose = (y, ink = I) => `<ellipse cx="30" cy="${y}" rx="3" ry="2.2" ${flat(ink)}/>`;
const leaf = (x, y, a, ink) => `<path d="M0 0Q-6-7 0-14 6-7 0 0z" transform="translate(${x} ${y}) rotate(${a})" ${fill(ink, 'stroke-width:1.6')}/>`;
const bloom = (x, y, ink, r = 1) => `<g transform="translate(${x} ${y}) scale(${r})">${[0, 72, 144, 216, 288].map(a => `<ellipse cy="-4" rx="3" ry="4" transform="rotate(${a})" ${fill(ink, 'stroke-width:1.4')}/>`).join('')}<circle r="2.2" ${flat('var(--mustard)')}/></g>`;

// A small dragon in the season's own inks, with something of the season on it.
const recolour = (svg, skin, trim) => svg.replace(/var\(--(teal|mustard)\)/g, (_, c) => (c === 'teal' ? skin : trim));
const wyrm = (skin, trim, extra) => recolour(dragon(3), skin, trim) + extra;

// Each stands on 0,0 and is about 60 wide; `w` is half the width of its shadow.
// The ones made from a head and a body are drawn in a box with its feet at 30,87.
const boxed = (svg) => `<g transform="translate(-30 -87)">${svg}</g>`;
const ART = {
  penguin: { w: 20, draw: () => boxed(`<path d="M13 54Q3 66 8 76 15 72 18 62zM47 54Q57 66 52 76 45 72 42 62z" ${fill(I)}/><path d="M16 48Q9 86 24 86H36Q51 86 44 48z" ${fill(I)}/><ellipse cx="30" cy="69" rx="12" ry="15" ${flat(P)}/><path d="M13 87q0-6 7-6t7 6zM33 87q0-6 7-6t7 6z" ${fill('var(--mustard)', 'stroke-width:2')}/>${head('penguin')}`) },
  seal: { w: 36, draw: () => `<g transform="translate(-14 0)"><path d="M-14-42Q-30-2-16 0H26Q42 0 48-12 56-14 62-26 52-28 46-20 42-28 32-30 32-20 38-14 26-20 14-36z" ${fill(pale('var(--sky)', 26))}/><path d="M-14-3Q4-14 6-26" ${line(I, 1.8)} opacity=".45"/><path d="M8-9Q22-8 25 1 12 5 3-2z" ${fill(pale('var(--sky)', 26))}/><ellipse cx="-3" cy="-42" rx="21" ry="19" ${fill(pale('var(--sky)', 26))}/><g transform="translate(-33 -79)">${eye(21.5, 35, 3.6)}${eye(38.5, 35, 3.6)}${cheeks(42.5, 14)}<ellipse cx="26.5" cy="44" rx="5" ry="4" ${flat(P)}/><ellipse cx="33.5" cy="44" rx="5" ry="4" ${flat(P)}/>${nose(40.5)}${smile(43.5, 2.8)}<path d="M20 44l-8-1M20 47l-7 2M40 44l8-1M40 47l7 2" ${line(I, 1.3)}/></g></g>` },
  polarbear: { w: 24, draw: () => { const a = animalParts('bear'); return boxed(`<circle cx="47" cy="77" r="4.5" ${fill(snow)}/>${sat(snow, pale('var(--sky)', 16))}${feet(snow)}${scarf('var(--tomato)')}<g style="fill:${snow};${LINE}">${a.sil}</g>${a.art()}`); } },
  frostdragon: { w: 36, draw: () => wyrm(pale('var(--sky)', 48), P, `<path d="M0-92v-20M-9-107l18 10M9-107l-18 10" ${line(I, 5)}/><path d="M0-92v-20M-9-107l18 10M9-107l-18 10" ${line(pale('var(--sky)', 30), 2.2)}/>`) },
  duckling: { w: 19, draw: () => boxed(`<path d="M20 78v8M38 78v8M12 87h13M32 87h13" ${line('var(--tomato)', 3.4)}/><path d="M12 62Q10 82 30 82T50 60Q54 58 55 52 46 54 42 50H18Q12 54 12 62z" ${fill('var(--mustard)')}/><path d="M20 63Q19 77 33 76 43 74 46 65 38 67 33 62 26 57 20 63z" ${fill('var(--mustard)')}/><path d="M28 20q-3-9-9-10M31 20q0-8 5-11" ${line(I)}/><circle cx="30" cy="37" r="18" ${fill('var(--mustard)')}/>${eye(22.5, 34, 3)}${eye(37.5, 34, 3)}${cheeks(41, 13)}<path d="M20 41.5Q30 35 40 41.5 30 51 20 41.5z" ${fill('var(--tomato)', 'stroke-width:2')}/><path d="M21 42q9 3 18 0" ${line(I, 1.6)}/>`) },
  lamb: { w: 23, draw: () => boxed(`<path d="M20 74v11M40 74v11" ${line(I, 8)}/><path d="M20 76v9M40 76v9" ${line(grey, 3.6)}/><path d="M13 58q-7 4-3 11-1 8 8 8 5 6 12 1 7 5 12-1 9 0 8-8 4-7-3-11-3-8-17-8t-17 8z" ${fill(P)}/><ellipse cx="11" cy="35" rx="8" ry="4.6" transform="rotate(24 11 35)" ${fill(fawn)}/><ellipse cx="49" cy="35" rx="8" ry="4.6" transform="rotate(-24 49 35)" ${fill(fawn)}/><path d="M30 24q13 0 13 15 0 15-13 15T17 39q0-15 13-15z" ${fill(fawn)}/><path d="M17 33q-7-2-4-9-1-7 6-8 3-6 10-4 7-4 11 2 8 0 7 8 4 8-4 11-3-4-7-2-5 4-9 0-6 5-10 2z" ${fill(P)}/>${eye(24, 39)}${eye(36, 39)}${cheeks(44.5, 9.5)}<path d="M28 44h4l-2 2.2z" ${flat(I)}/>${smile(47, 2.4)}`) },
  lovebirds: { w: 30, draw: () => boxed(`<path d="M-4 72Q28 67 64 73V86Q28 81-4 86z" ${fill('var(--brown)')}/><path d="M4 78l14-1M34 77l12 1" ${line(I, 1.6)}/><path d="M52 74q6-8 13-7-2 8-13 7z" ${fill('var(--moss)', 'stroke-width:2')}/><g transform="translate(0 21)"><path d="M11 44l-4 12 9-6z" ${fill('var(--moss)', 'stroke-width:2')}/><path d="M49 44l4 12-9-6z" ${fill('var(--lilac)', 'stroke-width:2')}/>${head('lovebirds')}<path d="M16 48v4M21 49v3M39 49v3M44 48v4" ${line('var(--mustard)', 3)}/></g>`) },
  blossomdragon: { w: 36, draw: () => wyrm(pale('var(--rose)', 72), pale('var(--moss)', 75), bloom(-16, -80, P) + bloom(-1, -85, 'var(--tomato)', 1.15) + bloom(14, -80, P)) },
  tortoise: { w: 33, draw: () => `<ellipse cx="-23" cy="-3" rx="9" ry="5" ${fill(pale('var(--moss)', 55))}/><ellipse cx="23" cy="-3" rx="9" ry="5" ${fill(pale('var(--moss)', 55))}/><path d="M-37-12Q-37-60 0-60T37-12Q37-4 0-4T-37-12z" ${fill('var(--moss)')}/><path d="M-37-12Q0-22 37-12" ${line(I)}/><path d="M-13-55-9-38-27-31-34-32M13-55 9-38 27-31 34-32M-9-38H9" ${line(I, 2)}/><g transform="translate(-30 -59)"><path d="M30 25q17 0 17 16T30 58 13 41q0-16 17-16z" ${fill(pale('var(--moss)', 55))}/>${eye(23, 39, 3)}${eye(37, 39, 3)}${cheeks(46, 11)}<path d="M24 47q6 6 12 0" ${line(I, 2)}/><path d="M28.4 42v.5M31.6 42v.5" ${line(I, 1.6)}/></g>` },
  otter: { w: 25, draw: () => boxed(`<path d="M38 84Q66 88 70 70 60 72 54 68 48 74 38 70z" ${fill('var(--brown)')}/>${sat('var(--brown)', pale('var(--brown)', 18))}${feet('var(--brown)')}<path d="M18 62q4 8 9 7M42 62q-4 8-9 7" ${line(I, 7)}/><path d="M18 62q4 8 9 7M42 62q-4 8-9 7" ${line('var(--brown)', 3)}/><path d="M23 70q-3-9 7-9t7 9q-7 5-14 0z" ${fill('var(--rose)', 'stroke-width:2')}/><path d="M30 62v8M26.5 63l1.5 7M33.5 63l-1.5 7" ${line(I, 1.3)}/><circle cx="13" cy="23" r="5" ${fill('var(--brown)')}/><circle cx="47" cy="23" r="5" ${fill('var(--brown)')}/><path d="M30 15q19 0 19 19 0 19-19 19T11 34q0-19 19-19z" ${fill('var(--brown)')}/><path d="M30 36q15-3 15 6-3 10-15 10T15 42q0-9 15-6z" ${flat(pale('var(--brown)', 18))}/>${eye(22, 32, 2.8)}${eye(38, 32, 2.8)}<ellipse cx="30" cy="39" rx="4" ry="2.8" ${flat(I)}/>${smile(43, 3)}<path d="M17 42l-9-1M17 45l-8 2M43 42l9-1M43 45l8 2" ${line(I, 1.3)}/>`) },
  octopus: { w: 30, draw: () => `<ellipse cy="-3" rx="40" ry="9" ${fill(mix('var(--sky)', 60), 'stroke-width:2')}/><g transform="translate(-30 -52)">${head('octopus')}</g><path d="M-30-3q8-4 14 0t14 0 14 0 16-1" style="fill:none;stroke:${P};stroke-width:2.6;stroke-linecap:round"/>` },
  sundragon: { w: 36, draw: () => wyrm('var(--mustard)', 'var(--tomato)', `<g transform="translate(0 -96)"><path d="M0-15 3-9 10-11 8-4 14 0 8 4H-8L-14 0-8-4-10-11-3-9z" ${fill('var(--tomato)', 'stroke-width:2')}/><circle cy="-1" r="5" ${fill('var(--mustard)', 'stroke-width:2')}/></g>`) },
  mouse: { w: 20, draw: () => boxed(`<path d="M40 82Q60 88 60 72 59 64 66 63" ${line(I, 5)}/><path d="M40 82Q60 88 60 72 59 64 66 63" ${line('var(--rose)', 2)}/>${sat(grey)}${feet(P)}<path d="M22 64Q30 58 38 64 38 78 30 79T22 64z" ${fill('var(--brown)', 'stroke-width:2')}/><path d="M20 65Q20 57 30 57T40 65Q30 69 20 65z" ${fill('var(--mustard)', 'stroke-width:2')}/><path d="M30 57v-3" ${line(I, 2)}/><circle cx="20" cy="68" r="3.2" ${fill(P, 'stroke-width:1.8')}/><circle cx="40" cy="68" r="3.2" ${fill(P, 'stroke-width:1.8')}/><circle cx="12" cy="19" r="11" ${fill(grey)}/><circle cx="48" cy="19" r="11" ${fill(grey)}/><circle cx="12" cy="19" r="6" ${flat('var(--rose)')}/><circle cx="48" cy="19" r="6" ${flat('var(--rose)')}/><path d="M30 18q17 0 17 17 0 12-17 18-17-6-17-18 0-17 17-17z" ${fill(grey)}/>${eye(23, 35, 2.8)}${eye(37, 35, 2.8)}${cheeks(42, 11)}${nose(45.5, 'var(--tomato)')}<path d="M22 46l-9 1M38 46l9 1" ${line(I, 1.3)}/>`) },
  bat: { w: 15, air: 34, draw: () => `<g transform="translate(-39 -76) scale(1.3)">${head('bat')}</g>` },
  badger: { w: 24, draw: () => boxed(`<path d="M38 72Q47 66 58 69 54 73 57 78 50 85 38 83z" ${fill(grey)}/>${sat(grey, I)}${feet(I)}<path d="M12 27Q7 12 17 13t8 10zM48 27Q53 12 43 13t-8 10z" ${fill(I)}/><path d="M14 18q-1-2 2-2t4 4zM46 18q1-2-2-2t-4 4z" ${flat(P)}/><path d="M30 14q19 0 20 18-1 12-12 16-2 6-8 6t-8-6Q11 44 10 32 11 14 30 14z" ${fill(P)}/><path d="M23.5 15.500Q14 20 14 34q1 8 8 12 6-6 5-15 0-9-3.5-15.500zM36.5 15.500Q46 20 46 34q-1 8-8 12-6-6-5-15 0-9 3.5-15.500z" ${flat(I)}/><circle cx="21" cy="33" r="4.4" ${flat(P)}/><circle cx="39" cy="33" r="4.4" ${flat(P)}/>${eye(21.4, 33.3, 2.8)}${eye(38.6, 33.3, 2.8)}<ellipse cx="30" cy="45.5" rx="3.8" ry="2.8" ${flat(I)}/>${smile(49, 2.4)}`) },
  leafdragon: { w: 36, draw: () => wyrm('var(--tomato)', 'var(--mustard)', leaf(-9, -83, -42, 'var(--mustard)') + leaf(9, -83, 42, 'var(--mustard)') + leaf(0, -84, 0, 'var(--brown)')) },
};
const isDragon = (id) => id.endsWith('dragon');
const BOX = { seal: '-52 -68 104 76', tortoise: '-42 -66 84 74', octopus: '-44 -58 88 68', bat: '-42 -76 84 76', lovebirds: '-38 -72 76 76' };
export const seasonPortrait = (id) => `<svg viewBox="${isDragon(id) ? '-60 -118 142 128' : BOX[id] || '-40 -92 84 98'}" aria-hidden="true">${ART[id].draw()}</svg>`;

// ---- the clearings ---------------------------------------------------------------
export const CW = 400, CH = 262;
// where each season's four stand: [x, y of the feet, size]
const HOMES = {
  winter: [[66, 226, .82], [168, 242, .8], [348, 222, .92], [256, 206, .98]],
  spring: [[62, 234, .72], [156, 226, .84], [350, 232, .8], [256, 206, .98]],
  summer: [[70, 236, .8], [160, 212, .84], [342, 236, .86], [252, 200, .98]],
  autumn: [[62, 238, .76], [128, 176, .74], [342, 230, .9], [244, 212, .98]],
};
const tree = (kind, x, y, s, ink, season) => `<g transform="translate(${x} ${y}) scale(${s})">${trees[kind](ink, season)}</g>`;
const tufts = (list, ink = I) => `<path d="${list.map(([x, y]) => `M${x} ${y}l-4-7M${x} ${y}v-9M${x} ${y}l4-7`).join('')}" style="fill:none;stroke:${ink};stroke-width:1.8;stroke-linecap:round;opacity:.35"/>`;
const ground = (hill, grass) => `<path d="M-4 118Q90 62 190 104T404 92V266H-4z" ${flat(hill)}/><path d="M-4 118Q90 62 190 104T404 92V266H-4z" fill="url(#qs-dots)"/><path d="M-4 158Q110 134 214 154T404 146V266H-4z" ${fill(grass)}/>`;
const sun = (x, y, r, ink) => `<circle cx="${x + 4}" cy="${y + 3}" r="${r}" ${flat('var(--tomato)', 'opacity:.55')}/><circle cx="${x}" cy="${y}" r="${r}" ${fill(ink)}/>`;
const LAND = {
  winter: () => {
    const T = 'var(--teal)', white = pale('var(--sky)', 10);
    return ground(mix('var(--sky)', 26), white) + `<circle cx="330" cy="40" r="20" ${fill(P)}/>` +
      [[24, 160, .74], [74, 148, .6], [122, 152, .8], [196, 158, .62], [318, 152, .72], [372, 160, .88]].map(([x, y, s]) => tree(0, x, y, s, T, 'winter')).join('') +
      `<ellipse cx="172" cy="240" rx="74" ry="16" ${fill(pale('var(--sky)', 42))}/><path d="M118 238l26-4M206 246l22-3M140 248l14-2" ${line(P, 2.4)}/>` +
      `<g ${flat(P)}>${[[40, 34], [92, 66], [150, 26], [208, 60], [262, 24], [286, 78], [376, 74], [20, 92], [126, 98], [236, 100], [352, 108]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${2.4 + i % 3 * .7}" style="stroke:${I};stroke-width:1.2"/>`).join('')}</g>`;
  },
  spring: () => ground(mix('var(--moss)', 22), mix('var(--moss)', 46)) + sun(52, 40, 20, 'var(--mustard)') +
    [[34, 160, .8, 'var(--rose)'], [104, 150, .7, P], [176, 158, .84, 'var(--rose)'], [326, 152, .78, P], [374, 162, .9, 'var(--rose)']].map(([x, y, s, k]) => tree(1, x, y, s, k, 'spring')).join('') +
    tufts([[110, 204], [206, 232], [300, 246], [24, 206], [384, 206]]) +
    [[24, 252, 'var(--tomato)'], [108, 250, P], [206, 252, 'var(--lilac)'], [302, 218, P], [118, 190, 'var(--mustard)'], [388, 250, 'var(--tomato)'], [196, 192, 'var(--lilac)'], [318, 188, 'var(--tomato)']].map(([x, y, k]) => `<path d="M${x} ${y}v-12" ${line(I, 2)}/>${bloom(x, y - 14, k, 1.1)}`).join('') +
    `<g ${flat('var(--rose)')}>${[[80, 96], [140, 60], [214, 92], [246, 44], [300, 84], [350, 66], [196, 30]].map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="4" ry="2.4" transform="rotate(${i * 47} ${x} ${y})" style="stroke:${I};stroke-width:1"/>`).join('')}</g>`,
  summer: () => ground(mix('var(--moss)', 30), mix('var(--mustard)', 40)) + sun(338, 44, 25, 'var(--mustard)') +
    [[26, 160, .84, 1, 'var(--moss)'], [84, 150, .7, 2, 'var(--teal)'], [150, 156, .8, 1, 'var(--moss)'], [210, 156, .66, 2, 'var(--moss)'], [320, 152, .72, 1, 'var(--teal)'], [376, 160, .86, 2, 'var(--moss)']].map(([x, y, s, k, ink]) => tree(k, x, y, s, ink, 'summer')).join('') +
    `<path d="M404 192Q330 184 268 212T270 266H404z" ${fill(mix('var(--sky)', 60))}/><path d="M302 214h24M360 206h22M296 248h18M376 252h16" ${line(P, 2.4)}/>` + tufts([[112, 238], [24, 196], [206, 246], [116, 192]]) +
    `<path d="M192 250q-3-10 6-10t6 10q-6 4-12 0z" ${fill('var(--rose)', 'stroke-width:1.8')}/>`,
  autumn: () => ground(mix('var(--mustard)', 30), mix('var(--brown)', 36)) + `<circle cx="66" cy="42" r="20" ${fill('var(--mustard)')}/>` +
    [[24, 160, .84, 1, 'var(--tomato)'], [80, 152, .72, 2, 'var(--mustard)'], [184, 154, .8, 1, 'var(--mustard)'], [308, 152, .76, 2, 'var(--tomato)'], [370, 160, .9, 1, 'var(--tomato)']].map(([x, y, s, k, ink]) => tree(k, x, y, s, ink, 'autumn')).join('') +
    tufts([[110, 238], [204, 246], [386, 206], [24, 200]]) +
    `<g transform="translate(168 244)"><path d="M0-21q-3-7 3-9" ${line(I, 3)}/><ellipse cx="-9" cy="-9" rx="10" ry="11" ${fill('var(--tomato)')}/><ellipse cx="9" cy="-9" rx="10" ry="11" ${fill('var(--tomato)')}/><ellipse cy="-9" rx="8" ry="12" ${fill('var(--tomato)')}/></g>` +
    [[104, 256, 60], [288, 252, 110], [214, 226, -70], [20, 226, 80], [300, 200, 40], [384, 252, -60], [118, 206, 100], [180, 86, 30], [262, 60, -50], [120, 104, 70], [336, 82, 20]].map(([x, y, a], i) => leaf(x, y, a, ['var(--mustard)', 'var(--tomato)', 'var(--brown)'][i % 3])).join(''),
};
const track = (x, y) => `<g transform="translate(${x} ${y})" style="fill:${I};opacity:.3">${[[-9, 0], [7, -7]].map(([a, b]) => `<g transform="translate(${a} ${b}) scale(.9)"><ellipse rx="4.4" ry="3"/><ellipse cx="-4.6" cy="-3.6" rx="1.5" ry="1.9"/><ellipse cx="0" cy="-5.2" rx="1.5" ry="1.9"/><ellipse cx="4.6" cy="-3.6" rx="1.5" ry="1.9"/></g>`).join('')}</g>`;

function resident(a, [x, y, s], fresh) {
  const { w, air = 0, draw } = ART[a.id], r = w * s;
  return `<g class="fst-animal qs-animal" role="button" tabindex="0" data-id="${a.id}" aria-label="${a.name}" transform="translate(${x} ${y})">
    ${a.id === 'octopus' ? '' : `<ellipse cy="2" rx="${r.toFixed(1)}" ry="${(r * .2).toFixed(1)}" ${flat(I, 'opacity:.22')}/>`}<rect x="${-r - 8}" y="${-88 * s - air}" width="${r * 2 + 16}" height="${94 * s + air}" fill="none" pointer-events="all"/>
    <g class="fst-grow${fresh ? ' is-new' : ''}"><g class="fst-hop"><g transform="translate(0 ${-air}) scale(${s})">${draw()}</g></g></g></g>`;
}
// The season's clearing with whoever `here` has moved in, as
// [{ animal, fresh }]. Everyone still to come has left a track in their place.
export function clearing(season, here) {
  const spots = season.animals.map((a, i) => ({ home: HOMES[season.id][i], in_: here.find(x => x.animal.id === a.id) }));
  const folk = spots.filter(p => p.in_).sort((a, b) => a.home[1] - b.home[1]);
  return `<svg class="qs-clearing" viewBox="0 0 ${CW} ${CH}" role="group" aria-label="${season.name} clearing"><defs><pattern id="qs-dots" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="4.5" cy="4.5" r="1.7" ${flat(I, 'opacity:.12')}/></pattern></defs>
    ${LAND[season.id]()}${spots.filter(p => !p.in_).map(p => track(p.home[0], p.home[1])).join('')}${folk.map(p => resident(p.in_.animal, p.home, p.in_.fresh)).join('')}</svg>`;
}
