// Treehouse: tap to drop each room on the one below. Rules in rules.js.
import { arcade, sfx, haptic } from '../../core/arcade.js';
import { noteFeat } from '../../core/achievements.js';
import { LEVELS, SIZE, built, newGame, step, drop } from './rules.js';

const L = 'stroke="var(--cb-ink,var(--ink))" stroke-width="2.6" stroke-linejoin="round"';
const room = (x, y, w, c) => { const h = w / 2; return `<path d="M${x} ${y}l${w} ${h}v13l-${w} ${h}-${w}-${h}v-13z" transform="translate(0 0)" fill="none"/><g ${L}><path d="M${x - w} ${y}l${w} ${-h} ${w} ${h}-${w} ${h}z" fill="var(--cb-light,var(--paper))"/><path d="M${x - w} ${y}v12l${w} ${h}v-12z" fill="var(--${c})"/><path d="M${x + w} ${y}v12l-${w} ${h}v-12z" fill="var(--ink-soft)"/></g>`; };
const mini = (s) => `<svg viewBox="0 0 84 60" style="width:84px;height:60px">${s}</svg>`;
const INTRO = [
  { art: mini(room(42, 38, 22, 'tomato') + room(58, 18, 22, 'mustard')), text: 'Rooms slide in from the side. Tap to drop one on the pile.' },
  { art: mini(room(38, 38, 22, 'tomato') + room(43, 25, 17, 'mustard') + room(73, 40, 6, 'mustard')), text: 'Anything hanging over the edge falls off, so the next room is smaller.' },
  { art: mini(room(42, 38, 22, 'tomato') + room(42, 25, 22, 'mustard')), text: 'Land one dead on and an animal moves in. Three in a row and the house grows back.' },
];
const INKS = ['brown', 'tomato', 'mustard', 'teal', 'lilac', 'rose', 'sky', 'moss'];
const WHO = [null, 'bunny', 'squirrel', 'owl', 'hedgehog', 'cat', 'robin'];
const TALL = 11, CX = 50, KX = .86, KY = .43; // how high a room is drawn, and the slant

export function mount(root, { exit }) {
  let cam = 0, squash = 0, bits = [];
  const tap = () => {
    const S = A.S, was = S.cur, o = drop(S); if (!o) return;
    const n = built(S), goal = LEVELS[S.level].goal;
    if (o.cut) bits.push({ ...o.cut, lv: o.missed ? n + 1 : n, vy: 0, y: 0, k: o.missed ? n + 1 : n, dir: Math.sign(was[was.along] - S.rooms[Math.max(0, S.rooms.length - 2)][was.along]) || 1, along: was.along });
    squash = 1; A.stats();
    if (o.missed) { sfx.lob(); haptic(50); return A.lose({ coast: 1400, title: 'Timber!', body: `${n} ${n === 1 ? 'room' : 'rooms'} up, ${goal - n} to go.`, delay: 900 }); }
    const [x, y] = at(S.rooms[n].x, S.rooms[n].z, n);
    if (o.exact) {
      sfx.stamp(1); sfx.run(S.exact); haptic(S.exact > 2 ? [14, 24, 18] : 14);
      A.fx.ring(x, y, 14 + S.rooms[n].w * .5, o.grew ? 'tomato' : 'mustard'); A.fx.say(x, y - 12, o.grew ? 'Grown!' : S.exact > 1 ? `Dead on x${S.exact}` : 'Dead on', 'cb-light');
      noteFeat('treehouse.run', S.exact);
    } else { sfx.place(); sfx.clack(); haptic(8); }
    if (o.won) { sfx.peak(); A.win({ coast: 900, title: 'Everyone’s in!', stamp: 'Topped out' }); }
  };
  const at = (x, z, lv) => [CX + (x - z) * KX, 118 - (lv - cam) * TALL + (x + z) * KY];
  const A = arcade(root, {
    id: 'treehouse', title: 'Treehouse', noun: 'house', levels: LEVELS, exit, intro: INTRO,
    wide: 100, tall: 142, live: true, startOnly: true, startSub: 'Tap again to drop a room', aria: 'Tap or press space to drop the room.',
    fresh: newGame, fits: (S) => Array.isArray(S.rooms),
    stats: (S, G) => [['rooms', `${built(S)}/${LEVELS[G.level].goal}`], ['in a row', S.exact]],
    step(S) {
      step(S, 1 / 120);
      squash = Math.max(0, squash - 1 / 22);
      const want = Math.max(0, built(S) - 3.2); cam += (want - cam) * .045;
      for (const b of bits) { b.vy += 260 / 120; b.y += b.vy / 120; b[b.along] += b.dir * 14 / 120; }
      bits = bits.filter(b => b.y < 170);
    },
    ground(p) {
      const c = p.c, sky = p.mix(p.ink('sky'), p.ink('cb-light'), p.inks.dark ? .5 : .3);
      c.fillStyle = sky; c.fillRect(0, 0, 100, 142);
      p.dots(0, 0, 100, 50, p.mix(sky, p.ink('cb-light'), .5), 9, 1.8);
      // treetops along the foot of the sky
      for (const [y, r, col] of [[128, 17, 'ground'], [139, 15, 'ground2']]) for (let x = -4; x < 110; x += r * 1.25) p.disc(x + (y % 3) * 4, y + (x * 7 % 5), r, col);
      c.fillStyle = p.ink('ground2'); c.fillRect(0, 137, 100, 6);
    },
    draw(p, S) {
      const c = p.c;
      // clouds slip down as the house goes up
      for (let i = 0; i < 6; i++) { const y = ((i * 47 + cam * TALL * .45) % 190) - 24, x = (i * 37) % 90 + 5; for (const [dx, dy, r] of [[-6, 1, 4], [0, -1.5, 5.5], [6.5, 1, 3.8]]) p.disc(x + dx, y + dy, r, 'cb-light', 0); c.fillStyle = p.ink('cb-light'); c.fillRect(x - 6, y + 1, 12.5, 4); }
      const block = (b, lv, k, who, dy = 0, sq = 0) => {
        const ww = b.w / 2, dd = b.d / 2, [x, y0] = at(b.x, b.z, lv), y = y0 + dy, th = TALL * (1 - sq * .28), up = y + TALL - th;
        const P = (sx, sz, h) => [x + (sx * ww - sz * dd) * KX, (h ? up : y + TALL) + (sx * ww + sz * dd) * KY];
        const main = INKS[k % INKS.length], shade = p.mix(p.ink(main), p.ink('cb-ink'), .62);
        p.shape([P(-1, 1, 1), P(1, 1, 1), P(1, 1, 0), P(-1, 1, 0)], main);
        p.shape([P(1, 1, 1), P(1, -1, 1), P(1, -1, 0), P(1, 1, 0)], shade);
        p.shape([P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)], p.mix(p.ink(main), p.ink('cb-light'), .35));
        // a window on each wall that has room for one
        const pane = (sx, sz, lit) => { const m = [(P(-1, 1, 1)[0] + P(1, 1, 1)[0]) / 2, (P(-1, 1, 1)[1] + P(1, 1, 0)[1]) / 2]; if (sx) { m[0] = (P(1, 1, 1)[0] + P(1, -1, 1)[0]) / 2; m[1] = (P(1, 1, 1)[1] + P(1, -1, 0)[1]) / 2; } const s = sx ? -1 : 1, w = 3.4, hh = 2.9; p.shape([[m[0] - w, m[1] - hh - s * w * .5], [m[0] + w, m[1] - hh + s * w * .5], [m[0] + w, m[1] + hh + s * w * .5], [m[0] - w, m[1] + hh - s * w * .5]], lit, 2); return m; };
        if (b.w > 13) { const m = pane(0, 1, who ? 'mustard' : 'cb-light'); if (who && sq < .5) p.animal(WHO[who], m[0], m[1] - .5, 8.6); }
        if (b.d > 13) pane(1, 0, who ? 'mustard' : 'stone');
      };
      // the trunk it all stands on
      const [tx, ty] = at(0, 0, 0);
      p.shape([[tx - 11, ty + TALL + 6], [tx + 11, ty + TALL + 6], [tx + 15, ty + 120], [tx - 15, ty + 120]], 'brown');
      p.path([[tx - 4, ty + 33], [tx - 5, ty + 60]], 2); p.path([[tx + 4, ty + 28], [tx + 5, ty + 50]], 2);
      const from = Math.max(0, Math.floor(cam) - 2), top = S.rooms.length - 1;
      for (const b of bits) if (b.y > 25 || b.dir < 0) block(b, b.lv, b.k, 0, b.y);
      for (let i = from; i <= top; i++) block(S.rooms[i], i, S.rooms[i].k, S.rooms[i].who, 0, i === top ? squash : 0);
      for (const b of bits) if (!(b.y > 25 || b.dir < 0)) block(b, b.lv, b.k, 0, b.y);
      if (S.cur) {
        block(S.cur, top + 1, top + 1, 0);
      }
    },
    down() { tap(); },
    keys: [' ', 'Enter', 'ArrowDown'], key(k, down) { if (down) tap(); },
    onNew() { cam = 0; bits = []; squash = 0; },
  });
  cam = Math.max(0, built(A.S) - 3.2);
  A.ready();
  return () => A.dispose();
}
