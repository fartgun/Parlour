// Ping pong against an animal, or two people with a finger each. The ball's
// flight and the animal are in rules.js.
import { arcade, scoreboard, sfx, haptic } from '../../core/arcade.js';
import { noteFeat } from '../../core/achievements.js';
import { animalSVG } from '../../core/cardbacks.js';
import { W, H, OUT, LEVELS, FOES, newGame, step, ballAt } from './rules.js';

const I = 'var(--cb-ink,var(--ink))', S3 = `stroke="${I}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`, P = 'var(--cb-light,var(--paper))';
const mini = (s) => `<svg viewBox="0 0 84 60" style="width:84px;height:60px">${s}</svg>`;
const bat = (x, y, c = 'tomato', w = 32) => `<rect x="${x - 3}" y="${y}" width="6" height="13" rx="2" fill="var(--brown)" ${S3}/><rect x="${x - w / 2}" y="${y - 5}" width="${w}" height="10" rx="5" fill="var(--${c})" ${S3}/>`;
const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="5" fill="${P}" ${S3}/>`;
const INTRO = [
  { art: mini(bat(42, 38) + dot(42, 16) + `<path d="M16 38H6m4-4-4 4 4 4m58-4h10m-4-4 4 4-4 4" fill="none" ${S3}/>`), text: 'Slide a finger to move your bat. It hits by itself when it meets the ball.' },
  { art: mini(bat(38, 42) + dot(49, 28) + `<path d="M53 22 68 6m-9 0h9v9" fill="none" ${S3}/>`), text: 'Meet the ball with the side of the bat to send it that way. The middle hits fastest.' },
  { art: mini(bat(48, 42) + `<path d="M12 42h14m-5-5 5 5-5 5M46 30Q74 20 46 5" fill="none" ${S3}/>` + dot(46, 6)), text: 'Move as you hit and the ball curves. Miss it and they get the point.' },
];
const PAD = 9, EDGE = 13, WIDE = W + PAD * 2, TALL = H + EDGE * 2;

export function mount(root, { exit }) {
  const head = scoreboard(FOES);
  const tail = []; let kick = [0, 0], way = 0;
  const pair = () => LEVELS[A.level].casual;
  const steer = (x, y) => { const S = A.S, i = pair() && y < TALL / 2 ? 1 : 0; S.bats[i].to = x - PAD; };
  const A = arcade(root, {
    id: 'pingpong', title: 'Table Tennis', noun: 'match', levels: LEVELS, exit, intro: INTRO, head: head.el, many: true,
    wide: WIDE, tall: TALL, live: true, startSub: 'Slide a finger to move your bat', aria: 'Left and right arrow keys move your bat.',
    fresh: newGame, fits: (S) => Array.isArray(S.bats),
    stats: (S, G) => [['first to', LEVELS[G.level].to], ['rally', S.rally], ['longest', S.longest]],
    onPaint(S, G) { head.paint(G.level, S.score, S.over ? null : S.serve, S.over ? ['', ''] : S.serve ? ['', 'serving'] : ['serving', '']); },
    onNew() { tail.length = 0; },
    step(S) {
      if (way) S.bats[0].to = Math.max(3, Math.min(W - 3, S.bats[0].x + way * 1.1));
      kick = kick.map(k => Math.max(0, k - 1 / 14));
      const o = step(S, 1 / 120), b = ballAt(S);
      tail.push([b.x, b.y - b.z]); if (tail.length > 14 || S.phase === 'serve') tail.shift();
      if (!o) return;
      const x = b.x + PAD, y = b.y + EDGE;
      if (o.e === 'hit') { kick[o.side] = 1; sfx.clack(); if (!o.side || pair()) haptic(o.sweet ? 14 : 7); if (o.sweet) { A.fx.ring(x, y, 6, 'mustard'); sfx.pick(); } if (S.rally && S.rally % 10 === 0) A.fx.say(WIDE / 2, TALL / 2, S.rally + ' in a row', 'mustard', 8); A.stats(); }
      if (o.e === 'bounce') sfx.tink();
      if (o.e === 'miss') { if (o.side && !pair()) { sfx.score(S.score[0] % 8); haptic(16); } else { sfx.nope(); haptic(30); } A.fx.say(WIDE / 2, o.side ? TALL * .3 : TALL * .7, 'Missed', o.side ? 'mustard' : 'tomato', 9); }
      if (o.e === 'point' || o.e === 'over') { noteRally(S); A.paint(); A.save(); }
      if (o.e === 'over') {
        const foe = FOES[S.level]?.[1]; if (!o.side) sfx.peak();
        A.end(o.side, { win: { title: 'Match point!', stamp: `${S.score[0]} to ${S.score[1]}`, line: `The longest rally was ${S.longest}.` }, lose: { title: `${foe} wins.`, body: `${S.score[1]} to ${S.score[0]}. Get under the ball early, then nudge it wide.` } });
      }
    },
    ground(p) {
      p.box(-3, -3, WIDE + 6, TALL + 6, 0, p.mix(p.ink('brown'), p.ink('cb-light'), .45), 0); p.dots(0, 0, WIDE, TALL, p.mix(p.ink('brown'), p.ink('cb-light'), .58), 9, 1.6);
      p.box(PAD + 1.6, EDGE + 2.2, W, H, 1, 'cb-ink', 0); p.box(PAD, EDGE, W, H, 1, 'teal', 3); p.c.strokeStyle = p.ink('cb-light'); p.c.lineWidth = p.px(3); p.c.strokeRect(PAD + 1.6, EDGE + 1.6, W - 3.2, H - 3.2);
      p.path([[PAD + W / 2, EDGE + 1.6], [PAD + W / 2, EDGE + H - 1.6]], 2, 'cb-light');
    },
    draw(p, S) {
      const c = p.c, L = LEVELS[S.level], b = ballAt(S), foe = (FOES[S.level] || ['robin'])[0];
      c.save(); c.translate(PAD, EDGE);
      const paddle = (i) => {
        const q = S.bats[i], half = i ? L.foe : L.bat, d = i ? -1 : 1, y = (i ? -OUT : H + OUT) - d * kick[i] * 1.6;
        p.at(q.x, y, Math.max(-.3, Math.min(.3, q.v * .002)) * d, () => {
          p.box(-1.3, d > 0 ? 1.5 : -6.5, 2.6, 5, .8, 'brown', 2.2); p.box(-half, -1.9, half * 2, 3.8, 1.9, i ? 'lilac' : 'tomato', 2.6); p.path([[-half * .28, 0], [half * .28, 0]], 2.4, 'cb-light');
        });
      };
      paddle(1); if (!L.casual) p.pic('pp' + foe, animalSVG(foe), S.bats[1].x, -OUT - 3.2, 9); paddle(0);
      const net = () => { p.box(-3, H / 2 - 1.1, W + 6, 2.2, .6, 'cb-light', 2.2); for (let x = 1; x < W; x += 3) p.path([[x, H / 2 - .8], [x, H / 2 + .8]], 1.2); };
      const over = b.z > 1.6; if (over) net();
      if (S.b) { c.beginPath(); c.ellipse(b.x + b.z * .35, b.y + b.z * .2, 1.9, 1.3, 0, 0, p.TAU); c.fillStyle = p.mix(p.ink('teal'), p.ink('cb-ink'), .45); if (b.x > 0 && b.x < W && b.y > 0 && b.y < H) c.fill(); }
      if (S.phase === 'fly') tail.forEach(([x, y], i) => { c.globalAlpha = i / tail.length * .4; p.disc(x, y, 1.7 * i / tail.length, 'cb-light', 0); }); c.globalAlpha = 1;
      p.disc(b.x, b.y - b.z, 2.2 + b.z * .11, 'cb-light', 2.4);
      if (!over) net();
      c.restore();
    },
    down: steer, move: steer, hover: steer, cancel() { way = 0; },
    keys: ['ArrowLeft', 'ArrowRight', 'a', 'd'],
    key(k, down) { const d = k === 'ArrowLeft' || k === 'a' ? -1 : 1; way = down ? d : way === d ? 0 : way; },
  });
  const noteRally = (S) => { if (!pair()) noteFeat('pingpong.rally', S.longest); };
  A.ready();
  return () => A.dispose();
}
