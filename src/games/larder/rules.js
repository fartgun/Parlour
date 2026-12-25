// Larder: the rules, with no drawing in them, so a bot can play thousands of
// games to check the balance. Forest animals guard a larder of acorns from
// bugs that walk a trail. The whole game is one plain object, `S`, moved on a
// sixtieth of a second at a time by step(). Chance comes from S's own seed,
// so the same choices at the same moments always play out the same.
// Distances are in squares, times in seconds.
import { wood, along, canSit, COLS, ROWS } from './maps.js';

export const TICK = 1 / 60;
export const LEVELS = {
  easy:   { label: 'Easy',   sub: '12 waves', waves: 12, bosses: [6, 12],     acorns: 25, berries: 280, hp: .8,  grow: .105, curve: .010, pay: 1.12, rewinds: 3 },
  medium: { label: 'Medium', sub: '16 waves', waves: 16, bosses: [8, 16],     acorns: 20, berries: 260, hp: .94,  grow: .095, curve: .011, pay: 1,    rewinds: 2 },
  hard:   { label: 'Hard',   sub: '20 waves', waves: 20, bosses: [7, 14, 20], acorns: 15, berries: 240, hp: .97,  grow: .115, curve: .012, pay: .95,  rewinds: 1 },
};

// ---- the animals ---------------------------------------------------------------
// `at` holds what each step up changes: 2, then one of two paths (a or b),
// each with two steps of its own. Anything not mentioned carries over.
// air: reaches flying bugs. pierce: ignores armour.
export const ANIMALS = {
  squirrel: { name: 'Squirrel', job: 'Quick cones at one bug, on the ground or in the air.', cost: 60, up: [50, 120, 260], aims: true,
    base: { range: 2.4, dmg: 8, every: .55, air: 1 },
    at: { 2: { name: 'Quick paws', text: 'Throws harder and faster', dmg: 11, every: .45 },
      a: { name: 'Skipping cones', text: ['Cones skip on to 2 more bugs', 'Skips to 4 more, much harder'], 3: { dmg: 12, skip: 2 }, 4: { dmg: 20, skip: 4 } },
      b: { name: 'Hard nuts', text: ['Heavy nuts that crack armour', 'Every 4th nut stuns'], 3: { dmg: 25, every: .52 }, 4: { dmg: 50, every: .5, daze: 4 } } } },
  hedgehog: { name: 'Hedgehog', job: 'Quills fly out all round. Best on a bend. Ground only.', cost: 90, up: [70, 160, 340],
    base: { range: 1.7, dmg: 10, every: .8 },
    at: { 2: { name: 'More quills', text: 'Sharper quills, a little further', dmg: 16, range: 1.8 },
      a: { name: 'Burrs', text: ['Also drops prickly burrs on the trail', 'More burrs, twice as sharp'], 3: { dmg: 20, burr: 36, burrs: 6, burrEvery: 1.7 }, 4: { dmg: 32, burr: 85, burrs: 9, burrEvery: 1.2 } },
      b: { name: 'Barbs', text: ['Each hit wears armour away', 'Far sharper, wears armour fast'], 3: { dmg: 28, wear: 1.5 }, 4: { dmg: 52, wear: 4, every: .65 } } } },
  frog: { name: 'Frog', job: 'Swallows weak bugs whole, even in the air. Can sit on lily pads.', cost: 100, up: [80, 190, 380], aims: true,
    base: { range: 1.95, dmg: 20, every: 1.25, air: 1, gulp: 34 },
    at: { 2: { name: 'Wider mouth', text: 'Swallows bigger bugs, sooner', dmg: 32, gulp: 62, every: 1.1 },
      a: { name: 'Big gulp', text: ['Swallows much bigger bugs, for extra berries', 'Swallows nearly anything'], 3: { dmg: 58, gulp: 150, tip: .5 }, 4: { dmg: 120, gulp: 380, tip: 1, every: .85 } },
      b: { name: 'Long tongue', text: ['Reaches far and drags bugs back', 'Drags 3 bugs right back'], 3: { range: 2.9, dmg: 55, drag: 1.5 }, 4: { range: 3.1, dmg: 95, drag: 2.4, tongues: 3 } } } },
  bear: { name: 'Bear', job: 'Lobs honey that slows a whole crowd. Ground only.', cost: 110, up: [80, 180, 360], aims: true,
    base: { range: 2.5, dmg: 9, every: 1.5, splash: .9, slow: .4, slowFor: 1.6 },
    at: { 2: { name: 'Bigger pots', text: 'Wider, stickier splash', dmg: 16, splash: 1.05, slow: .45, slowFor: 2 },
      a: { name: 'Sticky spill', text: ['Honey stays on the trail', 'Bigger, longer puddles that hurt'], 3: { pool: 3.4, slow: .55, poolDmg: 6 }, 4: { pool: 5.5, slow: .65, splash: 1.25, poolDmg: 26 } },
      b: { name: 'Bee friend', text: ['Bees chase whatever is splashed, moths too', 'Angry bees that spread'], 3: { air: 1, bees: 17, beesFor: 3 }, 4: { air: 1, bees: 42, beesFor: 4, spread: 1, dmg: 30 } } } },
  owl: { name: 'Owl', job: 'Slow, heavy strikes from far off. Spots hidden bugs for everyone.', cost: 150, up: [120, 260, 540], aims: true, mode: 'strong',
    base: { range: 3.7, dmg: 65, every: 2.1, air: 1, pierce: 1, sees: 1 },
    at: { 2: { name: 'Sharp talons', text: 'Much heavier strikes', dmg: 120, every: 2 },
      a: { name: 'Keen eye', text: ['Marks bugs: everyone hurts them more', 'Strikes and marks 3 at once'], 3: { dmg: 165, mark: .3, range: 4.1 }, 4: { dmg: 250, mark: .45, talons: 3 } },
      b: { name: 'Silent dive', text: ['Huge strikes, worse for big bugs', 'The heaviest strike there is'], 3: { dmg: 310, share: .05 }, 4: { dmg: 620, share: .08, every: 1.8 } } } },
  raccoon: { name: 'Raccoon', job: 'Doesn’t fight. Finds berries, and more from bugs beaten nearby.', cost: 90, up: [70, 150, 300],
    base: { range: 2.1, tip: .35, wage: 12 },
    at: { 2: { name: 'Nimble fingers', text: 'Finds more of both', tip: .5, wage: 22 },
      a: { name: 'Nest egg', text: ['Your berries grow 8% a wave', 'They grow 14%, and more wages'], 3: { grow: .08, growMax: 60, wage: 28 }, 4: { grow: .14, growMax: 140, wage: 60 } },
      b: { name: 'Light fingers', text: ['Steals armour and shells off bugs', 'Steals from 3 at once, and berries'], 3: { steal: 1, every: 2.2 }, 4: { steal: 3, every: 1.5, pinch: 3 } } } },
  bunny: { name: 'Bunny', job: 'Doesn’t fight. Drums so the animals beside it work faster.', cost: 120, up: [90, 200, 420],
    base: { range: 1.5, haste: .22 },
    at: { 2: { name: 'Louder drum', text: 'Everyone beside it is faster still', haste: .32 },
      a: { name: 'Marching band', text: ['Reaches further and drums faster', 'A full parade'], 3: { range: 2.3, haste: .42 }, 4: { range: 2.6, haste: .7 } },
      b: { name: 'Look-out', text: ['Neighbours reach further, hit harder and stay awake', 'Much further, much harder'], 3: { far: .2, might: .25 }, 4: { far: .32, might: .6 } } } },
  dragon: { name: 'Dragon', job: 'Breathes fire through everything in a line.', cost: 340, up: [260, 480, 900], aims: true,
    base: { range: 2.5, dmg: 15, every: .25, air: 1, flame: .5 },
    at: { 2: { name: 'Hotter breath', text: 'Burns much harder', dmg: 27 },
      a: { name: 'Wildfire', text: ['Bugs keep burning, and so does the trail', 'A forest of flame'], 3: { dmg: 34, bees: 40, beesFor: 2.5, fire: 1, flame: .65 }, 4: { dmg: 62, bees: 100, beesFor: 3, fire: 1, flame: .8 } },
      b: { name: 'Blue flame', text: ['Long and thin, melts armour', 'White hot'], 3: { range: 3.5, dmg: 62, flame: .35, pierce: 1 }, 4: { range: 3.9, dmg: 145, flame: .4, pierce: 1 } } } },
};
export const ORDER = Object.keys(ANIMALS);

const sheets = new Map();
export function stats(k, lv, br) {
  const key = k + lv + (br || '');
  if (!sheets.has(key)) {
    const a = ANIMALS[k], s = { ...a.base };
    if (lv >= 2) Object.assign(s, a.at[2]);
    if (lv >= 3) Object.assign(s, a.at[br][3]);
    if (lv >= 4) Object.assign(s, a.at[br][4]);
    delete s.name; delete s.text;
    sheets.set(key, s);
  }
  return sheets.get(key);
}
// The steps up on offer to an animal: [{ br, name, text, cost }]
export function steps(t) {
  const a = ANIMALS[t.k];
  if (t.lv === 1) return [{ br: null, name: a.at[2].name, text: a.at[2].text, cost: a.up[0] }];
  if (t.lv === 2) return ['a', 'b'].map(br => ({ br, name: a.at[br].name, text: a.at[br].text[0], cost: a.up[1] }));
  if (t.lv === 3) return [{ br: t.br, name: a.at[t.br].name + ' II', text: a.at[t.br].text[1], cost: a.up[2] }];
  return [];
}

// ---- the bugs ------------------------------------------------------------------
// bite: acorns it carries off. cost: how much of a wave's budget it uses up.
export const BUGS = {
  ant:         { name: 'Ant', tip: 'Nothing special, but there are always more.', hp: 24, speed: 1, pay: 4, bite: 1, cost: 1, gap: .55, size: .5 },
  cricket:     { name: 'Cricket', tip: 'Quick. It covers the trail in leaps.', hp: 20, speed: 1.75, pay: 5, bite: 1, cost: 1.3, gap: .6, size: .55 },
  beetle:      { name: 'Beetle', tip: 'Armour shrugs off light hits. Hit hard, or wear it away.', hp: 62, speed: .75, armour: 7, pay: 9, bite: 2, cost: 3, gap: 1, size: .68 },
  moth:        { name: 'Moth', tip: 'Flies straight over the trail. Only some animals can reach it.', hp: 34, speed: 1, fly: 1, pay: 7, bite: 1, cost: 2, gap: .8, size: .66 },
  snail:       { name: 'Snail', tip: 'Crack the shell and it makes a run for it.', hp: 30, shell: 80, speed: .55, pay: 10, bite: 2, cost: 3.4, gap: 1.3, size: .7 },
  stick:       { name: 'Stick insect', tip: 'Hidden. An owl shows it to everyone, and so does honey.', hp: 52, speed: .85, hid: 1, pay: 9, bite: 1, cost: 2.6, gap: .9, size: .72 },
  ladybird:    { name: 'Ladybird', tip: 'Mends the bugs around it. Get it first.', hp: 78, speed: .8, mends: 1, pay: 11, bite: 1, cost: 3.4, gap: 1.6, size: .6 },
  caterpillar: { name: 'Caterpillar', tip: 'Spins a cocoon halfway, then flies the rest as a moth.', hp: 130, speed: .62, spins: 1, pay: 13, bite: 2, cost: 4.4, gap: 1.6, size: .78 },
  stag:        { name: 'Stag beetle', tip: 'Heavy armour. Its stamp puts nearby animals to sleep.', hp: 900, speed: .42, armour: 12, pay: 90, bite: 8, cost: 20, size: 1.25, boss: 1 },
  queen:       { name: 'Ant queen', tip: 'Drops ants all the way along the trail.', hp: 1150, speed: .4, pay: 90, bite: 8, cost: 20, size: 1.2, boss: 1 },
  moonmoth:    { name: 'Moon moth', tip: 'It flies, and its dust hides every bug near it.', hp: 820, speed: .42, fly: 1, pay: 90, bite: 8, cost: 20, size: 1.3, boss: 1 },
};
const SPECIALS_AT = [2, 4, 5, 7, 9, 10]; // the wave each harder bug first comes on

// ---- chance --------------------------------------------------------------------
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const rand = (S) => { S.rs = (S.rs + 0x6D2B79F5) >>> 0; let t = S.rs; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---- waves ---------------------------------------------------------------------
export const isBoss = (S, n) => n <= LEVELS[S.level].waves ? LEVELS[S.level].bosses.includes(n) : (n - LEVELS[S.level].waves) % 5 === 0;
// How much tougher the bugs of wave n are than their plain numbers.
export function toughness(S, n) {
  const L = LEVELS[S.level], m = Math.min(n, L.waves) - 1;
  return L.hp * (1 + L.grow * m + L.curve * m * m) * Math.pow(1.13, Math.max(0, n - L.waves)) * wood(S.map).tough;
}
// What wave n (from 1) is made of: [{ k, n, gap, at }], groups that overlap.
export function wave(S, n) {
  const w = wood(S.map), r = rng(S.seed + n * 7919), out = [];
  let budget = 7 + n * 3.1 + Math.max(0, n - 10) * 1.2;
  const known = w.first.filter((_, i) => SPECIALS_AT[i] <= n);
  const group = (k, share, at, tight = 1) => {
    const count = Math.max(1, Math.min(30, Math.round(budget * share / BUGS[k].cost)));
    out.push({ k, n: count, gap: +(BUGS[k].gap * tight * Math.max(.55, 1 - n * .018)).toFixed(3), at });
  };
  if (isBoss(S, n)) {
    const i = n <= LEVELS[S.level].waves ? LEVELS[S.level].bosses.indexOf(n) : Math.floor((n - LEVELS[S.level].waves) / 5) + 2;
    budget *= .6;
    group(r() < .5 ? 'ant' : 'cricket', .5, 0);
    out.push({ k: w.boss[i % 3], n: 1 + Math.max(0, Math.floor((n - LEVELS[S.level].waves) / 10)), gap: 4, at: 2.5 });
    if (known.length) group(known[Math.floor(r() * known.length)], .5, 7);
    return out;
  }
  // a new bug gets a wave to itself, with a few ants
  const debut = w.first[SPECIALS_AT.indexOf(n)];
  if (n === 1) { group('ant', .8, 0, 1.6); return out; }
  if (debut) { group('ant', .45, 0); group(debut, .55, 3.5, 1.25); return out; }
  if (n === 3) { group('cricket', .7, 0); group('ant', .4, 3); return out; }
  const pick = () => known[Math.floor(r() * known.length)], style = r();
  if (style < .22) { group('ant', .75, 0, .6); group(pick(), .4, 3); } // a swarm
  else if (style < .42) { const k = pick(); group(k, 1.05, 0, .8); }   // all of one kind
  else if (style < .6) { group('cricket', .6, 0, .7); group(pick(), .5, 1.5); }
  else { const a = pick(); let b = pick(); if (b === a) b = known[(known.indexOf(a) + 1) % known.length]; group('ant', .25, 0); group(a, .42, 2); group(b, .42, 5); }
  return out;
}
export const waveKinds = (S, n) => { const m = new Map(); wave(S, n).forEach(g => m.set(g.k, (m.get(g.k) || 0) + g.n)); return [...m]; };

// ---- a new game, and what the player does --------------------------------------
export const newGame = (map, level, seed) => ({ map, level, seed, rs: seed >>> 0, wave: 0, phase: 'build', clock: 0, id: 1,
  berries: LEVELS[level].berries, acorns: LEVELS[level].acorns, lost: 0, eaten: 0, animals: [], bugs: [], shots: [], pools: [], queue: [], owed: [], endless: false, over: null });

export const sitter = (S, x, y) => S.animals.find(t => t.x === x && t.y === y);
export const free = (S, k, x, y) => canSit(wood(S.map), k, x, y) && !sitter(S, x, y);
const perch = (S, t) => wood(S.map).kind[t.y][t.x] === 'stump' ? 1.22 : 1;

// Bunnies change what those around them can do; worked out when anyone moves.
export function rally(S) {
  for (const t of S.animals) { t.haste = 0; t.far = 0; t.might = 0; t.alert = 0; }
  for (const b of S.animals) {
    if (b.k !== 'bunny') continue;
    const s = stats('bunny', b.lv, b.br), r = s.range * perch(S, b);
    for (const t of S.animals) {
      if (t === b || t.k === 'bunny' || Math.max(Math.abs(t.x - b.x), Math.abs(t.y - b.y)) > r) continue;
      t.haste = Math.max(t.haste, s.haste); t.far = Math.max(t.far, s.far || 0); t.might = Math.max(t.might, s.might || 0); if (s.far) t.alert = 1;
    }
  }
}
export const reach = (S, t) => stats(t.k, t.lv, t.br).range * perch(S, t) * (1 + (t.far || 0));

export function place(S, k, x, y) {
  const a = ANIMALS[k];
  if (S.over || S.berries < a.cost || !free(S, k, x, y)) return null;
  S.berries -= a.cost;
  const t = { id: S.id++, k, x, y, lv: 1, br: null, cd: .3, cd2: 1, zz: 0, n: 0, spent: a.cost, kills: 0, mode: a.mode || 'first', fresh: S.phase === 'build' ? 1 : 0 };
  S.animals.push(t); rally(S);
  return t;
}
export function upgrade(S, id, br = null) {
  const t = S.animals.find(a => a.id === id), up = t && steps(t).find(s => s.br === (br || (t.lv === 3 ? t.br : null)));
  if (!up || S.over || S.berries < up.cost) return false;
  S.berries -= up.cost; t.spent += up.cost; t.lv++; if (up.br) t.br = up.br;
  rally(S);
  return true;
}
// Full price back for one that hasn't seen a wave yet.
export const worthBack = (t) => t.fresh ? t.spent : Math.floor(t.spent * .7);
export function sell(S, id) {
  const i = S.animals.findIndex(a => a.id === id);
  if (i < 0 || S.over) return null;
  const [t] = S.animals.splice(i, 1);
  S.berries += worthBack(t); rally(S);
  return t;
}
export const canCall = (S) => !S.over && (S.phase === 'build' || (!S.queue.length && S.bugs.length > 0 && (S.endless || S.wave < LEVELS[S.level].waves)));
export const earlyPay = (S) => S.phase === 'build' ? 0 : 10 + S.wave * 2;
export function callWave(S) {
  if (!canCall(S)) return false;
  S.berries += earlyPay(S);
  S.wave++; S.phase = 'wave'; S.owed.push(S.wave);
  for (const t of S.animals) t.fresh = 0;
  const ways = wood(S.map).ways.length;
  let i = 0;
  for (const g of wave(S, S.wave)) for (let j = 0; j < g.n; j++) S.queue.push({ at: S.clock + (g.at + g.gap * j) , k: g.k, way: i++ % ways, w: S.wave });
  S.queue.sort((a, b) => a.at - b.at);
  return true;
}

// ---- the clockwork -------------------------------------------------------------
function spawn(S, k, way, w, d = 0) {
  const b = BUGS[k], tough = toughness(S, w), hp = Math.round(b.hp * (b.boss ? tough * (.36 + w * .046) : tough));
  const bug = { id: S.id++, k, way, d, hp, max: hp, shell: b.shell ? Math.round(b.shell * tough) : 0, armour: (b.armour || 0) * (1 + (w - 1) * .06), fly: b.fly ? 1 : 0, off: (rand(S) - .5) * (b.boss ? 0 : .34), slow: 0, slowFor: 0, daze: 0, burn: 0, burnFor: 0, mark: 0, markFor: 0, dragged: 0, act: 2.5, w, x: 0, y: 0 };
  bug.top = bug.shell;
  whereIs(S, bug);
  S.bugs.push(bug);
  return bug;
}
const wayOf = (S, b) => b.fly ? wood(S.map).air : wood(S.map).ways[b.way];
function whereIs(S, b) {
  if (b.from) { // a moth out of a cocoon makes straight for the larder
    const [lx, ly] = wood(S.map).larder, t = Math.min(1, b.d / b.from[2]);
    b.x = b.from[0] + (lx + .5 - b.from[0]) * t; b.y = b.from[1] + (ly + .5 - b.from[1]) * t;
    return;
  }
  const way = wayOf(S, b), [x, y] = along(way, b.d), [ax, ay] = along(way, b.d + .12), len = Math.hypot(ax - x, ay - y) || 1;
  b.x = x - (ay - y) / len * b.off; b.y = y + (ax - x) / len * b.off;
}
const total = (S, b) => b.from ? b.from[2] : wayOf(S, b).len;
export const left = (S, b) => total(S, b) - b.d;

function hurt(S, b, dmg, o, ev) {
  if (b.hp <= 0) return;
  if (b.mark) dmg *= 1 + b.mark;
  if (b.shell > 0) {
    b.shell -= o.pierce ? dmg * 1.25 : dmg;
    if (b.shell <= 0) { b.shell = 0; ev.push({ e: 'crack', x: b.x, y: b.y }); }
    else if (!o.quiet) ev.push({ e: 'hit', id: b.id, x: b.x, y: b.y, hard: 1 });
    return;
  }
  const spinning = b.spin > 0 ? .35 : 1;
  const through = (o.pierce || !b.armour ? dmg : Math.max(dmg * .15, dmg - b.armour * (o.soft || 1))) * spinning;
  b.hp -= through;
  if (!o.quiet) ev.push({ e: 'hit', id: b.id, x: b.x, y: b.y, hard: b.armour && !o.pierce && through < dmg * .5 ? 1 : 0, big: dmg >= 100 ? 1 : 0 });
  if (b.hp <= 0) beaten(S, b, o, ev);
}
function beaten(S, b, o, ev) {
  b.hp = 0; S.eaten++;
  const t = o.by && S.animals.find(a => a.id === o.by);
  if (t) t.kills++;
  let tip = o.tip || 0;
  for (const r of S.animals) if (r.k === 'raccoon' && Math.hypot(r.x + .5 - b.x, r.y + .5 - b.y) <= reach(S, r)) tip = Math.max(tip, stats('raccoon', r.lv, r.br).tip);
  // later waves have more bugs in them, so each is worth a little less
  const pay = b.free ? 1 : Math.max(1, Math.round(BUGS[b.k].pay * LEVELS[S.level].pay * (1 + tip) * Math.max(.6, 1.1 - b.w * .022)));
  S.berries += pay;
  ev.push({ e: 'beaten', k: b.k, x: b.x, y: b.y, pay, gulp: o.gulp ? 1 : 0, boss: BUGS[b.k].boss ? 1 : 0 });
  if (b.burn && b.spreads) for (const n of S.bugs) if (n !== b && n.hp > 0 && Math.hypot(n.x - b.x, n.y - b.y) < 1.3) sting(n, b.burn, 3, b.burnBy, 1, b.fire);
}
function sting(b, dps, secs, by, spreads = 0, fire = 0) { if (dps >= b.burn) { b.burn = dps; b.burnBy = by; b.spreads = spreads; b.fire = fire; } b.burnFor = Math.max(b.burnFor, secs); }
function stick(b, slow, secs) { const s = BUGS[b.k].boss ? slow * .5 : slow; if (s >= b.slow || !b.slowFor) { b.slow = s; } b.slowFor = Math.max(b.slowFor, secs); }

// The bug an animal goes for. Hidden bugs can't be picked until they're seen.
const inReach = (t, r, b) => { const dx = t.x + .5 - b.x, dy = t.y + .5 - b.y; return dx * dx + dy * dy <= r * r; };
function choose(S, t, r, s, n = 1) {
  const list = [];
  for (const b of S.bugs) {
    if (b.hp <= 0 || (b.fly && !s.air) || (b.hid && !b.seen) || b.d < .3 || !inReach(t, r, b)) continue;
    let v = t.mode === 'strong' ? (b.hp + b.shell) * 100 - left(S, b) : t.mode === 'last' ? left(S, b) : -left(S, b);
    // a frog would sooner have something it can swallow
    if (s.gulp && !b.shell && b.hp <= s.gulp && !BUGS[b.k].boss) v += 1e6;
    list.push([v, b]);
  }
  if (n === 1) { let best = null; for (const c of list) if (!best || c[0] > best[0]) best = c; return best ? [best[1]] : []; }
  return list.sort((a, b) => b[0] - a[0]).slice(0, n).map(c => c[1]);
}

const DO = {
  squirrel(S, t, s, r, ev) {
    const [b] = choose(S, t, r, s);
    if (!b) return false;
    t.n++;
    S.shots.push({ id: S.id++, k: 'cone', x: t.x + .5, y: t.y + .5, to: b.id, tx: b.x, ty: b.y, dmg: s.dmg * (1 + t.might), skip: s.skip || 0, daze: s.daze && t.n % s.daze === 0 ? .7 : 0, hard: t.br === 'b' ? 1 : 0, by: t.id, hit: [] });
    ev.push({ e: 'throw', id: t.id, x: b.x, y: b.y });
    return true;
  },
  hedgehog(S, t, s, r, ev) {
    let any = false;
    for (const b of S.bugs) if (b.hp > 0 && !b.fly && (!b.hid || b.seen) && inReach(t, r, b)) { any = true; break; }
    if (!any) return false;
    for (const b of [...S.bugs]) if (b.hp > 0 && !b.fly && inReach(t, r + .1, b)) { if (s.wear) b.armour = Math.max(0, b.armour - s.wear); hurt(S, b, s.dmg * (1 + t.might), { by: t.id }, ev); }
    ev.push({ e: 'quills', id: t.id, r });
    return true;
  },
  frog(S, t, s, r, ev) {
    const list = choose(S, t, r, s, s.tongues || 1);
    if (!list.length) return false;
    for (const b of list) {
      const boss = BUGS[b.k].boss, whole = !boss && !b.shell && b.hp <= s.gulp * (1 + t.might);
      ev.push({ e: 'tongue', id: t.id, x: b.x, y: b.y, gulp: whole ? 1 : 0 });
      if (whole) { b.hp = 0; beaten(S, b, { by: t.id, tip: s.tip || 0, gulp: 1 }, ev); continue; }
      hurt(S, b, s.dmg * (1 + t.might), { by: t.id }, ev);
      // each drag moves the same bug a little less, or it would never get by
      if (s.drag && b.hp > 0 && !b.spin) { b.d = Math.max(.35, b.d - s.drag * (boss ? .2 : 1) * Math.pow(.75, b.dragged)); b.dragged++; whereIs(S, b); }
    }
    return true;
  },
  bear(S, t, s, r, ev) {
    const [b] = choose(S, t, r, s);
    if (!b) return false;
    // aim where it's going to be
    const ahead = { ...b, d: b.d + pace(b) * .42 };
    whereIs(S, ahead);
    S.shots.push({ id: S.id++, k: 'honey', x: t.x + .5, y: t.y + .5, fx: t.x + .5, fy: t.y + .5, tx: ahead.x, ty: ahead.y, t: 0, lv: t.lv, br: t.br, might: t.might, by: t.id });
    ev.push({ e: 'lob', id: t.id, x: ahead.x, y: ahead.y });
    return true;
  },
  owl(S, t, s, r, ev) {
    const list = choose(S, t, r, s, s.talons || 1);
    if (!list.length) return false;
    for (const b of list) {
      ev.push({ e: 'swoop', id: t.id, x: b.x, y: b.y });
      hurt(S, b, s.dmg * (1 + t.might) + (s.share ? b.max * s.share * (BUGS[b.k].boss ? .4 : 1) : 0), { by: t.id, pierce: 1 }, ev);
      if (s.mark) { b.mark = Math.max(b.mark, s.mark); b.markFor = 4; }
    }
    return true;
  },
  raccoon(S, t, s, r, ev) {
    if (!s.steal) return false;
    const list = S.bugs.filter(b => b.hp > 0 && (b.shell > 0 || b.armour > .5) && inReach(t, r, b)).sort((a, b) => left(S, a) - left(S, b)).slice(0, s.steal);
    if (!list.length) return false;
    for (const b of list) {
      const boss = BUGS[b.k].boss;
      if (boss) b.armour *= .6; else b.armour = 0;
      if (b.shell) { b.shell = 0; ev.push({ e: 'crack', x: b.x, y: b.y }); }
      b.daze = Math.max(b.daze, boss ? 0 : .5);
      if (s.pinch) S.berries += s.pinch;
      ev.push({ e: 'steal', id: t.id, x: b.x, y: b.y });
    }
    return true;
  },
  dragon(S, t, s, r, ev) {
    const [b] = choose(S, t, r, s);
    if (!b) return false;
    const ox = t.x + .5, oy = t.y + .5, len = Math.hypot(b.x - ox, b.y - oy) || 1, ux = (b.x - ox) / len, uy = (b.y - oy) / len;
    for (const n of [...S.bugs]) {
      if (n.hp <= 0) continue;
      const dx = n.x - ox, dy = n.y - oy, f = dx * ux + dy * uy, side = Math.abs(dx * uy - dy * ux);
      if (f < 0 || f > r + .2 || side > s.flame * (.45 + .55 * f / r) + .1) continue;
      hurt(S, n, s.dmg * (1 + t.might), { by: t.id, pierce: s.pierce, soft: .5, quiet: 1 }, ev);
      if (s.bees && n.hp > 0) sting(n, s.bees * (1 + t.might), s.beesFor, t.id, 0, 1);
    }
    if (s.fire && ++t.n % 6 === 0 && !b.fly && S.pools.length < 60) S.pools.push({ id: S.id++, k: 'fire', x: b.x, y: b.y, r: .55, for: 2.6, dmg: s.dmg * .9, by: t.id });
    ev.push({ e: 'flame', id: t.id, x: ox + ux * r, y: oy + uy * r, w: s.flame, blue: s.pierce ? 1 : 0 });
    return true;
  },
};
const pace = (b) => {
  if (b.daze > 0 || b.spin > 0) return 0;
  let v = BUGS[b.k].speed;
  if (b.k === 'snail' && !b.shell) v *= 2.6;
  if (b.k === 'cricket') v *= b.act % .9 < .32 ? .25 : 1.42; // a leap, a breath, a leap
  if (b.from) v = BUGS.moth.speed;
  return v * (1 - (b.slowFor > 0 ? b.slow : 0));
};

// One tick. What happened is added to `ev`, for the drawing and the sounds.
export function step(S, ev = []) {
  if (S.over) return ev;
  S.clock += TICK;
  while (S.queue.length && S.queue[0].at <= S.clock) { const q = S.queue.shift(); spawn(S, q.k, q.way, q.w); if (BUGS[q.k].boss) ev.push({ e: 'boss', k: q.k }); }
  if (S.phase === 'build' && !S.shots.length && !S.pools.length) return ev;

  // who can be seen
  const owls = S.animals.filter(t => t.k === 'owl'), dusty = S.bugs.filter(b => b.k === 'moonmoth');
  for (const b of S.bugs) {
    b.hid = BUGS[b.k].hid || (dusty.length && b.k !== 'moonmoth' && dusty.some(m => Math.hypot(m.x - b.x, m.y - b.y) < 2)) ? 1 : 0;
    b.seen = !b.hid || b.slowFor > 0 || owls.some(o => inReach(o, reach(S, o), b)) || S.animals.some(t => inReach(t, 1.2, b)) ? 1 : 0;
  }

  // the bugs
  const gone = [];
  for (const b of S.bugs) {
    if (b.hp <= 0) continue;
    const kind = BUGS[b.k];
    b.act -= TICK;
    if (b.burnFor > 0) { b.burnFor -= TICK; hurt(S, b, b.burn * TICK, { by: b.burnBy, pierce: 1, quiet: 1 }, ev); if (b.burnFor <= 0) { b.burn = 0; b.spreads = 0; } if (b.hp <= 0) continue; }
    if (b.markFor > 0 && (b.markFor -= TICK) <= 0) b.mark = 0;
    b.d += pace(b) * TICK;
    if (b.slowFor > 0 && (b.slowFor -= TICK) <= 0) b.slow = 0;
    if (b.daze > 0) b.daze -= TICK;
    if (b.spin > 0 && (b.spin -= TICK) <= 0) { // out of the cocoon
      const [lx, ly] = wood(S.map).larder;
      b.k = 'moth'; b.fly = 1; b.from = [b.x, b.y, Math.hypot(lx + .5 - b.x, ly + .5 - b.y)]; b.d = 0; b.max = Math.round(b.max * .5); b.hp = Math.min(b.hp, b.max); b.spin = 0;
      ev.push({ e: 'hatch', x: b.x, y: b.y });
    } else if (kind.spins && !b.spin && b.d > total(S, b) * .5) { b.spin = 3; ev.push({ e: 'spin', x: b.x, y: b.y }); }
    if (b.act <= 0) {
      b.act = kind.boss ? 3.6 : 1.8;
      if (kind.mends) { let any = 0; for (const n of S.bugs) if (n !== b && n.hp > 0 && n.hp < n.max && Math.hypot(n.x - b.x, n.y - b.y) < 1.5) { n.hp = Math.min(n.max, n.hp + n.max * (BUGS[n.k].boss ? .015 : .14)); any = 1; } if (any) ev.push({ e: 'mend', x: b.x, y: b.y }); }
      if (b.k === 'queen') for (let i = 0; i < 2; i++) if (S.bugs.length < 160) spawn(S, 'ant', b.way, b.w, Math.max(0, b.d - .3 - i * .3)).free = 1;
      if (b.k === 'stag' && b.d > 1) { for (const t of S.animals) if (!t.alert && inReach(t, 2, b)) t.zz = 2.2; ev.push({ e: 'stamp', x: b.x, y: b.y }); }
    }
    whereIs(S, b);
    if (b.d >= total(S, b) - .35) { gone.push(b); }
  }
  for (const b of gone) {
    b.hp = 0;
    const bite = Math.min(S.acorns, BUGS[b.k].bite);
    S.acorns -= bite; S.lost += bite;
    ev.push({ e: 'bite', x: b.x, y: b.y, n: bite });
    if (S.acorns <= 0) { S.over = 'lost'; ev.push({ e: 'lost' }); return ev; }
  }

  // the animals
  for (const t of S.animals) {
    if (t.zz > 0) { t.zz -= TICK; continue; }
    const s = stats(t.k, t.lv, t.br);
    t.cd -= TICK * (1 + (t.haste || 0));
    if (t.cd <= 0 && s.every && DO[t.k]) t.cd = DO[t.k](S, t, s, reach(S, t), ev) ? s.every : .05;
    if (s.burr && S.phase === 'wave' && (t.cd2 -= TICK * (1 + (t.haste || 0))) <= 0) {
      t.cd2 = s.burrEvery;
      if (S.pools.reduce((n, p) => n + (p.k === 'burr' && p.by === t.id), 0) < s.burrs) {
        const spot = trailNear(S, t, reach(S, t));
        if (spot) { S.pools.push({ id: S.id++, k: 'burr', x: spot[0], y: spot[1], r: .42, for: 40, dmg: s.burr * (1 + t.might), n: 3, by: t.id, was: [] }); ev.push({ e: 'burr', id: t.id, x: spot[0], y: spot[1] }); }
      }
    }
  }

  // things in the air
  for (const o of S.shots) {
    if (o.k === 'cone') {
      const b = S.bugs.find(b => b.id === o.to && b.hp > 0);
      if (b) { o.tx = b.x; o.ty = b.y; }
      const dx = o.tx - o.x, dy = o.ty - o.y, len = Math.hypot(dx, dy), go = 10 * TICK;
      if (len > go) { o.x += dx / len * go; o.y += dy / len * go; continue; }
      o.done = 1;
      if (!b) continue;
      hurt(S, b, o.dmg, { by: o.by, soft: o.hard ? .4 : 1 }, ev);
      if (o.daze && !BUGS[b.k].boss) b.daze = Math.max(b.daze, o.daze);
      o.hit.push(b.id);
      if (o.skip) {
        let next = null, near = 1.7;
        for (const n of S.bugs) { const d = Math.hypot(n.x - b.x, n.y - b.y); if (n.hp > 0 && d < near && !o.hit.includes(n.id) && (!n.hid || n.seen)) { near = d; next = n; } }
        if (next) { o.done = 0; o.x = b.x; o.y = b.y; o.to = next.id; o.tx = next.x; o.ty = next.y; o.skip--; o.dmg *= .85; }
      }
    } else { // honey, in an arc
      o.t += TICK / .42; o.x = o.fx + (o.tx - o.fx) * o.t; o.y = o.fy + (o.ty - o.fy) * o.t;
      if (o.t < 1) continue;
      o.done = 1;
      const s = stats('bear', o.lv, o.br);
      for (const b of [...S.bugs]) if (b.hp > 0 && (!b.fly || s.air) && Math.hypot(b.x - o.tx, b.y - o.ty) <= s.splash + .15) {
        if (!b.fly) stick(b, s.slow, s.slowFor);
        if (s.bees) sting(b, s.bees * (1 + o.might), s.beesFor, o.by, s.spread);
        hurt(S, b, s.dmg * (1 + o.might), { by: o.by }, ev);
      }
      if (s.pool) S.pools.push({ id: S.id++, k: 'honey', x: o.tx, y: o.ty, r: s.splash, for: s.pool, slow: s.slow, dmg: s.poolDmg * (1 + o.might), by: o.by });
      ev.push({ e: 'splat', x: o.tx, y: o.ty, r: s.splash, bees: s.bees ? 1 : 0 });
    }
  }
  if (S.shots.some(o => o.done)) S.shots = S.shots.filter(o => !o.done);

  // things on the trail
  for (const p of S.pools) {
    p.for -= TICK;
    for (const b of S.bugs) {
      if (b.hp <= 0 || b.fly || (b.x - p.x) ** 2 + (b.y - p.y) ** 2 > (p.r + .1) ** 2) continue;
      if (p.k === 'burr') { if (p.n > 0 && !p.was.includes(b.id)) { p.was.push(b.id); p.n--; hurt(S, b, p.dmg, { by: p.by, soft: .5 }, ev); ev.push({ e: 'prick', x: p.x, y: p.y }); if (!p.n) p.for = 0; } }
      else { if (p.slow) stick(b, p.slow, .3); if (p.dmg) hurt(S, b, p.dmg * TICK, { by: p.by, pierce: 1, quiet: 1 }, ev); }
    }
  }
  if (S.pools.some(p => p.for <= 0)) S.pools = S.pools.filter(p => p.for > 0);
  if (S.bugs.some(b => b.hp <= 0)) S.bugs = S.bugs.filter(b => b.hp > 0);

  if (S.phase === 'wave' && !S.queue.length && !S.bugs.length) cleared(S, ev);
  return ev;
}
function trailNear(S, t, r) {
  const ways = wood(S.map).ways;
  for (let tries = 0; tries < 24; tries++) {
    const way = ways[Math.floor(rand(S) * ways.length)], d = .5 + rand(S) * (way.len - 1.2), [x, y] = along(way, d);
    if (Math.hypot(t.x + .5 - x, t.y + .5 - y) <= r) return [x, y];
  }
  return null;
}
function cleared(S, ev) {
  let pay = S.owed.reduce((n, w) => n + 18 + w * 3, 0);
  let wages = 0, grow = 0, max = 0;
  for (const t of S.animals) if (t.k === 'raccoon') { const s = stats('raccoon', t.lv, t.br); wages += s.wage * S.owed.length; if (s.grow) { grow = Math.max(grow, s.grow); max = Math.max(max, s.growMax); } }
  const grown = Math.min(max, Math.floor(S.berries * grow));
  S.berries += Math.round(pay) + wages + grown;
  S.owed = []; S.phase = 'build'; S.shots = []; S.pools = [];
  for (const t of S.animals) { t.zz = 0; t.cd = Math.min(t.cd, .3); }
  ev.push({ e: 'cleared', wave: S.wave, pay: Math.round(pay), wages: wages + grown });
  if (!S.endless && S.wave >= LEVELS[S.level].waves) { S.over = 'won'; ev.push({ e: 'won' }); }
}

// ---- what to do next -----------------------------------------------------------
// How much good an animal would do sitting at x, y against `mix`, the share of
// each kind of trouble coming. Used for the hint and by the bots that check
// the balance; it only knows the waves it's shown.
function mixOf(S, n) {
  const m = { all: 0, air: 0, hard: 0, hid: 0, armour: 0, crowd: 0, big: 0, hp: 0, count: 0 };
  for (let i = 0; i < 2; i++) {
    const tough = toughness(S, n + i);
    for (const g of wave(S, n + i)) {
      const b = BUGS[g.k], hp = (b.hp * (b.boss ? .36 + (n + i) * .046 : 1) + (b.shell || 0)) * g.n * tough;
      m.all += hp; m.count += g.n; if (b.fly) m.air += hp; if (b.spins) m.air += hp * .4; if (b.hid) m.hid += hp;
      if (b.armour) { m.hard += hp; m.armour = Math.max(m.armour, b.armour * (1 + (n + i - 1) * .06)); } if (b.boss) m.big += hp;
      if (b.gap && b.gap < .7) m.crowd += hp;
    }
  }
  for (const k of ['air', 'hard', 'hid', 'crowd', 'big']) m[k] /= m.all;
  m.hp = m.all / m.count;
  return m;
}
const coverCache = new Map();
function cover(S, x, y, r) { // squares of trail, and of flight, within reach
  const key = `${S.map},${x},${y},${r.toFixed(2)}`;
  if (!coverCache.has(key)) {
    const w = wood(S.map), sum = (way) => { let n = 0; for (let d = .2; d < way.len; d += .2) { const [px, py] = along(way, d); if (Math.hypot(px - x - .5, py - y - .5) <= r) n++; } return n * .2; };
    coverCache.set(key, [w.ways.reduce((n, way) => n + sum(way), 0) / w.ways.length, sum(w.air)]);
  }
  return coverCache.get(key);
}
function power(S, t, m) {
  const s = stats(t.k, t.lv, t.br), r = s.range * perch(S, t) * (1 + (t.far || 0)), [ground, sky] = cover(S, t.x, t.y, r);
  const boost = (1 + (t.haste || 0)) * (1 + (t.might || 0));
  const armoured = (dmg, soft = 1) => 1 - m.hard + m.hard * (s.pierce ? 1 : Math.max(.15, 1 - m.armour * soft / dmg));
  const seen = 1 - m.hid * (S.animals.some(o => o.k === 'owl') || t.k === 'owl' ? 0 : .7);
  const way = ground * (1 - m.air) + (s.air ? sky * m.air * 1.3 : 0);
  const crowd = 1 + m.crowd;
  switch (t.k) {
    case 'squirrel': return s.dmg / s.every * armoured(s.dmg, t.br === 'b' ? .4 : 1) * (1 + (s.skip || 0) * .4) * way * seen * boost;
    case 'hedgehog': return ground * (1 - m.air) * boost * (s.dmg / s.every * armoured(s.dmg * (s.wear ? 1.6 : 1)) * (1.5 + crowd * .5) + (s.burr ? s.burr * 2.2 / s.burrEvery * .5 : 0)) * 1.05;
    case 'frog': return Math.max(s.dmg, Math.min(s.gulp, m.hp * .8) * (s.gulp > m.hp * .5 ? 1.3 : 1)) / s.every * way * seen * boost * (1 + (s.drag || 0) * .35 * (s.tongues || 1)) * (1 - m.big * .4) * (1 + (s.tip || 0) * .2);
    case 'bear': { const other = S.animals.filter(o => !['bear', 'raccoon', 'bunny'].includes(o.k) && Math.hypot(o.x - t.x, o.y - t.y) < 3).length;
      const bears = S.animals.filter(o => o.k === 'bear' && o !== t && Math.hypot(o.x - t.x, o.y - t.y) < 3).length;
      return way * boost * ((s.dmg / s.every + (s.bees || 0) * .8 + (s.poolDmg || 0) * .5) * (1.3 + crowd) + Math.min(other, 5) * 14 * s.slow * (1 + (s.pool ? .5 : 0)) * (1 + S.wave * .12) / (1 + bears * 2)); }
    case 'owl': return (Math.min(s.dmg, m.hp * 1.6 + s.dmg * m.big) / s.every * (s.talons || 1) * way * .9 * boost + (s.mark ? 60 * S.wave * .3 : 0)) * (1 + m.hid * 1.5 * (S.animals.some(o => o.k === 'owl' && o !== t) ? 0 : 1));
    case 'dragon': return s.dmg / s.every * armoured(s.dmg, .5) * way * (1.4 + crowd * .5) * boost * seen * .8 + (s.bees || 0) * way;
    default: return 0;
  }
}
// Every sensible move with its worth per berry, best first. `greed` weighs up
// raccoons, which only pay for themselves with enough waves left.
export function ideas(S, only = null) {
  const m = mixOf(S, S.wave + 1), out = [], togo = Math.max(0, (S.endless ? S.wave + 8 : LEVELS[S.level].waves) - S.wave);
  const now = S.animals.reduce((n, t) => n + power(S, t, m), 0) || 1;
  const cooks = S.animals.filter(t => t.k === 'raccoon').length;
  const add = (move, cost, gain) => { if (gain > 0) out.push({ ...move, cost, worth: gain / cost }); };
  for (const k of ORDER) {
    if (only && k !== only) continue;
    const a = ANIMALS[k];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (!free(S, k, x, y)) continue;
      const t = { k, x, y, lv: 1, br: null };
      if (k === 'raccoon') { if (S.animals.length > 1 && cooks < 2 && togo > 6) add({ do: 'place', k, x, y }, a.cost, now * .012 * togo * cover(S, x, y, 2.1)[0] / 6 / (1 + cooks * 1.5)); continue; }
      if (k === 'bunny') { let g = 0; for (const o of S.animals) if (o.k !== 'bunny' && !o.haste && Math.max(Math.abs(o.x - x), Math.abs(o.y - y)) <= 1.5) g += power(S, o, m) * .22; add({ do: 'place', k, x, y }, a.cost, g); continue; }
      add({ do: 'place', k, x, y }, a.cost, power(S, t, m));
    }
  }
  if (!only) for (const t of S.animals) {
    for (const up of steps(t)) {
      const next = { ...t, lv: t.lv + 1, br: up.br || t.br }, move = { do: 'up', id: t.id, k: t.k, br: up.br, x: t.x, y: t.y };
      if (t.k === 'raccoon') { if (togo > 5) add(move, up.cost, now * .006 * togo); continue; }
      if (t.k === 'bunny') { const a = stats('bunny', t.lv, t.br), b = stats('bunny', next.lv, next.br); let g = 0; for (const o of S.animals) if (o.k !== 'bunny' && Math.max(Math.abs(o.x - t.x), Math.abs(o.y - t.y)) <= b.range) g += power(S, { ...o, haste: 0, might: 0 }, m) * (b.haste - (o.haste ? a.haste : 0) + (b.might || 0) * 1.3 - (a.might || 0) * 1.3); add(move, up.cost, g); continue; }
      add(move, up.cost, power(S, next, m) - power(S, t, m));
    }
  }
  return out.sort((a, b) => b.worth - a.worth);
}
// The hint: the best thing you can afford, or null if saving up is wiser.
export function bestIdea(S) {
  const all = ideas(S), can = all.find(i => i.cost <= S.berries);
  return can || (all[0] ? { ...all[0], wait: true } : null);
}
export function act(S, i) { return i.do === 'place' ? place(S, i.k, i.x, i.y) : upgrade(S, i.id, i.br); }

// Going back a few waves after a loss: what stood at the start of each wave is
// all that's needed, because nothing is on the trail then.
export const bookmark = (S) => ({ wave: S.wave, berries: S.berries, acorns: S.acorns, lost: S.lost, eaten: S.eaten, rs: S.rs, clock: S.clock, id: S.id, animals: S.animals.map(t => ({ ...t })) });
export function goBack(S, mark) { Object.assign(S, JSON.parse(JSON.stringify(mark)), { phase: 'build', bugs: [], shots: [], pools: [], queue: [], owed: [], over: null }); rally(S); }
