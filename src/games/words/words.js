// Wordsearch: find every word from the list hidden in the letter grid.
// Drag across a word (or tap its first letter, then its last) to ring it.
// Each board takes a theme; harder levels hide words on diagonals and
// backwards. Board making lives in rules.js, the word lists in lists.js.
import { h, topBar, actionBtn, modal, confetti, toast, playBar, hintsLeft, paintHint, noHintsLeft } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, fmtTime } from '../../core/store.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from '../../core/stats.js';
import { LEVELS, line, newBoard } from './rules.js';

const KEY = 'save.words';
// a hint lights the first letter of a word still to find
const HINTS = { easy: null, medium: 3, hard: 2 };
const INKS = ['var(--mustard)', 'var(--teal)', 'var(--tomato)', 'var(--lilac)'];

function fresh(level) {
  return { level, ...newBoard(level), found: [], time: 0, state: 'ready', hintsUsed: 0, hinted: [] };
}

export function mount(root, { exit }) {
  let G = store.get(KEY);
  if (!G || !G.grid) G = fresh(store.get('words.level', 'easy'));
  let tick = null, combo = 0, lastFind = 0;

  const levelSeg = h('div', { class: 'seg' }, ...Object.entries(LEVELS).map(([k, v]) =>
    h('button', { 'data-level': k, onclick: () => pickLevel(k) }, h('span', {}, v.label), h('small', { class: 'seg-sub' }, v.sub))));
  const play = playBar([{ id: 'hint', icon: 'bulb', label: 'Hint', onClick: () => hint() }]);
  const { bar, stats } = topBar({ title: 'Wordsearch', onBack: exit, game: 'words', actions: [actionBtn('redeal', 'New board', () => confirmNew())] });
  const strip = streakStrip('words');
  bar.append(strip.el);

  const theme = h('div', { class: 'ws-theme' });
  const rings = h('div', { class: 'ws-rings' });
  const letters = h('div', { class: 'ws-letters' });
  const board = h('div', { class: 'ws-board' }, rings, letters);
  const frame = h('div', { class: 'ws-frame' }, board);
  const list = h('ul', { class: 'ws-list' });
  const field = h('div', { class: 'ws-field' }, theme, frame, list);
  root.append(bar, field, h('div', { class: 'ws-foot game-foot' }, levelSeg, play.el));

  const live = () => G.state === 'ready' || G.state === 'playing';
  const save = () => store.set(KEY, live() ? G : null);
  let cells = [], chips = [];
  const S = () => parseFloat(frame.style.getPropertyValue('--s')) || 30;

  function build() {
    const n = G.n;
    board.style.setProperty('--n', n);
    cells = G.grid.map((ch, i) => h('span', { class: 'ws-cell', 'data-i': i }, ch));
    letters.replaceChildren(...cells);
    chips = G.words.map(w => h('li', { class: 'ws-word' }, w.word));
    list.replaceChildren(...chips);
    theme.innerHTML = `<span class="mono">theme</span><strong class="ink-title">${G.theme}</strong>`;
    fit(); paintAll(); paintStats(); paintLevel();
  }
  function fit() {
    const W = field.clientWidth - 28;
    const H = field.clientHeight - theme.offsetHeight - list.offsetHeight - 48;
    const s = Math.floor(Math.min(W / G.n, H / G.n, 46));
    frame.style.setProperty('--s', s + 'px');
    paintRings();
  }

  // a found word is ringed with a flat ink capsule behind its letters
  function ring(cellsOf, ink, cls = '') {
    const s = S(), n = G.n;
    const a = cellsOf[0], b = cellsOf[cellsOf.length - 1];
    const x0 = (a % n + .5) * s, y0 = (Math.floor(a / n) + .5) * s, x1 = (b % n + .5) * s, y1 = (Math.floor(b / n) + .5) * s;
    const len = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI;
    const el = h('i', { class: 'ws-ring ' + cls });
    el.style.cssText = `left:${x0 - s * .42}px;top:${y0 - s * .42}px;width:${len + s * .84}px;height:${s * .84}px;--c:${ink};transform:rotate(${ang}deg);transform-origin:${s * .42}px 50%`;
    return el;
  }
  let dragRing = null;
  function paintRings() {
    rings.replaceChildren(...G.found.map((wi, k) => ring(G.words[wi].cells, INKS[k % INKS.length])));
    if (dragRing) rings.append(dragRing);
  }
  function paintAll() {
    const done = new Set(G.found.flatMap(wi => G.words[wi].cells));
    cells.forEach((el, i) => el.classList.toggle('is-found', done.has(i)));
    chips.forEach((el, wi) => el.classList.toggle('is-found', G.found.includes(wi)));
    paintRings();
  }
  function paintStats() {
    stats.innerHTML = `<span><b>time</b>${fmtTime(G.time)}</span><span><b>found</b>${G.found.length}/${G.words.length}</span>`;
    paintHint(play.btns.hint, hintsLeft(HINTS[G.level], G.hintsUsed));
    play.btns.hint.disabled = !live();
  }
  function paintLevel() { [...levelSeg.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.level === G.level)); }

  function startClock() {
    if (G.state !== 'ready') return;
    G.state = 'playing';
    clearInterval(tick);
    tick = setInterval(() => { G.time++; paintStats(); if (G.time % 5 === 0) save(); }, 1000);
  }

  // ---------- picking a line ----------
  let press = null, anchor = null;
  const cellAt = (x, y) => {
    const r = letters.getBoundingClientRect(), s = S();
    const c = Math.floor((x - r.left) / s), rr = Math.floor((y - r.top) / s);
    return c >= 0 && rr >= 0 && c < G.n && rr < G.n ? rr * G.n + c : null;
  };
  // snap the drag to the nearest of the eight directions
  function snapLine(a, x, y) {
    const r = letters.getBoundingClientRect(), s = S(), n = G.n;
    const ax = (a % n + .5) * s + r.left, ay = (Math.floor(a / n) + .5) * s + r.top;
    const dx = x - ax, dy = y - ay;
    const steps = Math.round(Math.max(Math.abs(dx), Math.abs(dy)) / s);
    const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
    const dc = Math.round(Math.cos(ang)), dr = Math.round(Math.sin(ang));
    let k = steps;
    const r0 = Math.floor(a / n), c0 = a % n;
    while (k > 0 && (r0 + dr * k < 0 || r0 + dr * k >= n || c0 + dc * k < 0 || c0 + dc * k >= n)) k--;
    return line(n, a, (r0 + dr * k) * n + c0 + dc * k);
  }
  function showDrag(path) {
    dragRing?.remove();
    dragRing = path ? ring(path, INKS[G.found.length % INKS.length], 'is-drag') : null;
    if (dragRing) rings.append(dragRing);
  }
  letters.addEventListener('pointerdown', (e) => {
    if (!live()) return;
    const i = cellAt(e.clientX, e.clientY); if (i == null) return;
    e.preventDefault();
    letters.setPointerCapture(e.pointerId);
    press = { a: anchor ?? i, start: i, path: [anchor ?? i], moved: false, id: e.pointerId };
    if (anchor != null) { press.path = line(G.n, anchor, i) || [i]; if (!line(G.n, anchor, i)) press.a = i; }
    showDrag(press.path);
    sfx.pick();
  });
  letters.addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.id) return;
    const path = snapLine(press.a, e.clientX, e.clientY);
    if (path.length !== press.path.length || path[path.length - 1] !== press.path[press.path.length - 1]) {
      press.path = path; press.moved = true; showDrag(path);
      if (path.length > 1) sfx.tap();
    }
  });
  const end = (e) => {
    if (!press || e.pointerId !== press.id) return;
    const { path, start } = press;
    press = null;
    // a plain tap on one letter holds it as the start of a tap-tap pick
    if (path.length === 1) {
      if (anchor === start) { anchor = null; showDrag(null); cells[start].classList.remove('is-anchor'); return; }
      if (anchor != null) cells[anchor].classList.remove('is-anchor');
      anchor = start; cells[start].classList.add('is-anchor');
      return;
    }
    if (anchor != null) { cells[anchor].classList.remove('is-anchor'); anchor = null; }
    check(path);
  };
  letters.addEventListener('pointerup', end);
  letters.addEventListener('pointercancel', () => { press = null; anchor = null; showDrag(null); cells.forEach(c => c.classList.remove('is-anchor')); });

  function check(path) {
    const word = path.map(i => G.grid[i]).join('');
    const rev = [...word].reverse().join('');
    const wi = G.words.findIndex((w, k) => !G.found.includes(k) && (w.word === word || w.word === rev));
    showDrag(null);
    if (wi < 0) {
      if (G.found.some(k => G.words[k].word === word || G.words[k].word === rev)) toast('Already found');
      else sfx.nope();
      combo = 0;
      return;
    }
    startClock();
    // it counts wherever it was found, even if that wasn't where it was hidden
    G.words[wi].cells = G.words[wi].word === word ? path : path.slice().reverse();
    G.found.push(wi);
    const now = Date.now();
    combo = now - lastFind < 12000 ? combo + 1 : 0; lastFind = now;
    paintAll(); paintStats(); save();
    // the ring slaps on, the letters pop along the word and the list stamps it off
    rings.lastChild?.classList.add('is-new');
    G.words[wi].cells.forEach((i, k) => { cells[i].style.animationDelay = k * 30 + 'ms'; restart(cells[i], 'ws-pop'); });
    restart(chips[wi], 'ws-stamp');
    sfx.score(Math.min(G.found.length - 1 + combo, 14));
    haptic(combo > 1 ? 30 : 20);
    if (combo >= 2) toast(['', '', 'Quick eyes', 'On a roll', 'Speed reader'][Math.min(combo, 4)]);
    if (G.found.length === G.words.length) win();
  }

  function hint() {
    if (!live()) return;
    if (!hintsLeft(HINTS[G.level], G.hintsUsed)) return noHintsLeft(LEVELS[G.level].label);
    const left = G.words.map((_, k) => k).filter(k => !G.found.includes(k));
    if (!left.length) return;
    // a word not hinted yet, shortest first: those hide best
    left.sort((a, b) => (G.hinted.includes(a) - G.hinted.includes(b)) || G.words[a].word.length - G.words[b].word.length);
    const wi = left[0];
    G.hintsUsed++; if (!G.hinted.includes(wi)) G.hinted.push(wi);
    startClock();
    const first = G.words[wi].cells[0];
    restart(cells[first], 'ws-hint'); restart(chips[wi], 'ws-hint');
    sfx.hint(); paintStats(); save();
  }

  function win() {
    G.state = 'won'; clearInterval(tick);
    const { rec, isBestTime } = recordWin('words', G.level, G, { time: G.time });
    save(); paintStats(); strip.paint(G.level);
    frame.classList.add('is-won');
    const n = G.n;
    cells.forEach((el, i) => { el.style.animationDelay = (Math.floor(i / n) + i % n) * 22 + 'ms'; restart(el, 'ws-wave'); });
    setTimeout(() => { sfx.win(); confetti(); haptic(40); }, n * 22);
    setTimeout(() => modal({ owner: root,
      stamp: isBestTime ? 'New best' : 'All found',
      title: `${G.theme}, done.`,
      body: h('div', {}, h('p', { class: 'mono' }, `${G.words.length} words · ${fmtTime(G.time)}${G.hintsUsed ? ` · ${G.hintsUsed} hint${G.hintsUsed === 1 ? '' : 's'}` : ''}`),
        h('p', {}, `Best on ${LEVELS[G.level].label}: ${fmtTime(rec.bestTime)}`), h('p', { class: 'mono' }, streakLine(rec))),
      buttons: [{ label: 'Next board', kind: 'btn--teal', onClick: () => start(G.level) }, { label: 'Look', dismiss: true }, { label: 'Menu', onClick: exit }],
    }), n * 22 + 900);
  }

  function start(level) {
    clearInterval(tick);
    G = fresh(level); store.set('words.level', level);
    combo = 0; anchor = null; frame.classList.remove('is-won');
    strip.paint(level); save(); build(); sfx.shuffle();
    cells.forEach((el, i) => { el.style.animationDelay = (Math.floor(i / G.n) + i % G.n) * 12 + 'ms'; restart(el, 'ws-in'); });
  }
  function confirmNew() {
    if (G.state !== 'playing') return start(G.level);
    modal({ owner: root, title: 'New board?', body: 'This board will be thrown away.' + streakWarning('words', G.level), buttons: [
      { label: 'New board', kind: 'btn--tomato', onClick: () => { recordLoss('words', G.level, G); start(G.level); } }, { label: 'Keep looking', dismiss: true }] });
  }
  function pickLevel(k) {
    sfx.tap();
    if (k === G.level) return;
    if (G.state !== 'playing') return start(k);
    modal({ owner: root, title: `Switch to ${LEVELS[k].label}?`, body: 'This board will be abandoned.' + streakWarning('words', G.level), buttons: [
      { label: 'Switch', kind: 'btn--tomato', onClick: () => { recordLoss('words', G.level, G); start(k); } }, { label: 'Cancel', dismiss: true }] });
  }
  function restart(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  letters.addEventListener('animationend', (e) => e.target.classList.remove('ws-pop', 'ws-hint', 'ws-in', 'ws-wave'));
  list.addEventListener('animationend', (e) => e.target.classList.remove('ws-stamp', 'ws-hint'));

  const ro = new ResizeObserver(() => fit());
  ro.observe(field);
  strip.paint(G.level);
  requestAnimationFrame(() => { build(); save(); if (G.state === 'playing') { G.state = 'ready'; startClock(); } });

  return () => { clearInterval(tick); ro.disconnect(); strip.dispose(); save(); };
}
