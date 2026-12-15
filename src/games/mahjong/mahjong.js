import { h, topBar, actionBtn, modal, confetti, toast } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, fmtTime } from '../../core/store.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from '../../core/stats.js';
import { tileSVG, matchKey } from './tiles.js';

// ---------- layouts ----------
// Built from rectangles of tiles, in tile units (halves allowed for offset
// layers). Shaped tall rather than wide so they fit a phone held upright.
function rect(z, x, y, w, h, cutCorners = false) {
  const out = [];
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    if (cutCorners && (r === 0 || r === h - 1) && (c === 0 || c === w - 1)) continue;
    out.push({ z, x: (x + c) * 2, y: (y + r) * 2 });
  }
  return out;
}
const LAYOUTS = {
  easy: {
    label: 'Easy', name: 'Pagoda', dim: true,
    build: () => [...rect(0, 0, 0, 6, 8), ...rect(1, 1, 1, 4, 6), ...rect(2, 2, 3, 2, 2)], // 76
  },
  medium: {
    label: 'Medium', name: 'Twin Towers', dim: true,
    build: () => [...rect(0, 0, 0, 8, 10, true), ...rect(1, 1, 2, 3, 6), ...rect(1, 4, 2, 3, 6),
      ...rect(2, 1.5, 3, 2, 4), ...rect(2, 4.5, 3, 2, 4)], // 128
  },
  hard: {
    label: 'Hard', name: 'Fortress', dim: false,
    build: () => [...rect(0, 0, 0, 8, 10, true), ...rect(1, 1, 1, 6, 8), ...rect(2, 2, 3, 4, 4), ...rect(3, 3, 4, 2, 2)], // 144
  },
};

// ---------- combos ----------
// Matches made within this many ms of each other build a combo.
const COMBO_WINDOW = 4500;
// words that slap on as a run of matches grows; `at` is matches in the run
const TIERS = [
  { at: 2, word: 'Good', ink: 'var(--teal)' },
  { at: 4, word: 'Great', ink: 'var(--mustard)' },
  { at: 6, word: 'Excellent', ink: 'var(--mustard)' },
  { at: 9, word: 'Amazing', ink: 'var(--tomato)' },
  { at: 12, word: 'Incredible', ink: 'var(--tomato)' },
  { at: 16, word: 'Unstoppable', ink: 'var(--lilac)' },
  { at: 20, word: 'Legendary', ink: 'var(--lilac)' },
];
const tierOf = (run) => { let t = -1; TIERS.forEach((x, i) => { if (run >= x.at) t = i; }); return t; };
const inkOf = (run) => tierOf(run) < 0 ? 'var(--mustard)' : TIERS[tierOf(run)].ink;
const STAR = '<svg viewBox="-50 -50 100 100"><polygon points="' + Array.from({ length: 20 }, (_, i) => {
  const r = i % 2 ? 22 : 46, a = (i / 20) * Math.PI * 2;
  return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
}).join(' ') + '"/></svg>';
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---------- geometry ----------
const overlaps = (a, b) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;
// Who sits on top of, left of and right of each tile. Positions never change
// during a game, so this is worked out once per layout.
const NEIGH = new WeakMap();
function neighbours(pos) {
  let n = NEIGH.get(pos);
  if (n) return n;
  n = pos.map(() => ({ above: [], left: [], right: [] }));
  pos.forEach((t, i) => pos.forEach((o, j) => {
    if (i === j) return;
    if (o.z === t.z + 1 && overlaps(o, t)) n[i].above.push(j);
    if (o.z === t.z && Math.abs(o.y - t.y) < 2) {
      if (o.x === t.x - 2) n[i].left.push(j);
      if (o.x === t.x + 2) n[i].right.push(j);
    }
  }));
  NEIGH.set(pos, n);
  return n;
}
function isFree(i, pos, alive) {
  const n = neighbours(pos)[i];
  if (n.above.some(j => alive[j])) return false;
  return !(n.left.some(j => alive[j]) && n.right.some(j => alive[j]));
}

// Look for a full clear from here with a depth-first search, trying the safe
// moves first (every remaining copy of a face is free). Returns the first
// pair of a winning line, false if there is provably none, or null if it ran
// out of budget before deciding.
function solve(pos, faces, alive, budget = 30000) {
  const live = alive.slice(), seen = new Set();
  let nodes = 0, first = null;
  function dfs(depth) {
    if (++nodes > budget) throw 'budget';
    const key = live.map(a => a ? 1 : 0).join('');
    if (seen.has(key)) return false;
    const groups = {};
    let left = 0;
    for (let i = 0; i < pos.length; i++) {
      if (!live[i]) continue;
      left++;
      const g = (groups[matchKey(faces[i])] ||= { all: 0, free: [] });
      g.all++;
      if (isFree(i, pos, live)) g.free.push(i);
    }
    if (!left) return true;
    const moves = [];
    for (const g of Object.values(groups)) {
      const f = g.free;
      if (f.length < 2) continue;
      const safe = f.length === g.all;
      for (let x = 0; x < f.length; x++) for (let y = x + 1; y < f.length; y++) moves.push({ a: f[x], b: f[y], safe });
    }
    moves.sort((m, n) => n.safe - m.safe || Math.max(pos[n.a].z, pos[n.b].z) - Math.max(pos[m.a].z, pos[m.b].z));
    for (const m of moves) {
      live[m.a] = live[m.b] = false;
      const ok = dfs(depth + 1);
      live[m.a] = live[m.b] = true;
      if (ok) { if (depth === 0) first = [m.a, m.b]; return true; }
      if (m.safe) break; // a safe move never hurts, so no other move can do better
    }
    seen.add(key);
    return false;
  }
  try { return dfs(0) ? first : false; } catch { return null; }
}

// Deal faces by playing the game backwards: repeatedly take two tiles that
// are free right now and give them a matching pair. Played forwards, that
// order is a guaranteed solution.
function assign(pos, alive, pairs) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const live = alive.slice();
    const faces = Array(pos.length).fill(-1);
    const queue = pairs.slice().sort(() => Math.random() - 0.5);
    let ok = true;
    while (queue.length) {
      const free = [];
      for (let i = 0; i < pos.length; i++) if (live[i] && isFree(i, pos, live)) free.push(i);
      if (free.length < 2) { ok = false; break; }
      // favour high tiles so stacks don't strand the last few pairs
      free.sort((a, b) => pos[b].z - pos[a].z + (Math.random() - 0.5) * 2.2);
      const a = free[0];
      const b = free.slice(1)[Math.floor(Math.random() * Math.min(free.length - 1, 6))];
      const [fa, fb] = queue.pop();
      faces[a] = fa; faces[b] = fb; live[a] = false; live[b] = false;
    }
    if (ok) return faces;
  }
  return null;
}

function makePairs(count) {
  const groups = [];
  for (let k = 0; k < 34; k++) groups.push([[k, k], [k, k]]);
  groups.push([[34, 35], [36, 37]], [[38, 39], [40, 41]]);
  groups.sort(() => Math.random() - 0.5);
  return groups.flat().slice(0, count);
}

function newGame(level) {
  const pos = LAYOUTS[level].build();
  const alive = pos.map(() => true);
  const faces = assign(pos, alive, makePairs(pos.length / 2));
  return { level, pos, faces, alive, time: 0, started: false, done: false, shuffles: 0 };
}

export function mount(root, { exit }) {
  let G = store.get('save.mahjong') || newGame(store.get('mahjong.level', 'easy'));
  let history = [];
  let sel = null;
  let tick = null;
  let combo = 0, lastMatch = -Infinity;

  const levelSeg = h('div', { class: 'seg' }, ...Object.entries(LAYOUTS).map(([k, v]) =>
    h('button', { 'data-level': k, onclick: () => pickLevel(k) }, h('span', {}, v.label), h('small', { class: 'seg-sub' }, v.name))));
  const undoBtn = actionBtn('undo', 'Undo', () => undo());
  const { bar, stats } = topBar({ title: 'Mahjong', onBack: exit, actions: [
    actionBtn('bulb', 'Hint', () => hint()), actionBtn('shuffle', 'Shuffle', () => shuffle()), undoBtn, actionBtn('redeal', 'New game', () => confirmNew())] });
  const strip = streakStrip('mahjong');
  bar.append(strip.el);
  const board = h('div', { class: 'mj-board' });
  const table = h('div', { class: 'mj-table' }, board);
  root.append(bar, table, h('div', { class: 'mj-foot' }, levelSeg));

  let els = [];
  function build() {
    board.replaceChildren();
    els = G.pos.map((p, i) => {
      const el = h('button', { class: 'mj-tile', 'data-i': i });
      el.innerHTML = `<span class="mj-face">${tileSVG(G.faces[i])}</span>`;
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); tap(i); });
      el.addEventListener('animationend', (e) => { if (e.target === el && e.animationName !== 'mj-gone') el.classList.remove('drop', 'flip', 'hint', 'wiggle'); });
      board.append(el);
      return el;
    });
    board.classList.toggle('dim-blocked', LAYOUTS[G.level].dim);
    fit(); paint(); paintStats(); paintLevel();
  }

  // ---------- sizing ----------
  function fit() {
    const W = table.clientWidth - 24, H = table.clientHeight - 24;
    const maxZ = Math.max(...G.pos.map(p => p.z));
    const cols = Math.max(...G.pos.map(p => p.x + 2)) / 2, rows = Math.max(...G.pos.map(p => p.y + 2)) / 2;
    const ratio = 1.3;
    const depthK = 0.12; // each layer shifts up-left by this fraction of tile width
    let tw = Math.min(W / (cols + maxZ * depthK + 0.15), H / (rows * ratio + maxZ * depthK + 0.15), 74);
    tw = Math.floor(tw);
    const th = Math.round(tw * ratio), d = Math.max(3, Math.round(tw * depthK));
    board.style.setProperty('--tw', tw + 'px');
    board.style.setProperty('--th', th + 'px');
    board.style.width = cols * tw + maxZ * d + 'px';
    board.style.height = rows * th + maxZ * d + 'px';
    G.pos.forEach((p, i) => {
      const el = els[i];
      el.style.left = (p.x / 2) * tw + (maxZ - p.z) * d + 'px';
      el.style.top = (p.y / 2) * th + (maxZ - p.z) * d + 'px';
      // higher layers on top; within a layer, lower/right tiles cover neighbours' edges
      el.style.zIndex = p.z * 1000 + p.y * 20 + p.x;
    });
  }

  // ---------- play ----------
  const save = () => store.set('save.mahjong', G.done ? null : G);
  const free = (i) => G.alive[i] && isFree(i, G.pos, G.alive);
  const same = (a, b) => matchKey(G.faces[a]) === matchKey(G.faces[b]);

  function startClock() {
    if (G.started || G.done) return;
    G.started = true;
    tick = setInterval(() => { G.time++; paintStats(); if (G.time % 5 === 0) save(); }, 1000);
  }

  function tap(i) {
    if (G.done || !G.alive[i]) return;
    if (!free(i)) { sfx.nope(); haptic(4); wiggle(i); return; }
    startClock();
    if (sel === i) { sel = null; sfx.clack(); paint(); return; }
    if (sel != null && same(sel, i)) return match(sel, i);
    sel = i; sfx.clack(); haptic(5); paint();
  }

  function match(a, b) {
    history.push([a, b]);
    const now = performance.now();
    combo = now - lastMatch < COMBO_WINDOW ? combo + 1 : 0; lastMatch = now;
    const hit = smash(a, b, combo);
    G.alive[a] = false; G.alive[b] = false; sel = null;
    const n = combo;
    setTimeout(() => {
      const run = n + 1, t = tierOf(run), milestone = t >= 0 && TIERS[t].at === run;
      sfx.match(n); if (milestone) sfx.combo(t);
      haptic(milestone ? 45 : Math.min(14 + n * 4, 36));
      if (run >= 2) comboBanner.show(run, milestone);
    }, hit);
    paint(); paintStats(); save();
    if (G.alive.every(x => !x)) return win();
    if (!movesLeft().length) setTimeout(stuck, 500 + hit);
  }

  // ---------- match effects ----------
  // The two tiles fly at each other, slap together edge to edge, squash, and
  // burst into paper chips. Copies do the flying so the real tiles can hide
  // at once (and come straight back on undo). Returns ms until impact.
  function smash(a, b, n) {
    if (calm.matches) return 0;
    const tw = els[a].offsetWidth, th = els[a].offsetHeight;
    const c = [a, b].map(i => ({ x: els[i].offsetLeft + tw / 2, y: els[i].offsetTop + th / 2 }));
    const mx = (c[0].x + c[1].x) / 2, my = (c[0].y + c[1].y) / 2;
    let ux = c[0].x - c[1].x, uy = c[0].y - c[1].y;
    const len = Math.hypot(ux, uy) || 1; ux /= len; uy /= len;
    const half = (Math.abs(ux) * tw + Math.abs(uy) * th) / 2 * 0.96; // meet edge to edge
    const fly = Math.round(Math.min(210, 110 + len * 0.3));
    const total = fly + 230, hit = fly / total;
    const at = (f) => hit + (1 - hit) * f;
    [a, b].forEach((i, k) => {
      const s = k ? -1 : 1, tilt = s * (5 + Math.min(n, 5) * 2);
      const dx = mx + ux * half * s - c[k].x, dy = my + uy * half * s - c[k].y;
      const ghost = els[i].cloneNode(true);
      ghost.className = 'mj-tile mj-fly';
      ghost.removeAttribute('data-i'); ghost.setAttribute('aria-hidden', 'true'); ghost.tabIndex = -1;
      ghost.style.animationDelay = ''; ghost.style.zIndex = 100001 + k;
      board.append(ghost);
      els[i].classList.add('smashed');
      const T = (x, y, rest = '') => `translate(${x}px, ${y}px) ${rest}`;
      ghost.animate([
        { transform: T(0, -4), easing: 'cubic-bezier(.55, 0, .9, .5)' }, // speeds up into the hit
        { transform: T(dx, dy, `rotate(${-tilt / 3}deg)`), offset: hit },
        { transform: T(dx - ux * s * 3, dy - uy * s * 3, 'scale(1.1, .86)'), offset: at(.14) },
        { transform: T(dx, dy, 'scale(1.06)'), offset: at(.36), opacity: 1 },
        { transform: T(dx + ux * s * tw * .5, dy + uy * s * th * .4 - 10, `scale(.35) rotate(${tilt * 2}deg)`), opacity: 0 },
      ], { duration: total, fill: 'forwards' }).finished.then(() => ghost.remove(), () => ghost.remove());
    });
    setTimeout(() => burst(mx, my, n), fly);
    return fly;
  }

  // the pair shatters into paper shards that spray out, then fall away
  function burst(x, y, n) {
    const ink = inkOf(n + 1);
    const star = h('div', { class: 'mj-star', html: STAR });
    star.style.cssText = `left:${x}px;top:${y}px;--c:${ink};--s:${1 + Math.min(n, 6) * .1}`;
    star.addEventListener('animationend', () => star.remove());
    board.append(star);
    const count = 22 + Math.min(n, 10) * 2;
    for (let k = 0; k < count; k++) {
      const kind = k % 5; // mostly paper shards, some ink and combo-ink slivers
      const chip = h('i', { class: 'mj-chip' + (kind >= 3 ? ' tri' : '') });
      const size = 4 + Math.random() * (kind >= 3 ? 9 : 7);
      chip.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size * (kind === 2 ? .45 : 1)}px;` +
        `background:${kind === 3 ? ink : kind === 4 ? 'var(--ink)' : 'var(--paper)'}`;
      board.append(chip);
      const ang = Math.random() * Math.PI * 2, dist = 50 + Math.random() * 90 + Math.min(n, 10) * 5;
      const ox = Math.cos(ang) * dist, oy = Math.sin(ang) * dist * .8 - 20;
      const spin = (Math.random() * 2 - 1) * 540;
      chip.animate([
        { transform: 'translate(-50%, -50%) rotate(0)', easing: 'cubic-bezier(.1, .8, .3, 1)' },
        { transform: `translate(calc(-50% + ${ox}px), calc(-50% + ${oy}px)) rotate(${spin * .6}deg)`, offset: .45, easing: 'cubic-bezier(.5, 0, .9, .6)' },
        { transform: `translate(calc(-50% + ${ox * 1.15}px), calc(-50% + ${oy + 70 + Math.random() * 60}px)) rotate(${spin}deg) scale(.6)`, opacity: 0 },
      ], { duration: 650 + Math.random() * 300, fill: 'forwards' })
        .finished.then(() => chip.remove(), () => chip.remove());
    }
  }

  // A combo counter pinned to the top of the table: it pumps on every match
  // in a run, and the next word (Good, Great, Amazing...) slaps on beneath it
  // each time the run reaches a new tier. It fades once the run goes quiet.
  const comboBanner = (() => {
    const num = h('b', {}), word = h('span', { class: 'mj-combo-word' });
    const el = h('div', { class: 'mj-combo', 'aria-live': 'polite' },
      h('span', { class: 'mj-combo-count' }, h('small', { class: 'mono' }, 'combo'), num), word);
    table.append(el);
    let timer = null;
    const restart = (node, cls) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };
    return {
      show(run, milestone) {
        const t = tierOf(run);
        num.textContent = run;
        el.style.setProperty('--c', inkOf(run));
        el.classList.toggle('big', t >= 3);
        if (t >= 0) word.textContent = TIERS[t].word + (t >= 5 ? '!' : '');
        word.hidden = t < 0;
        el.classList.remove('out'); el.classList.add('on');
        restart(el, 'pump');
        if (milestone) restart(word, 'slap');
        clearTimeout(timer);
        timer = setTimeout(() => el.classList.add('out'), 1600);
      },
      hide() { clearTimeout(timer); el.classList.remove('on', 'out', 'pump'); },
    };
  })();

  function movesLeft() {
    const f = G.alive.map((_, i) => i).filter(free);
    const out = [];
    for (let x = 0; x < f.length; x++) for (let y = x + 1; y < f.length; y++) if (same(f[x], f[y])) out.push([f[x], f[y]]);
    return out;
  }

  function stuck() {
    if (G.done || movesLeft().length || document.querySelector('.modal-wrap')) return;
    modal({ stamp: 'Stuck', title: 'No pairs left.', body: 'Shuffle the tiles that are left, or undo a few moves.', buttons: [
      { label: 'Shuffle', kind: 'btn--teal', onClick: () => shuffle(true) },
      { label: 'Undo', onClick: () => undo() },
    ] });
  }

  function shuffle(forced = false) {
    if (G.done) return;
    // gather the remaining faces as pairs, then re-deal them solvably
    const live = G.alive.map((a, i) => a ? i : -1).filter(i => i >= 0);
    const byKey = {};
    live.forEach(i => (byKey[matchKey(G.faces[i])] ||= []).push(G.faces[i]));
    const pairs = [];
    Object.values(byKey).forEach(list => { for (let k = 0; k < list.length; k += 2) pairs.push([list[k], list[k + 1]]); });
    const faces = assign(G.pos, G.alive, pairs);
    if (!faces) { toast('Could not shuffle'); return; }
    live.forEach(i => G.faces[i] = faces[i]);
    G.shuffles++; sel = null; history = [];
    sfx.tiles(); haptic(20);
    live.forEach((i, n) => {
      els[i].querySelector('.mj-face').innerHTML = tileSVG(G.faces[i]);
      els[i].style.animationDelay = (n % 20) * 15 + 'ms';
      els[i].classList.remove('flip'); void els[i].offsetWidth; els[i].classList.add('flip');
    });
    if (!forced) toast(`Shuffled · ${G.shuffles}`);
    paint(); save();
  }

  function undo() {
    if (!history.length || G.done) return;
    const [a, b] = history.pop();
    G.alive[a] = true; G.alive[b] = true; sel = null;
    [a, b].forEach(i => els[i].classList.remove('gone', 'smashed'));
    combo = 0; lastMatch = -Infinity; comboBanner.hide();
    sfx.undo(); paint(); paintStats(); save();
  }

  function hint() {
    if (G.done) return;
    sfx.tap();
    const m = movesLeft();
    if (!m.length) return stuck();
    // point at a pair that keeps the board clearable when we can find one
    const line = solve(G.pos, G.faces, G.alive);
    if (line === false) toast('No way to clear from here. Undo or shuffle.');
    const [a, b] = line || m[Math.floor(Math.random() * m.length)];
    [a, b].forEach(i => { els[i].classList.remove('hint'); void els[i].offsetWidth; els[i].classList.add('hint'); });
  }

  function win() {
    G.done = true; clearInterval(tick); save();
    const { rec, isBestTime, isFewest } = recordWin('mahjong', G.level, G, { time: G.time, fewest: G.shuffles });
    setTimeout(() => { sfx.win(); confetti(); haptic(40); }, 300);
    setTimeout(() => modal({
      stamp: isBestTime || isFewest ? 'New best' : 'Cleared', title: 'Board cleared.',
      body: h('div', {}, h('p', { class: 'mono' }, `${fmtTime(G.time)} · ${G.shuffles} shuffles`), h('p', {}, `Best on ${LAYOUTS[G.level].label}: ${fmtTime(rec.bestTime)}`), h('p', { class: 'mono' }, streakLine(rec))),
      buttons: [{ label: 'Again', kind: 'btn--teal', onClick: () => start(G.level) }, { label: 'Menu', onClick: exit }],
    }), 1000);
  }

  function start(level) {
    clearInterval(tick);
    if (G.started && !G.done) recordLoss('mahjong', G.level, G);
    store.set('mahjong.level', level);
    G = newGame(level); history = []; sel = null; combo = 0; lastMatch = -Infinity; comboBanner.hide();
    strip.paint(level);
    save(); build(); sfx.tiles();
    els.forEach((el, i) => { el.style.animationDelay = (G.pos[i].z * 120 + (G.pos[i].x + G.pos[i].y) * 8) + 'ms'; el.classList.add('drop'); });
  }
  function confirmNew() {
    if (!G.started || G.done) return start(G.level);
    modal({ title: 'New board?', body: 'This game will be thrown away.' + streakWarning('mahjong', G.level), buttons: [
      { label: 'New board', kind: 'btn--tomato', onClick: () => start(G.level) }, { label: 'Keep playing', dismiss: true }] });
  }
  function pickLevel(k) {
    sfx.tap();
    if (k === G.level) return;
    if (!G.started || G.done) return start(k);
    modal({ title: `Switch to ${LAYOUTS[k].label}?`, body: 'This board will be thrown away.' + streakWarning('mahjong', G.level), buttons: [
      { label: 'Switch', kind: 'btn--tomato', onClick: () => start(k) }, { label: 'Cancel', dismiss: true }] });
  }

  // ---------- painting ----------
  function paint() {
    els.forEach((el, i) => {
      el.classList.toggle('gone', !G.alive[i]);
      el.classList.toggle('blocked', G.alive[i] && !free(i));
      el.classList.toggle('sel', sel === i);
    });
    undoBtn.disabled = !history.length;
  }
  function paintStats() {
    const left = G.alive.filter(Boolean).length;
    stats.innerHTML = `<span><b>time</b>${fmtTime(G.time)}</span><span><b>tiles</b>${left}</span><span><b>pairs</b>${G.done ? 0 : movesLeft().length}</span>`;
  }
  function paintLevel() { [...levelSeg.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.level === G.level)); }
  function wiggle(i) { els[i].classList.remove('wiggle'); void els[i].offsetWidth; els[i].classList.add('wiggle'); }

  const ro = new ResizeObserver(() => fit());
  ro.observe(table);
  requestAnimationFrame(() => {
    const fresh = !store.get('save.mahjong');
    build(); strip.paint(G.level);
    if (fresh) { save(); els.forEach((el, i) => { el.style.animationDelay = (G.pos[i].z * 120 + (G.pos[i].x + G.pos[i].y) * 8) + 'ms'; el.classList.add('drop'); }); }
    else if (G.started) { G.started = false; startClock(); }
  });
  return () => { clearInterval(tick); ro.disconnect(); strip.dispose(); save(); };
}
