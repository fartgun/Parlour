// Rollaway: steer a rolled-up hedgehog along a path in the sky. Rules in
// rules.js; the depth here is only drawing.
import { arcade, sfx, haptic } from '../../core/arcade.js';
import { clamp } from '../../core/chance.js';
import { animalSVG } from '../../core/cardbacks.js';
import { noteFeat } from '../../core/achievements.js';
import { LANES, LONG, TILE, LEVELS, newGame, step, laneX, height } from './rules.js';

const I = 'var(--cb-ink,var(--ink))', S3 = `stroke="${I}" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"`;
const mini = (s) => `<svg viewBox="0 0 84 60" style="width:84px;height:60px">${s}</svg>`;
const hog = (x, y, s) => animalSVG('hedgehog').replace('<svg ', `<svg x="${x}" y="${y}" width="${s}" height="${s}" `);
const INTRO = [
  { art: mini(`<path d="M26 4h32l22 52H4z" fill="var(--mustard)" ${S3}/>` + hog(27, 24, 30)), text: 'The hedgehog rolls by itself. Drag sideways to steer.' },
  { art: mini(`<path d="M26 4h16v18H20zM42 22h22l8 34H42z" fill="var(--mustard)" ${S3}/><circle cx="57" cy="40" r="8" fill="var(--tomato)" ${S3}/>`), text: 'Stay on the path, go round the boulders and pick up berries.' },
  { art: mini(`<path d="M8 44h30l-5 10H4z" fill="var(--teal)" ${S3}/><path d="M22 36Q42 2 66 34m-10-1 10 2 1-11" fill="none" ${S3}/>`), text: 'Green springboards throw you over the missing parts. You can steer in the air.' },
];
const SKYLINE = 40, NEAR = 5.2, EYE = 5.4, F = 92; // where the far end is, and the camera

export function mount(root, { exit }) {
  let from = null, spin = 0, hold = 0, camX = 0, land = 0;
  const edge = laneX(LANES - 1) + .9;
  const A = arcade(root, {
    id: 'rollaway', title: 'Rollaway', noun: 'run', levels: LEVELS, exit, intro: INTRO,
    wide: 100, tall: 140, live: true, startSub: 'Drag to steer', aria: 'Drag sideways or use the arrow keys to steer.',
    fresh: newGame, fits: (S) => Array.isArray(S.rows),
    stats: (S, G) => [['metres', `${Math.min(Math.floor(S.z), LEVELS[G.level].goal)}/${LEVELS[G.level].goal}`], ['berries', S.berries], ['lives', S.lives]],
    step(S) {
      if (hold) S.to = clamp(S.to + hold * 13 / 120, -edge, edge);
      const z0 = S.z, what = step(S, 1 / 120); spin += (S.z - z0) * .9; land = Math.max(0, land - 1 / 20);
      camX += (S.x * .55 - camX) * .08;
      if (Math.floor(z0 / 25) !== Math.floor(S.z / 25)) A.stats();
      if (!what) return;
      const [x, y] = ballAt(S);
      if (what === 'berry') { sfx.score(S.berries % 8); sfx.gulp(); haptic(8); A.fx.spray(x, y - 4, 7, 'tomato'); A.stats(); noteFeat('rollaway.berries', S.berries); }
      if (what === 'spring') { sfx.lob(); sfx.freed(); haptic(18); }
      if (what === 'land') { land = 1; sfx.place(); haptic(10); A.fx.spray(x, y + 6, 8, 'cb-light'); }
      if (what === 'fell' || what === 'bumped' || what === 'lost') { sfx.splat(); haptic(50); A.fx.shake(); A.fx.spray(x, y, 16, ['spines', 'mustard'], { force: 1.4 }); A.stats(); }
      if (what === 'fell') A.fx.say(x, y - 12, 'Whoops', 'tomato'); if (what === 'bumped') A.fx.say(x, y - 12, 'Bonk', 'tomato');
      if (what === 'lost') A.lose({ coast: 700, title: 'Off the edge.', body: `${Math.floor(S.z)} metres, with ${Math.ceil(LEVELS[S.level].goal - S.z)} to go.` });
      if (what === 'won') { sfx.peak(); A.fx.spray(x, y - 5, 30, ['mustard', 'tomato', 'teal'], { force: 1.8 }); A.win({ coast: 1200, title: 'Home in one roll!', stamp: 'Made it' }); }
    },
    ground(p) {
      const c = p.c, sky = p.mix(p.ink('sky'), p.ink('cb-light'), p.inks.dark ? .5 : .36);
      c.fillStyle = sky; c.fillRect(0, 0, 100, 140); p.disc(24, 19, 9, 'mustard');
      p.dots(0, SKYLINE, 100, 100, p.mix(sky, p.ink('cb-light'), .6), 9, 1.8);
      for (const [x, y, r] of [[8, 47, 9], [22, 44, 11], [36, 48, 8], [66, 48, 9], [80, 43, 12], [95, 47, 10]]) p.disc(x, y, r, 'cb-light', 0);
      c.fillStyle = p.ink('cb-light'); c.fillRect(0, 48, 100, 8);
    },
    draw(p, S) {
      const c = p.c;
      const at = (x, z) => { const s = F / (z + NEAR + 4), k = s / 10; return [50 + (x - camX) * s * .92, SKYLINE + EYE * s * .92, k]; };
      const n0 = Math.floor(S.z / LONG);
      const quad = (x0, x1, z0, z1, col, w = 2) => { const a = Math.max(z0 - S.z, -6.5), b = z1 - S.z; if (b <= -6.5) return null; const pts = [at(x0, a), at(x1, a), at(x1, b), at(x0, b)]; p.shape(pts, col, w); return pts; };
      const goalRow = LEVELS[S.level].goal / LONG;
      let drawn = false;
      const hog = () => {
        drawn = true;
        if (S.safe && !S.over && Math.floor(S.safe * 9) % 2) return;
        const [x, y, r, sunk] = ballAt(S);
        if (!sunk) { const [gx, gy] = at(S.x, 0); p.oval(gx, gy, r * .95, r * .3, p.mix(p.ink('cb-ink'), p.ink('mustard'), .35), 0); }
        const flat = 1 - land * .16;
        p.at(x, y + r * (1 - flat), clamp((S.to - S.x) * .12, -.3, .3), () => {
          const n = 16, pts = []; for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * p.TAU + (S.x * .4), q = i % 2 ? r * .86 : r * 1.12; pts.push([Math.cos(a) * q, Math.sin(a) * q]); }
          p.shape(pts, 'spines', 2.5);
          // rows of spines run down its back as it turns
          for (let i = 0; i < 5; i++) { const t = ((i / 5 + spin * .22) % 1 + 1) % 1, a = (t - .5) * Math.PI, yy = Math.sin(a) * r * .82, half = Math.cos(a) * r * .74; for (let k = -2; k <= 2; k++) { const xx = k / 2.6 * half; p.path([[xx, yy - r * .1 * Math.cos(a)], [xx, yy + r * .1 * Math.cos(a)]], 2.6, 'mustard'); } }
        }, 1 / flat, flat);
      };
      if (S.fall > 0 && S.fall < .6 && rowOf(S, S.x, S.z) === '.') hog();
      for (let i = n0 + 26; i >= n0 - 2; i--) {
        const row = S.rows[i - S.first]; if (!row) continue;
        const z0 = i * LONG, z1 = z0 + LONG;
        for (const l of [0, 4, 1, 3, 2]) {
          const k = row[l], x = laneX(l); if (k === '.') continue;
          const near = at(0, Math.max(z0 - S.z, -6.5)), thin = Math.min(1, near[2] * 2.6); // lines thin out far away, or they run together into a black smudge
          // the front edge of a tile with nothing before it
          const front = S.rows[i - 1 - S.first]?.[l]; if (!front || front === '.') { const [ax, ay] = at(x - TILE / 2, Math.max(z0 - S.z, -6.5)), [bx] = at(x + TILE / 2, Math.max(z0 - S.z, -6.5)); p.box(ax, ay, bx - ax, 5 * near[2], 0, 'brown', 2 * thin); }
          const done = i >= goalRow && i < goalRow + 2; // two rows of checks to cross, and plain path after
          quad(x - TILE / 2, x + TILE / 2, z0, z1, k === '^' ? 'teal' : done ? ((i + l) % 2 ? 'cb-light' : 'cb-ink') : (i + l) % 2 ? 'mustard' : p.mix(p.ink('mustard'), p.ink('cb-light'), .62), 2 * thin);
          const [mx, my, s] = at(x, z0 + LONG / 2 - S.z);
          if (k === '^') p.path([[mx - 5 * s, my + 1.6 * s], [mx, my - 2.2 * s], [mx + 5 * s, my + 1.6 * s]], 3 * thin, 'cb-light');
          if (z0 + LONG / 2 - S.z < -5) continue;
          if (k === 'o') { p.disc(mx, my - 5.4 * s, 7 * s, 'stone', 2.5 * thin); p.path([[mx - 3 * s, my - 8 * s], [mx - .5 * s, my - 6.5 * s], [mx + 2 * s, my - 8.5 * s]], 1.8 * thin); }
          if (k === 'b') { const b = Math.sin(S.z * .8 + i) * .8; p.disc(mx, my - (5 + b) * s, 3.6 * s, 'tomato', 2.5 * thin); p.disc(mx - 1.2 * s, my - (6.2 + b) * s, .9 * s, 'cb-light', 0); }
        }
        if (!drawn && i <= n0) hog();
      }
      if (!drawn) hog();
    },
    down(x) { from = x; }, move(x) { if (from == null || !A.live()) return; A.S.to = clamp(A.S.to + (x - from) * .135, -edge, edge); from = x; },
    up() { from = null; }, cancel() { from = null; hold = 0; },
    keys: ['ArrowLeft', 'ArrowRight', 'a', 'd'], key(k, down) { const d = k === 'ArrowLeft' || k === 'a' ? -1 : 1; hold = down ? d : hold === d ? 0 : hold; },
    onNew() { camX = 0; spin = 0; hold = 0; },
  });
  function rowOf(S, x, z) { return S.rows[Math.floor(z / LONG) - S.first]?.[Math.round(x / TILE + (LANES - 1) / 2)]; }
  // where the hedgehog is drawn: x, y, its size, and if it's dropped off the path
  function ballAt(S) {
    const s = F / (NEAR + 4) , r = 7.4, x = 50 + (S.x - camX) * s * .92; let y = SKYLINE + EYE * s * .92 - r * .8 - height(S) * 9;
    const sunk = S.fall > 0 && (rowOf(S, S.x, S.z) || '.') === '.';
    if (sunk) { const t = .75 - S.fall; y += t * t * 190; }
    return [x, y, r, sunk];
  }
  A.ready();
  return () => A.dispose();
}
