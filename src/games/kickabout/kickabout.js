// Kickabout against an animal, or two people on one phone. The pitch, the
// goals and the animal's thinking are in rules.js.
import { arcade, scoreboard, sfx, haptic } from '../../core/arcade.js';
import { clamp } from '../../core/chance.js';
import { animalSVG } from '../../core/cardbacks.js';
import { critterAgainst, critterName } from '../../core/critters.js';
import { W, H, GOAL, PR, BR, CUT, TO, LEVELS, FOES, newGame, step, flick, ball, advise } from './rules.js';

const I = 'var(--cb-ink,var(--ink))', S3 = `stroke="${I}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`, P = 'var(--cb-light,var(--paper))';
const mini = (s) => `<svg viewBox="0 0 84 60" style="width:84px;height:60px">${s}</svg>`;
const man = (x, y, c, a) => `<circle cx="${x}" cy="${y}" r="12" fill="var(--${c})" ${S3}/>${animalSVG(a).replace('<svg ', `<svg x="${x - 9}" y="${y - 9}" width="18" height="18" `)}`;
const foot = (x, y) => `<circle cx="${x}" cy="${y}" r="7" fill="${P}" ${S3}/><circle cx="${x}" cy="${y}" r="2.4" fill="${I}"/>`;
const INTRO = [
  { art: mini(man(26, 24, 'mustard', 'cat') + `<path d="M32 34 46 52m0-9v9h-9" fill="none" ${S3}/><path d="M38 14 56 6" fill="none" ${S3} stroke-dasharray="1 6"/>`), text: 'Pull one of your players back like a slingshot, and let go to flick it.' },
  { art: mini(man(18, 42, 'mustard', 'cat') + foot(38, 28) + `<path d="M50 6h28M50 6v8m28-8v8M46 22l12-8" fill="none" ${S3}/>`), text: `Knock the ball into the top goal. First to ${TO} goals wins.` },
  { art: mini(man(24, 30, 'mustard', 'cat') + man(60, 30, 'lilac', 'bear') + `<path d="M38 26h8M46 34h-8" fill="none" ${S3}/>`), text: 'You take turns, one flick each. Mind your own goal.' },
];
const NET = 8, PAD = 4, WIDE = W + PAD * 2, TALL = H + NET * 2, FULL = 26;

export function mount(root, { exit }) {
  const head = scoreboard(FOES);
  let grip = null, tip = null, pick = 1, keyA = -Math.PI / 2, keyP = 0, spin = 0;
  const mine = (S) => A.live() && S.phase === 'aim';
  const pull = (g) => { const d = A.S.discs[g.i], dx = g.x - d.x, dy = g.y - d.y, l = Math.hypot(dx, dy); return { a: Math.atan2(-dy, -dx), p: clamp((l - 3) / FULL, 0, 1) }; };
  const go = (i, a, p) => { A.touch(); tip = null; if (flick(A.S, i, a, p)) { sfx.lob(); haptic(8 + Math.round(p * 12)); A.paint(); A.wake(); } };
  const A = arcade(root, {
    id: 'kickabout', title: 'Kickabout', noun: 'match', levels: LEVELS, exit, intro: INTRO, head: head.el,
    wide: WIDE, tall: TALL, aria: 'Up and down choose a player, left and right turn the aim, hold space for strength.',
    fresh: newGame, fits: (S) => Array.isArray(S.discs),
    busy: (S) => S.phase !== 'aim' && !S.over,
    hints: { easy: null, medium: 5, hard: 3, pair: null },
    onHint() { const S = A.S; if (!mine(S)) { sfx.nope(); return false; } tip = advise(S); pick = tip.i; sfx.hint(); },
    stats: (S, G) => [['kick', S.over ? 'over' : LEVELS[G.level].casual ? 'player ' + (S.turn + 1) : S.turn ? FOES[G.level][1] : 'yours'], ['flicks', S.flicks]],
    onPaint(S, G) { head.paint(G.level, S.score, S.over ? null : S.phase === 'cheer' ? 1 - S.turn : S.turn, LEVELS[G.level].casual ? ['shoots up', 'shoots down'] : ['', '']); },
    onNew() { grip = tip = null; pick = 1; keyP = 0; },
    step(S) {
      const was = ball(S), bx = was.x, by = was.y, o = step(S); spin += Math.hypot(ball(S).x - bx, ball(S).y - by) / BR; if (!o) return;
      if (o.e === 'flick') { sfx.lob(); A.paint(); return; }
      if (o.kick > 12) { sfx.place(); if (o.kick > 70) { sfx.stamp(1); haptic(12); A.fx.spray(ball(S).x + PAD, ball(S).y + NET, 5, 'cb-light', { force: .8 }); } }
      if (o.bump > 20) sfx.clack(); if (o.wall > 50) sfx.pick();
      if (o.e === 'goal') {
        const x = W / 2 + PAD, y = o.who ? TALL - NET : NET, own = o.by !== o.who;
        A.fx.shake(1.2); A.fx.say(x, TALL / 2, own ? 'Own goal!' : 'Goal!', o.who ? 'lilac' : 'mustard', 15); A.fx.spray(x, y, 40, ['mustard', 'tomato', 'teal'], { force: 2 });
        if (o.who && S.level !== 'pair') { sfx.nope(); haptic(40); } else { sfx.peak(); haptic([20, 30, 40]); }
        A.paint(); A.save();
        if (S.over) { const foe = FOES[S.level]?.[1]; A.end(S.over > 0 ? 0 : 1, { delay: 1200, win: { delay: 1200, title: 'Full time!', stamp: `${S.score[0]} to ${S.score[1]}`, line: S.score[1] ? '' : `${foe} never scored.` }, lose: { delay: 1200, title: `${foe} wins ${S.score[1]} to ${S.score[0]}.`, body: 'Keep a player between the ball and your goal.' } }); }
      }
      if (o.e === 'drop') A.fx.say(WIDE / 2, TALL / 2, 'Drop ball', 'mustard', 9);
      if (o.e === 'done' || o.e === 'ready' || o.e === 'drop') { if (S.turn === 0) pick = 1; else pick = 5; keyA = S.turn ? Math.PI / 2 : -Math.PI / 2; A.paint(); A.save(); }
    },
    ground(p) {
      const c = p.c, grass = p.inks.dark ? p.ink('ground') : p.mix(p.ink('moss'), p.ink('cb-light'), .62), pale = p.mix(grass, p.ink('cb-light'), .35);
      p.box(-3, -3, WIDE + 6, TALL + 6, 0, 'teal-deep', 0);
      const line = 'cb-light';
      const pitch = () => { c.beginPath(); [[CUT, 0], [W - CUT, 0], [W, CUT], [W, H - CUT], [W - CUT, H], [CUT, H], [0, H - CUT], [0, CUT]].forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x + PAD, y + NET)); c.closePath(); };
      for (const top of [true, false]) {
        const y = top ? .8 : NET + H - 1; p.box(PAD + W / 2 - GOAL, y, GOAL * 2, NET + .2, 1.5, 'cb-light');
        c.save(); c.beginPath(); c.rect(PAD + W / 2 - GOAL, y, GOAL * 2, NET); c.clip(); for (let i = -3; i < 14; i++) { const x = PAD + W / 2 - GOAL + i * 3; p.path([[x, y], [x + NET, y + NET]], 1.3); p.path([[x + NET, y], [x, y + NET]], 1.3); } c.restore();
      }
      c.save(); pitch(); c.fillStyle = grass; c.fill(); c.clip();
      c.fillStyle = pale; for (let i = 0; i < 10; i += 2) c.fillRect(PAD, NET + i * H / 10, W, H / 10);
      c.strokeStyle = p.ink(line); c.lineWidth = p.px(3);
      c.beginPath(); c.moveTo(PAD, NET + H / 2); c.lineTo(PAD + W, NET + H / 2); c.stroke(); c.beginPath(); c.arc(PAD + W / 2, NET + H / 2, 11, 0, p.TAU); c.stroke();
      for (const y of [0, H - 14]) c.strokeRect(PAD + W / 2 - 19, NET + y, 38, 14);
      c.restore(); pitch(); p.line(3);
      for (const y of [0, H]) { p.path([[PAD + W / 2 - GOAL + 1.2, NET + y], [PAD + W / 2 + GOAL - 1.2, NET + y]], 4, 'cb-light'); for (const x of [-GOAL, GOAL]) p.disc(PAD + W / 2 + x, NET + y, 1.5, 'tomato', 2); }
    },
    draw(p, S) {
      const c = p.c, me = critterName() === (FOES[S.level] || ['robin'])[0] ? null : critterName(), foe = (FOES[S.level] || ['robin'])[0];
      c.save(); c.translate(PAD, NET);
      const aiming = grip && mine(S) ? { i: grip.i, ...pull(grip) } : keyP > 0 && mine(S) ? { i: pick, a: keyA, p: keyP } : tip && mine(S) ? tip : null;
      if (aiming && aiming.p > 0) {
        const d = S.discs[aiming.i], ux = Math.cos(aiming.a), uy = Math.sin(aiming.a), n = 2 + Math.round(aiming.p * 8), col = aiming.p > .75 ? 'tomato' : 'mustard';
        for (let k = 1; k <= n; k++) p.disc(d.x + ux * (PR + k * 3.4), d.y + uy * (PR + k * 3.4), 1.25 - k * .06, col, 1.6);
        if (grip) p.path([[d.x - ux * PR, d.y - uy * PR], [d.x - ux * (PR + aiming.p * 12), d.y - uy * (PR + aiming.p * 12)]], 5, 'cb-ink');
      }
      for (let i = 1; i < S.discs.length; i++) {
        const d = S.discs[i], turn = mine(S) && d.side === S.turn, plan = S.phase === 'think' && S.wait > 60 && S.plan?.i === i;
        c.beginPath(); c.arc(d.x + .7, d.y + .9, PR, 0, p.TAU); c.fillStyle = p.mix(p.ink('moss'), p.ink('cb-ink'), .55); c.fill();
        p.disc(d.x, d.y, PR, d.side ? 'lilac' : 'mustard'); if (turn || plan) { c.beginPath(); c.arc(d.x, d.y, PR + 1.2, 0, p.TAU); p.line(2.4, aiming?.i === i || plan ? 'tomato' : 'cb-light'); }
        if (d.side || !me) p.pic(d.side ? 'k-foe' + foe : 'k-me' + foe, d.side ? animalSVG(foe) : critterAgainst(foe), d.x, d.y, 7.6); else p.animal(me, d.x, d.y, 7.6);
      }
      const b = ball(S);
      c.beginPath(); c.arc(b.x + .5, b.y + .8, BR, 0, p.TAU); c.fillStyle = p.mix(p.ink('moss'), p.ink('cb-ink'), .55); c.fill();
      p.disc(b.x, b.y, BR, 'cb-light', 2.2);
      p.at(b.x, b.y, spin * .35, () => { p.shape([0, 1, 2, 3, 4].map(k => [Math.sin(k * p.TAU / 5) * 1.15, -Math.cos(k * p.TAU / 5) * 1.15]), 'cb-ink', 0); for (let k = 0; k < 5; k++) { const x = Math.sin(k * p.TAU / 5), y = -Math.cos(k * p.TAU / 5); p.path([[x * 1.15, y * 1.15], [x * BR * .85, y * BR * .85]], 1.6); } });
      c.restore();
    },
    down(x, y) {
      const S = A.S; if (!mine(S)) return; x -= PAD; y -= NET; let best = null;
      S.discs.forEach((d, i) => { if (d.side !== S.turn) return; const l = Math.hypot(d.x - x, d.y - y); if (l < 11 && (!best || l < best[0])) best = [l, i]; });
      if (best) { grip = { i: best[1], x: S.discs[best[1]].x, y: S.discs[best[1]].y, dx: S.discs[best[1]].x - x, dy: S.discs[best[1]].y - y }; pick = best[1]; sfx.tap(); haptic(5); }
    },
    move(x, y) { if (!grip) return; const was = pull(grip).p; grip.x = x - PAD + grip.dx; grip.y = y - NET + grip.dy; if (Math.floor(was * 6) !== Math.floor(pull(grip).p * 6)) haptic(4); },
    up() { const g = grip; if (!g) return; grip = null; const { a, p } = pull(g); if (p > .04 && mine(A.S)) go(g.i, a, p); },
    cancel() { grip = null; keyP = 0; },
    repeats: true, keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '],
    key(k, down) {
      const S = A.S; if (!mine(S)) return; const base = S.turn ? 5 : 1; if (pick < base || pick > base + 3) pick = base;
      if (k === ' ') { if (down) keyP = clamp(keyP + .06, .1, 1); else if (keyP) { const p = keyP; keyP = 0; go(pick, keyA, p); } return; }
      if (!down) return;
      if (k === 'ArrowLeft') keyA -= .06; else if (k === 'ArrowRight') keyA += .06; else pick = base + (pick - base + (k === 'ArrowUp' ? 1 : 3)) % 4;
      keyP = Math.max(keyP, .1);
    },
  });
  A.ready();
  return () => A.dispose();
}
