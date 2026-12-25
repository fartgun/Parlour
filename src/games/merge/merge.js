// Doubles: slide the board, equal numbers merge into their double. Reach
// the target tile for the win, then keep going for a best score until the
// board locks up. Rules live in rules.js.
import { h, topBar, actionBtn, modal, confetti, toast, playBar, hintsLeft, paintHint, noHintsLeft, paintUndoRedo } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, fmtTime, everySecond } from '../../core/store.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from '../../core/stats.js';
import { noteFeat } from '../../core/achievements.js';
import { LEVELS, val, slide, spawn, canMove, bestSlide } from './rules.js';

const KEY = 'save.merge';
const HINTS = { easy: null, medium: 5, hard: 3 };
// take-backs are limited too: with them free, nothing is ever at risk
const UNDOS = { easy: null, medium: 5, hard: 2 };
const SLIDE_MS = 110;

function fresh(level) {
  const { n, four } = LEVELS[level];
  const G = { level, n, tiles: [], nextId: 1, score: 0, moves: 0, time: 0, state: 'ready', reached: false, hintsUsed: 0, undosUsed: 0 };
  for (let k = 0; k < 2; k++) { G.tiles.push(spawn(G.tiles, n, G.nextId++, four)); }
  G.tiles.forEach(t => { delete t.born; });
  return G;
}

export function mount(root, { exit }) {
  let G = store.get(KEY);
  if (!G || !G.tiles) G = fresh(store.get('merge.level', 'easy'));
  let history = store.get(KEY + '.undo') || [];
  let future = store.get(KEY + '.redo') || [];
  let tick = null, busy = false;
  const els = new Map();

  const levelSeg = h('div', { class: 'seg' }, ...Object.entries(LEVELS).map(([k, v]) =>
    h('button', { 'data-level': k, onclick: () => pickLevel(k) }, h('span', {}, v.label), h('small', { class: 'seg-sub' }, v.sub))));
  const play = playBar([
    { id: 'hint', icon: 'bulb', label: 'Hint', onClick: () => hint() },
    { id: 'undo', icon: 'undo', label: 'Undo', onClick: () => undo() },
    { id: 'redo', icon: 'redo', label: 'Redo', onClick: () => redo() },
  ]);
  const { bar, stats } = topBar({ title: 'Doubles', onBack: exit, game: 'merge', actions: [actionBtn('redeal', 'New game', () => confirmNew())] });
  const strip = streakStrip('merge');
  bar.append(strip.el);

  const slots = h('div', { class: 'mg-slots' });
  const layer = h('div', { class: 'mg-tiles' });
  const board = h('div', { class: 'mg-board', 'aria-label': 'Board. Swipe or use the arrow keys.' }, slots, layer);
  const goal = h('div', { class: 'mg-goal mono' });
  const field = h('div', { class: 'mg-field' }, goal, board);
  root.append(bar, field, h('div', { class: 'mg-foot game-foot' }, levelSeg, play.el));

  const live = () => G.state === 'ready' || G.state === 'playing';
  const best = (lv = G.level) => store.get('merge.best.' + lv, 0);
  const save = () => {
    store.set(KEY, live() ? G : null);
    store.set(KEY + '.undo', live() ? history.slice(-60) : null);
    store.set(KEY + '.redo', live() ? future.slice(-60) : null);
  };
  const snap = () => JSON.stringify({ tiles: G.tiles, nextId: G.nextId, score: G.score, moves: G.moves });

  // ---------- drawing ----------
  function fit() {
    const W = field.clientWidth - 28, H = field.clientHeight - 28 - goal.offsetHeight - 10;
    const size = Math.floor(Math.min(W, H, 460));
    board.style.setProperty('--size', size + 'px');
    board.style.setProperty('--n', G.n);
  }
  function build() {
    slots.replaceChildren(...Array.from({ length: G.n * G.n }, () => h('i')));
    layer.replaceChildren(); els.clear();
    G.tiles.forEach(t => addTile(t));
    fit(); paint();
  }
  function addTile(t, cls = '') {
    const el = h('div', { class: 'mg-tile ' + cls, 'data-e': Math.min(t.e, 14) }, h('span', {}, String(val(t.e))));
    el.dataset.len = String(val(t.e)).length;
    place(el, t.r, t.c);
    layer.append(el); els.set(t.id, el);
    el.addEventListener('animationend', () => el.classList.remove('mg-pop', 'mg-new', 'mg-hint'));
    return el;
  }
  function place(el, r, c) { el.style.setProperty('--r', r); el.style.setProperty('--c', c); }

  function paint() {
    paintStats();
    const T = val(LEVELS[G.level].target), top = Math.max(0, ...G.tiles.map(t => t.e));
    goal.innerHTML = G.reached
      ? `<span>${T} made · go for a best score</span>`
      : `<span>make a <b>${T}</b></span><span class="mg-best">best tile ${top ? val(top) : '–'}</span>`;
    [...levelSeg.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.level === G.level));
    paintHint(play.btns.hint, hintsLeft(HINTS[G.level], G.hintsUsed));
    play.btns.hint.disabled = !live();
    paintUndoRedo(play.btns, live() && history.length > 0, live() && future.length > 0);
    // the undo button carries its own count where take-backs are limited
    const u = play.btns.undo;
    let badge = u.querySelector('.play-badge');
    if (!badge) { badge = h('span', { class: 'play-badge mono' }); u.append(badge); }
    const uLeft = hintsLeft(UNDOS[G.level], G.undosUsed);
    badge.hidden = uLeft === Infinity; badge.textContent = uLeft;
    u.classList.toggle('is-out', uLeft === 0);
  }
  function paintStats() {
    stats.innerHTML = `<span><b>score</b>${G.score}</span><span><b>best</b>${Math.max(best(), G.score)}</span><span><b>time</b>${fmtTime(G.time)}</span>`;
  }

  function startClock() {
    if (G.state !== 'ready') return;
    G.state = 'playing';
    clearInterval(tick);
    tick = everySecond(() => { G.time++; paintStats(); if (G.time % 5 === 0) save(); });
  }

  // ---------- moves ----------
  function move(dir) {
    if (!live() || busy) return;
    const res = slide(G.tiles, G.n, dir, G.nextId);
    if (!res.moved) { sfx.nope(); board.classList.remove('mg-nudge'); void board.offsetWidth; board.dataset.dir = dir; board.classList.add('mg-nudge'); return; }
    startClock();
    history.push(snap()); if (history.length > 60) history.shift();
    future = [];
    G.tiles = res.tiles; G.nextId = res.nextId; G.score += res.gained; G.moves++;
    const born = spawn(G.tiles, G.n, G.nextId++, LEVELS[G.level].four);
    if (born) G.tiles.push(born);
    animate(res, born);
    feel(res);
    after();
  }

  // slide the tiles, then merge and print the new one
  function animate(res, born) {
    busy = true;
    for (const t of res.tiles) { const el = els.get(t.id); if (el) place(el, t.r, t.c); }
    for (const g of res.gone) { const el = els.get(g.id); if (el) { place(el, g.r, g.c); el.classList.add('is-gone'); } }
    setTimeout(() => {
      for (const g of res.gone) { els.get(g.id)?.remove(); els.delete(g.id); }
      for (const id of res.merged) addTile(res.tiles.find(t => t.id === id), 'mg-pop');
      if (born) addTile(born, 'mg-new');
      busy = false;
    }, SLIDE_MS);
  }
  // sound climbs with the biggest merge; buzz only for the good ones
  function feel(res) {
    if (!res.merged.length) { sfx.place(); return; }
    const top = Math.max(...res.merged.map(id => res.tiles.find(t => t.id === id).e));
    sfx.clack();
    setTimeout(() => sfx.score(Math.min(top - 1, 14)), 40);
    if (res.merged.length > 1) setTimeout(() => sfx.score(Math.min(top + 1, 14)), 120);
    if (top >= 6 || res.merged.length > 2) haptic(top >= 9 ? 30 : 14);
  }

  function after() {
    if (G.score > best()) store.set('merge.best.' + G.level, G.score);
    noteFeat('merge.tile', Math.max(...G.tiles.map(t => t.e))); noteFeat('merge.score', G.score);
    const T = LEVELS[G.level].target;
    if (!G.reached && G.tiles.some(t => t.e >= T)) reach();
    if (!canMove(G.tiles, G.n)) { setTimeout(over, SLIDE_MS + 300); G.state = 'over'; }
    paint(); save();
  }

  function reach() {
    G.reached = true;
    if (!G.undosUsed) noteFeat('merge.clean', 1);
    const { rec, isBestTime } = recordWin('merge', G.level, G, { time: G.time, fewest: G.moves });
    strip.paint(G.level);
    const T = val(LEVELS[G.level].target);
    setTimeout(() => {
      sfx.win(); confetti(); haptic(40);
      modal({ owner: root, stamp: isBestTime ? 'New best' : 'Doubled up', title: `You made ${T}.`,
        body: h('div', {}, h('p', { class: 'mono' }, `${fmtTime(G.time)} · ${G.moves} moves · score ${G.score}`),
          h('p', {}, `Best on ${LEVELS[G.level].label}: ${fmtTime(rec.bestTime)} · ${rec.fewest} moves`), h('p', { class: 'mono' }, streakLine(rec)),
          h('p', {}, 'Keep sliding for a best score, or start fresh.')),
        buttons: [{ label: 'Keep going', kind: 'btn--teal', dismiss: true }, { label: 'New game', deal: true, onClick: () => start(G.level) }],
      });
    }, SLIDE_MS + 250);
  }

  function over() {
    clearInterval(tick);
    if (!G.reached) recordLoss('merge', G.level, G);
    strip.paint(G.level);
    save(); paint();
    const top = best(), isBest = G.score >= top && G.score > 0;
    board.classList.add('is-over');
    sfx.nope(); haptic([20, 40, 20]);
    modal({ owner: root,
      stamp: isBest ? 'New best' : G.reached ? 'Done' : 'Locked up',
      title: G.reached ? 'Board full.' : 'No moves left.',
      body: h('div', {}, h('p', { class: 'mono' }, `score ${G.score} · best ${top} · biggest tile ${val(Math.max(...G.tiles.map(t => t.e)))}`),
        G.reached ? null : h('p', {}, `The target was ${val(LEVELS[G.level].target)}. Streak reset.`)),
      buttons: [{ label: 'New game', kind: 'btn--teal', deal: true, onClick: () => start(G.level) }, { label: 'Look', dismiss: true }, { label: 'Menu', onClick: exit }],
    });
  }

  function undo() {
    if (!live() || !history.length || busy) return;
    if (!hintsLeft(UNDOS[G.level], G.undosUsed)) { sfx.nope(); toast(`No undos left on ${LEVELS[G.level].label}`); return; }
    G.undosUsed++;
    future.push(snap());
    Object.assign(G, JSON.parse(history.pop()));
    build(); sfx.undo(); save();
  }
  function redo() {
    if (!live() || !future.length || busy) return;
    history.push(snap());
    Object.assign(G, JSON.parse(future.pop()));
    build(); sfx.redo(); after();
  }

  // a hint points the way: the board leans and an arrow flashes
  function hint() {
    if (!live() || busy) return;
    if (!hintsLeft(HINTS[G.level], G.hintsUsed)) return noHintsLeft(LEVELS[G.level].label);
    const dir = bestSlide(G.tiles, G.n);
    if (!dir) return;
    G.hintsUsed++;
    sfx.hint();
    board.dataset.hint = dir;
    board.classList.remove('mg-hinting'); void board.offsetWidth; board.classList.add('mg-hinting');
    toast({ up: 'Slide up', down: 'Slide down', left: 'Slide left', right: 'Slide right' }[dir]);
    paint(); save();
  }

  function start(level) {
    clearInterval(tick);
    G = fresh(level); history = []; future = [];
    store.set('merge.level', level);
    board.classList.remove('is-over');
    strip.paint(level); save(); build(); sfx.shuffle();
    els.forEach(el => el.classList.add('mg-new'));
  }
  function confirmNew() {
    if (G.state !== 'playing') return start(G.level);
    if (G.reached) return start(G.level);
    modal({ owner: root, title: 'New game?', body: 'This board will be thrown away.' + streakWarning('merge', G.level), buttons: [
      { label: 'New game', kind: 'btn--tomato', onClick: () => { recordLoss('merge', G.level, G); start(G.level); } }, { label: 'Keep going', dismiss: true }] });
  }
  function pickLevel(k) {
    sfx.tap();
    if (k === G.level) return;
    if (G.state !== 'playing' || G.reached) return start(k);
    modal({ owner: root, title: `Switch to ${LEVELS[k].label}?`, body: 'This board will be thrown away.' + streakWarning('merge', G.level), buttons: [
      { label: 'Switch', kind: 'btn--tomato', onClick: () => { recordLoss('merge', G.level, G); start(k); } }, { label: 'Cancel', dismiss: true }] });
  }

  // ---------- input: swipes anywhere on the field, arrows and WASD ----------
  let touch = null;
  field.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; touch = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
  field.addEventListener('pointerup', (e) => {
    if (!touch || touch.id !== e.pointerId) return;
    const dx = e.clientX - touch.x, dy = e.clientY - touch.y; touch = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  });
  field.addEventListener('pointercancel', () => { touch = null; });
  function onKey(e) {
    if (document.querySelector('.modal-wrap')) return;
    const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' }[e.key];
    if (dir) { e.preventDefault(); move(dir); }
    else if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); }
  }
  document.addEventListener('keydown', onKey);

  const ro = new ResizeObserver(() => fit());
  ro.observe(field);
  strip.paint(G.level);
  requestAnimationFrame(() => {
    build(); save();
    if (G.state === 'playing') { G.state = 'ready'; startClock(); }
    // a board saved with no moves left (say, from another device) ends now
    if (!canMove(G.tiles, G.n)) { G.state = 'over'; over(); }
  });

  return () => { clearInterval(tick); ro.disconnect(); document.removeEventListener('keydown', onKey); strip.dispose(); save(); };
}

