// Type Tray: spell words from a tray of letter blocks. Drag across the
// blocks (or tap them, then the middle) to set a word. Find every word on
// the board to win; rarer real words count as bonus words.
import { h, topBar, actionBtn, modal, confetti, toast, playBar, hintsLeft, paintHint, noHintsLeft } from '../../core/ui.js';
import { icon } from '../../core/icons.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, fmtTime, everySecond } from '../../core/store.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from '../../core/stats.js';
import { noteFeat } from '../../core/achievements.js';
import { LEVELS, newTray, judgeWord, shuffle } from './rules.js';

const KEY = 'save.typetray';
const HINTS = { easy: null, medium: 6, hard: 4 };

function fresh(level) {
  return { level, ...newTray(level), found: [], bonus: [], shown: {}, hintsUsed: 0, time: 0, state: 'ready' };
}

export function mount(root, { exit }) {
  let G = store.get(KEY);
  if (!G || !G.words) G = fresh(store.get('typetray.level', 'easy'));
  let tick = null, pick = [], drag = null;

  const levelSeg = h('div', { class: 'seg' }, ...Object.entries(LEVELS).map(([k, v]) =>
    h('button', { 'data-level': k, onclick: () => pickLevel(k) }, h('span', {}, v.label), h('small', { class: 'seg-sub' }, v.sub))));
  const play = playBar([
    { id: 'hint', icon: 'bulb', label: 'Hint', onClick: () => hint() },
    { id: 'shuffle', icon: 'shuffle', label: 'Shuffle', onClick: () => reshuffle() },
    { id: 'clear', icon: 'eraser', label: 'Clear', onClick: () => { if (pick.length) { pick = []; sfx.undo(); paintPick(); } } },
  ]);
  const { bar, stats } = topBar({ title: 'Type Tray', onBack: exit, game: 'typetray', actions: [actionBtn('redeal', 'New tray', () => confirmNew())] });
  const strip = streakStrip('typetray');
  bar.append(strip.el);

  const board = h('div', { class: 'tt-board' });
  const stick = h('div', { class: 'tt-stick', 'aria-live': 'polite' });
  const lines = h('div', { class: 'tt-lines', html: '<svg aria-hidden="true"><polyline/></svg>' });
  const enter = h('button', { class: 'tt-enter', 'aria-label': 'Set this word', html: icon.check, onclick: () => submit() });
  const ring = h('div', { class: 'tt-ring' }, lines, enter);
  const field = h('div', { class: 'tt-field' }, board, stick, ring);
  root.append(bar, field, h('div', { class: 'tt-foot game-foot' }, levelSeg, play.el));

  const live = () => G.state === 'ready' || G.state === 'playing';
  const save = () => store.set(KEY, live() ? G : null);
  let blocks = [], wordEls = new Map();

  function startClock() {
    if (G.state !== 'ready') return;
    G.state = 'playing';
    clearInterval(tick);
    tick = everySecond(() => { G.time++; paintStats(); if (G.time % 5 === 0) save(); });
  }

  // ---------- drawing ----------
  function build() {
    wordEls = new Map();
    board.replaceChildren(...G.words.map(w => {
      const el = h('div', { class: 'tt-word', 'data-w': w, 'aria-label': `${w.length} letter word` },
        ...[...w].map(() => h('i', {})));
      el.addEventListener('animationend', () => el.classList.remove('tt-stamp', 'tt-flash'));
      wordEls.set(w, el);
      return el;
    }));
    blocks = G.letters.map((ch, k) => {
      const b = h('button', { class: 'tt-block', 'data-k': k, 'aria-label': ch.toUpperCase() }, h('span', {}, ch.toUpperCase()));
      b.addEventListener('animationend', () => b.classList.remove('tt-in'));
      return b;
    });
    ring.replaceChildren(lines, ...blocks, enter);
    pick = [];
    layoutRing(); fitBoard(); paintBoard(); paintPick(); paintStats(); paintLevel();
  }
  // blocks sit round a circle
  function layoutRing() {
    const n = blocks.length;
    blocks.forEach((b, k) => {
      const a = -Math.PI / 2 + (k / n) * Math.PI * 2;
      b.style.setProperty('--x', (50 + 36 * Math.cos(a)).toFixed(2) + '%');
      b.style.setProperty('--y', (50 + 36 * Math.sin(a)).toFixed(2) + '%');
    });
  }
  // the biggest letter boxes that let every word fit above the ring
  function fitBoard() {
    const W = board.clientWidth, H = board.clientHeight;
    if (!W || !H) return;
    const kids = [...board.children];
    for (let s = 30; s >= 9; s--) {
      board.style.setProperty('--b', s + 'px');
      // the words are centred, so measure the block they make, not the scroll size
      const top = Math.min(...kids.map(k => k.offsetTop)), bottom = Math.max(...kids.map(k => k.offsetTop + k.offsetHeight));
      if (bottom - top <= H && board.scrollWidth <= W + 1) return;
    }
  }
  function paintBoard() {
    for (const [w, el] of wordEls) {
      const got = G.found.includes(w), shown = G.shown[w] || 0;
      el.classList.toggle('is-found', got);
      [...el.children].forEach((box, k) => {
        const on = got || k < shown;
        box.textContent = on ? w[k].toUpperCase() : '';
        box.classList.toggle('is-hint', !got && k < shown);
      });
    }
  }
  function paintPick() {
    const word = pick.map(k => G.letters[k]).join('');
    stick.replaceChildren(...[...word].map(ch => h('span', {}, ch.toUpperCase())));
    stick.classList.toggle('is-empty', !word);
    blocks.forEach((b, k) => b.classList.toggle('is-on', pick.includes(k)));
    enter.classList.toggle('is-ready', word.length >= 3);
    // ink line joining the picked blocks
    const svg = lines.firstChild, R = ring.getBoundingClientRect();
    const pts = pick.map(k => { const r = blocks[k].getBoundingClientRect(); return `${r.left - R.left + r.width / 2},${r.top - R.top + r.height / 2}`; });
    if (drag && drag.at && pts.length) pts.push(`${drag.at[0] - R.left},${drag.at[1] - R.top}`);
    svg.firstChild.setAttribute('points', pts.join(' '));
  }
  function paintStats() {
    stats.innerHTML = `<span><b>time</b>${fmtTime(G.time)}</span><span><b>words</b>${G.found.length}/${G.words.length}</span><span><b>bonus</b>${G.bonus.length}</span>`;
    paintHint(play.btns.hint, hintsLeft(HINTS[G.level], G.hintsUsed));
    play.btns.hint.disabled = !live();
    play.btns.shuffle.disabled = !live();
  }
  function paintLevel() { [...levelSeg.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.level === G.level)); }

  // ---------- spelling ----------
  function add(k) {
    if (pick.includes(k)) return false;
    pick.push(k);
    sfx.pick();
    restart(blocks[k], 'tt-press');
    return true;
  }
  function blockAt(x, y) {
    const el = document.elementFromPoint(x, y)?.closest('.tt-block');
    if (!el || !ring.contains(el)) return -1;
    // only count the middle of a block, so a drag can pass by a corner
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    return Math.hypot(x - cx, y - cy) < r.width * 0.42 ? +el.dataset.k : -1;
  }
  ring.addEventListener('pointerdown', (e) => {
    if (!live() || e.target.closest('.tt-enter')) return;
    const k = blockAt(e.clientX, e.clientY);
    if (k < 0) return;
    e.preventDefault();
    ring.setPointerCapture?.(e.pointerId);
    startClock();
    // tapping the last picked block again takes it back off
    if (pick.length && pick[pick.length - 1] === k) { drag = { id: e.pointerId, moved: false, undoTap: true, start: pick.length }; return; }
    if (pick.includes(k)) { drag = null; sfx.nope(); return; }
    add(k);
    drag = { id: e.pointerId, moved: false, start: pick.length, at: [e.clientX, e.clientY] };
    paintPick();
  });
  ring.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    drag.at = [e.clientX, e.clientY];
    const k = blockAt(e.clientX, e.clientY);
    if (k >= 0) {
      // sliding back onto the block before takes the last one off
      if (pick.length > 1 && pick[pick.length - 2] === k) { pick.pop(); drag.moved = true; sfx.tap(); }
      else if (!pick.includes(k)) { add(k); drag.moved = true; drag.undoTap = false; }
    }
    paintPick();
  });
  const end = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const d = drag; drag = null;
    if (d.moved && pick.length >= 2) { submit(); return; }
    if (d.undoTap && !d.moved) { pick.pop(); sfx.undo(); }
    paintPick();
  };
  ring.addEventListener('pointerup', end);
  ring.addEventListener('pointercancel', end);

  function submit() {
    if (!live()) return;
    const word = pick.map(k => G.letters[k]).join('');
    if (word.length < 3) { if (word) { sfx.nope(); shake(); } return; }
    startClock();
    const kind = judgeWord(word, G);
    const used = pick.slice();
    pick = []; paintPick();
    if (kind === 'target' && !G.found.includes(word)) {
      G.found.push(word);
      const el = wordEls.get(word);
      paintBoard(); restart(el, 'tt-stamp');
      // longer words and later finds ring higher
      sfx.ink(); sfx.score(Math.min(G.found.length + word.length - 3, 14));
      haptic(word.length >= 6 ? 22 : 12);
      used.forEach((k, j) => setTimeout(() => restart(blocks[k], 'tt-hop'), j * 40));
      if (G.found.length === G.words.length) return win();
    } else if (kind) {
      const again = kind === 'target' || G.bonus.includes(word);
      if (again) {
        sfx.tap(); toast(`Already found ${word.toUpperCase()}`);
        if (wordEls.has(word)) restart(wordEls.get(word), 'tt-flash');
      } else {
        G.bonus.push(word);
        noteFeat('typetray.bonus', G.bonus.length); noteFeat('typetray.bonusTotal', 1, 'add');
        sfx.score(2); sfx.pencil();
        toast(`Bonus word: ${word.toUpperCase()}`);
      }
    } else {
      sfx.nope(); shake();
    }
    paintStats(); save();
  }
  function shake() { restart(stick, 'tt-shake'); }

  function reshuffle() {
    if (!live()) return;
    const keep = G.letters.slice();
    let next = shuffle(keep);
    for (let t = 0; t < 5 && next.join('') === keep.join(''); t++) next = shuffle(keep);
    G.letters = next;
    build(); sfx.shuffle();
    blocks.forEach((b, k) => { b.style.animationDelay = k * 25 + 'ms'; restart(b, 'tt-in'); });
    save();
  }

  // a hint prints the next letter of the shortest word not found yet
  function hint() {
    if (!live()) return;
    if (!hintsLeft(HINTS[G.level], G.hintsUsed)) return noHintsLeft(LEVELS[G.level].label);
    const open = G.words.filter(w => !G.found.includes(w));
    if (!open.length) return;
    const w = open.sort((a, b) => (a.length - (G.shown[a] || 0)) - (b.length - (G.shown[b] || 0)) || a.length - b.length)[0];
    startClock();
    G.hintsUsed++;
    G.shown[w] = (G.shown[w] || 0) + 1;
    sfx.hint();
    if (G.shown[w] >= w.length) {
      G.found.push(w);
      paintBoard(); restart(wordEls.get(w), 'tt-stamp');
      if (G.found.length === G.words.length) { paintStats(); return win(); }
    } else { paintBoard(); restart(wordEls.get(w), 'tt-flash'); }
    paintStats(); save();
  }

  function win() {
    G.state = 'won'; clearInterval(tick);
    const { rec, isBestTime, isFewest } = recordWin('typetray', G.level, G, { time: G.time, fewest: G.hintsUsed });
    save(); paintStats(); strip.paint(G.level);
    [...wordEls.values()].forEach((el, k) => setTimeout(() => restart(el, 'tt-stamp'), k * 50));
    setTimeout(() => { sfx.win(); confetti(); haptic(40); }, 250);
    setTimeout(() => modal({ owner: root,
      stamp: isBestTime || isFewest ? 'New best' : 'Typeset',
      title: 'Every word set.',
      body: h('div', {}, h('p', { class: 'mono' }, `${fmtTime(G.time)} · ${G.hintsUsed} hints · ${G.bonus.length} bonus`),
        h('p', {}, `The tray spelled ${G.seed.toUpperCase()}. Best on ${LEVELS[G.level].label}: ${fmtTime(rec.bestTime)}`), h('p', { class: 'mono' }, streakLine(rec))),
      buttons: [{ label: 'Next tray', kind: 'btn--teal', deal: true, onClick: () => start(G.level) }, { label: 'Look', dismiss: true }, { label: 'Menu', onClick: exit }],
    }), 1000);
  }

  function start(level) {
    clearInterval(tick);
    G = fresh(level); store.set('typetray.level', level);
    strip.paint(level); save(); build(); sfx.shuffle();
    blocks.forEach((b, k) => { b.style.animationDelay = k * 30 + 'ms'; restart(b, 'tt-in'); });
  }
  function confirmNew() {
    if (G.state !== 'playing') return start(G.level);
    modal({ owner: root, title: 'New tray?', body: 'This tray will be thrown away.' + streakWarning('typetray', G.level), buttons: [
      { label: 'New tray', kind: 'btn--tomato', onClick: () => { recordLoss('typetray', G.level, G); start(G.level); } }, { label: 'Keep going', dismiss: true }] });
  }
  function pickLevel(k) {
    sfx.tap();
    if (k === G.level) return;
    if (G.state !== 'playing') return start(k);
    modal({ owner: root, title: `Switch to ${LEVELS[k].label}?`, body: 'This tray will be thrown away.' + streakWarning('typetray', G.level), buttons: [
      { label: 'Switch', kind: 'btn--tomato', onClick: () => { recordLoss('typetray', G.level, G); start(k); } }, { label: 'Cancel', dismiss: true }] });
  }
  function restart(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

  // typing on a keyboard: letters, Backspace, Enter, space to shuffle
  function onKey(e) {
    if (document.querySelector('.modal-wrap') || !live() || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (/^[a-z]$/.test(k)) {
      const free = G.letters.findIndex((ch, j) => ch === k && !pick.includes(j));
      if (free < 0) { sfx.nope(); shake(); } else { startClock(); add(free); paintPick(); }
    } else if (e.key === 'Backspace') { if (pick.pop() != null) { sfx.undo(); paintPick(); } }
    else if (e.key === 'Enter') submit();
    else if (e.key === ' ') reshuffle();
    else return;
    e.preventDefault();
  }
  document.addEventListener('keydown', onKey);

  const ro = new ResizeObserver(() => { fitBoard(); paintPick(); });
  ro.observe(field);
  strip.paint(G.level);
  requestAnimationFrame(() => { build(); save(); if (G.state === 'playing') { G.state = 'ready'; startClock(); } });

  return () => { clearInterval(tick); ro.disconnect(); document.removeEventListener('keydown', onKey); strip.dispose(); save(); };
}
