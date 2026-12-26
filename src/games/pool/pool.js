// Pool against an animal, or two people on one phone. The table, the rules
// and the animal's thinking are in rules.js.
import { arcade, scoreboard, sfx, haptic } from '../../core/arcade.js';
import { clamp } from '../../core/chance.js';
import { meets } from '../../core/discs.js';
import { W, H, R, POCKETS, LEVELS, FOES, newGame, step, shoot, place, white, left, advise } from './rules.js';

const I = 'var(--cb-ink,var(--ink))', S3 = `stroke="${I}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;
const mini = (s) => `<svg viewBox="0 0 84 60" style="width:84px;height:60px">${s}</svg>`;
const P = 'var(--cb-light,var(--paper))';
const pip = (x, y, k, r = 8) => k === 'sun' ? `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--mustard)" ${S3}/><circle cx="${x}" cy="${y}" r="${r * .32}" fill="${P}"/>` : k === 'moon' ? `<circle cx="${x}" cy="${y}" r="${r}" fill="${P}" ${S3}/><path d="M${x - r * .8} ${y - r * .45}h${r * 1.6}v${r * .9}h${-r * 1.6}z" fill="var(--lilac)" stroke="${I}" stroke-width="1.6"/>` : `<circle cx="${x}" cy="${y}" r="${r}" fill="${k === 'black' ? I : P}" ${S3}/>`;
const INTRO = [
  { art: mini(pip(20, 42, 'white') + `<path d="M28 36 46 23" fill="none" ${S3} stroke-dasharray="1 6"/>` + pip(54, 17, 'sun') + `<path d="M61 13l12-7m-7 0h7v6" fill="none" ${S3}/>`), text: 'Drag on the table to turn your aim, or tap where to point.' },
  { art: mini(`<rect x="34" y="6" width="16" height="48" rx="7" fill="${P}" ${S3}/><rect x="34" y="6" width="16" height="26" rx="7" fill="var(--tomato)" ${S3}/><path d="M62 16v26m-6-6 6 7 6-7" fill="none" ${S3}/>`), text: 'Pull down the strip at the side for strength, and let go to shoot.' },
  { art: mini(pip(18, 20, 'sun') + pip(38, 20, 'sun') + pip(58, 20, 'sun') + pip(38, 44, 'black') + `<path d="M56 44h14m-5-5 5 5-5 5" fill="none" ${S3}/>`), text: 'Your first pot decides suns or moons. Pot all four, then the black.' },
];
const RAIL = 5, WIDE = W + RAIL * 2 + 11, TALL = H + RAIL * 2, STRIP = [W + RAIL * 2 + 1.5, 12, 7, TALL - 24], PULL = 62;
const NAMES = { sun: 'suns', moon: 'moons' };

export function mount(root, { exit }) {
  const head = scoreboard(FOES);
  let grip = null, tip = null, power = 0, back = 0, hit = 0;
  const mine = (S) => A.live() && S.phase === 'aim';
  const fire = (p) => { const S = A.S; A.touch(); power = 0; if (shoot(S, S.aim, p)) { strike(p); A.wake(); } };
  const strike = (p) => { hit = 1; tip = null; back = 0; if (p > .6) sfx.stamp(1); else sfx.clack(); haptic(8 + Math.round(p * 14)); A.paint(); };
  const A = arcade(root, {
    id: 'pool', title: 'Pool', noun: 'game', levels: LEVELS, exit, intro: INTRO, head: head.el,
    wide: WIDE, tall: TALL, aria: 'Left and right turn the aim, up and down set the strength, space shoots.',
    fresh: newGame, fits: (S) => Array.isArray(S.balls),
    busy: (S) => S.phase === 'roll' || S.phase === 'think',
    hints: { easy: null, medium: 5, hard: 3, pair: null },
    onHint() { const S = A.S; if (!mine(S)) { sfx.nope(); return false; } const o = advise(S, S.turn); S.aim = o.a; power = 0; tip = o.p; sfx.hint(); },
    stats: (S, G) => [['shot', who(S, G)]],
    onPaint(S, G) {
      const sub = (i) => S.group[i] ? (left(S, i) ? NAMES[S.group[i]] + ' left' : 'on the black') : 'suns or moons';
      head.paint(G.level, [left(S, 0) || 1, left(S, 1) || 1], S.over ? null : S.turn, [sub(0), sub(1)]);
    },
    onNew() { power = 0; tip = null; grip = null; },
    step(S) {
      hit = Math.max(0, hit - 1 / 14);
      const o = step(S); if (!o) { back = S.phase === 'think' && S.wait > 60 ? Math.min(.6, back + .012) : 0; return; }
      if (o.e === 'strike') { strike(S.shot.power); return; }
      if (o.knock > 20) { sfx.clack(); if (o.knock > 110) haptic(6); }
      if (o.wall > 70) sfx.pick();
      for (const b of o.pots || []) {
        const [x, y] = POCKETS.reduce((m, p) => Math.hypot(p[0] - b.x, p[1] - b.y) < Math.hypot(m[0] - b.x, m[1] - b.y) ? p : m), px = clamp(x, 2, W - 2) + RAIL, py = clamp(y, 2, H - 2) + RAIL;
        A.fx.ring(px, py, 7, b.k === 'white' ? 'cb-light' : 'mustard'); if (b.k !== 'white') { A.fx.spray(px, py, 9, inkOf(b.k)); sfx.gulp(); haptic(18); } else sfx.nope();
      }
      if (o.e === 'done') {
        if (o.foul) { A.fx.say(WIDE / 2 - 5, H / 2, o.foul, 'tomato', 6.5); if (o.who === 0) sfx.nope(); }
        else if (o.named) A.fx.say(WIDE / 2 - 5, H / 2, `${S.level === 'pair' ? 'Player ' + (S.turn + 1) + ':' : o.who ? FOES[S.level][1] + ':' : 'You’re'} ${NAMES[o.named]}`, 'mustard', 6.5);
        if (S.turn === 0 || S.level === 'pair') face(S);
        A.paint(); A.save();
      }
      if (o.e === 'over') {
        const foe = FOES[S.level]?.[1], me = S.over > 0;
        sfx.peak(); A.end(me ? 0 : 1, {
          win: { title: S.end === 'black' ? 'Black down.' : `${foe} slipped up.`, stamp: 'Potted', line: S.end === 'black' ? '' : `${foe} sank the black too soon.` },
          lose: { title: S.end === 'black' ? `${foe} wins.` : 'Too soon.', body: S.end === 'black' ? `You had ${left(S, 0) || 'only the black'} left.` : S.end === 'blackfoul' ? 'The black doesn’t count on a foul.' : 'The black goes last, after all your own.' },
        });
      }
    },
    ground(p) {
      const c = p.c;
      p.box(-3, -3, W + RAIL * 2 + 3, TALL + 6, 0, 'brown', 0); p.box(W + RAIL * 2, -3, 14, TALL + 6, 0, p.mix(p.ink('brown'), p.ink('cb-light'), .7), 2.5);
      p.box(RAIL - 1.6, RAIL - 1.6, W + 3.2, H + 3.2, 2, p.mix(p.ink('moss'), p.ink('cb-ink'), .7)); p.box(RAIL, RAIL, W, H, 1, 'moss', 2);
      p.dots(RAIL + 1, RAIL + 1, W - 2, H - 2, p.mix(p.ink('moss'), p.ink('cb-light'), .88), 8, 1.3);
      c.setLineDash([1.5, 2]); p.path([[RAIL + 3, RAIL + 79], [RAIL + W - 3, RAIL + 79]], 1.6, p.mix(p.ink('moss'), p.ink('cb-light'), .55)); c.setLineDash([]);
      for (const [x, y, r] of POCKETS) p.disc(clamp(x, .3, W - .3) + RAIL, clamp(y, .3, H - .3) + RAIL, r - 1.1, 'cb-ink', 2);
      for (const y of [.25, .75]) for (const x of [2, W + RAIL * 2 - 2]) p.disc(x, RAIL + H * y, .8, 'cb-light', 0);
      for (const x of [.5]) for (const y of [2, TALL - 2]) p.disc(RAIL + W * x, y, .8, 'cb-light', 0);
      const [sx, sy, sw, sh] = STRIP; p.box(sx, sy, sw, sh, 3.4, 'cb-light');
      for (let i = 1; i < 8; i++) p.path([[sx + sw * .3, sy + 6 + i * PULL / 8], [sx + sw * .7, sy + 6 + i * PULL / 8]], 1.6);
    },
    draw(p, S) {
      const c = p.c, w = white(S);
      const [sx, sy, sw] = STRIP, y = sy + power * PULL;
      // a hint marks how hard to hit it
      if (tip) p.shape([[sx - 1.4, sy + tip * PULL + 2.4], [sx - 1.4, sy + tip * PULL + 7.6], [sx + 1.6, sy + tip * PULL + 5]], 'mustard', 2);
      if (power > 0) p.box(sx + 1.2, sy + 1.2, sw - 2.4, y - sy + 4, 2.4, power > .7 ? 'tomato' : 'mustard', 0);
      p.box(sx - 1, y + 2, sw + 2, 7, 2.4, mine(S) ? 'tomato' : 'brown'); p.path([[sx + 1.6, y + 4.5], [sx + sw - 1.6, y + 4.5]], 1.8); p.path([[sx + 1.6, y + 6.6], [sx + sw - 1.6, y + 6.6]], 1.8);
      c.save(); c.translate(RAIL, RAIL);
      if ((S.phase === 'aim' || (S.phase === 'think' && S.wait > 60)) && !w.out && !S.over) guide(p, S, w);
      for (const b of S.balls) if (!b.out) ball(p, b);
      if (S.hand && S.phase === 'aim' && A.live()) { c.setLineDash([1.4, 1.6]); c.beginPath(); c.arc(w.x, w.y, R + 2, 0, p.TAU); p.line(2.2, 'mustard'); c.setLineDash([]); }
      if ((S.phase === 'aim' || S.phase === 'think' || hit > 0) && !w.out && !S.over) cue(p, S, w);
      c.restore();
    },
    down(x, y) {
      const S = A.S; if (!mine(S)) return;
      if (x > W + RAIL * 2 - 1) { grip = { k: 'pull', y }; return; }
      x -= RAIL; y -= RAIL; const w = white(S);
      if (S.hand && Math.hypot(x - w.x, y - w.y) < 7) { grip = { k: 'white', dx: w.x - x, dy: w.y - y }; return; }
      grip = { k: 'aim', x, y, a: S.aim, last: Math.atan2(y - w.y, x - w.x), moved: false };
    },
    move(x, y) {
      const S = A.S; if (!grip || !mine(S)) return;
      if (grip.k === 'pull') { const was = power; power = clamp((y - grip.y) / PULL, 0, 1); if (Math.floor(was * 8) !== Math.floor(power * 8)) haptic(4); return; }
      x -= RAIL; y -= RAIL; const w = white(S);
      if (grip.k === 'white') { if (place(S, x + grip.dx, y + grip.dy)) A.touch(); return; }
      if (!grip.moved && Math.hypot(x - grip.x, y - grip.y) < 1.6) return;
      grip.moved = true;
      // the aim turns by as much as the finger goes round the white, so a
      // finger further away turns it more finely
      if (Math.hypot(x - w.x, y - w.y) < 4) { grip.last = null; return; }
      const a = Math.atan2(y - w.y, x - w.x); if (grip.last != null) S.aim += Math.atan2(Math.sin(a - grip.last), Math.cos(a - grip.last)); grip.last = a;
    },
    up(x, y) {
      const S = A.S, g = grip; grip = null; if (!g || !mine(S)) return;
      if (g.k === 'pull') { const p = power; power = 0; if (p > .05) fire(p); return; }
      if (g.k === 'aim' && !g.moved) { const w = white(S); if (Math.hypot(g.x - w.x, g.y - w.y) > 3) { S.aim = Math.atan2(g.y - w.y, g.x - w.x); sfx.tap(); } }
      A.save();
    },
    cancel() { grip = null; power = 0; },
    repeats: true, keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '],
    key(k, down) {
      const S = A.S; if (!down || !mine(S)) return;
      if (k === ' ') fire(power || .5); else if (k === 'ArrowUp' || k === 'ArrowDown') power = clamp((power || .5) + (k === 'ArrowUp' ? .05 : -.05), .05, 1); else S.aim += k === 'ArrowLeft' ? -.012 : .012;
    },
  });
  const inkOf = (k) => k === 'sun' ? 'mustard' : k === 'moon' ? 'lilac' : 'cb-ink';
  const who = (S, G) => S.over ? 'over' : LEVELS[G.level].casual ? 'player ' + (S.turn + 1) : S.turn ? FOES[G.level][1] : 'yours';
  // point the cue at something worth hitting when it's your go
  function face(S) { const w = white(S); let best = null; for (const b of S.balls) if (!b.out && b.k !== 'white' && (S.group[S.turn] ? (left(S, S.turn) ? b.k === S.group[S.turn] : b.k === 'black') : b.k !== 'black')) { const d = Math.hypot(b.x - w.x, b.y - w.y); if (!best || d < best[0]) best = [d, b]; } if (best) S.aim = Math.atan2(best[1].y - w.y, best[1].x - w.x); }
  function guide(p, S, w) {
    const c = p.c, cx = Math.cos(S.aim), cy = Math.sin(S.aim), m = meets(w.x, w.y, S.aim, R, S.balls.filter(b => b !== w)), L = LEVELS[S.level];
    const wall = Math.min(cx > 0 ? (W - R - w.x) / cx : cx < 0 ? (R - w.x) / cx : 1e9, cy > 0 ? (H - R - w.y) / cy : cy < 0 ? (R - w.y) / cy : 1e9);
    const l = Math.max(0, m && m[0] < wall ? m[0] : wall), x = w.x + cx * l, y = w.y + cy * l;
    c.setLineDash([.1, 2.4]); p.path([[w.x + cx * R, w.y + cy * R], [x, y]], 3, 'cb-light'); c.setLineDash([]);
    c.beginPath(); c.arc(x, y, R, 0, p.TAU); p.line(2, 'cb-light');
    if (m && m[0] < wall && S.phase === 'aim') { c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip(); const b = m[1], d = Math.hypot(b.x - x, b.y - y) || 1, nx = (b.x - x) / d, ny = (b.y - y) / d; p.path([[b.x + nx * R, b.y + ny * R], [b.x + nx * (R + L.aim), b.y + ny * (R + L.aim)]], 2.5, 'cb-light'); c.restore(); }
  }
  function cue(p, S, w) {
    const pull = S.phase === 'roll' ? -1 : (S.phase === 'think' ? back : power) * 13, a = S.aim, x = S.phase === 'roll' ? hitAt[0] : w.x, y = S.phase === 'roll' ? hitAt[1] : w.y; if (S.phase !== 'roll') hitAt = [w.x, w.y];
    p.c.globalAlpha = S.phase === 'roll' ? hit : 1;
    p.at(x, y, a, () => { const d = R + 1.2 + pull; p.shape([[-d, -.55], [-d - 46, -1.25], [-d - 46, 1.25], [-d, .55]], 'mustard', 2); p.shape([[-d, -.55], [-d - 1.8, -.6], [-d - 1.8, .6], [-d, .55]], 'cb-light', 1.6); p.shape([[-d - 30, -1], [-d - 46, -1.25], [-d - 46, 1.25], [-d - 30, 1]], 'brown', 2); });
    p.c.globalAlpha = 1;
  }
  let hitAt = [0, 0];
  function ball(p, b) {
    const c = p.c; c.beginPath(); c.arc(b.x + .5, b.y + .6, R, 0, p.TAU); c.fillStyle = p.mix(p.ink('moss'), p.ink('cb-ink'), .6); c.fill();
    if (b.k === 'moon') { p.disc(b.x, b.y, R, 'cb-light', 0); c.save(); c.beginPath(); c.arc(b.x, b.y, R, 0, p.TAU); c.clip(); p.box(b.x - R, b.y - R * .48, R * 2, R * .96, 0, 'lilac', 1.6); c.restore(); p.disc(b.x, b.y, R, null, 2); return; }
    p.disc(b.x, b.y, R, b.k === 'sun' ? 'mustard' : b.k === 'black' ? 'cb-ink' : 'cb-light', 2);
    if (b.k === 'sun') p.disc(b.x, b.y, R * .36, 'cb-light', 1.4);
    if (b.k === 'black') p.disc(b.x - .6, b.y - .7, R * .24, 'cb-light', 0);
  }
  A.ready();
  return () => A.dispose();
}
