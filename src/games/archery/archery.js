// Archery against an animal, or two people on one phone. The wind, the
// scoring and the animal's shots are in rules.js.
import { arcade, scoreboard, sfx, haptic } from '../../core/arcade.js';
import { clamp } from '../../core/chance.js';
import { sway, LIFT } from '../../core/sight.js';
import { noteFeat } from '../../core/achievements.js';
import { WIDE, TALL, TX, TY, BIG, ROUNDS, LEVELS, FOES, FLY, newGame, step, loose, steady, swing, tired, sudden, DRIFT } from './rules.js';

const I = 'var(--cb-ink,var(--ink))', S3 = `stroke="${I}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`, P = 'var(--cb-light,var(--paper))';
const mini = (s) => `<svg viewBox="0 0 84 60" style="width:84px;height:60px">${s}</svg>`;
const butt = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${P}" ${S3}/><circle cx="${x}" cy="${y}" r="${r * .66}" fill="var(--tomato)" ${S3}/><circle cx="${x}" cy="${y}" r="${r * .3}" fill="var(--mustard)" ${S3}/>`;
const INTRO = [
  { art: mini(butt(42, 24, 18) + `<path d="M42 58V46m-7 5 7-6 7 6" fill="none" ${S3}/>`), text: 'Hold to draw the bow. The sight floats above your finger and steadies after a moment.' },
  { art: mini(`<path d="M14 8v46" ${S3}/><path d="M14 10h34l-9 8 9 8H14z" fill="var(--teal)" ${S3}/><path d="M54 40h18m-6-6 6 6-6 6" fill="none" ${S3}/>`), text: 'The flag shows the wind. It carries your arrow that way, so aim off a little.' },
  { art: mini(butt(56, 28, 20) + `<path d="M8 46 50 30" ${S3}/><path d="M4 42l6 3 1 7 7-7z" fill="var(--lilac)" ${S3}/>`), text: 'Let go to shoot. Three arrows a turn, three turns each. Most points wins.' },
];

export function mount(root, { exit }) {
  const head = scoreboard(FOES);
  let grip = null, tip = false, keys = null, thud = 0, wave = 0;
  const mine = (S) => A.live() && S.phase === 'aim';
  const sight = (S) => { const [dx, dy] = sway(S.held / 120 + S.mood, steady(S)); return [clamp(grip.x + dx, 0, WIDE), clamp(grip.y + dy, 0, TALL)]; };
  const go = () => { const S = A.S, p = grip && sight(S); grip = keys = null; if (!p || !mine(S)) return; tip = false; A.touch(); if (loose(S, p[0] - TX - swing(S), p[1] - TY)) { sfx.swoop(); haptic(10); A.paint(); A.wake(); } };
  const drop = () => { grip = keys = null; if (A.S.phase === 'aim') A.S.held = 0; };
  const A = arcade(root, {
    id: 'archery', title: 'Archery', noun: 'match', levels: LEVELS, exit, intro: INTRO, head: head.el,
    wide: WIDE, tall: TALL, aria: 'Arrow keys move the sight, space shoots.',
    fresh: newGame, fits: (S) => Array.isArray(S.arrows),
    busy: (S) => !!grip || (S.phase !== 'aim' && !S.over),
    hints: { easy: null, medium: 5, hard: 3, pair: null },
    onHint() { if (!mine(A.S)) { sfx.nope(); return false; } tip = true; sfx.hint(); },
    stats: (S, G) => [['round', sudden(S) ? 'decider' : `${Math.min(ROUNDS, Math.floor(S.shots[S.turn] / 3) + 1)}/${ROUNDS}`], ['wind', S.wind ? `${Math.abs(S.wind)} ${S.wind < 0 ? 'left' : 'right'}` : 'none'], ['arrow', S.phase === 'rest' ? '-' : sudden(S) ? 1 : S.shots[S.turn] % 3 + 1]],
    onPaint(S, G) { const last = (i) => S.ends[i].slice(-3).join(' '); head.paint(G.level, S.score, S.over ? null : S.turn, [last(0), last(1)]); },
    onNew() { grip = keys = null; tip = false; },
    step(S) {
      if (grip && S.phase === 'aim') {
        S.held++; if (S.held === 108) sfx.tink(); if (tired(S) > 0 && S.held % 16 === 0) haptic(4);
        if (keys) { grip.x = clamp(grip.x + keys.x * .34, 4, WIDE - 4); grip.y = clamp(grip.y + keys.y * .34, 4, TALL - 24); }
      }
      thud = Math.max(0, thud - 1 / 18); wave += 1 / 120;
      const o = step(S); if (!o) return;
      if (o.e === 'shoot') sfx.swoop();
      if (o.a) {
        const x = TX + (S.at || 0) + o.a.x, y = TY + o.a.y; thud = 1;
        if (o.a.n) { sfx.stamp(1); A.fx.say(x, y - 6, o.a.n === 10 ? 'Ten!' : String(o.a.n), o.a.n > 8 ? 'mustard' : 'cb-light', o.a.n === 10 ? 13 : 10); if (o.a.n > 8) { A.fx.spray(x, y, 14, ['mustard', 'tomato']); sfx.score(o.a.n - 5); } haptic(o.a.n > 8 ? 22 : 12); }
        else { sfx.pick(); A.fx.say(clamp(x, 14, WIDE - 14), clamp(y, 10, 90), 'Wide', 'tomato', 9); }
        if (o.a.n === 10 && !o.who && S.level !== 'pair') noteFeat('archery.tens', S.ends[0].filter(n => n === 10).length);
        if (o.tie) A.fx.say(TX, TALL - 40, 'All square. One arrow each!', 'mustard', 6);
      }
      if (o.e !== 'shoot') { A.paint(); A.save(); }
      if (o.e === 'over') { const foe = FOES[S.level]?.[1], [a, b] = S.score; if (a > b) sfx.peak(); A.end(a > b ? 0 : 1, { delay: 1100, win: { delay: 1100, title: 'Bullseye.', stamp: `${a} to ${b}`, line: a - b < 4 ? 'By a feather.' : '' }, lose: { delay: 1100, title: `${foe} wins ${b} to ${a}.`, body: 'Wait for the sight to settle, and mind the flag.' } }); }
    },
    ground(p) {
      const c = p.c; p.box(-3, -3, WIDE + 6, TALL, 0, p.mix(p.ink('sky'), p.ink('cb-light'), p.inks.dark ? .75 : .5), 0); p.dots(0, 0, WIDE, 70, p.mix(p.ink('sky'), p.ink('cb-light'), .38), 9, 1.6);
      for (const [x, y, r] of [[8, 84, 22], [92, 86, 26], [40, 92, 24], [66, 94, 22]]) p.disc(x, y, r, 'ground2');
      p.box(-3, 82, WIDE + 6, 60, 0, 'ground'); for (let i = 0; i < 14; i++) { const x = (i * 37) % 100, y = 88 + (i * 23) % 36; p.path([[x - 1.6, y - 2.4], [x, y], [x + 1.6, y - 2.4]], 1.8, 'moss'); }
      for (const d of [-1, 1]) p.path([[TX + d * 9, TY + 8], [TX + d * 20, 90]], 9); for (const d of [-1, 1]) p.path([[TX + d * 9, TY + 8], [TX + d * 20, 90]], 5, 'brown');
    },
    draw(p, S) {
      const c = p.c, off = S.phase === 'aim' || S.phase === 'think' ? swing(S) : S.at || 0;
      if (LEVELS[S.level].swing) p.path([[TX, -2], [TX + off, TY - BIG]], 2.6, 'cb-ink');
      p.at(TX + off, TY, thud * Math.sin(thud * 16) * .03, () => {
        p.disc(1.4, 1.8, BIG, p.mix(p.ink('moss'), p.ink('cb-ink'), .5), 0);
        ['cb-light', 'cb-light', 'cb-ink', 'cb-ink', 'teal', 'teal', 'tomato', 'tomato', 'mustard', 'mustard'].forEach((col, i) => { p.disc(0, 0, BIG * (10 - i) / 10, col, i % 2 ? 1.2 : 2.4); if (col === 'cb-ink' && i === 3) { c.beginPath(); c.arc(0, 0, BIG * .7, 0, p.TAU); p.line(1.2, 'cb-light'); } });
        p.path([[-.8, 0], [.8, 0]], 1.4); p.path([[0, -.8], [0, .8]], 1.4);
        S.arrows.forEach((a, i) => { if (i === S.arrows.length - 1 && S.phase === 'fly') return; if (a.n) stuck(p, a.x, a.y, S.turn ? 'lilac' : 'tomato'); });
      });
      // a hint rings the spot to aim at in this wind
      if (tip && S.phase === 'aim') { const x = TX + off - S.wind * DRIFT; for (const [lw, col] of [[7, 'cb-ink'], [3.5, 'mustard']]) { c.beginPath(); c.arc(x, TY, 4, 0, p.TAU); p.line(lw, col); } }
      // the flag: longer and flatter the harder it blows
      const w = S.wind, d = Math.sign(w) || 1, n = Math.abs(w), len = 6 + n * 2.4, sag = n ? 4.5 - n * .8 : 8, fl = p.calm ? 0 : Math.sin(wave * 5) * .8;
      p.path([[88, 104], [88, 78]], 3.4); p.shape([[88, 79], [88 + d * len * .5, 79 + sag * .5 + fl], [88 + d * (n ? len : 3), 79 + sag], [88 + d * (n ? len : 3), 85 + sag], [88 + d * len * .5, 85 + sag * .5 + fl], [88, 86]].map(([x, y]) => [Math.min(99, x), y]), 'teal');
      p.box(76, 104, 22, 9.5, 2, 'cb-light', 2.2); if (n) { const x = 87 - d * 8, y = 108.8; p.path([[x, y], [x + d * 6, y]], 3); p.path([[x + d * 3.6, y - 2.2], [x + d * 6, y], [x + d * 3.6, y + 2.2]], 3); p.words(String(n), 87 + d * 4, y + .2, 7); } else p.words('calm', 87, 109, 5.5);
      if (S.phase === 'fly') { const a = S.arrows[S.arrows.length - 1], t = Math.min(1, S.wait / FLY), x = TX + (TX + off + a.x - TX) * t - w * Math.sin(t * Math.PI) * .8, y = 112 + (TY + a.y - 112) * t - Math.sin(t * Math.PI) * 14, z = 1.9 - t * 1.1; p.at(x, y, 0, () => { p.path([[0, 0], [0, 12]], 3 * z, 'cb-ink'); p.path([[0, 1], [0, 11]], 1.4 * z, 'brown'); p.shape([[0, 9], [-1.8, 12], [-1.8, 14.5], [0, 13], [1.8, 14.5], [1.8, 12]], S.turn ? 'lilac' : 'tomato', 1.8); }, z); }
      const s = grip && mine(S) ? sight(S) : null, t = S.phase === 'think' ? Math.min(1, S.wait / 70) : s ? Math.min(1, S.held / 60) : 0;
      bow(p, S, t, s);
      if (s) for (const [lw, col] of [[6.5, 'cb-light'], [3.2, tired(S) > 0 ? 'tomato' : 'cb-ink']]) { const r = 3 + steady(S) * .5; c.beginPath(); c.arc(s[0], s[1], r, 0, p.TAU); p.line(lw, col); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.path([[s[0] + dx * r * .55, s[1] + dy * r * .55], [s[0] + dx * (r + 2.6), s[1] + dy * (r + 2.6)]], lw, col); }
    },
    down(x, y) { const S = A.S; if (mine(S)) { keys = null; S.held = 0; grip = { x, y: y - LIFT }; sfx.tap(); } },
    move(x, y) { if (grip && !keys) { grip.x = x; grip.y = y - LIFT; } },
    up() { if (grip && !keys) { if (A.S.held > 20) go(); else drop(); } }, cancel: drop,
    keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '],
    key(k, down) {
      const S = A.S; if (!mine(S)) return;
      const draw = () => { keys = { x: 0, y: 0 }; S.held = 0; grip = { x: TX, y: TY }; };
      if (k === ' ') { if (down) { if (keys && grip) go(); else draw(); } return; }
      if (!keys || !grip) draw();
      const ax = k === 'ArrowLeft' || k === 'ArrowRight' ? 'x' : 'y', d = k === 'ArrowLeft' || k === 'ArrowUp' ? -1 : 1; if (down) keys[ax] = d; else if (keys[ax] === d) keys[ax] = 0;
    },
  });
  function stuck(p, x, y, col) { p.path([[x, y], [x + 2.6, y + 6]], 3); p.path([[x, y], [x + 2.6, y + 6]], 1.2, 'brown'); p.at(x + 2.6, y + 6, -.4, () => p.shape([[0, -1.5], [-1.7, 1], [-1.7, 3.6], [0, 2.2], [1.7, 3.6], [1.7, 1]], col, 1.8)); p.disc(x, y, .8, 'cb-ink', 0); }
  function bow(p, S, t, s) {
    const c = p.c, x = 50 + (s ? (s[0] - 50) * .3 : 0), y = 112, pull = t * 9, bend = t * 3;
    p.path([[x - 25 + bend, y + 5], [x, y + 5 + pull], [x + 25 - bend, y + 5]], 1.8);
    if (S.phase !== 'fly' && S.phase !== 'rest' && !S.over) { p.path([[x, y - 13 + pull * .7], [x, y + 5 + pull]], 5); p.path([[x, y - 12 + pull * .7], [x, y + 4 + pull]], 2.4, 'brown'); p.shape([[x, y - 18 + pull * .7], [x - 2, y - 12 + pull * .7], [x + 2, y - 12 + pull * .7]], 'cb-light', 2); p.shape([[x, y + pull], [x - 2.2, y + 3 + pull], [x - 2.2, y + 6 + pull], [x, y + 4.4 + pull], [x + 2.2, y + 6 + pull], [x + 2.2, y + 3 + pull]], S.turn ? 'lilac' : 'tomato', 1.8); }
    for (const [w, col] of [[9, 'cb-ink'], [5, 'brown']]) { c.beginPath(); c.moveTo(x - 25 + bend, y + 5); c.quadraticCurveTo(x - 17, y - 6, x, y - 5); c.quadraticCurveTo(x + 17, y - 6, x + 25 - bend, y + 5); p.line(w, col); }
    p.box(x - 4, y - 7, 8, 4.4, 1.4, 'mustard', 2.2);
  }
  A.ready();
  return () => A.dispose();
}
