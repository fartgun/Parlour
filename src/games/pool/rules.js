// Pool against an animal: four suns, four moons and the black. Pot all of
// yours, then the black. The animal tries its shots out in advance on a copy
// of the table, then plays the best one with a paw that shakes.
import { rnd, wobble, clamp } from '../../core/chance.js';
import { slide, copy } from '../../core/discs.js';

export const W = 60, H = 104, R = 2.3, FAST = 250;
export const POCKETS = [[-.6, -.6, 5.2], [W + .6, -.6, 5.2], [-1.9, H / 2, 5.3], [W + 1.9, H / 2, 5.3], [-.6, H + .6, 5.2], [W + .6, H + .6, 5.2]];
export const SPOT = [W / 2, 79], RACK = [W / 2, 25];
// aim: how far the guide runs on after the first ball. shake: the animal's
// aim (in radians) and its strength. top: how many good shots it picks from.
export const LEVELS = {
  easy: { label: 'Easy', sub: 'the frog', aim: 20, shake: .042, push: .16, top: 5 },
  medium: { label: 'Medium', sub: 'the fox', aim: 11, shake: .023, push: .1, top: 2 },
  hard: { label: 'Hard', sub: 'the owl', aim: 5, shake: .009, push: .05, top: 1 },
  pair: { label: '2 players', sub: 'One phone', casual: true, aim: 11 },
};
export const FOES = { easy: ['frog', 'Frog'], medium: ['fox', 'Fox'], hard: ['owl', 'Owl'] };
const TABLE = {
  drag: 26, roll: .42, bounce: .95,
  wall(b) {
    for (const [x, y, r] of POCKETS) if ((b.x - x) ** 2 + (b.y - y) ** 2 < r * r) { b.out = true; b.vx = b.vy = 0; return 0; }
    let hard = 0;
    if (b.x < R) { hard = -b.vx; b.x = R; b.vx = Math.abs(b.vx) * .8; } else if (b.x > W - R) { hard = b.vx; b.x = W - R; b.vx = -Math.abs(b.vx) * .8; }
    if (b.y < R) { hard = Math.max(hard, -b.vy); b.y = R; b.vy = Math.abs(b.vy) * .8; } else if (b.y > H - R) { hard = Math.max(hard, b.vy); b.y = H - R; b.vy = -Math.abs(b.vy) * .8; }
    return hard;
  },
};

const ball = (n, k, x, y) => ({ n, k, x, y, vx: 0, vy: 0, r: R, m: 1 });
export function newGame(level, seed) {
  const S = { r: seed, level, balls: [], turn: 0, group: [null, null], phase: 'aim', hand: false, opening: true, aim: -Math.PI / 2, over: 0, note: '', wait: 0, shot: null };
  // a diamond: one, two, three, two, one, with the black in the middle
  const kinds = ['sun', 'moon', 'sun', 'moon', 'sun', 'moon', 'sun', 'moon'];
  for (let i = 7; i; i--) { const j = Math.floor(rnd(S) * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  S.balls.push(ball(0, 'white', ...SPOT));
  let n = 1; [1, 2, 3, 2, 1].forEach((many, row) => { for (let i = 0; i < many; i++) S.balls.push(ball(n, n === 5 ? 'black' : kinds[n < 5 ? n - 1 : n - 2], RACK[0] + (i - (many - 1) / 2) * (R * 2 + .06), RACK[1] + (2 - row) * R * 1.76 + (rnd(S) - .5) * .05)), n++; });
  return S;
}
export const white = (S) => S.balls[0];
export const left = (S, who) => S.group[who] ? S.balls.filter(b => b.k === S.group[who] && !b.out).length : 4;
// what `who` may hit first
export function mine(S, who, b) {
  if (b.k === 'white') return false;
  if (!S.group[who]) return b.k !== 'black';
  return left(S, who) ? b.k === S.group[who] : b.k === 'black';
}
export function fitsAt(S, x, y) { return x >= R && x <= W - R && y >= R && y <= H - R && !S.balls.some(b => b.k !== 'white' && !b.out && Math.hypot(b.x - x, b.y - y) < R * 2 + .1) && !POCKETS.some(p => Math.hypot(p[0] - x, p[1] - y) < p[2] + .6); }
export function place(S, x, y) { x = clamp(x, R, W - R); y = clamp(y, R, H - R); if (!S.hand || !fitsAt(S, x, y)) return false; const w = white(S); w.x = x; w.y = y; return true; }

export function shoot(S, a, power) {
  if (S.phase !== 'aim' && S.phase !== 'think') return false;
  const w = white(S), v = FAST * clamp(power, .04, 1);
  w.vx = Math.cos(a) * v; w.vy = Math.sin(a) * v; S.aim = a; S.hand = false; S.phase = 'roll'; S.shot = { first: null, power }; S.note = ''; return true;
}

// What a shot came to: { foul, pots, again, over }
function judge(S, who, first, sunk) {
  const wasBlack = !!S.group[who] && !left(S, who) && !sunk.some(b => b.k === S.group[who]);
  const black = !S.opening && sunk.some(b => b.k === 'black'), scratch = sunk.some(b => b.k === 'white');
  const wrong = !first ? 'Hit nothing' : S.group[who] ? (wasBlack ? first !== 'black' : first !== S.group[who]) : first === 'black';
  const foul = scratch ? 'White went down' : wrong === true ? 'Wrong ball first' : wrong || '';
  if (black) return { foul, over: wasBlack && !foul ? 1 : -1 };
  const good = sunk.filter(b => b.k !== 'white' && b.k !== 'black' && (!S.group[who] || b.k === S.group[who]));
  return { foul, good: good.length, again: !foul && good.length > 0, over: 0 };
}
function settle(S) {
  const who = S.turn, sunk = S.balls.filter(b => b.out && !b.gone), j = judge(S, who, S.shot.first, sunk);
  for (const b of sunk) b.gone = true;
  if (j.over) { S.over = (who === 0 ? 1 : -1) * j.over; S.phase = 'over'; S.end = j.over > 0 ? 'black' : j.foul ? 'blackfoul' : 'blackearly'; return { e: 'over', who, won: j.over > 0 }; }
  if (!S.group[0] && !j.foul && j.good) { const k = sunk.find(b => b.k === 'sun' || b.k === 'moon').k; S.group[who] = k; S.group[1 - who] = k === 'sun' ? 'moon' : 'sun'; j.named = k; }
  const w = white(S);
  if (w.out) { w.out = w.gone = false; w.vx = w.vy = 0; [w.x, w.y] = clearSpot(S); }
  // the black going down off the break just comes back
  const eight = S.balls.find(b => b.k === 'black');
  if (S.opening && eight.out) { eight.out = eight.gone = false; [eight.x, eight.y] = clearSpot(S, RACK); }
  S.opening = false;
  if (j.foul) S.hand = true;
  if (!j.again) S.turn = 1 - who;
  S.phase = S.turn && !LEVELS[S.level].casual ? 'think' : 'aim'; S.wait = 0; S.shot = null; S.note = j.foul;
  return { e: 'done', who, ...j };
}
function clearSpot(S, at = SPOT) { for (let i = 0; i < 60; i++) { const x = at[0] + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 1.6 % 26, y = at[1] + Math.floor(i / 12) * 4; if (fitsAt(S, x, y) && (at === SPOT || Math.hypot(x - white(S).x, y - white(S).y) > R * 2)) return [x, y]; } return [...at]; }

// ---------- the animal ----------
// Every pot it can see, a few strengths each, and some plain hits.
export function options(S, who) {
  const w = white(S), out = [], live = S.balls.filter(b => !b.out && mine(S, who, b));
  if (S.opening) return [.92, .97, 1].flatMap(p => [-.02, .012].map(d => ({ a: Math.atan2(RACK[1] - w.y, RACK[0] - w.x) + d, p })));
  for (const b of live) {
    for (const [px, py] of POCKETS) {
      const tx = clamp(px, .8, W - .8), ty = clamp(py, .8, H - .8), l = Math.hypot(tx - b.x, ty - b.y), gx = b.x - (tx - b.x) / l * R * 1.98, gy = b.y - (ty - b.y) / l * R * 1.98;
      const a = Math.atan2(gy - w.y, gx - w.x), cut = Math.cos(a - Math.atan2(ty - b.y, tx - b.x)); if (cut < .18) continue;
      const need = Math.sqrt(Math.hypot(gx - w.x, gy - w.y) + l / cut ** 2) / 15;
      for (const p of [need * .9 + .05, need * 1.35 + .08]) out.push({ a, p: clamp(p, .15, 1) });
    }
    const a = Math.atan2(b.y - w.y, b.x - w.x); out.push({ a, p: .35 }, { a, p: .7 });
  }
  for (let i = 0; i < 20; i++) out.push({ a: i / 20 * Math.PI * 2 + .07, p: .6 });
  return out;
}
export function tryOut(S, who, o) {
  const balls = copy(S.balls), w = balls[0], v = FAST * o.p; w.vx = Math.cos(o.a) * v; w.vy = Math.sin(o.a) * v;
  let first = null; const on = (k, a, b) => { if (k === 'knock' && !first && (a.k === 'white' || b.k === 'white')) first = a.k === 'white' ? b.k : a.k; };
  for (let i = 0; i < 2600 && slide(balls, TABLE, on); i++);
  const sunk = balls.filter(b => b.out && !b.gone), j = judge(S, who, first, sunk);
  if (j.over) return j.over * 100;
  let v2 = j.foul ? -30 : 0; for (const b of sunk) if (b.k !== 'white') v2 += !S.group[who] || b.k === S.group[who] ? 14 : -9;
  // where the white ends up: near the next ball is good, near a pocket isn't
  if (j.again) { let near = 99; for (const b of balls) if (!b.out && b.k !== 'white' && (b.k === S.group[who] || !S.group[who])) near = Math.min(near, Math.hypot(b.x - w.x, b.y - w.y)); v2 += 3 - near / 25; }
  return v2;
}
// the best shot there is, as { a, p }
export function advise(S, who) { let top = null; for (const o of options(S, who)) { o.v = tryOut(S, who, o); if (!top || o.v > top.v) top = o; } return top; }
const minds = new WeakMap();
// a little thinking each tick; true once the shot is played
function think(S) {
  let m = minds.get(S);
  if (!m) {
    if (S.hand) bestSpot(S);
    minds.set(S, m = { list: options(S, 1), i: 0 });
  }
  S.wait++;
  if (m.i < m.list.length) { const o = m.list[m.i++]; o.v = tryOut(S, 1, o); if (m.i === m.list.length) { m.list.sort((a, b) => b.v - a.v); S.aim = m.list[0].a; } return false; }
  if (S.wait < 130) return false;
  minds.delete(S);
  const L = LEVELS[S.level], best = m.list[0].v, near = m.list.slice(0, L.top).filter(o => o.v > best - 16), o = near[Math.floor(rnd(S) * near.length)];
  shoot(S, o.a + wobble(S) * L.shake * (S.opening ? .3 : 1), o.p * (1 + wobble(S) * L.push)); return true;
}
// white in hand: behind whichever ball lies best for a pocket
function bestSpot(S) {
  let best = null;
  for (const b of S.balls) if (!b.out && mine(S, 1, b)) for (const [px, py] of POCKETS) {
    const l = Math.hypot(px - b.x, py - b.y);
    for (const back of [12, 18]) { const x = b.x - (px - b.x) / l * back, y = b.y - (py - b.y) / l * back; if (fitsAt(S, x, y) && (!best || l + back / 4 < best[0])) best = [l + back / 4, x, y]; }
  }
  if (best) place(S, best[1], best[2]);
}

// One tick (a 120th of a second): null, or what happened.
export function step(S) {
  if (S.over) return null;
  if (S.phase === 'think') return think(S) ? { e: 'strike' } : null;
  if (S.phase !== 'roll') return null;
  const ev = { e: 'roll', knock: 0, wall: 0, pots: [] };
  const on = (k, a, b, hard) => { if (k === 'knock') { ev.knock = Math.max(ev.knock, hard); if (!S.shot.first && (a.k === 'white' || b.k === 'white')) S.shot.first = a.k === 'white' ? b.k : a.k; } else ev.wall = Math.max(ev.wall, hard); };
  let moving = true; const was = S.balls.filter(b => !b.out);
  for (let i = 0; i < 2 && moving; i++) moving = slide(S.balls, TABLE, on);
  ev.pots = was.filter(b => b.out);
  if (!moving) return { ...ev, ...settle(S) };
  return ev;
}
