// Flutter: tap to flap, and thread the robin through the hoops. Rules in rules.js.
import { arcade, sfx, haptic } from '../../core/arcade.js';
import { animalSVG } from '../../core/cardbacks.js';
import { noteFeat } from '../../core/achievements.js';
import { WIDE, TALL, FLOOR, BIRD, LEVELS, newGame, flap, hoopY, step } from './rules.js';

const L = 'fill="none" stroke-linecap="round"', I = 'var(--cb-ink,var(--ink))';
const hoop = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="18" ${L} stroke="${I}" stroke-width="8"/><ellipse cx="${x}" cy="${y}" rx="7" ry="18" ${L} stroke="var(--mustard)" stroke-width="4"/>`;
const mini = (s) => `<svg viewBox="0 0 84 60" style="width:84px;height:60px">${s}</svg>`;
const bird = (x, y, s) => animalSVG('robin').replace('<svg ', `<svg x="${x}" y="${y}" width="${s}" height="${s}" `);
const INTRO = [
  { art: mini(bird(26, 6, 32) + `<path d="M30 52q12-10 24 0" ${L} stroke="${I}" stroke-width="3"/>`), text: 'Tap to flap. Without a tap the robin drops.' },
  { art: mini(hoop(58, 30) + bird(10, 15, 30)), text: 'Fly through every hoop. Straight through the middle is a clean one, and they add up.' },
  { art: mini(hoop(58, 40) + bird(12, 2, 28)), text: 'Missing a hoop or hitting the ground costs a feather. Run out and the flight is over.' },
];

export function mount(root, { exit }) {
  let wing = 0, trip = 0;
  const go = () => { flap(A.S); wing = 1; sfx.cone(); };
  const A = arcade(root, {
    id: 'flutter', title: 'Flutter', noun: 'flight', levels: LEVELS, exit, intro: INTRO,
    wide: WIDE, tall: TALL, live: true, startSub: 'Keep tapping to stay up', aria: 'Tap or press space to flap.',
    fresh: newGame, fits: (S) => Array.isArray(S.hoops) && S.hoops.length,
    stats: (S, G) => [['hoops', `${S.through}/${LEVELS[G.level].goal}`], ['clean', S.clean], ['feathers', S.lives]],
    step(S) {
      const L = LEVELS[S.level], what = step(S, 1 / 120);
      wing = Math.max(0, wing - 1 / 26); if (!S.over) trip += L.speed / 120;
      if (!what) return;
      A.stats();
      const left = L.goal - S.through;
      if (what === 'clean' || what === 'through' || what === 'won') {
        const clean = S.clean > 0;
        if (clean) { sfx.run(S.clean); A.fx.ring(BIRD, S.y, 15); if (S.clean > 1) A.fx.say(BIRD + 4, S.y - 12, `Clean x${S.clean}`, 'cb-light'); noteFeat('flutter.clean', S.clean); } else sfx.score(S.through % 6);
        A.fx.spray(BIRD, S.y, clean ? 12 : 6, ['mustard', 'cb-light']); haptic(clean ? 16 : 8);
        if (what === 'won') A.win({ title: 'Safe landing!', stamp: 'Home', coast: 0 });
        return;
      }
      A.fx.spray(BIRD, S.y, 16, ['tomato', 'cb-light', 'ink-soft'], { force: 1.3 }); A.fx.shake(); sfx.splat(); haptic(45);
      if (what === 'lost') A.lose({ coast: 1200, title: 'Grounded.', body: `${S.through} ${S.through === 1 ? 'hoop' : 'hoops'} flown, ${left} to go.` });
      else A.fx.say(BIRD + 10, S.y - 10, what === 'floor' ? 'Bump' : 'Missed', 'tomato');
    },
    ground(p) {
      const sky = p.mix(p.ink('lilac'), p.ink('cb-light'), p.inks.dark ? .55 : .42);
      p.c.fillStyle = sky; p.c.fillRect(0, 0, WIDE, TALL);
      p.disc(78, 24, 11, 'mustard'); p.dots(0, 60, WIDE, 70, p.mix(sky, p.ink('cb-light'), .55), 9, 1.8);
    },
    draw(p, S) {
      const c = p.c, still = p.calm;
      // hills far off, trees nearer, ground nearest: each slides at its own pace
      const roll = (pace, gap) => -((still ? 0 : trip * pace) % gap);
      for (let x = roll(.12, 70) - 20; x < WIDE + 40; x += 70) { p.oval(x + 20, FLOOR + 6, 32, 30, 'ground'); p.oval(x + 58, FLOOR + 6, 26, 20, 'ground'); }
      for (let x = roll(.35, 34), i = 0; x < WIDE + 20; x += 34, i++) { p.box(x + 8, FLOOR - 13, 2.6, 14, .5, 'brown', 2); p.shape([[x + 1.5, FLOOR - 10], [x + 9.3, FLOOR - 29], [x + 17, FLOOR - 10]], 'ground2'); }
      p.box(-3, FLOOR, WIDE + 6, 20, 0, 'moss');
      for (let x = roll(1, 12); x < WIDE + 12; x += 12) p.path([[x, FLOOR + 5], [x + 2.4, FLOOR + 3], [x + 4.8, FLOOR + 5]], 2);
      const gap = LEVELS[S.level].gap / 2 + 2.2;
      const half = (h, front) => {
        const y = hoopY(S, h), col = h.done > 0 ? 'moss' : h.done < 0 ? 'stone' : 'mustard';
        if (front) { p.path([[h.x, y - gap], [h.x, y - gap - 200]], 2); }
        c.beginPath(); c.ellipse(h.x, y, 4.4, gap, 0, front ? Math.PI / 2 : -Math.PI / 2, front ? Math.PI * 1.5 : Math.PI / 2);
        c.lineWidth = 3.6; c.strokeStyle = p.ink('cb-ink'); c.stroke(); c.lineWidth = 3.6 - 5 / p.u; c.strokeStyle = p.ink(col); c.stroke();
      };
      for (const h of S.hoops) if (h.x < WIDE + 12) half(h, false);
      // the robin, with one wing that beats
      if (!(S.safe && !S.over && Math.floor(S.safe * 9) % 2)) p.at(BIRD, S.y, Math.max(-.5, Math.min(.7, S.vy / 130)), () => {
        p.animal('robin', 0, 0, 14.5);
        const up = wing > 0 ? -1 + wing * 1.9 : -.25;
        c.beginPath(); c.moveTo(-1.5, 1); c.quadraticCurveTo(-9, -1 + up * 8, -12, 2 + up * 6.5); c.quadraticCurveTo(-7, 5, -1.5, 4.5); c.closePath(); p.fill('ink-soft', 2.2);
      });
      for (const h of S.hoops) if (h.x < WIDE + 12) half(h, true);
    },
    down() { go(); },
    keys: [' ', 'ArrowUp', 'w'], key(k, down) { if (down) go(); },
    onNew() { wing = 0; },
  });
  A.ready();
  return () => A.dispose();
}
