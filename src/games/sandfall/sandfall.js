// Sandfall: falling blocks that crumble into sand. Rules in rules.js; the
// grains are painted into one small picture and printed large.
import { arcade, sfx, haptic } from '../../core/arcade.js';
import { dropper } from '../../core/dropper.js';
import { noteFeat } from '../../core/achievements.js';
import { WIDE, TALL, FINE, LEVELS, WASH, newGame, pack, unpack, side, spin, drop, step } from './rules.js';
import { shape } from '../woodpile/rules.js';

const INKS = [null, 'tomato', 'mustard', 'teal', 'lilac', 'brown'];
const I = 'var(--cb-ink,var(--ink))';
const mini = (s) => `<svg viewBox="0 0 84 60" style="width:84px;height:60px">${s}</svg>`;
const block = (x, y, c) => `<path d="M${x} ${y}h30v15h-15v15h-15z" fill="var(--${c})" stroke="${I}" stroke-width="2.6" stroke-linejoin="round"/>`;
const INTRO = [
  { art: mini(block(27, 14, 'tomato')), text: 'Drag sideways to move a block and tap to turn it. Flick down to drop it.' },
  { art: mini(`<path d="M6 54q14-30 34-26 22 2 38 26z" fill="var(--mustard)" stroke="${I}" stroke-width="2.6" stroke-linejoin="round"/>` + block(27, 2, 'tomato')), text: 'Blocks crumble into sand when they land, and the sand slides downhill.' },
  { art: mini(`<path d="M3 40q20-16 40-4t38-8v14q-20 4-38 6t-40 4z" fill="var(--teal)" stroke="${I}" stroke-width="2.6" stroke-linejoin="round"/>`), text: 'Join one colour from the left wall to the right and all of it washes away.' },
];
const TOP = 2.4 * FINE;

export function mount(root, { exit }) {
  let grains = null, of = null, fast = false, glow = null;
  const box = () => { if (of !== A.S) { of = A.S; grains = unpack(of.sand); glow = of.wash ? new Set(of.wash.cells) : null; Object.defineProperty(of, 'toJSON', { configurable: true, enumerable: false, value() { return { ...this, sand: pack(grains) }; } }); } return grains; };
  const small = document.createElement('canvas'); small.width = WIDE; small.height = TALL;
  const sg = small.getContext('2d'), img = sg.createImageData(WIDE, TALL), px = new Uint32Array(img.data.buffer);
  const speck = Uint8Array.from({ length: WIDE * TALL }, (_, i) => { const n = Math.imul(i ^ 0x5bd1e995, 0x9E3779B1) >>> 24; return n < 50 ? 1 : n < 90 ? 2 : 0; });
  const word = (hex, d = 0) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, v + d)); return (255 << 24 | f(n & 255) << 16 | f(n >> 8 & 255) << 8 | f(n >> 16)) >>> 0; };
  const hit = (o) => {
    if (!o) return;
    const S = A.S, L = LEVELS[S.level];
    if (o.e === 'land') { sfx.place(); sfx.pick(); haptic(7); return; }
    if (o.e === 'wash' || o.e === 'won') {
      glow = new Set(o.cells); A.stats(); sfx.swoop(); sfx.run(S.washes + S.chain * 2); haptic([16, 30, 26]);
      if (S.chain > 1) A.fx.say(WIDE / 2, TOP + TALL * .35, `Chain x${S.chain}`, 'mustard', 11);
      noteFeat('sandfall.big', o.n); noteFeat('sandfall.chain', S.chain);
      if (o.e === 'won') A.win({ coast: 1500, title: 'Smooth as a beach!', stamp: 'Washed', delay: 1000 });
      return;
    }
    if (o.e === 'washed') { glow = null; sfx.puff(); for (let i = 0; i < o.cells.length; i += Math.ceil(o.cells.length / 60)) { const c = o.cells[i]; A.fx.spray(c % WIDE, TOP + Math.floor(c / WIDE), 1, INKS[o.c], { force: 1.4 }); } return; }
    if (o.e === 'lost') { sfx.stomp(); A.fx.shake(2); A.lose({ coast: 900, title: 'Full to the top.', body: `${S.washes} ${S.washes === 1 ? 'colour' : 'colours'} washed away, ${L.goal - S.washes} to go.` }); }
  };
  const hands = dropper(FINE, {
    id: () => A.S.id, side: (d) => { if (side(A.S, box(), d)) sfx.cone(); }, spin: () => { if (spin(A.S, box())) sfx.pick(); else sfx.nope(); },
    hurry: (on) => { fast = on; }, drop: () => { sfx.lob(); hit(drop(A.S, box())); },
  });
  const A = arcade(root, {
    id: 'sandfall', title: 'Sandfall', noun: 'box', levels: LEVELS, exit, intro: INTRO, hz: 60,
    wide: WIDE, tall: TALL + TOP, live: true, startOnly: true, startSub: 'Drag, tap to turn, flick to drop', aria: 'Arrow keys move and turn, space drops.',
    fresh: newGame, fits: (S) => typeof S.sand === 'string',
    stats: (S, G) => [['washed', `${S.washes}/${LEVELS[G.level].goal}`]],
    step(S) { hit(step(S, box(), 1 / 60, fast)); },
    ground(p) {
      const c = p.c; c.fillStyle = p.ink('cb-light'); c.fillRect(0, 0, WIDE, TALL + TOP);
      p.dots(0, TOP, WIDE, TALL, p.mix(p.ink('brown'), p.ink('cb-light'), .22), 11, 1.3);
      c.fillStyle = p.mix(p.ink('mustard'), p.ink('cb-light'), .4); c.fillRect(0, 0, WIDE, TOP - 1 / p.u); p.path([[0, TOP], [WIDE, TOP]], 2.5);
      p.words('next', WIDE * .3, TOP / 2, 4.4, 'cb-ink', { font: 'InkMono', weight: 500 });
    },
    draw(p, S) {
      const g = box(), c = p.c, blink = S.wash && Math.floor((WASH - S.wash.t) * 14) % 2 === 0;
      const inks = INKS.map(n => n && [word(p.ink(n)), word(p.ink(n), -20), word(p.ink(n), 16)]), pale = word(p.ink('cb-light'));
      for (let i = 0; i < g.length; i++) { const v = g[i]; px[i] = v ? (blink && glow?.has(i) ? pale : inks[v][speck[i]]) : 0; }
      sg.putImageData(img, 0, 0);
      c.imageSmoothingEnabled = false; c.drawImage(small, 0, TOP, WIDE, TALL); c.imageSmoothingEnabled = true;
      const piece = (k, rot, ink, ox, oy, s) => {
        const cells = shape(k, rot), has = (x, y) => cells.some(q => q[0] === x && q[1] === y);
        c.fillStyle = p.ink(INKS[ink]); for (const [x, y] of cells) c.fillRect(ox + x * s, oy + y * s, s + .02, s + .02);
        c.fillStyle = p.mix(p.ink(INKS[ink]), p.ink('cb-ink'), .8); for (const [x, y] of cells) for (let i = 0; i < 4; i++) c.fillRect(ox + (x + ((i * 5 + 1) % 8) / 8) * s, oy + (y + ((i * 3 + 2) % 8) / 8) * s, s / 8, s / 8);
        c.beginPath(); for (const [x, y] of cells) for (const [dx, dy, a, b, d, e] of [[0, -1, 0, 0, 1, 0], [0, 1, 0, 1, 1, 1], [-1, 0, 0, 0, 0, 1], [1, 0, 1, 0, 1, 1]]) if (!has(x + dx, y + dy)) { c.moveTo(ox + (x + a) * s, oy + (y + b) * s); c.lineTo(ox + (x + d) * s, oy + (y + e) * s); }
        p.line(2.5);
      };
      if (S.cur && !S.over) { c.save(); c.beginPath(); c.rect(0, TOP, WIDE, TALL); c.clip(); piece(S.cur.k, S.cur.rot, S.cur.c, S.cur.x, TOP + S.cur.y + (S.cur.part || 0), FINE); c.restore(); }
      const cs = shape(S.next.k, 0), xs = cs.map(q => q[0]), ys = cs.map(q => q[1]), s = FINE * .62;
      piece(S.next.k, 0, S.next.c, WIDE * .62 - (Math.min(...xs) + Math.max(...xs) + 1) / 2 * s, TOP / 2 - (Math.min(...ys) + Math.max(...ys) + 1) / 2 * s, s);
    },
    down: hands.down, move: hands.move, up: hands.up, cancel: hands.cancel, keys: hands.keys, key: hands.key,
    onNew() { fast = false; glow = null; },
  });
  A.ready();
  return () => A.dispose();
}
