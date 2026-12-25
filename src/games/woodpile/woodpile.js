// Woodpile: stack falling bundles of logs and fill the rows. Rules in rules.js.
import { arcade, sfx, haptic } from '../../core/arcade.js';
import { dropper } from '../../core/dropper.js';
import { noteFeat } from '../../core/achievements.js';
import { WIDE, TALL, LEVELS, BUNDLES, newGame, shape, side, spin, swap, drop, step, landing } from './rules.js';

const INKS = ['tomato', 'rose', 'mustard', 'lilac', 'moss', 'teal', 'sky', 'brown', 'tomato', 'teal', 'mustard', 'rose'];
const cell = (x, y, c, s = 13) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="3" fill="var(--${c})" stroke="var(--cb-ink,var(--ink))" stroke-width="2.6"/><circle cx="${x + s / 2}" cy="${y + s / 2}" r="2.4" fill="none" stroke="var(--cb-ink,var(--ink))" stroke-width="1.5"/>`;
const mini = (s) => `<svg viewBox="0 0 84 60" style="width:84px;height:60px">${s}</svg>`;
const INTRO = [
  { art: mini([[22, 10], [35, 10], [48, 10], [35, 23]].map(([x, y]) => cell(x, y, 'lilac')).join('')), text: 'Drag sideways to move a bundle and tap to turn it. Flick down to drop it.' },
  { art: mini([0, 1, 2, 3, 4].map(i => cell(9 + i * 13, 40, i % 2 ? 'tomato' : 'mustard')).join('') + cell(35, 20, 'teal')), text: 'Fill a row from wall to wall and it’s carted off. Several at once is better.' },
  { art: mini([[14, 30], [14, 43], [27, 43]].map(([x, y]) => cell(x, y, 'sky')).join('') + '<path d="M50 38h20m-7-7 7 7-7 7" fill="none" stroke="var(--cb-ink,var(--ink))" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'), text: 'Swap puts a bundle by for later. Don’t let the pile reach the roof.' },
];
const TOP = 2.5; // room above the shed for what's next and what's put by

export function mount(root, { exit }) {
  let fast = false, thud = 0;
  const hit = (o) => {
    if (!o) return;
    thud = 1;
    if (o.e === 'land') { sfx.place(); sfx.dig(); haptic(8); return; }
    if (o.rows.length) {
      const n = o.rows.length;
      for (const y of o.rows) for (let x = 0; x < WIDE; x++) A.fx.spray(x + .5, y + .5 + TOP, 2, INKS[parseInt(A.S.grid[y * WIDE + x], 36)] || 'brown', { force: 1.2 });
      sfx.munch(); for (let i = 0; i < n; i++) sfx.run(i * 2 + 1);
      if (n > 1) A.fx.say(WIDE / 2, o.rows[0] + TOP, n > 3 ? 'Four rows!' : n === 3 ? 'Three rows!' : 'Two rows', 'mustard', 11);
      if (n > 2) A.fx.shake(); haptic(n > 1 ? [20, 30, 20 * n] : 22);
      noteFeat('woodpile.rows', n); A.stats();
    }
    if (o.e === 'won') A.win({ coast: 400, title: 'Stacked for winter!', stamp: 'All in' });
    if (o.e === 'lost') { sfx.stomp(); A.fx.shake(2); const left = LEVELS[A.S.level].goal - A.S.rows; A.lose({ title: 'Up to the roof.', body: `${A.S.rows} ${A.S.rows === 1 ? 'row' : 'rows'} carted off, ${left} to go.` }); }
  };
  const hands = dropper(1, {
    id: () => A.S.id,
    side: (d) => { if (side(A.S, d)) sfx.cone(); }, spin: () => { if (spin(A.S)) sfx.pick(); else sfx.nope(); },
    hurry: (on) => { fast = on; }, drop: () => { sfx.lob(); hit(drop(A.S)); },
  });
  const A = arcade(root, {
    id: 'woodpile', title: 'Woodpile', noun: 'pile', levels: LEVELS, exit, intro: INTRO,
    wide: WIDE, tall: TALL + TOP, live: true, startOnly: true, startSub: 'Drag, tap to turn, flick to drop', aria: 'Arrow keys move and turn, space drops.',
    fresh: newGame, fits: (S) => typeof S.grid === 'string' && S.grid.length === WIDE * TALL,
    extra: [{ id: 'swap', icon: 'shuffle', label: 'Swap', onClick: () => { if (A.live() && !A.paused && A.G.state === 'playing') { if (swap(A.S)) sfx.flip(); else sfx.nope(); A.wake(); } } }],
    stats: (S, G) => [['rows', `${Math.min(S.rows, LEVELS[G.level].goal)}/${LEVELS[G.level].goal}`]],
    step(S) { thud = Math.max(0, thud - 1 / 18); hit(step(S, 1 / 120, fast)); },
    ground(p) {
      const c = p.c;
      c.fillStyle = p.ink('cb-light'); c.fillRect(0, 0, WIDE, TALL + TOP);
      c.fillStyle = p.mix(p.ink('brown'), p.ink('cb-light'), .16); for (let x = 1; x < WIDE; x += 2) c.fillRect(x, TOP, 1, TALL);
      p.path([[0, TOP], [WIDE, TOP]], 2.5);
      c.fillStyle = p.mix(p.ink('brown'), p.ink('cb-light'), .3); c.fillRect(0, 0, WIDE, TOP - 1.2 / p.u);
      p.words('put by', 1.1, 1.25, .5, 'cb-ink', { font: 'InkMono', weight: 500 }); p.words('next', 5.9, 1.25, .5, 'cb-ink', { font: 'InkMono', weight: 500 });
    },
    draw(p, S) {
      const c = p.c;
      const log = (x, y, k, { ghost = false, s = 1, white = 0 } = {}) => {
        const g = 1.4 / p.u;
        if (ghost) { p.c.globalAlpha = .55; p.box(x + g * 2, y + g * 2, s - g * 4, s - g * 4, .16, null, 2); p.c.globalAlpha = 1; return; }
        p.box(x + g, y + g, s - 2 * g, s - 2 * g, .2 * s, white ? 'cb-light' : INKS[k], 2.4);
        if (white) return;
        // the end of a log: a ring or two, turned a little differently each time
        const a = (x * 7 + y * 3 + k) % 6;
        c.beginPath(); c.arc(x + s / 2, y + s / 2, .25 * s, a, a + 5); p.line(1.6);
        p.disc(x + s / 2, y + s / 2, .06 * s, 'cb-ink', 0);
      };
      const burnt = S.burn ? S.burn.rows : [];
      for (let y = 0; y < TALL; y++) for (let x = 0; x < WIDE; x++) { const v = S.grid[y * WIDE + x]; if (v !== '.') { const b = burnt.includes(y); if (b && x / WIDE < 1 - S.burn.t / .3) continue; log(x, y + TOP, parseInt(v, 36), { white: b }); } }
      if (S.cur) {
        const cells = shape(S.cur.k, S.cur.rot), low = landing(S);
        if (low.y > S.cur.y) for (const [x, y] of cells) if (low.y + y >= 0) log(low.x + x, low.y + y + TOP, S.cur.k, { ghost: true });
        c.save(); c.beginPath(); c.rect(0, TOP, WIDE, TALL); c.clip();
        const slide = low.y > S.cur.y ? S.t : 0;
        for (const [x, y] of cells) log(S.cur.x + x, S.cur.y + y + TOP + slide, S.cur.k);
        c.restore();
      }
      const small = (k, cx, dim) => { if (k < 0) return; const cs = shape(k, 0), s = .56, xs = cs.map(q => q[0]), ys = cs.map(q => q[1]), mx = (Math.min(...xs) + Math.max(...xs) + 1) / 2, my = (Math.min(...ys) + Math.max(...ys) + 1) / 2; if (dim) c.globalAlpha = .45; for (const [x, y] of cs) log(cx + (x - mx) * s, 1.25 + (y - my) * s, k, { s }); c.globalAlpha = 1; };
      small(S.held, 3.2, S.swapped); small(S.next, 7.7, false);
    },
    down: hands.down, move: hands.move, up: hands.up, cancel: hands.cancel, keys: hands.keys, key: hands.key,
    onNew() { fast = false; },
  });
  A.ready();
  return () => A.dispose();
}
