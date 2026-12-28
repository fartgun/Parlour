// Hollow: turn the shelves so the acorn falls through. Rules in rules.js.
import { arcade, sfx, haptic } from '../../core/arcade.js';
import { noteFeat } from '../../core/achievements.js';
import { SLICES, SLICE, APART, LEVELS, SMASH, newGame, step, turnOf } from './rules.js';

const I = 'var(--cb-ink,var(--ink))', S3 = `stroke="${I}" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"`;
const mini = (s) => `<svg viewBox="0 0 84 60" style="width:84px;height:60px">${s}</svg>`;
const nut = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-7 0q0 10 7 12 7-2 7-12z" fill="var(--mustard)" ${S3}/><path d="M-9 1q0-9 9-9t9 9z" fill="var(--brown)" ${S3}/></g>`;
const shelf = (y, thorn) => `<path d="M8 ${y}h26v9H8zM54 ${y}h22v9H54z" fill="var(--teal)" ${S3}/>` + (thorn ? `<path d="M54 ${y}l4-9 4 9 4-9 4 9 3-9 3 9z" fill="var(--tomato)" ${S3}/>` : '');
const INTRO = [
  { art: mini(shelf(40) + nut(22, 24) + `<path d="M50 20h22m-6-6 6 6-6 6" fill="none" ${S3}/>`), text: 'Drag sideways to turn the shelves. The acorn bounces by itself.' },
  { art: mini(shelf(30) + nut(44, 38)), text: 'Bring a gap under it to fall through. Fall past three shelves in one go and it smashes the next.' },
  { art: mini(shelf(38, 1) + nut(64, 14)), text: 'Brambles hurt. Three knocks and it’s over.' },
];
const RX = 41, RY = 13.5, IN = .3, THICK = 5, BALL = 27, R = 4.6;

export function mount(root, { exit }) {
  let from = null, cam = 0, squash = 0, crumbs = [], hold = 0;
  const A = arcade(root, {
    id: 'hollow', title: 'Hollow', noun: 'drop', levels: LEVELS, exit, intro: INTRO,
    wide: 100, tall: 140, live: true, startSub: 'Drag to turn the shelves', aria: 'Drag sideways or use the arrow keys to turn the shelves.',
    fresh: newGame, fits: (S) => Array.isArray(S.shelves),
    stats: (S, G) => [['shelves', `${S.at}/${LEVELS[G.level].goal}`], ['falling', S.run], ['lives', S.lives]],
    step(S) {
      if (hold) S.turn += hold * 3.1 / 120;
      const what = step(S, 1 / 120), y = A.board ? S.y - cam : 0;
      squash = Math.max(0, squash - 1 / 16);
      cam += (Math.min(S.y, S.at * APART - 4) - 42 - cam) * .07;
      for (const c of crumbs) c.t -= 1 / 120; crumbs = crumbs.filter(c => c.t > 0);
      if (!what) return;
      if (what === 'hop') { squash = 1; sfx.dig(); haptic(5); A.fx.spray(50, y + 14, 3, 'teal', { force: .7 }); return; }
      A.stats();
      if (what === 'through') { sfx.run(S.run); if (S.run === SMASH) { A.fx.say(50, y, 'Smash!', 'mustard'); haptic(14); } noteFeat('hollow.fall', S.run); }
      if (what === 'smash') { sfx.shellcrack(); sfx.burst(3); A.fx.shake(); haptic([20, 20, 30]); A.fx.spray(50, y + 14, 34, ['teal', 'brown', 'mustard'], { force: 2.2, size: 1.7 }); crumbs.push({ i: S.at - 1, t: .3 }); }
      if (what === 'hurt' || what === 'lost') { squash = 1; sfx.splat(); haptic(50); A.fx.shake(); A.fx.spray(50, y + 10, 16, ['tomato', 'mustard'], { force: 1.3 }); }
      if (what === 'hurt') A.fx.say(50, y - 6, 'Ouch', 'tomato');
      if (what === 'lost') A.lose({ title: 'Prickled.', body: `${S.at} shelves down, ${LEVELS[S.level].goal - S.at} to go.` });
      if (what === 'won') { squash = 1; sfx.peak(); A.fx.spray(50, y + 6, 30, ['mustard', 'moss'], { force: 1.6 }); A.win({ title: 'Safe in the leaves!', stamp: 'Landed' }); }
    },
    ground(p) {
      const c = p.c, wood = p.mix(p.ink('brown'), p.ink('cb-light'), .45);
      c.fillStyle = p.ink('brown'); c.fillRect(0, 0, 100, 140);
      p.box(5, -5, 90, 150, 0, wood); p.dots(7, 0, 86, 140, p.mix(p.ink('brown'), p.ink('cb-light'), .56), 8, 1.4);
    },
    draw(p, S) {
      const c = p.c, sy = (y) => y - cam;
      // the grain of the wood goes by behind the shelves
      for (let i = 0; i < 16; i++) { const y = ((i * 41 - cam * .6) % 200 + 200) % 200 - 30, x = 9 + (i * 29) % 80; p.path([[x, y], [x + 1.5, y + 9], [x, y + 18]], 1.8, p.mix(p.ink('brown'), p.ink('cb-light'), .75)); }
      const pt = (a, k, dy) => [50 + Math.cos(a) * RX * k, dy + Math.sin(a) * RY * k];
      const arc = (a0, a1, k, dy, back) => { c.ellipse(50, dy, RX * k, RY * k, 0, back ? a1 : a0, back ? a0 : a1, back); };
      const pole = (y0, y1) => { if (y1 < -10 || y0 > 150) return; const w = RX * IN; c.fillStyle = p.ink('cb-light'); c.fillRect(50 - w, y0, w * 2, y1 - y0); c.fillStyle = p.mix(p.ink('cb-light'), p.ink('brown'), .75); c.fillRect(50 + w * .45, y0, w * .55, y1 - y0); p.path([[50 - w, y0], [50 - w, y1]]); p.path([[50 + w, y0], [50 + w, y1]]); };
      const ball = () => {
        const y = sy(S.y) + 14 - R, flat = 1 - squash * .22;
        if (S.safe && !S.over && Math.floor(S.safe * 12) % 2) return;
        if (S.run >= SMASH && !S.over) for (let i = 3; i; i--) { c.globalAlpha = .22; p.disc(50, y - i * 5, R * (1.25 - i * .2), 'tomato', 0); } c.globalAlpha = 1;
        p.at(50, y + R * (1 - flat), 0, () => {
          c.beginPath(); c.moveTo(-R * .92, -.6); c.quadraticCurveTo(-R * .9, R * .9, 0, R * 1.15); c.quadraticCurveTo(R * .9, R * .9, R * .92, -.6); c.closePath(); p.fill(S.run >= SMASH ? 'tomato' : 'mustard');
          c.beginPath(); c.moveTo(-R * 1.1, 0); c.quadraticCurveTo(-R * 1.05, -R * 1.1, 0, -R * 1.1); c.quadraticCurveTo(R * 1.05, -R * 1.1, R * 1.1, 0); c.closePath(); p.fill('brown');
          p.path([[0, -R * 1.1], [.6, -R * 1.5]], 3);
          p.disc(-1.7, 1.9, .55, 'cb-ink', 0); p.disc(1.7, 1.9, .55, 'cb-ink', 0);
        }, 1 / Math.sqrt(flat), flat);
      };
      const shelf = (i) => {
        const y = sy(i * APART), s = S.shelves[i]; if (y < -30 || y > 160) return;
        const turn = turnOf(S, i), solid = [];
        for (let k = 0; k < SLICES; k++) { if (s[k] === '.') continue; const last = solid[solid.length - 1]; if (last && last.k + last.n === k && last.kind === s[k]) last.n++; else solid.push({ k, n: 1, kind: s[k] }); }
        // far slices first, so near ones are drawn over them
        for (const q of solid) { q.a = turn + q.k * SLICE; q.b = q.a + q.n * SLICE; q.mid = Math.sin((q.a + q.b) / 2); }
        for (const q of solid.sort((m, n) => m.mid - n.mid)) {
          const thorn = q.kind === 'x', top = p.ink(thorn ? 'tomato' : 'teal'), rim = p.mix(top, p.ink('cb-ink'), .68);
          // a cut end shows only when it faces the front, and at the back only
          // the part that sticks out past the core
          for (const a of [q.a, q.b]) {
            const cos = Math.cos(a), k = Math.sin(a) < 0 ? IN / Math.abs(cos) : IN;
            if ((a === q.a ? -cos : cos) > 0 && k < 1) p.shape([pt(a, k, y), pt(a, 1, y), pt(a, 1, y + THICK), pt(a, k, y + THICK)], rim, 2.2);
          }
          // the rim shows only along the front half
          const T = Math.PI * 2;
          for (let base = Math.floor(q.a / T) * T - T; base < q.b + T; base += T) { const lo = Math.max(q.a, base), hi = Math.min(q.b, base + Math.PI); if (hi > lo) { c.beginPath(); arc(lo, hi, 1, y); arc(lo, hi, 1, y + THICK, true); c.closePath(); p.fill(rim, 2.2); } }
          c.beginPath(); arc(q.a, q.b, 1, y); arc(q.a, q.b, IN, y, true); c.closePath(); p.fill(top, 2.4);
          if (thorn) for (let m = 0; m < q.n * 2; m++) { const a = q.a + (m + .5) * SLICE / 2; for (const k of [.88, .58]) { const [x, yy] = pt(a, k, y); p.shape([[x - 1.7, yy], [x, yy - 5], [x + 1.7, yy]], 'cb-light', 1.8); } }
          else { c.fillStyle = p.mix(top, p.ink('cb-light'), .6); for (let m = 0; m < q.n; m++) { const [x, yy] = pt(q.a + (m + .5) * SLICE, .7, y); c.beginPath(); c.ellipse(x, yy, 2.2, .9, 0, 0, p.TAU); c.fill(); } }
        }
      };
      const n = S.shelves.length, deep = Math.min(n, Math.ceil((cam + 170) / APART)), high = Math.max(0, Math.floor((cam - 20) / APART));
      const nest = sy(n * APART);
      if (nest < 160) { for (const [x, dy, r, col] of [[16, 10, 14, 'ground2'], [84, 10, 14, 'ground2'], [34, 14, 15, 'moss'], [66, 14, 15, 'moss'], [50, 17, 14, 'ground2']]) p.disc(x, nest + dy, r, col); c.fillStyle = p.ink('moss'); c.fillRect(0, nest + 22, 100, 60); }
      // bottom up, each shelf and then the stretch of core that stands on it
      for (let i = deep; i >= high; i--) { if (i < n) shelf(i); pole(i ? sy((i - 1) * APART) : Math.min(-5, sy(-APART)), sy(i * APART)); } // the core goes up out of sight
      ball();
    },
    down(x) { from = x; },
    move(x) { if (from == null || !A.live()) return; A.S.turn -= (x - from) * .036; from = x; },
    up() { from = null; }, cancel() { from = null; hold = 0; },
    keys: ['ArrowLeft', 'ArrowRight', 'a', 'd'], key(k, down) { const d = k === 'ArrowLeft' || k === 'a' ? 1 : -1; hold = down ? d : hold === d ? 0 : hold; },
    onNew() { cam = -56; hold = 0; crumbs = []; },
  });
  cam = Math.min(A.S.y, A.S.at * APART - 4) - 42;
  A.ready();
  return () => A.dispose();
}
