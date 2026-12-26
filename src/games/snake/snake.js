// Snake: swipe to turn, eat berries, and mind your own tail. Rules in rules.js.
import { arcade, sfx, haptic } from '../../core/arcade.js';
import { noteFeat } from '../../core/achievements.js';
import { WIDE, TALL, LEVELS, DIRS, newGame, step, turn } from './rules.js';

const mini = (s) => `<svg viewBox="0 0 84 60" style="width:84px;height:60px">${s}</svg>`, L = 'stroke="var(--cb-ink,var(--ink))" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"';
const worm = (d) => `<path d="${d}" fill="none" stroke="var(--cb-ink,var(--ink))" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="var(--teal)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`;
const berry = (x, y) => `<circle cx="${x}" cy="${y}" r="7" fill="var(--tomato)" ${L}/>`;
const INTRO = [
  { art: mini(worm('M14 44H42V18') + `<path d="M58 40V16m-7 8l7-8 7 8" fill="none" ${L}/>`), text: 'Swipe anywhere to turn. Keep your finger down and swipe again for the next turn.' },
  { art: mini(worm('M12 30H46') + berry(66, 30)), text: 'Berries make you longer and a little faster. An acorn is worth three, but it doesn’t wait long.' },
  { art: mini(worm('M20 14H62V46H34V24')), text: 'Bite yourself and it’s over. On Medium and Hard the fence bites too.' },
];
const KEYS = { ArrowUp: 0, w: 0, ArrowRight: 1, d: 1, ArrowDown: 2, s: 2, ArrowLeft: 3, a: 3 };
const xy = (c) => [c % WIDE + .5, Math.floor(c / WIDE) + .5];

export function mount(root, { exit }) {
  let from = null, chew = 0;
  const go = (dir) => { if (turn(A.S, dir)) { sfx.cone(); return true; } };
  const A = arcade(root, {
    id: 'snake', title: 'Snake', noun: 'snake', levels: LEVELS, exit, intro: INTRO,
    wide: WIDE, tall: TALL, live: true, startSub: 'Swipe to turn', aria: 'Swipe or use the arrow keys to turn.',
    fresh: newGame, fits: (S) => Array.isArray(S.body) && S.turns,
    stats: (S, G) => [['berries', `${Math.min(S.eaten, LEVELS[G.level].goal)}/${LEVELS[G.level].goal}`], ['long', S.body.length]],
    step(S) {
      const what = step(S, 1 / 120), [x, y] = xy(S.body[0]);
      chew = Math.max(0, chew - 1 / 40);
      if (!what) return;
      if (what === 'gone') return sfx.unflag();
      if (what === 'lost') { sfx.stomp(); A.fx.spray(x, y, 26, ['teal', 'mustard'], { force: 1.4, size: 1.3 }); A.fx.shake(); haptic(60); return A.lose({ title: 'Ouch.', body: `You ate ${S.eaten} of ${LEVELS[S.level].goal}. ${LEVELS[S.level].goal - S.eaten < 6 ? 'So close.' : 'Leave yourself a way out.'}` }); }
      chew = 1; A.stats(); haptic(12);
      A.fx.spray(x, y, 8, what === 'acorn' ? 'mustard' : 'tomato');
      if (what === 'acorn') { A.fx.say(x, y - .8, '+3'); sfx.acorn(); noteFeat('snake.acorns', 1, 'add'); }
      else { sfx.gulp(); sfx.score(S.eaten % 8); }
      if (what === 'won') { A.fx.ring(x, y, 4); A.win({ title: 'Full up!', stamp: 'Stuffed', fewest: null }); }
    },
    ground(p, S) {
      p.c.fillStyle = p.ink('ground'); p.c.fillRect(0, 0, WIDE, TALL);
      p.c.fillStyle = p.mix(p.ink('ground2'), p.ink('ground'), .55);
      for (let y = 0; y < TALL; y++) for (let x = y % 2; x < WIDE; x += 2) p.c.fillRect(x, y, 1, 1);
      if (!LEVELS[S.level].wrap) { p.box(0, 0, WIDE, TALL, .3, null, 0); p.line(9, 'cb-ink'); p.line(4.5, 'brown'); }
      for (const l of S.logs) {
        const [x0, y0] = xy(l[0]), [x1, y1] = xy(l[l.length - 1]), flat = y0 === y1;
        p.box(x0 - .42, y0 - .42, x1 - x0 + .84, y1 - y0 + .84, .3, 'brown');
        for (const o of [-.14, .14]) p.path(flat ? [[x0 - .1, y0 + o], [x1 + .1, y0 + o]] : [[x0 + o, y0 - .1], [x0 + o, y1 + .1]], 1.6);
      }
    },
    draw(p, S) {
      const c = p.c, beat = S.over ? 0 : Math.min(1, S.t), wrap = LEVELS[S.level].wrap;
      // the berry, bobbing as the snake moves
      const bob = Math.sin((S.t + S.body[0]) * Math.PI) * .04;
      if (S.food >= 0) { const [x, y] = xy(S.food); p.disc(x, y + .05, .34 + bob, 'tomato'); p.c.beginPath(); p.c.ellipse(x + .14, y - .34, .17, .09, -.5, 0, p.TAU); p.fill('moss', 1.8); p.disc(x - .11, y - .06, .07, 'cb-light', 0); }
      if (S.acorn >= 0 && (S.wait > 9 || S.wait % 2)) { const [x, y] = xy(S.acorn); p.oval(x, y + .1, .27, .34, 'mustard'); c.beginPath(); c.moveTo(x - .36, y); c.quadraticCurveTo(x, y - .62, x + .36, y); c.closePath(); p.fill('brown'); }
      // the body slides from where it was to where it is, a square behind itself
      const pts = S.body.map(xy), lines = [[]];
      const ahead = (a, b, t) => { let dx = b[0] - a[0], dy = b[1] - a[1]; if (Math.abs(dx) > 1) dx = -Math.sign(dx); if (Math.abs(dy) > 1) dy = -Math.sign(dy); return [a[0] + dx * t, a[1] + dy * t]; };
      const [dx, dy] = DIRS[S.dir];
      const going = S.turns.length ? DIRS[S.turns[0]] : [dx, dy];
      const nose = [pts[0][0] + going[0] * (beat - .5), pts[0][1] + going[1] * (beat - .5)], head = beat < .5 ? ahead(pts[0], pts[1], .5 - beat) : nose;
      let prev = head;
      lines[0].push(head);
      pts.forEach((q, i) => {
        if (i && Math.abs(q[0] - prev[0]) + Math.abs(q[1] - prev[1]) > 2) { lines.at(-1).push(ahead(prev, q, 1)); lines.push([ahead(q, prev, 1)]); }
        if (!(i === 0 && beat < .5)) lines.at(-1).push(q);
        prev = q;
      });
      const n = pts.length, end = ahead(pts[n - 1], pts[n - 2], S.grow > 0 ? 0 : beat);
      lines.at(-1).pop(); lines.at(-1).push(end);
      if (lines.at(-1).length < 2) lines.at(-1).push(end);
      const stroke = (w, col) => { for (const l of lines) { c.beginPath(); l.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.lineWidth = w; c.strokeStyle = p.ink(col); c.stroke(); } };
      const fat = .74, rim = 5 / p.u;
      stroke(fat + rim * .5, 'cb-ink'); stroke(fat - rim * .5, S.over < 0 ? 'stone' : 'teal');
      c.fillStyle = p.ink('mustard'); pts.forEach(([x, y], i) => { if (i && i < n - 1 && i % 2 === 0) { c.beginPath(); c.arc(x, y, .13, 0, p.TAU); c.fill(); } });
      const face = Math.atan2(going[1], going[0]);
      const drawHead = (x, y) => p.at(x, y, face, () => {
        if (!S.over && S.t > .55 && S.body[0] % 3 === 0) p.path([[.4, 0], [.72, 0], [.84, -.1]], 2.4, 'tomato');
        p.oval(.04, 0, .5 + chew * .08, .45 + chew * .1, S.over < 0 ? 'stone' : 'teal');
        for (const s of [-1, 1]) { p.disc(.12, s * .24, .17, 'cb-light', 1.8); if (S.over < 0) { p.path([[.05, s * .24 - .07], [.19, s * .24 + .07]], 1.8); p.path([[.19, s * .24 - .07], [.05, s * .24 + .07]], 1.8); } else p.disc(.17, s * .24, .08, 'cb-ink', 0); }
      });
      drawHead(...head);
      if (wrap) for (const [ox, oy] of [[WIDE, 0], [-WIDE, 0], [0, TALL], [0, -TALL]]) { const x = head[0] + ox, y = head[1] + oy; if (x > -1 && y > -1 && x < WIDE + 1 && y < TALL + 1) drawHead(x, y); }
    },
    down(x, y) { from = [x, y]; },
    move(x, y) {
      if (!from) return;
      const dx = x - from[0], dy = y - from[1], far = 20 / A.board.clientWidth * WIDE;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < far) return;
      go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0)); from = [x, y];
    },
    up() { from = null; }, cancel() { from = null; },
    keys: Object.keys(KEYS), key(k, down) { if (down) go(KEYS[k]); },
    onNew() { chew = 0; },
  });
  A.ready();
  return () => A.dispose();
}
