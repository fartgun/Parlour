import { h, topBar, actionBtn, modal, confetti, toast, playBar, hintsLeft, paintHint, noHintsLeft, paintUndoRedo } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, fmtTime, everySecond } from '../../core/store.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from '../../core/stats.js';
import { tileSVG, tileName, matchKey } from './tiles.js';
import { LAYOUTS, isFree, bestPair, assign, newBoard } from './board.js';
import { smashPair, comboBanner } from './fx.js';

// hints per board (null = unlimited)
const HINTS = { easy: null, medium: 8, hard: 4 };

function newGame(level, last) {
  return { level, ...newBoard(level, last), time: 0, started: false, done: false, shuffles: 0, combo: 0, hintsUsed: 0 };
}

export function mount(root, { exit }) {
  let G = store.get('save.mahjong') || newGame(store.get('mahjong.level', 'easy'));
  // undo history is saved with the game, so leaving and coming back keeps it
  let history = (store.get('save.mahjong') && store.get('save.mahjong.undo')) || [];
  let future = (store.get('save.mahjong') && store.get('save.mahjong.redo')) || [];
  let sel = null;
  let tick = null;

  const levelSeg = h('div', { class: 'seg' }, ...Object.entries(LAYOUTS).map(([k, v]) =>
    h('button', { 'data-level': k, onclick: () => pickLevel(k) }, h('span', {}, v.label), h('small', { class: 'seg-sub' }, v.sub))));
  const play = playBar([
    { id: 'hint', icon: 'bulb', label: 'Hint', onClick: () => hint() },
    { id: 'shuffle', icon: 'shuffle', label: 'Shuffle', onClick: () => shuffle() },
    { id: 'undo', icon: 'undo', label: 'Undo', onClick: () => undo() },
    { id: 'redo', icon: 'redo', label: 'Redo', onClick: () => redo() },
  ]);
  const { bar, stats } = topBar({ title: 'Mahjong', onBack: exit, game: 'mahjong', actions: [actionBtn('redeal', 'New game', () => confirmNew())] });
  const strip = streakStrip('mahjong');
  bar.append(strip.el);
  const board = h('div', { class: 'mj-board' });
  const table = h('div', { class: 'mj-table' }, board);
  root.append(bar, table, h('div', { class: 'mj-foot game-foot' }, levelSeg, play.el));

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
  const save = () => {
    store.set('save.mahjong', G.done ? null : G);
    store.set('save.mahjong.undo', G.done ? null : history.slice(-200));
    store.set('save.mahjong.redo', G.done ? null : future.slice(-200));
  };
  const free = (i) => G.alive[i] && isFree(i, G.pos, G.alive);
  const same = (a, b) => matchKey(G.faces[a]) === matchKey(G.faces[b]);

  function startClock() {
    if (G.started || G.done) return;
    G.started = true;
    tick = everySecond(() => { G.time++; paintStats(); if (G.time % 5 === 0) save(); });
  }

  function tap(i) {
    if (G.done || !G.alive[i]) return;
    if (!free(i)) { sfx.nope(); haptic(4); wiggle(i); breakCombo(); return; }
    startClock();
    if (sel === i) { sel = null; sfx.clack(); paint(); return; }
    if (sel != null && same(sel, i)) return match(sel, i);
    if (sel != null) breakCombo(); // picked a pair that doesn't match
    sel = i; sfx.clack(); haptic(5); paint();
  }

  // A run of matches builds a combo that never times out; it only breaks
  // on an invalid tap (a blocked tile, or a second tile that doesn't match).
  function match(a, b, { redoing = false } = {}) {
    history.push([a, b]);
    if (!redoing) future = []; // a new match starts a new future
    const run = G.combo = (G.combo || 0) + 1;
    const hit = smashPair(board, els[a], els[b], run);
    if (hit) [a, b].forEach(i => els[i].classList.add('smashed'));
    G.alive[a] = false; G.alive[b] = false; sel = null;
    setTimeout(() => combo.hit(run), hit);
    paint(); paintStats(); save();
    if (G.alive.every(x => !x)) return win();
    if (!movesLeft().length) setTimeout(stuck, 500 + hit);
  }
  function breakCombo() { if (G.combo) { G.combo = 0; save(); } combo.hide(); }
  const combo = comboBanner(table);

  function movesLeft() {
    const f = G.alive.map((_, i) => i).filter(free);
    const out = [];
    for (let x = 0; x < f.length; x++) for (let y = x + 1; y < f.length; y++) if (same(f[x], f[y])) out.push([f[x], f[y]]);
    return out;
  }

  function stuck() {
    if (G.done || movesLeft().length || document.querySelector('.modal-wrap')) return;
    modal({ owner: root, stamp: 'Stuck', title: 'No pairs left.', body: 'Shuffle the tiles that are left, or undo a few moves.', buttons: [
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
    if (!faces) { toast('No shuffle can fix this one. Undo a few moves.'); sfx.nope(); return; }
    live.forEach(i => G.faces[i] = faces[i]);
    G.shuffles++; sel = null; history = []; future = [];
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
    future.push([a, b]);
    G.alive[a] = true; G.alive[b] = true; sel = null;
    [a, b].forEach(i => els[i].classList.remove('gone', 'smashed'));
    breakCombo();
    sfx.undo(); paint(); paintStats(); save();
  }

  // redo smashes the pair again, with the same juice as matching it by hand
  function redo() {
    if (!future.length || G.done) return;
    const [a, b] = future.pop();
    sel = null;
    sfx.redo();
    match(a, b, { redoing: true });
  }

  function hint() {
    if (G.done) return;
    const m = movesLeft();
    if (!m.length) return stuck();
    const left = hintsLeft(HINTS[G.level], G.hintsUsed);
    if (!left) return noHintsLeft(LAYOUTS[G.level].label);
    G.hintsUsed = (G.hintsUsed || 0) + 1;
    sfx.hint(); paint(); save();
    // point at a pair that keeps the board clearable when we can find one
    const { pair, dead } = bestPair(G.pos, G.faces, G.alive);
    if (dead) toast('No way to clear from here. Undo or shuffle.');
    const [a, b] = pair || m[0];
    [a, b].forEach(i => { els[i].classList.remove('hint'); void els[i].offsetWidth; els[i].classList.add('hint'); });
  }

  function win() {
    G.done = true; clearInterval(tick); save();
    const { rec, isBestTime, isFewest } = recordWin('mahjong', G.level, G, { time: G.time, fewest: G.shuffles });
    setTimeout(() => { sfx.win(); confetti(); haptic(40); }, 300);
    setTimeout(() => modal({ owner: root,
      stamp: isBestTime || isFewest ? 'New best' : 'Cleared', title: `${G.shape || 'Board'} cleared.`,
      body: h('div', {}, h('p', { class: 'mono' }, `${fmtTime(G.time)} · ${G.shuffles} shuffles`), h('p', {}, `Best on ${LAYOUTS[G.level].label}: ${fmtTime(rec.bestTime)}`), h('p', { class: 'mono' }, streakLine(rec))),
      buttons: [{ label: 'Again', kind: 'btn--teal', deal: true, onClick: () => start(G.level) }, { label: 'Menu', onClick: exit }],
    }), 1000);
  }

  function start(level) {
    clearInterval(tick);
    if (G.started && !G.done) recordLoss('mahjong', G.level, G);
    store.set('mahjong.level', level);
    G = newGame(level, level === G.level ? G.shape : null); history = []; future = []; sel = null; combo.hide();
    strip.paint(level);
    save(); build(); sfx.tiles(); toast(G.shape);
    els.forEach((el, i) => { el.style.animationDelay = (G.pos[i].z * 120 + (G.pos[i].x + G.pos[i].y) * 8) + 'ms'; el.classList.add('drop'); });
  }
  function confirmNew() {
    if (!G.started || G.done) return start(G.level);
    modal({ owner: root, title: 'New board?', body: 'This game will be thrown away.' + streakWarning('mahjong', G.level), buttons: [
      { label: 'New board', kind: 'btn--tomato', onClick: () => start(G.level) }, { label: 'Keep playing', dismiss: true }] });
  }
  function pickLevel(k) {
    sfx.tap();
    if (k === G.level) return;
    if (!G.started || G.done) return start(k);
    modal({ owner: root, title: `Switch to ${LAYOUTS[k].label}?`, body: 'This board will be thrown away.' + streakWarning('mahjong', G.level), buttons: [
      { label: 'Switch', kind: 'btn--tomato', onClick: () => start(k) }, { label: 'Cancel', dismiss: true }] });
  }

  // ---------- painting ----------
  function paint() {
    els.forEach((el, i) => {
      el.classList.toggle('gone', !G.alive[i]);
      el.classList.toggle('blocked', G.alive[i] && !free(i));
      el.inert = !G.alive[i];
      el.setAttribute('aria-label', tileName(G.faces[i]) + (free(i) ? '' : ', blocked'));
      el.classList.toggle('sel', sel === i);
    });
    paintUndoRedo(play.btns, history.length && !G.done, future.length && !G.done);
    paintHint(play.btns.hint, hintsLeft(HINTS[G.level], G.hintsUsed));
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
