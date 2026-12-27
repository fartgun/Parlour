// Tangle: steer a snake among rival snakes. Rules in rules.js.
import { arcade, sfx, haptic } from '../../core/arcade.js';
import { animalSVG } from '../../core/cardbacks.js';
import { critterAgainst, critterName } from '../../core/critters.js';
import { noteFeat } from '../../core/achievements.js';
import { WIDE, TALL, FIELD, LEVELS, WHO, newGame, step, fat, place } from './rules.js';

const I = 'var(--cb-ink,var(--ink))', S3 = `stroke="${I}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;
const mini = (s) => `<svg viewBox="0 0 84 60" style="width:84px;height:60px">${s}</svg>`;
const worm = (d, c) => `<path d="${d}" fill="none" stroke="${I}" stroke-width="13" stroke-linecap="round"/><path d="${d}" fill="none" stroke="var(--${c})" stroke-width="8" stroke-linecap="round"/>`;
const head = (id, x, y, s = 22) => animalSVG(id).replace('<svg ', `<svg x="${x}" y="${y}" width="${s}" height="${s}" `);
const INTRO = [
  { art: mini(worm('M12 46Q26 18 50 32', 'tomato') + head('cat', 44, 20, 26) + `<path d="M76 22l-4 4" ${S3}/>`), text: 'Keep a finger down and your snake heads that way. Eat seeds to grow.' },
  { art: mini(worm('M10 14h60', 'teal') + worm('M40 54v-16', 'tomato') + head('cat', 28, 16, 24)), text: 'Don’t run into another snake or the fence. If they run into you, they burst into seeds.' },
  { art: mini(worm('M8 34Q26 20 48 32', 'mustard') + head('cat', 42, 18, 26) + `<path d="M10 14h16M4 24h12" ${S3}/>`), text: 'Hold Dash to go faster. It uses up a little of your tail.' },
];
// never tomato: that's you
const INKS = ['moss', 'teal', 'lilac', 'ink-soft', 'mustard', 'sky', 'rose', 'brown', 'lilac', 'mustard'];

export function mount(root, { exit }) {
  let finger = null, dash = false, keys = new Set(), cx = 0, cy = 0, best = 0;
  // whoever you are, nobody else in the grass wears your face
  const mine = critterName(), others = WHO.map(w => (w === mine ? 'squirrel' : w));
  const face = (critterAgainst().match(/critter--(\w+)/) || [0, 'cat'])[1];
  const A = arcade(root, {
    id: 'tangle', title: 'Tangle', noun: 'tangle', levels: LEVELS, exit, intro: INTRO, hz: 60,
    wide: WIDE, tall: TALL, live: true, startSub: 'Hold a finger where you want to go', aria: 'Hold and drag to steer, or use the arrow keys. Space dashes.',
    fresh: newGame, fits: (S) => S.me && Array.isArray(S.foes),
    extra: [{ id: 'dash', icon: 'gauge', label: 'Dash', onClick() {} }],
    onPaint(S) { const b = A?.sh?.play.btns.dash; if (b) b.disabled = !A.live(); },
    stats: (S, G) => [['long', `${S.me.long}/${LEVELS[G.level].goal}`], ['place', `${place(S)}/${LEVELS[G.level].foes + 1}`], ['lives', S.lives]],
    step(S) {
      const me = S.me;
      if (keys.size) { const dx = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), dy = (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0); if (dx || dy) me.to = Math.atan2(dy, dx); }
      else if (finger) { const dx = finger[0] - WIDE / 2 - (me.x - cx), dy = finger[1] - TALL / 2 - (me.y - cy); if (Math.hypot(dx, dy) > 3) me.to = Math.atan2(dy, dx); }
      me.dash = dash;
      const ev = step(S, 1 / 60);
      if (!S.out) { cx += (S.me.x - cx) * .14; cy += (S.me.y - cy) * .14; }
      for (const e of ev) {
        const x = e.x - cx + WIDE / 2, y = e.y - cy + TALL / 2, seen = x > -10 && y > -10 && x < WIDE + 10 && y < TALL + 10;
        if (e.e === 'eat') { sfx.tink(); if (e.n > 1 || S.me.long % 5 === 0) sfx.score(S.me.long / 5 % 8 | 0); haptic(5); A.stats(); }
        if (e.e === 'burst') { if (seen) { A.fx.spray(x, y, 22, [INKS[e.i], 'cb-light'], { force: 1.5 }); sfx.burst(2); } if (e.by === 'me') { best++; A.fx.say(x, y - 5, 'Got one!', 'mustard'); haptic([15, 25, 25]); sfx.run(4); noteFeat('tangle.caught', best); } A.stats(); }
        if (e.e === 'hurt' || e.e === 'lost') { sfx.splat(); sfx.boom(); haptic(70); A.fx.shake(1.5); A.fx.spray(x, y, 34, ['tomato', 'mustard', 'cb-light'], { force: 1.8 }); A.stats(); }
        if (e.e === 'back') { sfx.puff(); cx = S.me.x; cy = S.me.y; A.stats(); }
        if (e.e === 'lost') A.lose({ coast: 900, title: 'All in a tangle.', body: `Your longest was ${S.most}, and ${LEVELS[S.level].goal} was wanted.` });
        if (e.e === 'won') { sfx.peak(); A.win({ title: 'King of the long grass!', stamp: 'Longest' }); }
      }
    },
    draw(p, S) {
      const c = p.c, ox = WIDE / 2 - cx, oy = TALL / 2 - cy, base = p.ink('ground');
      c.fillStyle = p.mix(base, p.ink('cb-ink'), .72); c.fillRect(0, 0, WIDE, TALL);
      c.beginPath(); c.arc(ox, oy, FIELD, 0, p.TAU); c.fillStyle = base; c.fill(); c.lineWidth = 3.4; c.strokeStyle = p.ink('cb-ink'); c.stroke(); c.lineWidth = 2; c.strokeStyle = p.ink('brown'); c.stroke();
      // tufts of grass, so you can tell you're moving
      const G = 22; c.beginPath();
      for (let gx = Math.floor(-ox / G) - 1; gx * G < WIDE - ox + G; gx++) for (let gy = Math.floor(-oy / G) - 1; gy * G < TALL - oy + G; gy++) { const n = ((gx * 73856093) ^ (gy * 19349663)) >>> 0, x = gx * G + n % 17, y = gy * G + (n >> 5) % 17; if (Math.hypot(x, y) > FIELD - 6) continue; const X = x + ox, Y = y + oy; c.moveTo(X - 2, Y - 3); c.lineTo(X - .8, Y); c.moveTo(X + .2, Y - 4); c.lineTo(X + .2, Y); c.moveTo(X + 2.4, Y - 3); c.lineTo(X + 1.2, Y); }
      p.line(2, p.mix(p.ink('moss'), base, .75));
      for (const [col, big] of [['mustard', false], ['tomato', true]]) { c.beginPath(); for (const q of S.seeds) { if ((q[2] > 1) !== big) continue; const x = q[0] + ox, y = q[1] + oy; if (x < -3 || y < -3 || x > WIDE + 3 || y > TALL + 3) continue; const r = big ? 1.7 : 1.15; c.moveTo(x + r, y); c.arc(x, y, r, 0, p.TAU); } p.fill(col, 1.8); }
      const one = (s, col, who, me) => {
        if (s.gone || s.pts.length < 4) return;
        const w = fat(s) * 2, q = s.pts; let any = false;
        for (let i = 0; i < q.length && !any; i += 8) any = q[i] + ox > -8 && q[i] + ox < WIDE + 8 && q[i + 1] + oy > -8 && q[i + 1] + oy < TALL + 8;
        if (!any && !(s.x + ox > -8 && s.x + ox < WIDE + 8 && s.y + oy > -8 && s.y + oy < TALL + 8)) return;
        c.beginPath(); c.moveTo(s.x + ox, s.y + oy); for (let i = 0; i < q.length; i += 2) c.lineTo(q[i] + ox, q[i + 1] + oy);
        c.lineWidth = w; c.strokeStyle = p.ink('cb-ink'); c.stroke(); c.lineWidth = w - 5 / p.u; c.strokeStyle = p.ink(col); c.stroke();
        c.fillStyle = p.ink(me ? 'mustard' : 'cb-light'); c.beginPath(); for (let i = 6; i < q.length - 2; i += 8) { c.moveTo(q[i] + ox + .7, q[i + 1] + oy); c.arc(q[i] + ox, q[i + 1] + oy, .7, 0, p.TAU); } c.fill();
        p.animal(who, s.x + ox, s.y + oy, w * 2.05);
      };
      S.foes.forEach((f, i) => one(f, INKS[i], others[i], false));
      if (!S.out && !(S.safe && Math.floor(S.safe * 8) % 2)) one(S.me, 'tomato', face, true);
      // a small map: the field, the others, and you
      const R = 9, mx = WIDE - R - 3, my = R + 3, k = R / FIELD;
      c.globalAlpha = .9; p.disc(mx, my, R, 'cb-light', 2); c.globalAlpha = 1;
      for (const f of S.foes) if (!f.gone) p.disc(mx + f.x * k, my + f.y * k, .8, 'cb-ink', 0); if (!S.out) p.disc(mx + S.me.x * k, my + S.me.y * k, 1.5, 'tomato', 1.5);
    },
    down(x, y) { finger = [x, y]; }, move(x, y) { finger = [x, y]; }, up() { finger = null; }, cancel() { finger = null; dash = false; keys.clear(); },
    keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'd', 'w', 's', ' '],
    key(k, down) { if (k === ' ') { dash = down; return; } const q = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd' }[k]; if (down) keys.add(q); else keys.delete(q); },
    onNew(S) { cx = S.me.x; cy = S.me.y; best = 0; dash = false; finger = null; },
  });
  // Dash works for as long as it's held, with the other thumb on the grass
  const b = A.sh.play.btns.dash;
  const on = (e) => { e.preventDefault(); dash = true; sfx.swoop(); try { b.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } }, off = () => { dash = false; };
  b.addEventListener('pointerdown', on); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, off);
  cx = A.S.me.x; cy = A.S.me.y;
  A.ready();
  return () => A.dispose();
}
