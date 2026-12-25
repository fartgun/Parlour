// Ink Belt rules, with no DOM, so a bot can play whole levels in
// milliseconds: to deal only levels that can be won, and to give hints.
//
// A pixel picture sits inside a loop of belt. Tap an ink pot from the front
// of a queue (or from the tray) and it rides the belt once around. At every
// stop it looks straight in at the picture; if the first square it sees is
// its own colour and it has ink left, it stamps that square out. A pot that
// comes round empty is done; one with ink left parks in the tray. A pot that
// needs to park when the tray is full ends the game. Clear the picture to win.
import { pictureGrid, INK_VARS } from './pictures.js';
import { sceneFor, rng } from './scenes.js';
import { newScene } from './animals.js';

export const GAP = 2;   // stops between pots on the belt
export const LAP = 4.6; // seconds for a pot to go once round, whatever the size

// Easy prints just the picture on a 16-square grid. Medium (20) and Hard
// (24) print the background too, so the picture is buried, with fewer tray
// slots and bigger pots that are less likely to empty in one lap. `peak`
// caps how many slots the bot may need (so every level can be won),
// `minPeak` makes it need some, `mix` shuffles the queue order away from
// the ideal outside-in order.
export const LEVELS = {
  easy:   { label: 'Easy',   sub: '5 slots', n: 16, from: 14, to: 22, tray: 5, belt: 5, cols: 3, ammo: [14, 24], fill: false, peak: 3, minPeak: 0, mix: 2 },
  medium: { label: 'Medium', sub: '4 slots', n: 20, from: 18, to: 26, tray: 4, belt: 4, cols: 4, ammo: [24, 40], fill: true, peak: 3, minPeak: 1, mix: 7 },
  hard:   { label: 'Hard',   sub: '3 slots', n: 24, from: 22, to: 28, tray: 3, belt: 4, cols: 4, ammo: [24, 42], fill: true, peak: 3, minPeak: 2, mix: 8 },
};

// Stop k of a belt round an n×n picture: where it sits (in cell units, the
// picture spanning 0..n; corners sit at -1 and n+1) and which line of
// squares it looks along. The belt runs clockwise from the bottom-left
// corner: along the bottom looking up, up the right looking left, along the
// top looking down, down the left looking right.
const STOP_CACHE = {};
export function stops(n) {
  if (STOP_CACHE[n]) return STOP_CACHE[n];
  const S = [], o = 1;
  S.push({ x: -o, y: n + o, look: null });
  for (let i = 0; i < n; i++) S.push({ x: i + 0.5, y: n + o, look: { side: 'b', i } });
  S.push({ x: n + o, y: n + o, look: null });
  for (let i = n - 1; i >= 0; i--) S.push({ x: n + o, y: i + 0.5, look: { side: 'r', i } });
  S.push({ x: n + o, y: -o, look: null });
  for (let i = n - 1; i >= 0; i--) S.push({ x: i + 0.5, y: -o, look: { side: 't', i } });
  S.push({ x: -o, y: -o, look: null });
  for (let i = 0; i < n; i++) S.push({ x: -o, y: i + 0.5, look: { side: 'l', i } });
  return (STOP_CACHE[n] = S);
}
export const speedOf = (n) => stops(n).length / LAP; // stops per second

// The first filled square seen along a line, or -1.
export function firstSeen(grid, { side, i }, n = Math.round(Math.sqrt(grid.length))) {
  for (let s = 0; s < n; s++) {
    const c = side === 'b' ? (n - 1 - s) * n + i : side === 't' ? s * n + i : side === 'l' ? i * n + s : i * n + (n - 1 - s);
    if (grid[c] >= 0) return c;
  }
  return -1;
}
// colours someone on the belt could hit right now
export function exposed(grid) {
  const n = Math.round(Math.sqrt(grid.length)), set = new Set();
  for (const s of stops(n)) { if (!s.look) continue; const c = firstSeen(grid, s.look, n); if (c >= 0) set.add(grid[c]); }
  return set;
}

// ---------- state ----------
// pot: { id, color, ammo }. On the belt it also has `pos` (stops travelled).
// Pictures grow as the levels go up: two squares wider every 8 levels, from
// `from` up to `to`. `n` is the size the pot sizes (`ammo`) are tuned for;
// pots scale with the picture's area so a level always has a similar number.
export const sizeFor = (level, number) => { const L = LEVELS[level]; return Math.min(L.to, L.from + 2 * Math.floor((number - 1) / 8)); };

// ---------- the twists ----------
// Levels past `from` (where the player stood when these arrived) print the
// animals from animals.js and bring in one new idea at a time:
//   acorns  sit in the picture and block the view until a square beside one
//           is stamped out, then drop
//   coats   some squares are printed twice: stamping the top one shows
//           another colour underneath (`under`)
//   wraps   some pots in the queues keep their colour hidden until they
//           reach the front
// and every tenth level is a dragon's egg, a whole picture under another.
export const TWISTS = {
  acorns: { name: 'Acorns', note: 'No pot can stamp an acorn. Clear a square beside one and it drops.' },
  coats:  { name: 'Double prints', note: 'A folded corner means there is another colour underneath.' },
  wraps:  { name: 'Wrapped pots', note: 'A wrapped pot shows its colour when it gets to the front.' },
  egg:    { name: 'Dragon’s egg', note: 'Something is asleep under the shell. Stamp it all out to hatch it.' },
};
export const ACORN = 50; // what an acorn's four squares hold in the grid
const COURSE = [['acorns'], ['acorns'], [], ['coats'], ['coats'], [], ['wraps'], ['wraps'], []];
const saltOf = (level) => Object.keys(LEVELS).indexOf(level);
export const isNew = (number, from) => from != null && number >= from;
export function twistsFor(level, number, from) {
  if (!isNew(number, from)) return [];
  const rel = number - from;
  if (rel % 10 === 9) return ['egg'];
  const t = Math.min(rel, number - 3); // a new player gets two plain levels first
  if (t < 0) return [];
  if (t < COURSE.length) return COURSE[t];
  const r = rng(rel * 40503 + saltOf(level) * 977 + 5), x = r();
  return r.shuffle(['acorns', 'coats', 'wraps']).slice(0, x < .25 ? 0 : x < .75 ? 1 : 2);
}
// the picture on level `number`, for someone whose newer levels start at `from`
export const pictureFor = (level, number, from) => isNew(number, from) ? newScene(number - from, saltOf(level)) : sceneFor(number);
// the finished print: what's left to look at once every coat is stamped
export function printOf(level, number, from, n) {
  const s = pictureFor(level, number, from);
  return pictureGrid(s.under || s, n, true);
}

// Every level: `from` is null for one of the original levels (the dailies are
// always those), which are dealt exactly as they always were.
export function newGame(level, number = 1, from = null) {
  const L = LEVELS[level];
  // Hard levels must make even the bot park pots, so the tray matters; the
  // fallback keeps the best level that is still winnable within the tray
  let fallback = null;
  for (let tries = 0; tries < 200; tries++) {
    const g = build(level, number, from);
    const r = botPlay(clone(g), { trayCap: 12 });
    if (!r.won || r.peak > L.peak) continue;
    if (r.peak >= L.minPeak) return g;
    fallback = fallback || g;
  }
  return fallback || build(level, number, from);
}

// Acorns: two squares by two, inside the picture and apart from each other,
// on squares that would otherwise be one or two plain colours.
function placeAcorns(grid, n, count, r) {
  const acorns = [];
  for (let tries = 0; tries < 400 && acorns.length < count; tries++) {
    const x = r.int(1, n - 3), y = r.int(1, n - 3), k = y * n + x, cells = [k, k + 1, k + n, k + n + 1];
    // there has to be picture all round it, so something can knock it loose
    const round = [k - n, k - n + 1, k - 1, k + n - 1, k + 2, k + n + 2, k + 2 * n, k + 2 * n + 1];
    if ([...cells, ...round].some(c => grid[c] < 0 || grid[c] === ACORN)) continue;
    cells.forEach(c => { grid[c] = ACORN; });
    acorns.push(cells);
  }
  return acorns;
}
// Double prints: a few round patches with another of the picture's colours
// underneath.
function placeCoats(grid, n, patches, r) {
  const under = new Array(n * n).fill(-1), inks = [...new Set(grid)].filter(c => c >= 0 && c !== ACORN);
  for (let p = 0; p < patches; p++) {
    const cx = r.range(.2, .8) * n, cy = r.range(.2, .8) * n, rad = r.range(.1, .15) * n, ink = r.pick(inks);
    grid.forEach((c, k) => {
      if (c < 0 || c === ACORN) return;
      if (Math.hypot(k % n + .5 - cx, Math.floor(k / n) + .5 - cy) <= rad) under[k] = c === ink ? inks[(inks.indexOf(ink) + 1) % inks.length] : ink;
    });
  }
  return under;
}

function build(level, number, from) {
  const L = LEVELS[level];
  const n = sizeFor(level, number), scene = pictureFor(level, number, from);
  const grid = pictureGrid(scene, n, L.fill);
  const twists = twistsFor(level, number, from), lv = saltOf(level), extra = {};
  if (twists.length) {
    // laid out by level number, so a restart meets the same picture
    const r = rng(number * 7727 + lv * 101 + 9);
    if (twists.includes('egg')) {
      const below = pictureGrid(scene.under, n, L.fill);
      extra.under = grid.map((c, k) => (below[k] === c ? -1 : below[k]));
    }
    if (twists.includes('acorns')) extra.acorns = placeAcorns(grid, n, [2, 3, 4][lv], r);
    if (twists.includes('coats')) extra.under = placeCoats(grid, n, [1, 2, 3][lv], r);
    extra.twists = twists;
  }
  const coats = (extra.under || []).filter(c => c >= 0).length, size0 = grid.filter(c => c >= 0 && c !== ACORN).length;
  const scale = (n * n) / (L.n * L.n) * (1 + coats / size0 * .6), ammo = L.ammo.map(a => Math.max(4, Math.round(a * scale)));
  const mix = L.mix + Math.min(4, number / 25);
  // how deep each square sits: the fewest squares in front of it from any side
  const depth = grid.map((c, k) => {
    if (c < 0) return 0;
    const r = Math.floor(k / n), col = k % n;
    const cnt = (cells) => cells.filter(j => grid[j] >= 0).length;
    const up = cnt([...Array(r).keys()].map(y => y * n + col));
    const dn = cnt([...Array(n - r - 1).keys()].map(y => (r + 1 + y) * n + col));
    const lf = cnt([...Array(col).keys()].map(x => r * n + x));
    const rt = cnt([...Array(n - col - 1).keys()].map(x => r * n + col + 1 + x));
    return Math.min(up, dn, lf, rt);
  });
  // each colour's squares, outside first, cut into pots
  const pots = [];
  let id = 0;
  // (a second coat counts as deeper in than the square on top of it)
  const deep = (k) => k < n * n ? depth[k] : depth[k - n * n] + 3;
  const inkAt = extra.under ? [...grid, ...extra.under] : grid;
  for (let color = 0; color < INK_VARS.length; color++) {
    const cells = inkAt.map((c, k) => k).filter(k => inkAt[k] === color).sort((a, b) => deep(a) - deep(b) + (Math.random() - 0.5) * 1.5);
    let at = 0;
    while (at < cells.length) {
      let size = ammo[0] + Math.floor(Math.random() * (ammo[1] - ammo[0] + 1));
      if (cells.length - at - size < ammo[0] / 2) size = cells.length - at; // no tiny leftovers
      const chunk = cells.slice(at, at + size);
      const when = chunk.reduce((s, k) => s + deep(k), 0) / chunk.length;
      pots.push({ id: id++, color, ammo: chunk.length, when: when + Math.random() * mix });
      at += size;
    }
  }
  pots.sort((a, b) => a.when - b.when);
  const queues = Array.from({ length: L.cols }, () => []);
  pots.forEach((p, k) => { delete p.when; queues[k % L.cols].push(p); });
  // the first pot in line behind the front of one queue is always wrapped
  const sure = Math.floor(twists.includes('wraps') ? Math.random() * L.cols : 0);
  if (twists.includes('wraps')) queues.forEach((qu, q) => qu.forEach((p, k) => { if (k && (Math.random() < [.35, .45, .6][lv] || (k === 1 && q === sure))) p.wrap = true; }));
  if (from != null) extra.from = from;
  return { level, number, ...extra, name: scene.name, n, grid, queues, tray: Array(L.tray).fill(null), belt: [], gate: [], extra: false, over: false, won: false, t: 0 };
}

// squares still to stamp, counting both coats
export const leftIn = (g) => g.grid.filter(c => c >= 0 && c !== ACORN).length + (g.under ? g.under.filter(c => c >= 0).length : 0);
export const clone = (g) => JSON.parse(JSON.stringify(g));
const traySlots = (g) => g.tray.length;
export const onBelt = (g) => g.belt.length + g.gate.length;
export const canLaunch = (g) => !g.over && onBelt(g) < LEVELS[g.level].belt;

// Send a pot to the belt: from a queue front (`q`: queue index) or the tray
// (`slot`). Returns the pot, or null if that's not allowed now.
export function launch(g, { q, slot }) {
  if (!canLaunch(g)) return null;
  let pot = null;
  if (q != null) pot = g.queues[q]?.shift() ?? null;
  else if (slot != null) { pot = g.tray[slot]; g.tray[slot] = null; }
  if (!pot) return null;
  delete pot.wrap;
  g.gate.push(pot);
  return pot;
}

// Advance by dt seconds. Returns events for the renderer:
// { kind: 'shot', pot, cell, color } · { kind: 'done', pot } (came round empty)
// { kind: 'park', pot, slot } · { kind: 'full', pot } (lost) · { kind: 'enter', pot }
// { kind: 'acorn', cells } (dropped) · { kind: 'cleared', color } (last square of a colour) · { kind: 'won' }
const beside = (a, b, n) => Math.abs(a % n - b % n) + Math.abs(Math.floor(a / n) - Math.floor(b / n)) === 1;
export function step(g, dt, ev = []) {
  if (g.over || !(dt > 0)) return ev;
  g.t += dt;
  const S = stops(g.n), STOPS = S.length;
  const move = speedOf(g.n) * dt;
  // pots in the gate join when the start of the belt is clear
  while (g.gate.length && !g.belt.some(p => p.pos < GAP)) {
    const p = g.gate.shift(); p.pos = 0; g.belt.push(p); ev.push({ kind: 'enter', pot: p });
    break; // at most one per tick; the next waits for the gap
  }
  for (const p of [...g.belt]) {
    const from = p.pos, to = p.pos + move;
    // fire at every stop crossed
    for (let k = Math.floor(from) + 1; k <= Math.floor(to) && k < STOPS; k++) {
      const look = S[k].look;
      if (!look || p.ammo <= 0) continue;
      const c = firstSeen(g.grid, look, g.n);
      if (c >= 0 && g.grid[c] === p.color) {
        const next = g.under ? g.under[c] : -1;
        g.grid[c] = next; p.ammo--;
        if (next >= 0) g.under[c] = -1;
        ev.push({ kind: 'shot', pot: p, cell: c, color: p.color, stop: k, next });
        // an acorn beside a square that has gone drops too
        if (g.acorns && next < 0) g.acorns = g.acorns.filter(cells => {
          if (!cells.some(a => beside(a, c, g.n))) return true;
          cells.forEach(a => { g.grid[a] = -1; });
          ev.push({ kind: 'acorn', cells });
          return false;
        });
        if (!g.grid.some(x => x === p.color) && !g.under?.includes(p.color)) ev.push({ kind: 'cleared', color: p.color });
      }
    }
    p.pos = to;
    if (p.pos >= STOPS) {
      g.belt.splice(g.belt.indexOf(p), 1);
      delete p.pos;
      if (p.ammo <= 0) ev.push({ kind: 'done', pot: p });
      else {
        const slot = g.tray.indexOf(null);
        if (slot < 0) { g.over = true; g.lostPot = p; ev.push({ kind: 'full', pot: p }); return ev; }
        g.tray[slot] = p; ev.push({ kind: 'park', pot: p, slot });
      }
    }
  }
  if (!g.won && g.grid.every(c => c < 0)) { g.won = true; g.over = true; ev.push({ kind: 'won' }); }
  return ev;
}

// Once per game, a full tray can grow a slot so the round carries on.
export function extraSlot(g) {
  if (g.extra || !g.lostPot) return false;
  g.extra = true; g.over = false;
  g.tray.push(g.lostPot); g.lostPot = null;
  return true;
}

// The bot's pick: a pot whose colour is showing on an edge, tray first,
// biggest first; if nothing's showing and the belt's idle, any queue front.
export function botPick(g) {
  if (!canLaunch(g)) return null;
  const ex = exposed(g.grid);
  const busy = new Set([...g.belt, ...g.gate].map(p => p.color));
  const opts = [];
  g.tray.forEach((p, slot) => p && opts.push({ slot, p, w: 2 }));
  g.queues.forEach((qu, q) => qu[0] && opts.push({ q, p: qu[0], w: 1 }));
  const good = opts.filter(o => ex.has(o.p.color) && !busy.has(o.p.color));
  if (good.length) { good.sort((a, b) => b.w - a.w || b.p.ammo - a.p.ammo); return good[0]; }
  const ok = opts.filter(o => ex.has(o.p.color));
  if (ok.length && onBelt(g) < 2) { ok.sort((a, b) => b.w - a.w || b.p.ammo - a.p.ammo); return ok[0]; }
  if (!onBelt(g)) { const qf = opts.filter(o => o.q != null); if (qf.length) return qf[0]; }
  return null;
}

// Play to the end with the bot. trayCap lets it overfill the tray so it can
// measure how many slots it needed at worst.
export function botPlay(g, { trayCap = traySlots(g), dt = 1 / speedOf(g.n) } = {}) {
  g.tray = Array(trayCap).fill(null);
  let peak = 0;
  for (let i = 0; i < 60000 && !g.over; i++) {
    const pick = botPick(g);
    if (pick) launch(g, pick);
    step(g, dt);
    peak = Math.max(peak, g.tray.filter(Boolean).length);
  }
  return { won: g.won, peak, time: g.t };
}
