// Totter: pile wooden animals on a log. The physics is in rules.js.
import { arcade, sfx, haptic } from '../../core/arcade.js';
import { clamp } from '../../core/chance.js';
import { animalParts, animalSVG } from '../../core/cardbacks.js';
import { WIDE, TALL, LOG, BLOCKS, LEVELS, newGame, step, drop, turn, heldAt, corners } from './rules.js';

const I = 'var(--cb-ink,var(--ink))', S3 = `stroke="${I}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;
const mini = (s) => `<svg viewBox="0 0 84 60" style="width:84px;height:60px">${s}</svg>`;
const wood = (k, x, y, r = 0, z = 1) => { const b = BLOCKS[k], a = animalParts(k), [fx, fy, fs] = b.face; return `<g transform="translate(${x} ${y}) rotate(${r}) scale(${z})"><path d="M${b.pts.map(p => p.join(' ')).join('L')}z" fill="${a.body}" ${S3}/>${animalSVG(k).replace('<svg ', `<svg x="${fx - fs / 2}" y="${fy - fs / 2}" width="${fs}" height="${fs}" `)}</g>`; };
const log = `<rect x="14" y="47" width="56" height="9" rx="4" fill="var(--brown)" ${S3}/>`;
const INTRO = [
  { art: mini(log + wood('bear', 42, 34) + `<path d="M22 12h40m-34-5-6 5 6 5m28-10 6 5-6 5" fill="none" ${S3}/>`), text: 'Drag to choose the spot and let go to drop the animal.' },
  { art: mini(wood('cat', 24, 30, 0, 1) + wood('cat', 62, 30, 90, 1)), text: 'Turn stands it on another side first. Flat sides stack best.' },
  { art: mini(log + wood('cat', 40, 38) + wood('bunny', 70, 32, 62)), text: 'If even one falls off the log, it’s over.' },
];

export function mount(root, { exit }) {
  let cam = 0, from = null, moved = false, quiet = 0;
  const go = () => { A.touch(); if (drop(A.S)) { sfx.lob(); haptic(8); A.paint(); A.wake(); } };
  const spin = () => { if (A.live() && turn(A.S)) { sfx.flip(); A.touch(); A.wake(); } else sfx.nope(); };
  const A = arcade(root, {
    id: 'totter', title: 'Totter', noun: 'pile', levels: LEVELS, exit, intro: INTRO,
    wide: WIDE, tall: TALL, aria: 'Arrow keys move the animal, up turns it, space drops it.',
    fresh: newGame, fits: (S) => Array.isArray(S.done),
    busy: (S) => S.falling || Math.abs(aim(S) - cam) > .15,
    extra: [{ id: 'turn', icon: 'redeal', label: 'Turn', onClick: spin }],
    onPaint(S) { const b = A?.sh?.play.btns.turn; if (b) b.disabled = !A.live() || !S.held; },
    stats: (S, G) => [['animals', `${S.placed}/${LEVELS[G.level].goal}`], ['high', Math.max(0, Math.round((LOG - S.high) / 2)) + ' cm']],
    step(S) {
      cam += (aim(S) - cam) * .05; quiet = Math.max(0, quiet - 1);
      const o = step(S, 1 / 120); if (!o) return;
      const last = S.done[S.done.length - 1];
      if (o.e === 'thud' && !quiet) { quiet = 10; if (o.hard > 45) { sfx.stamp(1); haptic(10); A.fx.spray(last.x, last.y + 9 - cam, 5, 'cb-light', { force: .8 }); } else sfx.clack(); }
      if (o.e === 'settled') { sfx.score(S.placed % 8); A.paint(); A.save(); }
      if (o.e === 'won') { sfx.peak(); A.fx.spray(last.x, last.y - cam, 30, ['mustard', 'tomato', 'teal'], { force: 1.6 }); A.win({ title: 'Nobody move!', stamp: 'Balanced' }); }
      if (o.e === 'lost') { sfx.tiles(); haptic(60); A.lose({ coast: 1500, title: 'Down they come.', body: `${S.placed} stood, and ${LEVELS[S.level].goal} were wanted.` }); }
    },
    ground(p) {
      const c = p.c, sky = p.mix(p.ink('mustard'), p.ink('cb-light'), p.inks.dark ? .5 : .32);
      c.fillStyle = sky; c.fillRect(0, 0, WIDE, TALL); p.dots(0, 0, WIDE, 90, p.mix(sky, p.ink('cb-light'), .5), 9, 1.8);
    },
    draw(p, S) {
      const c = p.c;
      c.save(); c.translate(0, -cam);
      for (const [x, r] of [[4, 20], [30, 15], [66, 17], [94, 21]]) p.disc(x, 154, r, 'ground');
      p.box(-5, 148, WIDE + 10, 30, 0, 'moss');
      const half = LEVELS[S.level].log;
      p.box(47, LOG + 6, 6, 24, 0, 'brown'); p.box(50 - half, LOG, half * 2, 9, 3, 'brown');
      p.oval(50 + half - 2.5, LOG + 4.5, 2.2, 3.6, 'cb-light', 2); p.path([[56 - half, LOG + 3.4], [40, LOG + 3.4]], 1.8); p.path([[54, LOG + 6], [44 + half, LOG + 6]], 1.8);
      const block = (b, a = 1) => {
        const B = BLOCKS[b.k], q = animalParts(b.k);
        c.globalAlpha = a;
        p.at(b.x, b.y, b.a, () => {
          p.shape(B.pts, q.body.replace(/^var\(--([\w-]+).*/, '$1'), 2.6);
          // a seam of wood grain along the foot
          const y = B.pts.reduce((m, r) => Math.max(m, r[1]), 0), xs = B.pts.filter(r => r[1] === y).map(r => r[0]);
          p.path([[Math.min(...xs) + 2, y - 2.2], [Math.max(...xs) - 2, y - 2.2]], 1.6);
          p.animal(b.k, B.face[0], B.face[1], B.face[2]);
        });
        c.globalAlpha = 1;
      };
      for (const b of S.done) block(b);
      if (S.held && !S.over) {
        const h = heldAt(S), cs = corners(h), low = Math.max(...cs.map(q => q[1])), l = Math.min(...cs.map(q => q[0])), r = Math.max(...cs.map(q => q[0]));
        c.setLineDash([1.6, 2.6]); for (const x of [l, r]) p.path([[x, low + 2], [x, LOG]], 2, 'cb-ink'); c.setLineDash([]);
        p.path([[h.x, cam - 5], [h.x, h.y]], 2); block(h);
      }
      c.restore();
      p.box(3, 3, 24, 17, 3, 'cb-light', 2.2); p.words('next', 8.6, 11.5, 3.4, 'cb-ink', { font: 'InkMono', weight: 500 });
      p.animal(S.next, 19.4, 11.5, 13);
    },
    down(x) { from = x; moved = false; },
    move(x) { const S = A.S; if (from == null) return; if (Math.abs(x - from) > 1.5) moved = true; if (S.held && moved) S.held.x = clamp(S.held.x + x - from, 14, 86); if (moved) from = x; },
    up() { if (from == null) return; from = null; if (A.S.held) go(); }, cancel() { from = null; },
    repeats: true, keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', ' ', 'ArrowDown'],
    key(k, down) { if (!down) return; const S = A.S; if (k === 'ArrowUp') spin(); else if (k === ' ' || k === 'ArrowDown') go(); else if (S.held) S.held.x = clamp(S.held.x + (k === 'ArrowLeft' ? -1.5 : 1.5), 14, 86); },
    onNew() { cam = 0; from = null; },
  });
  // the view climbs with the pile
  function aim(S) { return Math.min(0, S.high - 66); }
  cam = aim(A.S);
  A.ready();
  return () => A.dispose();
}
