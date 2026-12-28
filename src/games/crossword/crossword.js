// Crossword: quick clues on three sizes of grid. The puzzles and their clues
// are in puzzles.js, built from the clue banks in tools/crossword. Little
// Crossword (games/littlecross) is this same screen with its own puzzles.
import { h, modal, toast } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, isScoped, fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { setting } from '../../core/settings.js';
import { icon } from '../../core/icons.js';
import { streakWarning } from '../../core/stats.js';
import { LEVELS, COUNT, puzzle } from './rules.js';

const KEYS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

export const sq = (l, cls = '') => `<b class="${cls}">${l}</b>`;
const INTRO = [
  { art: `<div class="cw-intro">${sq('T')}${sq('E')}${sq('', 'is-on')}</div>`, text: 'Tap a square to see its clue. Tap it again to switch between across and down.' },
  { art: '<div class="cw-intro cw-intro--clue">Pub drink (4)</div>', text: 'The number after a clue is how many letters the answer has.' },
  { art: `<div class="cw-intro">${sq('R')}${sq('O', 'is-wrong')}${sq('D')}</div>`, text: 'Check crosses out wrong letters, and a hint fills one in. Try to need neither.' },
];

// What sets one crossword apart from another:
//   hints    per level, null for no limit
//   settles  whether right answers on a level lock in teal
//   marks    the setting that crosses out wrong letters as they're typed
//   starts   (level, puzzle) => squares filled in from the start
//   gentle   every word has a second, easier clue, and mistakes aren't counted
const FULL = {
  id: 'crossword', title: 'Crossword', LEVELS, COUNT, puzzle, intro: INTRO, marks: 'crosswordMarks',
  hints: { easy: 10, medium: 8, hard: 6 }, settles: (level) => level === 'easy', starts: () => [],
};

export function mount(root, { exit }, V = FULL) {
  const { LEVELS, COUNT, puzzle } = V;
  // finished puzzles on a level: { number: best time }
  const finished = (level) => store.get(V.id + '.done.' + level) || {};
  // the next one not finished yet, starting after `from` and going round
  function nextUp(level, from = 0) {
    const done = finished(level);
    for (let k = 0; k < COUNT; k++) { const n = (from + k) % COUNT + 1; if (!done[n]) return n; }
    return from % COUNT + 1;
  }
  const usable = (g) => LEVELS[g.level] && g.number > 0 && typeof g.vals === 'string' && g.vals.length === puzzle(g.level, g.number).answer.length;
  let want = null; // a puzzle picked from the list
  function fresh(level) {
    const number = want ?? (isScoped() ? store.get(V.id + '.next.' + level, 1000) : nextUp(level, G?.level === level ? G.number : 0));
    want = null;
    const P = puzzle(level, number), given = V.starts(level, P);
    return { level, number, vals: [...P.answer].map((a, i) => (a === '#' || given.includes(i) ? a : '.')).join(''), given, wrong: [], checks: 0, slips: 0,
      sel: P.words[0].cells.find(i => !given.includes(i)) ?? P.words[0].cells[0], dir: 'across', time: 0, state: 'ready', hintsUsed: 0, ...(V.gentle ? { more: [] } : {}) };
  }
  let G = null;
  G = loadGame(V.id, usable, fresh);
  let P = puzzle(G.level, G.number), cells = [], lists = null;
  const helps = () => G.hintsUsed + G.checks + G.slips;

  const grid = h('div', { class: 'cw-grid', role: 'group', 'aria-label': 'Crossword grid' });
  const side = h('div', { class: 'cw-side' });
  const main = h('div', { class: 'cw-main' }, h('div', { class: 'cw-frame' }, grid), side);
  const clueText = h('button', { class: 'cw-text', 'aria-live': 'polite', onclick: () => { sfx.tap(); turn(); } });
  const step = (by, name, label) => h('button', { class: 'cw-step', 'aria-label': label, html: icon[name], onclick: () => { sfx.tap(); hop(by); } });
  const clueBar = h('div', { class: 'cw-clue' }, step(-1, 'back', 'Previous clue'), clueText, step(1, 'back', 'Next clue'));
  const field = h('div', { class: 'cw-field' }, main, clueBar);

  const sh = gameShell(root, {
    id: V.id, title: V.title, noun: 'crossword', levels: LEVELS, exit, field,
    game: () => G, fresh: (lv) => { G = fresh(lv); P = puzzle(G.level, G.number); },
    hints: V.hints, onHint: hint, intro: V.intro, pick: showPuzzles,
    extra: [{ id: 'clues', icon: 'list', label: 'Clues', onClick: showClues },
      V.gentle ? { id: 'more', icon: 'more', label: 'Clue 2', onClick: more } : { id: 'check', icon: 'check', label: 'Check', onClick: check }],
    snap: () => ({ vals: G.vals, given: G.given.slice(), wrong: G.wrong.slice(), sel: G.sel, dir: G.dir }),
    restore: (s) => { Object.assign(G, s); paint(); },
    stats: () => [['time', fmtTime(G.time)], [isScoped() ? 'daily' : 'no.', isScoped() ? 'grid' : G.number], [V.gentle ? 'hints' : 'helps', helps()]],
    onNew: () => { build(); cells.forEach((c, i) => { if (c) { c.style.animationDelay = (Math.floor(i / P.n) + i % P.n) * 16 + 'ms'; replay(c, 'cw-in'); } }); },
    onPaint: () => { root.classList.toggle('cw-live', G.state === 'playing'); },
  });

  // ---------- the keyboard ----------
  const key = (l) => h('button', { class: 'cw-key', 'aria-label': l, 'data-key': l }, l);
  const back = h('button', { class: 'cw-key cw-key--back', 'aria-label': 'Delete letter', 'data-key': 'back', html: icon.rubout });
  const pad = h('div', { class: 'cw-pad', role: 'group', 'aria-label': 'Keyboard' }, ...KEYS.map((row, i) => h('div', { class: 'cw-keys' }, ...[...row].map(key), i === 2 ? back : null)));
  const press = (k) => (k === 'back' ? rubOut() : type(k));
  // keys answer to the finger going down, so quick typing never drops a letter
  pad.addEventListener('pointerdown', (e) => {
    const k = e.target.closest('.cw-key'); if (!k) return;
    e.preventDefault(); replay(k, 'is-down'); press(k.dataset.key);
  });
  pad.addEventListener('click', (e) => { const k = e.target.closest('.cw-key'); if (k && !e.detail) press(k.dataset.key); });
  root.querySelector('.game-foot').append(pad);

  // ---------- where you are ----------
  const val = (i) => (G.vals[i] === '.' ? '' : G.vals[i]);
  const right = (i) => G.vals[i] === P.answer[i];
  const wordAt = (i, dir) => P.words.find(w => w.dir === dir && w.cells.includes(i));
  const word = () => wordAt(G.sel, G.dir) || wordAt(G.sel, G.dir === 'across' ? 'down' : 'across');
  const full = (w) => w.cells.every(val);
  // on Easy a right answer settles in teal and can't be typed over
  const settled = (i) => V.settles(G.level) && P.words.some(w => w.cells.includes(i) && w.cells.every(right));
  const locked = (i) => G.given.includes(i) || settled(i);

  function goTo(i, dir = G.dir) {
    G.sel = i; G.dir = wordAt(i, dir) ? dir : dir === 'across' ? 'down' : 'across';
    paint();
  }
  function tapCell(i) {
    if (i === G.sel) { if (wordAt(i, 'across') && wordAt(i, 'down')) { sfx.tap(); turn(); } return; }
    sfx.tap(); goTo(i); sh.save();
  }
  function turn() { goTo(G.sel, G.dir === 'across' ? 'down' : 'across'); sh.save(); }
  function toWord(w) { goTo(w.cells.find(i => !val(i)) ?? w.cells[0], w.dir); sh.save(); }
  function hop(by) { const at = word().id; toWord(P.words[(at + by + P.words.length) % P.words.length]); }

  // ---------- typing ----------
  function put(i, l) { G.vals = G.vals.slice(0, i) + l + G.vals.slice(i + 1); G.wrong = G.wrong.filter(x => x !== i); }
  function type(l) {
    if (!sh.live()) return;
    const i = G.sel, w = word(), was = full(w);
    if (!locked(i)) {
      if (val(i) !== l) {
        const before = P.words.filter(x => x.cells.includes(i) && x.cells.every(right));
        sh.mark(); put(i, l);
        if (setting(V.marks) && !right(i)) { G.wrong.push(i); if (!V.gentle) G.slips++; sfx.nope(); replay(cells[i], 'cw-bump'); }
        else { sfx.pencil(); replay(cells[i], 'cw-pop'); }
        const made = V.settles(G.level) ? P.words.filter(x => x.cells.includes(i) && x.cells.every(right) && !before.includes(x)) : [];
        if (made.length) cheer(made, i); else if (!was && full(w)) sfx.place();
      } else sfx.pencil();
    } else sfx.tap();
    forward(w, i, was);
    sh.paint(); sh.save();
    settle();
  }
  function forward(w, i, was) {
    const at = w.cells.indexOf(i), rest = w.cells.slice(at + 1), skip = setting('crosswordSkip');
    // the gentle one waits at a crossed-out letter until it's put right
    const off = V.gentle && full(w) ? w.cells.find(c => G.wrong.includes(c)) : null;
    if (off != null) { G.sel = off; G.dir = w.dir; return paint(); }
    if (full(w) && (!was || V.gentle)) { // the word's just been filled: on to the next with a gap
      const open = [...P.words.slice(w.id + 1), ...P.words.slice(0, w.id)].find(x => !full(x));
      if (open) { G.dir = open.dir; G.sel = open.cells.find(c => !val(c)); }
      return paint();
    }
    const to = (skip && !full(w) ? rest.find(c => !val(c)) ?? w.cells.find(c => !val(c)) : null) ?? rest[0] ?? i;
    G.sel = to; G.dir = w.dir; paint();
  }
  function rubOut() {
    if (!sh.live()) return;
    const w = word(), at = w.cells.indexOf(G.sel);
    let i = G.sel;
    if (!val(i) || locked(i)) i = w.cells.slice(0, at).reverse().find(c => !locked(c));
    if (i == null) { sfx.nope(); return; }
    if (val(i)) { sh.mark(); put(i, '.'); sfx.undo(); } else sfx.tap();
    G.sel = i; G.dir = w.dir;
    sh.paint(); paint(); sh.save();
  }
  // a ripple along each word that's just come right
  function cheer(words, from) {
    words.forEach((w, k) => {
      const o = w.cells.indexOf(from);
      w.cells.forEach((c, j) => setTimeout(() => replay(cells[c], 'cw-wave'), Math.abs(j - o) * 45));
      setTimeout(() => sfx.score(2 + k * 2 + Math.min(w.cells.length, 6)), 60 + k * 130);
    });
    haptic(words.length > 1 ? 24 : 14);
  }
  // is that everything?
  function settle() {
    if (G.vals.includes('.')) return;
    const off = [...G.vals].filter((_, i) => !right(i)).length;
    if (off) { toast(`Every square is full, but ${off === 1 ? 'one letter isn’t' : off + ' letters aren’t'} right`); sfx.nope(); return; }
    const n = helps();
    if (!isScoped()) {
      const done = finished(G.level);
      done[G.number] = Math.min(done[G.number] ?? Infinity, G.time);
      store.set(V.id + '.done.' + G.level, done);
    }
    cells.forEach((c, i) => { if (c) setTimeout(() => replay(c, 'cw-wave'), (Math.floor(i / P.n) + i % P.n) * 40); });
    haptic([20, 40, 30]);
    sh.win({ title: 'Every word fits.', stamp: n ? 'Filled in' : 'All your own', fewest: n, countName: (V.gentle ? 'hint' : 'help') + (n === 1 ? '' : 's'), delay: 700,
      line: isScoped() ? '' : `${Object.keys(finished(G.level)).length} of ${COUNT} done on ${LEVELS[G.level].label}` });
    paint();
  }

  // ---------- help ----------
  function check() {
    if (!sh.live()) return;
    const typed = [...G.vals].map((v, i) => i).filter(i => cells[i] && val(i) && !locked(i));
    if (!typed.length) { sfx.nope(); toast('Type some letters first'); return; }
    const off = typed.filter(i => !right(i));
    sh.start(); G.checks++; G.wrong = off;
    if (off.length) { sfx.nope(); haptic([20, 40, 20]); off.forEach(i => replay(cells[i], 'cw-bump')); } else { sfx.score(5); haptic(14); }
    toast(off.length ? `${off.length} letter${off.length === 1 ? '' : 's'} crossed out` : 'All right so far');
    sh.paint(); paint(); sh.save();
  }
  // the second clue for the word you're on, or away with it again
  function more() {
    const id = word().id, shown = G.more.includes(id);
    sfx.flip(); G.more = shown ? G.more.filter(x => x !== id) : [...G.more, id];
    paint(); if (!shown) replay(clueText.lastChild, 'cw-more-in'); sh.save();
  }
  function hint() {
    const need = (i) => !right(i), w = word();
    const i = need(G.sel) ? G.sel : w.cells.find(need) ?? P.words.flatMap(x => x.cells).find(need);
    if (i == null) return false;
    sh.mark(); put(i, P.answer[i]); G.given.push(i);
    G.sel = i; paint(); replay(cells[i], 'cw-hint');
    if (V.settles(G.level)) cheer(P.words.filter(x => x.cells.includes(i) && x.cells.every(right)), i);
    // the shell counts it once this returns; a hint can be the last letter
    setTimeout(() => { if (!sh.closed() && sh.live()) settle(); }, 0);
  }

  // ---------- lists ----------
  function clueList(onPick) {
    const items = new Map();
    const part = (dir) => h('section', {}, h('h3', { class: 'mono' }, dir), h('ol', {}, ...P.words.filter(w => w.dir === dir).map(w => {
      const b = h('button', { class: 'cw-item', onclick: () => { sfx.tap(); onPick(w); } }, h('b', { class: 'mono' }, w.num), h('span', {}, `${w.clue} (${w.cells.length})`, w.more ? h('em', {}, w.more) : null));
      items.set(w.id, b); return h('li', {}, b);
    })));
    return { els: [part('across'), part('down')], items };
  }
  function paintList(items) {
    const at = word().id;
    for (const [id, b] of items) { b.classList.toggle('is-on', id === at); b.classList.toggle('is-full', full(P.words[id]) && !P.words[id].cells.some(c => G.wrong.includes(c))); b.classList.toggle('has-more', !!G.more?.includes(id)); }
  }
  function showClues() {
    let close;
    const l = clueList((w) => { close(); toWord(w); });
    paintList(l.items);
    close = modal({ owner: root, title: 'Clues', body: h('div', { class: 'cw-list' }, ...l.els), buttons: [{ label: 'Back', dismiss: true }] });
    l.items.get(word().id)?.scrollIntoView({ block: 'center' });
  }
  // every puzzle on every level, with the finished ones ticked off
  function showPuzzles() {
    let level = G.level, close;
    const board = h('div', { class: 'cw-numbers' }), tally = h('p', { class: 'mono cw-tally' });
    const seg = h('div', { class: 'seg' }, ...Object.entries(LEVELS).map(([k, v]) => h('button', { 'data-level': k, onclick: () => { sfx.tap(); level = k; draw(); } }, v.label)));
    function draw() {
      const done = finished(level), up = nextUp(level);
      seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.level === level)));
      tally.textContent = `${Object.keys(done).length} of ${COUNT} done`;
      board.replaceChildren(...Array.from({ length: COUNT }, (_, k) => {
        const n = k + 1, here = level === G.level && n === G.number && sh.live();
        return h('button', { class: `cw-num${done[n] != null ? ' is-done' : ''}${here ? ' is-here' : n === up ? ' is-next' : ''}`, 'aria-label': `Number ${n}${done[n] != null ? ', done in ' + fmtTime(done[n]) : ''}${here ? ', the one you’re on' : ''}`,
          onclick: () => { sfx.tap(); close(); if (!here) open(level, n); } }, h('b', {}, n), done[n] != null ? h('small', { class: 'mono' }, fmtTime(done[n])) : null);
      }));
      board.querySelector('.is-here, .is-next')?.scrollIntoView({ block: 'center' });
    }
    close = modal({ owner: root, title: V.title + 's', body: h('div', { class: 'cw-picker' }, seg, tally, board), buttons: [
      { label: 'Next new one', kind: 'btn--teal', onClick: () => open(level, nextUp(level, level === G.level ? G.number : 0)) }, { label: 'Back', dismiss: true }] });
    draw();
  }
  function open(level, n) {
    const go = () => { want = n; sh.newGame(level); };
    if (G.state !== 'playing') return go();
    modal({ owner: root, title: `Start number ${n}?`, body: 'The crossword you’re on will be thrown away.' + streakWarning(V.id, G.level), buttons: [
      { label: `Start number ${n}`, kind: 'btn--tomato', onClick: go }, { label: 'Keep going', dismiss: true }] });
  }

  // ---------- drawing ----------
  function build() {
    grid.style.setProperty('--n', P.n);
    cells = [...P.answer].map((a, i) => {
      if (a === '#') return null;
      const el = h('button', { class: 'cw-cell', 'data-i': i, tabindex: -1 }, P.starts.has(i) ? h('small', {}, P.starts.get(i)) : null, h('span', {}));
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); tapCell(i); });
      el.addEventListener('animationend', () => { el.classList.remove('cw-in', 'cw-pop', 'cw-bump', 'cw-wave', 'cw-hint'); el.style.animationDelay = ''; });
      return el;
    });
    grid.replaceChildren(...cells.map(c => c || h('i', { class: 'cw-black' })));
    lists = clueList(toWord); side.replaceChildren(...lists.els);
    fit(); paint();
  }
  function fit() {
    const wide = getComputedStyle(side).display !== 'none', W = main.clientWidth - (wide ? side.offsetWidth + 60 : 0) - 22, H = main.clientHeight - 20;
    grid.style.setProperty('--s', Math.max(16, Math.floor(Math.min(W / P.n, H / P.n, 58))) + 'px');
  }
  function paint() {
    const w = word(), on = new Set(w.cells), live = sh.live();
    cells.forEach((el, i) => {
      if (!el) return;
      const v = val(i), bad = G.wrong.includes(i);
      el.lastChild.textContent = v;
      el.classList.toggle('is-word', live && on.has(i) && i !== G.sel);
      el.classList.toggle('is-sel', live && i === G.sel);
      el.classList.toggle('is-wrong', bad);
      el.classList.toggle('is-given', G.given.includes(i));
      el.classList.toggle('is-right', !live || settled(i));
      const at = [wordAt(i, 'across'), wordAt(i, 'down')].filter(Boolean).map(x => `${x.num} ${x.dir}`).join(', ');
      el.setAttribute('aria-label', `${at}, ${v || 'empty'}${bad ? ', wrong' : ''}`);
    });
    clueText.replaceChildren(h('b', { class: 'mono' }, `${w.num} ${w.dir}`), h('span', {}, `${w.clue} (${w.cells.length})`), ...(G.more?.includes(w.id) ? [h('em', {}, w.more)] : []));
    if (lists) { paintList(lists.items); if (side.offsetParent) { const b = lists.items.get(w.id), t = b.offsetTop - side.offsetTop; if (t < side.scrollTop + 30 || t > side.scrollTop + side.clientHeight - 60) side.scrollTop = t - side.clientHeight / 2; } }
  }

  function onKey(e) {
    if (document.querySelector('.modal-wrap') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[a-z]$/i.test(e.key)) type(e.key.toUpperCase());
    else if (e.key === 'Backspace' || e.key === 'Delete') rubOut();
    else if (e.key === 'Tab' && document.activeElement?.closest('.cw-grid, body') && !document.activeElement.closest('.bar, .game-foot, .cw-clue, .cw-side')) hop(e.shiftKey ? -1 : 1);
    else if (e.key.startsWith('Arrow')) {
      const [dr, dc] = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key] || [0, 0], n = P.n, dir = dr ? 'down' : 'across';
      // the first press turns to face that way, as on paper
      if (G.dir !== dir && wordAt(G.sel, dir)) goTo(G.sel, dir);
      else for (let r = Math.floor(G.sel / n) + dr, c = G.sel % n + dc; r >= 0 && c >= 0 && r < n && c < n; r += dr, c += dc) if (cells[r * n + c]) { goTo(r * n + c, dir); break; }
      cells[G.sel].focus({ preventScroll: true });
    } else if (e.key === ' ' && document.activeElement?.closest('.cw-grid')) turn();
    else return;
    e.preventDefault();
  }
  document.addEventListener('keydown', onKey);
  const ro = new ResizeObserver(fit);
  ro.observe(main);
  build(); sh.paint();
  return () => { document.removeEventListener('keydown', onKey); ro.disconnect(); sh.dispose(); };
}
