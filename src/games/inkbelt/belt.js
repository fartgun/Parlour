// Ink Belt rules, with no DOM, so a bot can play whole levels in
// milliseconds: to deal only levels that can be won, and to give hints.
//
// A pixel picture sits inside a loop of belt. Tap an ink pot from the front
// of a queue (or from the tray) and it rides the belt once around. At every
// stop it looks straight in at the picture; if the first square it sees is
// its own colour and it has ink left, it stamps that square out. A pot that
// comes round empty is done; one with ink left parks in the tray. A pot that
// needs to park when the tray is full ends the game. Clear the picture to win.
import { pictureGrid } from './pictures.js';
import { sceneFor } from './scenes.js';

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

export function newGame(level, number = 1) {
  const L = LEVELS[level];
  // Hard levels must make even the bot park pots, so the tray matters; the
  // fallback keeps the best level that is still winnable within the tray
  let fallback = null;
  for (let tries = 0; tries < 200; tries++) {
    const g = build(level, number);
    const r = botPlay(clone(g), { trayCap: 12 });
    if (!r.won || r.peak > L.peak) continue;
    if (r.peak >= L.minPeak) return g;
    fallback = fallback || g;
  }
  return fallback || build(level, number);
}

function build(level, number) {
  const L = LEVELS[level];
  const n = sizeFor(level, number), scene = sceneFor(number);
  const grid = pictureGrid(scene, n, L.fill);
  const scale = (n * n) / (L.n * L.n), ammo = L.ammo.map(a => Math.max(4, Math.round(a * scale)));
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
  for (let color = 0; color < 6; color++) {
    const cells = grid.map((c, k) => k).filter(k => grid[k] === color).sort((a, b) => depth[a] - depth[b] + (Math.random() - 0.5) * 1.5);
    let at = 0;
    while (at < cells.length) {
      let size = ammo[0] + Math.floor(Math.random() * (ammo[1] - ammo[0] + 1));
      if (cells.length - at - size < ammo[0] / 2) size = cells.length - at; // no tiny leftovers
      const chunk = cells.slice(at, at + size);
      const when = chunk.reduce((s, k) => s + depth[k], 0) / chunk.length;
      pots.push({ id: id++, color, ammo: chunk.length, when: when + Math.random() * mix });
      at += size;
    }
  }
  pots.sort((a, b) => a.when - b.when);
  const queues = Array.from({ length: L.cols }, () => []);
  pots.forEach((p, k) => { delete p.when; queues[k % L.cols].push(p); });
  return { level, number, name: scene.name, n, grid, queues, tray: Array(L.tray).fill(null), belt: [], gate: [], extra: false, over: false, won: false, t: 0 };
}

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
  g.gate.push(pot);
  return pot;
}

// Advance by dt seconds. Returns events for the renderer:
// { kind: 'shot', pot, cell, color } · { kind: 'done', pot } (came round empty)
// { kind: 'park', pot, slot } · { kind: 'full', pot } (lost) · { kind: 'enter', pot }
// { kind: 'cleared', color } (last square of a colour) · { kind: 'won' }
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
        g.grid[c] = -1; p.ammo--;
        ev.push({ kind: 'shot', pot: p, cell: c, color: p.color, stop: k });
        if (!g.grid.some(x => x === p.color)) ev.push({ kind: 'cleared', color: p.color });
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
