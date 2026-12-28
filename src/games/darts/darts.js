// Darts against an animal, or two people on one phone. Scoring and the
// animal's throws are in rules.js.
import { arcade, scoreboard, sfx, haptic } from '../../core/arcade.js';
import { clamp } from '../../core/chance.js';
import { sway, LIFT } from '../../core/sight.js';
import { noteFeat } from '../../core/achievements.js';
import { WIDE, TALL, CX, CY, RING, ORDER, LEVELS, FOES, FLY, newGame, step, toss, best, bed, nameOf } from './rules.js';

const I = 'var(--cb-ink,var(--ink))', S3 = `stroke="${I}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`, P = 'var(--cb-light,var(--paper))';
const mini = (s) => `<svg viewBox="0 0 84 60" style="width:84px;height:60px">${s}</svg>`;
const aim = (x, y) => `<circle cx="${x}" cy="${y}" r="8" fill="none" ${S3}/><path d="M${x - 12} ${y}h7m10 0h7M${x} ${y - 12}v7m0 10v7" ${S3}/>`;
const num = (x, y, t, s = 20) => `<text x="${x}" y="${y}" font-family="Bricolage, sans-serif" font-weight="800" font-size="${s}" text-anchor="middle" fill="${I}">${t}</text>`;
const INTRO = [
  { art: mini(aim(42, 18) + `<path d="M42 56V44m-7 5 7-6 7 6" fill="none" ${S3}/>`), text: 'Hold a finger down. The sight floats above it and never stays still.' },
  { art: mini(`<path d="M14 44 40 22" ${S3}/><path d="M10 38l4 6-2 8 10-8z" fill="var(--tomato)" ${S3}/><circle cx="58" cy="22" r="15" fill="var(--mustard)" ${S3}/><circle cx="58" cy="22" r="5" fill="var(--tomato)" ${S3}/>`), text: 'Let go to throw. You get three darts a turn.' },
  { art: mini(num(22, 38, '20') + `<path d="M36 31h12m-5-5 5 5-5 5" fill="none" ${S3}/>` + num(64, 38, '0', 26)), text: 'Count down to exactly nothing. Go past it and that turn scores nothing.' },
];
const SLICE = Math.PI / 10;

export function mount(root, { exit }) {
  const head = scoreboard(FOES);
  let grip = null, mark = null, keys = null, thud = 0, slip = null;
  // words go in the tray, in place of the darts, and never over the board
  const tray = (text, col, size, hold) => { if (slip) slip.t = 0; slip = A.fx.say(CX, TALL - 13.5, text, col, size, hold); };
  const mine = (S) => A.live() && S.phase === 'aim';
  const sight = (S) => { if (!grip) return null; const [dx, dy] = sway(grip.t, LEVELS[S.level].sway, S.turnSeed + S.thrown[S.turn]); return [clamp(grip.x + dx, 0, WIDE), clamp(grip.y + dy, 0, TALL)]; };
  const go = () => { const S = A.S, p = sight(S); grip = null; mark = null; if (!p || !mine(S)) return; A.touch(); if (toss(S, ...p)) { sfx.lob(); haptic(8); A.paint(); A.wake(); } };
  const A = arcade(root, {
    id: 'darts', title: 'Darts', noun: 'game', levels: LEVELS, exit, intro: INTRO, head: head.el,
    wide: WIDE, tall: TALL, aria: 'Arrow keys move the sight, space throws.',
    fresh: newGame, fits: (S) => Array.isArray(S.darts),
    busy: (S) => !!grip || (S.phase !== 'aim' && !S.over),
    hints: { easy: null, medium: 6, hard: 4, pair: null },
    onHint() { const S = A.S; if (!mine(S)) { sfx.nope(); return false; } const [n, t] = best(S.left[S.turn], LEVELS[S.level].double); mark = { n, t, x: bed(n, t) }; tray(nameOf({ n, times: t, score: n * t }), 'mustard', 8, 2); sfx.hint(); },
    stats: (S, G) => [['from', LEVELS[G.level].from], ['darts', S.thrown[0]], ...(LEVELS[G.level].double ? [['finish', 'double']] : [])],
    onPaint(S, G) { const got = S.start - S.left[S.turn], sub = (i) => S.turn === i && !S.over ? (S.bust ? 'bust' : S.darts.length ? 'scored ' + got : i && !LEVELS[G.level].casual ? 'aiming' : '3 darts') : ''; head.paint(G.level, S.left, S.over ? null : S.turn, [sub(0), sub(1)]); },
    onNew() { grip = mark = keys = slip = null; },
    step(S) {
      if (grip) { grip.t += 1 / 120; if (keys) { grip.x = clamp(grip.x + keys.x * .32, 4, WIDE - 4); grip.y = clamp(grip.y + keys.y * .32, 4, TALL - 24); } }
      thud = Math.max(0, thud - 1 / 16);
      const o = step(S); if (!o) return;
      if (o.e === 'throw') { sfx.lob(); return; }
      if (o.d) {
        thud = 1; sfx.place(); if (o.d.score) sfx.stamp(1); haptic(o.who && S.level !== 'pair' ? 5 : 12);
        const big = o.d.times > 1; A.fx.say(o.d.x, o.d.y - 5, nameOf(o.d), big ? 'tomato' : 'mustard', big ? 9 : 7); if (big) { A.fx.ring(o.d.x, o.d.y, 7, 'mustard'); A.fx.spray(o.d.x, o.d.y, 10, ['tomato', 'mustard']); sfx.score(5); }
      }
      if (o.e === 'bust') { tray('Bust', 'tomato', 9, 1.6); if (!o.who || S.level === 'pair') sfx.nope(); }
      if (o.total != null) { tray(`${o.total} this turn`, 'mustard', 7, 1.6); if (!o.who && S.level !== 'pair') noteFeat('darts.turn', o.total); }
      if (o.e !== 'throw') { A.paint(); A.save(); }
      if (o.e === 'over') { const foe = FOES[S.level]?.[1]; if (!o.who) sfx.peak(); A.fx.shake(); A.end(o.who, { win: { title: 'Checked out!', stamp: 'Nothing left', fewest: S.thrown[0], countName: 'darts' }, lose: { title: `${foe} got there first.`, body: `You had ${S.left[0]} left.` } }); }
    },
    ground(p) {
      const c = p.c, wall = p.mix(p.ink('brown'), p.ink('cb-light'), .5);
      p.box(-3, -3, WIDE + 6, TALL + 6, 0, wall, 0); for (let y = 0; y < TALL; y += 12) p.path([[0, y], [WIDE, y]], 1.6, p.mix(p.ink('brown'), p.ink('cb-light'), .7));
      p.disc(CX + 1.6, CY + 2, 47, p.mix(p.ink('brown'), p.ink('cb-ink'), .5), 0); p.disc(CX, CY, 47, 'cb-ink');
      const ring = (r0, r1, a, col) => { c.beginPath(); c.arc(CX, CY, r1, a - SLICE / 2 - Math.PI / 2, a + SLICE / 2 - Math.PI / 2); c.arc(CX, CY, r0, a + SLICE / 2 - Math.PI / 2, a - SLICE / 2 - Math.PI / 2, true); c.closePath(); p.fill(col, 1.6); };
      ORDER.forEach((n, i) => {
        const a = i * SLICE, odd = i % 2, plain = odd ? 'cb-light' : p.mix(p.ink('mustard'), p.ink('cb-light'), .75), hot = odd ? 'teal' : 'tomato';
        ring(RING.outer, RING.double[1], a, plain); ring(...RING.treble, a, hot); ring(...RING.double, a, hot);
        p.words(String(n), CX + Math.sin(a) * 43.5, CY - Math.cos(a) * 43.5 + .3, 5, 'cb-light');
      });
      p.disc(CX, CY, RING.outer, 'teal', 1.8); p.disc(CX, CY, RING.bull, 'tomato', 1.8);
      p.box(CX - 25, TALL - 21, 50, 15, 2, 'cb-light');
    },
    draw(p, S) {
      const c = p.c;
      const dart = (x, y, z = 1, a = .5, col = S.turn ? 'lilac' : 'mustard') => p.at(x, y, a, () => { p.path([[0, 0], [0, 6]], 2.4); p.box(-.9, 5, 1.8, 6, .8, 'brown', 2); p.shape([[0, 10], [-2.6, 13.5], [-2.6, 17], [0, 15.4], [2.6, 17], [2.6, 13.5]], col, 2); }, z);
      if (mark) for (const [w, col] of [[7, 'cb-ink'], [3.5, 'mustard']]) { c.beginPath(); c.arc(mark.x[0], mark.x[1], 5, 0, p.TAU); p.line(w, col); }
      S.darts.forEach((d, i) => {
        const last = i === S.darts.length - 1; if (last && S.phase === 'fly') { const t = Math.min(1, S.wait / FLY), x = CX + (d.x - CX) * t, y = TALL + 8 + (d.y - TALL - 8) * t - Math.sin(t * Math.PI) * 12; dart(x, y, 2.2 - t * 1.2, .1 + t * .4); return; }
        dart(d.x, d.y, 1, .5 + (last ? Math.sin(thud * 14) * thud * .14 : 0));
      });
      // the darts still in hand
      if (!(slip?.t > 0)) for (let i = 0; i < 3; i++) { c.globalAlpha = i < 3 - S.darts.length ? 1 : .18; p.at(CX - 15 + i * 15, TALL - 13.5, -Math.PI / 2, () => { p.at(0, -7, 0, () => { p.path([[0, 0], [0, 5]], 2); p.box(-.8, 4, 1.6, 4, .6, 'brown', 1.8); p.shape([[0, 7], [-2.2, 9.6], [-2.2, 12.4], [0, 11.2], [2.2, 12.4], [2.2, 9.6]], S.turn ? 'lilac' : 'mustard', 1.8); }); }); } c.globalAlpha = 1;
      const s = grip && mine(S) && sight(S);
      if (s) for (const [w, col] of [[6, 'cb-light'], [3, 'cb-ink']]) { c.beginPath(); c.arc(s[0], s[1], 4.6, 0, p.TAU); p.line(w, col); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.path([[s[0] + dx * 2, s[1] + dy * 2], [s[0] + dx * 7, s[1] + dy * 7]], w, col); if (w === 3) p.disc(s[0], s[1], .7, 'tomato', 0); }
    },
    down(x, y) { if (mine(A.S)) { keys = null; grip = { x, y: y - LIFT, t: 0 }; sfx.tap(); } },
    move(x, y) { if (grip && !keys) { grip.x = x; grip.y = y - LIFT; } },
    up() { if (grip && !keys) go(); }, cancel() { grip = null; keys = null; },
    keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '],
    key(k, down) {
      if (!mine(A.S)) return;
      if (k === ' ') { if (down) { if (keys && grip) go(); else { keys = { x: 0, y: 0 }; grip = { x: CX, y: CY, t: 0 }; } } return; }
      if (!keys || !grip) { keys = { x: 0, y: 0 }; grip = { x: CX, y: CY, t: 0 }; }
      const ax = k === 'ArrowLeft' || k === 'ArrowRight' ? 'x' : 'y', d = k === 'ArrowLeft' || k === 'ArrowUp' ? -1 : 1; if (down) keys[ax] = d; else if (keys[ax] === d) keys[ax] = 0;
    },
  });
  A.ready();
  return () => A.dispose();
}
