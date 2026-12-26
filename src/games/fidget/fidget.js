// Fidget: bubbles to pop, switches to flick, sand to rake. Rules in rules.js.
import { arcade, sfx, haptic } from '../../core/arcade.js';
import { store } from '../../core/store.js';
import { noteFeat } from '../../core/achievements.js';
import { WIDE, TALL, TOYS, LEVELS, newGame, spots, left, flip, rake, rakeWidth, inStone, raked } from './rules.js';

const I = 'var(--cb-ink,var(--ink))', S3 = `stroke="${I}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;
const mini = (s) => `<svg viewBox="0 0 84 60" style="width:84px;height:60px">${s}</svg>`;
const INTRO = [
  { art: mini([0, 1, 2].map(i => `<circle cx="${17 + i * 25}" cy="30" r="11" fill="var(--${i === 1 ? 'ink-soft' : 'rose'})" ${S3}/>${i === 1 ? '' : `<path d="M${11 + i * 25} 28q1-5 6-6" fill="none" stroke="var(--cb-light,var(--paper))" stroke-width="2.6" stroke-linecap="round"/>`}`).join('')), text: 'Pop every bubble. Slide a finger along to pop a whole row.' },
  { art: mini([0, 1, 2].map(i => `<rect x="${9 + i * 25}" y="10" width="16" height="40" rx="8" fill="var(--${i < 2 ? 'mustard' : 'ink-soft'})" ${S3}/><circle cx="${17 + i * 25}" cy="${i < 2 ? 18 : 42}" r="7" fill="var(--cb-light,var(--paper))" ${S3}/>`).join('')), text: 'Flick every switch over. Clack.' },
  { art: mini(`<rect x="4" y="5" width="76" height="50" rx="5" fill="var(--mustard)" ${S3}/><path d="M10 16q30-8 64 2M10 24q30-8 64 2M10 32q30-8 64 2" fill="none" ${S3}/><circle cx="56" cy="43" r="7" fill="var(--ink-soft)" ${S3}/>`), text: 'Rake the sand until it’s all in lines. The Toy button changes what you’re doing.' },
];
const HUES = ['rose', 'sky', 'mustard', 'lilac', 'moss'];
const NAME = { bubbles: 'Bubbles', switches: 'Switches', sand: 'Sand' };
const DONE = { bubbles: ['All popped.', 'Pop'], switches: ['Click, clack, done.', 'Clack'], sand: ['Not a grain out of place.', 'Smooth'] };

export function mount(root, { exit }) {
  let at = null, was = null, moved = new Map(), sure = null, brush = [];
  const make = (level, seed) => { const t = store.get('fidget.toy', 'bubbles'); return newGame(level, seed, TOYS.includes(t) ? t : 'bubbles'); };
  const A = arcade(root, {
    id: 'fidget', title: 'Fidget', noun: 'sheet', levels: LEVELS, exit, intro: INTRO, free: true,
    wide: WIDE, tall: TALL, aria: 'Slide a finger over the sheet.',
    fresh: make, fits: (S) => TOYS.includes(S.toy) && typeof S.done === 'string',
    busy: () => moved.size > 0,
    extra: [{ id: 'toy', icon: 'levels', label: 'Toy', onClick: change }],
    stats: (S) => [['toy', NAME[S.toy]], S.toy === 'sand' ? ['raked', Math.min(100, Math.floor(raked(S) * 100.9)) + '%'] : ['left', left(S)]],
    step() { for (const [i, t] of moved) { if (t <= 1 / 14) moved.delete(i); else moved.set(i, t - 1 / 14); } },
    ground(p, S) {
      const c = p.c, hue = HUES[S.hue];
      if (S.toy === 'sand') {
        c.fillStyle = p.mix(p.ink('mustard'), p.ink('cb-light'), .5); c.fillRect(0, 0, WIDE, TALL);
        p.dots(0, 0, WIDE, TALL, p.mix(p.ink('mustard'), p.ink('cb-ink'), .8), 6, 1);
        for (const l of S.lines) for (let i = 2; i < l.length; i += 2) comb(p, S, l[i - 2], l[i - 1], l[i], l[i + 1], l[i - 4], l[i - 3]);
        stones(p, S);
      } else {
        const back = p.mix(p.ink(S.toy === 'bubbles' ? hue : 'teal'), p.ink('cb-light'), S.toy === 'bubbles' ? .4 : .75);
        c.fillStyle = back; c.fillRect(0, 0, WIDE, TALL); p.dots(0, 0, WIDE, TALL, p.mix(back, p.ink('cb-ink'), .9), 8, 1.3);
      }
    },
    draw(p, S) {
      const c = p.c, hue = HUES[S.hue];
      if (S.toy === 'sand') {
        if (at) { const w = rakeWidth(S), a = Math.atan2(at[3] || 0, at[2] || 1); p.at(at[0], at[1], a, () => { p.box(-1.3, -w, 2.6, w * 2, 1, 'brown'); for (let i = 0; i < 5; i++) p.path([[0, (i / 4 * 2 - 1) * w * .86], [-2.6, (i / 4 * 2 - 1) * w * .86]], 3); }); }
        return;
      }
      spots(S).forEach(([x, y, r], i) => {
        const on = S.done[i] === '1', t = moved.get(i) || 0;
        if (S.toy === 'bubbles') {
          if (on) { p.disc(x, y, r * .92, p.mix(p.ink(hue), p.ink('cb-ink'), .72), 2.4); c.beginPath(); c.arc(x, y + r * .1, r * (.58 + t * .3), .25, Math.PI - .25); p.line(2.2, p.mix(p.ink(hue), p.ink('cb-light'), .6)); }
          else { p.disc(x + r * .09, y + r * .12, r, 'cb-ink', 0); p.disc(x, y, r * (1 - t * .2), hue, 2.4); c.beginPath(); c.arc(x, y, r * .66, Math.PI * 1.02, Math.PI * 1.42); p.line(3, 'cb-light'); }
        } else {
          const q = on ? 1 - t : t, h = r * 2.5; // 0 down, 1 up
          p.box(x - r * .82 + .8, y - h / 2 + .9, r * 1.64, h, r * .82, 'cb-ink', 0); p.box(x - r * .82, y - h / 2, r * 1.64, h, r * .82, on ? 'mustard' : 'ink-soft');
          p.disc(x, y + h / 2 - r * .82 - q * (h - r * 1.64), r * .72, 'cb-light');
          if (on) p.path([[x - r * .22, y + h / 2 - r * .82], [x + r * .22, y + h / 2 - r * .82]], 2.4);
        }
      });
    },
    down(x, y) { was = null; sure = null; touch(x, y); }, move(x, y) { touch(x, y); }, up() { end(); }, cancel() { end(); },
    onNew() { moved.clear(); at = null; },
  });
  function end() { if (A.S.toy === 'sand' && at) sfx.puff(); at = null; was = null; A.save(); }
  function comb(p, S, x0, y0, x1, y1) {
    const c = p.c, w = rakeWidth(S), d = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / d, ny = (x1 - x0) / d;
    c.lineCap = 'butt'; c.beginPath(); c.moveTo(x0 - (x1 - x0) / d * .4, y0 - (y1 - y0) / d * .4); c.lineTo(x1, y1); c.lineWidth = w * 2; c.strokeStyle = p.mix(p.ink('mustard'), p.ink('cb-light'), .58); c.stroke(); c.lineCap = 'round';
    c.beginPath(); for (let i = 0; i < 5; i++) { const o = (i / 4 * 2 - 1) * w * .86; c.moveTo(x0 + nx * o, y0 + ny * o); c.lineTo(x1 + nx * o, y1 + ny * o); } p.line(2.2, p.mix(p.ink('mustard'), p.ink('cb-ink'), .55));
  }
  function stones(p, S) { for (const [x, y, r] of S.stones) { p.disc(x + .8, y + 1, r, 'cb-ink', 0); p.disc(x, y, r, 'stone'); p.path([[x - r * .5, y - r * .2], [x - r * .1, y - r * .45], [x + r * .4, y - r * .35]], 2); p.oval(x + r * .25, y + r * .3, r * .3, r * .18, 'moss', 1.8); } }
  function touch(x, y) {
    const S = A.S; if (!A.live()) return;
    if (S.toy === 'sand') {
      if (!was) { was = [x, y]; at = [x, y, 1, 0]; S.lines.push([Math.round(x), Math.round(y)]); if (S.lines.length > 400) S.lines.shift(); return; }
      const dx = x - was[0], dy = y - was[1]; if (Math.hypot(dx, dy) < 2.2) return;
      if (inStone(S, x, y, 1)) { if (at) sfx.clack(); was = null; at = null; return; }
      A.touch(); at = [x, y, dx, dy]; S.lines[S.lines.length - 1].push(r1(x), r1(y));
      comb(A.pen, S, was[0], was[1], x, y); stones(A.pen, S); rake(S, was[0], was[1], x, y); was = [x, y];
      sfx.pencil(); if (S.lines[S.lines.length - 1].length % 6 === 0) haptic(4); A.stats();
    } else {
      // the finger may have crossed several since the last time it was heard
      const list = spots(S), n = was ? Math.max(1, Math.ceil(Math.hypot(x - was[0], y - was[1]) / 2)) : 1;
      for (let q = 1; q <= n; q++) {
        const X = was ? was[0] + (x - was[0]) * q / n : x, Y = was ? was[1] + (y - was[1]) * q / n : y;
        const i = list.findIndex(([a, b, r]) => (S.toy === 'bubbles' ? Math.hypot(X - a, Y - b) < r : Math.abs(X - a) < r && Math.abs(Y - b) < r * 1.35));
        if (i < 0 || S.over) continue;
        const to = S.done[i] === '1' ? '0' : '1';
        // one slide only ever goes one way; a popped bubble stays popped
        if (S.toy === 'bubbles' && to === '0') continue;
        if (sure == null) sure = to; else if (sure !== to) continue;
        if (last === i && q === 1 && was) continue;
        last = i; A.touch(); flip(S, i); moved.set(i, 1);
        if (S.toy === 'bubbles') { sfx.cork(); haptic(12); A.fx.spray(list[i][0], list[i][1], 4, [HUES[S.hue], 'cb-light'], { force: .8 }); }
        else { sfx.clack(); haptic(10); }
        A.stats();
      }
      was = [x, y];
    }
    if (S.over) { at = null; was = null; const [title, stamp] = DONE[S.toy]; if (S.toy === 'bubbles') noteFeat('fidget.pops', S.done.length, 'add'); A.win({ title, stamp, delay: 500 }); }
  }
  let last = -1;
  const r1 = (v) => Math.round(v * 10) / 10;
  function change() { store.set('fidget.toy', TOYS[(TOYS.indexOf(A.S.toy) + 1) % TOYS.length]); A.fresh(); }
  A.ready();
  return () => A.dispose();
}
