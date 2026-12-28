// Tile Smash: Mahjong tiles with a 4-slot tray. Tap any free tile to send it
// up to the tray; when two of a kind meet there they smash together. Fill the
// tray with tiles that don't match and the round is lost. Tapping a tile just
// to uncover the one beneath is fine: it waits in the tray for its partner.
import { h, topBar, actionBtn, modal, confetti, toast, playBar, hintsLeft, paintHint, noHintsLeft, paintUndoRedo } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, fmtTime, everySecond } from '../../core/store.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from '../../core/stats.js';
import { tileSVG, tileName, matchKey } from '../mahjong/tiles.js';
import { LAYOUTS, isFree, newBoard } from '../mahjong/board.js';
import { smashPair, comboBanner } from '../mahjong/fx.js';
import { bestTap } from './hint.js';

const SLOTS = 4;
const TRAY_TW = 46, TRAY_TH = 60, GAP = 8, PAD = 8; // tray tile size, px
const FLY_MS = 190;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
// hints per board (null = unlimited)
const HINTS = { easy: null, medium: 5, hard: 3 };

function newGame(level, last) {
  return { level, ...newBoard(level, last), tray: [], time: 0, started: false, done: false, failed: false, shuffles: 0, undos: 0, combo: 0, best: 0, hintsUsed: 0 };
}

export function mount(root, { exit }) {
  let G = store.get('save.smash') || newGame(store.get('smash.level', 'easy'));
  let history = store.get('save.smash.undo') || [];
  let future = store.get('save.smash.redo') || [];
  let tick = null;
  const landing = new Set();   // tiles flying up to the tray right now
  const trayEls = new Map();   // tile index -> element in the tray
  const waiting = new Map();   // tray tile -> its slot, while its partner flies in to smash it

  const levelSeg = h('div', { class: 'seg' }, ...Object.entries(LAYOUTS).map(([k, v]) =>
    h('button', { 'data-level': k, onclick: () => pickLevel(k) }, h('span', {}, v.label), h('small', { class: 'seg-sub' }, v.sub))));
  const play = playBar([
    { id: 'hint', icon: 'bulb', label: 'Hint', onClick: () => hint() },
    { id: 'shuffle', icon: 'shuffle', label: 'Shuffle', onClick: () => shuffle() },
    { id: 'undo', icon: 'undo', label: 'Undo', onClick: () => undo() },
    { id: 'redo', icon: 'redo', label: 'Redo', onClick: () => redo() },
  ]);
  const { bar, stats } = topBar({ title: 'Tile Smash', onBack: exit, game: 'smash', actions: [actionBtn('redeal', 'New game', () => confirmNew())] });
  const strip = streakStrip('smash');
  bar.append(strip.el);
  const tray = h('div', { class: 'sm-tray' }, ...Array.from({ length: SLOTS }, () => h('i', { class: 'sm-slot' })));
  tray.style.setProperty('--tw', TRAY_TW + 'px'); tray.style.setProperty('--th', TRAY_TH + 'px');
  [...tray.children].forEach((s, k) => { s.style.left = slotX(k) + 'px'; });
  const board = h('div', { class: 'mj-board' });
  const table = h('div', { class: 'mj-table' }, board);
  root.append(bar, h('div', { class: 'sm-trayrow' }, tray), table, h('div', { class: 'mj-foot game-foot' }, levelSeg, play.el));
  const combo = comboBanner(table);

  function slotX(k) { return PAD + k * (TRAY_TW + GAP); }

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
    trayEls.forEach(el => el.remove()); trayEls.clear(); landing.clear(); waiting.clear();
    fit(); paint(); renderTray(); paintStats(); paintLevel();
  }

  // ---------- sizing (same as Mahjong) ----------
  function fit() {
    if (!els.length) return; // sized before the first board is built
    const W = table.clientWidth - 24, H = table.clientHeight - 24;
    const maxZ = Math.max(...G.pos.map(p => p.z));
    const cols = Math.max(...G.pos.map(p => p.x + 2)) / 2, rows = Math.max(...G.pos.map(p => p.y + 2)) / 2;
    const ratio = 1.3, depthK = 0.12;
    let tw = Math.floor(Math.min(W / (cols + maxZ * depthK + 0.15), H / (rows * ratio + maxZ * depthK + 0.15), 74));
    const th = Math.round(tw * ratio), d = Math.max(3, Math.round(tw * depthK));
    board.style.setProperty('--tw', tw + 'px');
    board.style.setProperty('--th', th + 'px');
    board.style.width = cols * tw + maxZ * d + 'px';
    board.style.height = rows * th + maxZ * d + 'px';
    G.pos.forEach((p, i) => {
      const el = els[i];
      el.style.left = (p.x / 2) * tw + (maxZ - p.z) * d + 'px';
      el.style.top = (p.y / 2) * th + (maxZ - p.z) * d + 'px';
      el.style.zIndex = p.z * 1000 + p.y * 20 + p.x;
    });
  }

  // ---------- play ----------
  const save = () => {
    store.set('save.smash', G.done ? null : G);
    store.set('save.smash.undo', G.done ? null : history.slice(-200));
    store.set('save.smash.redo', G.done ? null : future.slice(-200));
  };
  const free = (i) => G.alive[i] && isFree(i, G.pos, G.alive);
  const key = (i) => matchKey(G.faces[i]);

  function startClock() {
    if (G.started || G.done || G.failed) return;
    G.started = true;
    tick = everySecond(() => { G.time++; paintStats(); if (G.time % 5 === 0) save(); });
  }
  function stopClock() { clearInterval(tick); tick = null; G.started = G.time > 0 || G.started; }

  function tap(i, { redoing = false } = {}) {
    if (G.done || G.failed || !G.alive[i]) return;
    if (!free(i)) { sfx.nope(); haptic(4); wiggle(i); breakCombo(); return; }
    if (!redoing) future = []; // a new move starts a new future
    if (!tick) { G.started = false; startClock(); }
    G.alive[i] = false;
    els[i].classList.add('gone', 'smashed');
    const slot = G.tray.findIndex(j => key(j) === key(i));
    sfx.clack(); haptic(6);
    if (slot >= 0) {
      // its partner is waiting: land beside it, then smash
      const j = G.tray[slot];
      G.tray.splice(slot, 1);
      history.push({ i, j, slot });
      waiting.set(j, slot);
      const run = G.combo = (G.combo || 0) + 1;
      G.best = Math.max(G.best || 0, run);
      landing.add(i);
      fly(i, slotX(slot) + TRAY_TW * .7, () => {
        landing.delete(i);
        // the partner may have been tapped a moment ago and only just landed
        const partner = trayEls.get(j) || trayTile(j, slotX(slot));
        trayEls.delete(j); waiting.delete(j);
        const landed = trayTile(i, slotX(slot) + TRAY_TW * .7);
        sfx.clack();
        const hit = smashPair(tray, partner, landed, run);
        partner.remove(); landed.remove();
        setTimeout(() => combo.hit(run), hit);
        renderTray();
      });
      renderTray();
      paint(); paintStats(); save();
      if (G.alive.every(x => !x) && !G.tray.length) win();
      return;
    }
    G.tray.push(i);
    history.push({ i, j: null });
    landing.add(i);
    const full = G.tray.length >= SLOTS;
    if (full) { G.failed = true; G.combo = 0; stopClock(); }
    fly(i, slotX(G.tray.length - 1), () => {
      landing.delete(i); renderTray();
      if (full) fail();
    });
    paint(); paintStats(); save();
  }

  // a copy of the tile flies from the board up into the tray
  function fly(i, x, done) {
    if (calm.matches) return done();
    const from = els[i].getBoundingClientRect(), t = tray.getBoundingClientRect();
    const ghost = els[i].cloneNode(true);
    ghost.className = 'mj-tile sm-flight';
    ghost.removeAttribute('data-i');
    ghost.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px;z-index:90`;
    document.body.append(ghost);
    const dx = t.left + x - from.left, dy = t.top + PAD - from.top;
    const sx = TRAY_TW / from.width, sy = TRAY_TH / from.height;
    ghost.animate([
      { transform: 'translate(0, 0) scale(1)' },
      { transform: `translate(${dx * .5}px, ${dy * .5 - 24}px) scale(${(1 + sx) / 2 * 1.08}, ${(1 + sy) / 2 * 1.08}) rotate(-4deg)`, offset: .5 },
      { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
    ], { duration: FLY_MS, easing: 'cubic-bezier(.4, 0, .6, 1)', fill: 'forwards' })
      .finished.then(() => { ghost.remove(); done(); }, () => { ghost.remove(); done(); });
  }

  function trayTile(i, x) {
    const el = h('div', { class: 'mj-tile sm-in', html: `<span class="mj-face">${tileSVG(G.faces[i])}</span>` });
    el.style.left = x + 'px'; el.style.top = PAD + 'px';
    tray.append(el);
    return el;
  }

  // keep the tray's tiles in their slots, sliding left to close gaps
  function renderTray() {
    // tiles about to be smashed hold their slot until the hit
    const vis = G.tray.slice();
    [...waiting].sort((a, b) => a[1] - b[1]).forEach(([j, slot]) => vis.splice(slot, 0, j));
    for (const [i, el] of trayEls) if (!vis.includes(i)) { el.remove(); trayEls.delete(i); }
    vis.forEach((i, k) => {
      if (landing.has(i)) return;
      let el = trayEls.get(i);
      if (!el) { el = trayTile(i, slotX(k)); el.classList.add('land'); trayEls.set(i, el); }
      el.style.left = slotX(k) + 'px';
    });
    tray.classList.toggle('danger', G.tray.length === SLOTS - 1);
    tray.classList.toggle('full', G.tray.length >= SLOTS);
  }

  function breakCombo() { if (G.combo) { G.combo = 0; save(); } combo.hide(); }

  function fail() {
    sfx.boom(); haptic(60);
    tray.classList.remove('shake'); void tray.offsetWidth; tray.classList.add('shake');
    save();
    setTimeout(lostModal, 500);
  }
  function lostModal() {
    if (!G.failed || document.querySelector('.modal-wrap')) return;
    modal({ owner: root, stamp: 'Tray full', title: 'No room left.', body: 'Four tiles that don\'t match. Undo the last one, or start a new board.' + streakWarning('smash', G.level),
      buttons: [{ label: 'Undo', kind: 'btn--teal', onClick: () => undo() }, { label: 'New board', deal: true, onClick: () => start(G.level) }] });
  }

  function undo() {
    if (!history.length || G.done || landing.size) return;
    const m = history.pop();
    // taking back the tile that filled the tray: redoing it would only lose again
    if (!G.failed) future.push({ i: m.i });
    G.alive[m.i] = true;
    els[m.i].classList.remove('gone', 'smashed');
    if (m.j == null) G.tray.splice(G.tray.indexOf(m.i), 1);
    else G.tray.splice(m.slot, 0, m.j);
    if (G.failed) { G.failed = false; G.started = false; clearInterval(tick); tick = null; startClock(); }
    G.undos++;
    breakCombo();
    sfx.undo(); paint(); renderTray(); paintStats(); save();
  }

  // redo sends the same tile up again; the tray is just as it was, so it
  // lands (and smashes) exactly as it did the first time
  function redo() {
    if (!future.length || G.done || G.failed || landing.size) return;
    const { i } = future.pop();
    sfx.redo();
    tap(i, { redoing: true });
  }

  function hint() {
    if (G.done || G.failed) return;
    const left = hintsLeft(HINTS[G.level], G.hintsUsed);
    if (!left) return noHintsLeft(LAYOUTS[G.level].label);
    // a way to clear the whole board from here, tray and all (hint.js)
    const { tap: pick, dead } = bestTap(G.pos, G.faces, G.alive, G.tray, SLOTS);
    if (!pick) { sfx.nope(); toast(dead ? 'No way to clear from here. Undo or shuffle.' : 'Can’t see a way on. Undo or shuffle.'); return; }
    // a lone tile with no partner waiting looks odd without a word on why
    if (pick.length === 1 && !G.tray.some(j => key(j) === key(pick[0]))) toast('Tray this one to dig deeper');
    G.hintsUsed = (G.hintsUsed || 0) + 1;
    sfx.hint(); paint(); save();
    pick.forEach(i => { els[i].classList.remove('hint'); void els[i].offsetWidth; els[i].classList.add('hint'); });
  }

  function shuffle() {
    if (G.done || G.failed || landing.size) return;
    const live = G.alive.map((a, i) => a ? i : -1).filter(i => i >= 0);
    const faces = live.map(i => G.faces[i]).sort(() => Math.random() - 0.5);
    live.forEach((i, n) => G.faces[i] = faces[n]);
    G.shuffles++; history = []; future = [];
    sfx.tiles(); haptic(20);
    live.forEach((i, n) => {
      els[i].querySelector('.mj-face').innerHTML = tileSVG(G.faces[i]);
      els[i].style.animationDelay = (n % 20) * 15 + 'ms';
      els[i].classList.remove('flip'); void els[i].offsetWidth; els[i].classList.add('flip');
    });
    toast(`Shuffled · ${G.shuffles}`);
    paint(); save();
  }

  function win() {
    G.done = true; clearInterval(tick); save();
    const { rec, isBestTime } = recordWin('smash', G.level, G, { time: G.time, fewest: G.undos });
    setTimeout(() => { sfx.win(); confetti(); haptic(40); }, 500);
    setTimeout(() => modal({ owner: root,
      stamp: isBestTime ? 'New best' : 'Cleared', title: `${G.shape || 'Board'} smashed.`,
      body: h('div', {}, h('p', { class: 'mono' }, `${fmtTime(G.time)} · best combo ${G.best} · ${G.undos} undos`), h('p', {}, `Best on ${LAYOUTS[G.level].label}: ${fmtTime(rec.bestTime)}`), h('p', { class: 'mono' }, streakLine(rec))),
      buttons: [{ label: 'Again', kind: 'btn--teal', deal: true, onClick: () => start(G.level) }, { label: 'Menu', onClick: exit }],
    }), 1200);
  }

  function start(level) {
    clearInterval(tick); tick = null;
    if ((G.started || G.failed) && !G.done) recordLoss('smash', G.level, G);
    store.set('smash.level', level);
    G = newGame(level, level === G.level ? G.shape : null); history = []; future = []; combo.hide();
    strip.paint(level);
    save(); build(); sfx.tiles(); toast(G.shape);
    els.forEach((el, i) => { el.style.animationDelay = (G.pos[i].z * 120 + (G.pos[i].x + G.pos[i].y) * 8) + 'ms'; el.classList.add('drop'); });
  }
  function confirmNew() {
    if (!G.started || G.done || G.failed) return start(G.level);
    modal({ owner: root, title: 'New board?', body: 'This game will be thrown away.' + streakWarning('smash', G.level), buttons: [
      { label: 'New board', kind: 'btn--tomato', onClick: () => start(G.level) }, { label: 'Keep playing', dismiss: true }] });
  }
  function pickLevel(k) {
    sfx.tap();
    if (k === G.level) return;
    if (!G.started || G.done) return start(k);
    modal({ owner: root, title: `Switch to ${LAYOUTS[k].label}?`, body: 'This board will be thrown away.' + streakWarning('smash', G.level), buttons: [
      { label: 'Switch', kind: 'btn--tomato', onClick: () => start(k) }, { label: 'Cancel', dismiss: true }] });
  }

  // ---------- painting ----------
  function paint() {
    els.forEach((el, i) => {
      el.classList.toggle('gone', !G.alive[i]);
      if (!G.alive[i]) el.classList.add('smashed');
      el.classList.toggle('blocked', G.alive[i] && !free(i));
      el.inert = !G.alive[i];
      el.setAttribute('aria-label', tileName(G.faces[i]) + (free(i) ? '' : ', blocked'));
    });
    paintUndoRedo(play.btns, history.length && !G.done, future.length && !G.done && !G.failed);
    paintHint(play.btns.hint, hintsLeft(HINTS[G.level], G.hintsUsed));
  }
  function paintStats() {
    const left = G.alive.filter(Boolean).length + G.tray.length;
    stats.innerHTML = `<span><b>time</b>${fmtTime(G.time)}</span><span><b>tiles</b>${left}</span><span><b>combo</b>${G.combo || 0}</span>`;
  }
  function paintLevel() { [...levelSeg.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.level === G.level)); }
  function wiggle(i) { els[i].classList.remove('wiggle'); void els[i].offsetWidth; els[i].classList.add('wiggle'); }

  const ro = new ResizeObserver(() => fit());
  ro.observe(table);
  requestAnimationFrame(() => {
    const fresh = !store.get('save.smash');
    build(); strip.paint(G.level);
    if (fresh) { save(); els.forEach((el, i) => { el.style.animationDelay = (G.pos[i].z * 120 + (G.pos[i].x + G.pos[i].y) * 8) + 'ms'; el.classList.add('drop'); }); }
    else if (G.failed) lostModal();
    else if (G.started) { G.started = false; startClock(); }
  });
  return () => { clearInterval(tick); ro.disconnect(); strip.dispose(); save(); };
}
