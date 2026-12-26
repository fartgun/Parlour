// First Proof: find the hidden word. Each guess comes back marked up like a
// printer's proof. Words and rules live in rules.js.
import { h } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, isScoped, fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { letterPad } from '../../core/keys.js';
import { noteFeat } from '../../core/achievements.js';
import { LEVELS, NONE, NEAR, HERE, COUNT, answer, about, isWord, mark, known, breaks, hintPlace } from './rules.js';

const HINTS = { easy: 3, medium: 2, hard: 1 };
const NAME = ['none', 'near', 'here'], SAID = { none: 'not in the word', near: 'in the word, somewhere else', here: 'in the right place' };
const CLUE_AFTER = 5; // on Easy the clue is given once this many tries are gone
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const TITLES = ['Straight off the press!', 'Straight off the press!', 'Sharp eyes!', 'Clean proof!', 'Clean proof!', 'Passed for print!'];

// three letters are as many as the guide's little pictures hold
const mini = (w, m) => `<div class="intro-row pf-mini">${[...w].map((l, i) => `<b data-mark="${NAME[m[i]]}"><i>${l}</i></b>`).join('')}</div>`;
const INTRO = [
  { art: mini('PIN', [2, 0, 0]), text: 'Type any word. A green letter is in the right place.' },
  { art: mini('OAK', [0, 1, 0]), text: 'A ringed yellow letter is in the word, but somewhere else.' },
  { art: mini('MUD', [0, 0, 0]), text: 'A crossed-out letter isn’t in the word at all.' },
];

const usable = (g) => Array.isArray(g.guesses) && Array.isArray(g.given) && LEVELS[g.level] && g.n < COUNT[LEVELS[g.level].size];
function fresh(level) {
  const size = LEVELS[level].size, all = COUNT[size], key = 'proof.seen.' + size;
  let n = Math.floor(Math.random() * all);
  if (!isScoped()) { // a word doesn't come back until most of the others have been
    const seen = store.get(key) || [];
    for (let k = 0; k < all && seen.includes(n); k++) n = (n + 1) % all;
    store.set(key, [...seen, n].slice(-Math.floor(all * .8)));
  }
  return { level, n, guesses: [], typed: '', given: [], time: 0, state: 'ready', hintsUsed: 0 };
}

export function mount(root, { exit }) {
  let G = loadGame('proof', usable, fresh);
  let busy = false, timers = [], rows = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const size = () => LEVELS[G.level].size, tries = () => LEVELS[G.level].tries, word = () => answer(size(), G.n), WORD = () => word().toUpperCase();

  const note = h('p', { class: 'pf-note', 'aria-live': 'polite' });
  const grid = h('div', { class: 'pf-grid' });
  const sheet = h('div', { class: 'pf-sheet' }, grid);
  const field = h('div', { class: 'pf-field' }, note, h('div', { class: 'pf-main' }, sheet));

  const sh = gameShell(root, {
    id: 'proof', title: 'First Proof', noun: 'word', levels: LEVELS, exit, field,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: hint, busy: () => busy, intro: INTRO,
    stats: () => [['time', fmtTime(G.time)], ['try', `${Math.min(G.guesses.length + 1, tries())}/${tries()}`], ['letters', size()]],
    onNew: () => { timers.forEach(clearTimeout); timers = []; busy = false; build(); draw(); say(''); },
    onPaint: () => { root.classList.toggle('kb-live', G.state !== 'ready'); },
  });
  const pad = letterPad({ press: type, enter, back: rubOut });
  root.querySelector('.game-foot').append(pad.el);

  // ---------- drawing ----------
  function build() {
    grid.style.setProperty('--n', size());
    rows = Array.from({ length: tries() }, () => h('div', { class: 'pf-row', role: 'group' }, Array.from({ length: size() }, () => h('b', { class: 'pf-tile' }, h('i', {})))));
    grid.replaceChildren(...rows);
    fit();
  }
  function fit() {
    const main = sheet.parentNode, gap = 5, n = size(), t = tries();
    const s = Math.floor(Math.min((main.clientWidth - 44 - gap * (n - 1)) / n, (main.clientHeight - 34 - gap * (t - 1)) / t, 60));
    grid.style.setProperty('--s', Math.max(18, s) + 'px');
    // with eight rows on a small phone the letters can still go wide
    grid.style.setProperty('--w', Math.min(s < 34 ? 1.35 * s : s, (main.clientWidth - 44 - gap * (n - 1)) / n) + 'px');
    grid.classList.toggle('is-wide', s < 34);
  }
  function paintRow(r) {
    const g = G.guesses[r], m = g && mark(g, word()), now = r === G.guesses.length && sh.live();
    [...rows[r].children].forEach((t, i) => {
      const ghost = now && !G.typed[i] && G.given.includes(i);
      t.firstChild.textContent = g ? g[i] : now ? G.typed[i] || (ghost ? word()[i] : '') : '';
      t.dataset.mark = m ? NAME[m[i]] : '';
      t.classList.toggle('is-ghost', ghost);
      t.classList.toggle('is-typed', now && !!G.typed[i]);
    });
    rows[r].classList.toggle('is-now', now);
    if (g) rows[r].setAttribute('aria-label', [...g].map((l, i) => `${l} ${SAID[NAME[m[i]]]}`).join(', '));
    else rows[r].removeAttribute('aria-label');
  }
  function paintKeys() {
    const k = known(G.guesses, word());
    G.given.forEach(i => { k[word()[i]] = HERE; });
    pad.paint(Object.fromEntries(Object.entries(k).map(([l, m]) => [l.toUpperCase(), NAME[m]])), SAID);
  }
  function draw() { rows.forEach((_, r) => paintRow(r)); paintKeys(); }
  const clue = () => (G.level === 'easy' && G.guesses.length >= CLUE_AFTER && sh.live() ? 'Clue: ' + about(size(), G.n) : '');
  function say(text) {
    const left = tries() - G.guesses.length;
    note.textContent = text || clue() || (!sh.live() ? '' : !G.guesses.length ? `Type a word of ${size()} letters.` : left === 1 ? 'Last try.' : `${left} tries left.`);
    if (text) replay(note, 'is-new');
  }
  const wrong = (text) => { sfx.nope(); haptic([8, 30, 8]); replay(rows[G.guesses.length], 'is-bad'); say(text); };

  // ---------- typing ----------
  function type(l) {
    if (!sh.live() || busy) return;
    if (G.typed.length >= size()) return;
    G.typed += l.toLowerCase(); sfx.pencil(); haptic(4);
    paintRow(G.guesses.length); replay(rows[G.guesses.length].children[G.typed.length - 1], 'is-in');
    if (note.classList.contains('is-new')) { note.classList.remove('is-new'); say(''); }
    sh.save();
  }
  function rubOut() {
    if (!sh.live() || busy || !G.typed) return;
    G.typed = G.typed.slice(0, -1); sfx.tap(); paintRow(G.guesses.length); sh.save();
  }
  function enter() {
    if (!sh.live() || busy) return;
    const w = G.typed;
    if (w.length < size()) return wrong(`That’s ${w.length || 'no'} letter${w.length === 1 ? '' : 's'}. It needs ${size()}.`);
    if (G.guesses.includes(w)) return wrong('You’ve tried that one.');
    if (!isWord(w)) return wrong(`${w.toUpperCase()} isn’t in the word list.`);
    const b = LEVELS[G.level].strict && breaks(w, G.guesses, word());
    if (b) return wrong(b.place != null ? `On Hard, ${b.letter.toUpperCase()} has to stay in place ${b.place + 1}.` : `On Hard, the word has to use ${b.letter.toUpperCase()}.`);
    sh.mark();
    G.guesses.push(w); G.typed = '';
    const r = G.guesses.length - 1, right = w === word(), out = !right && G.guesses.length >= tries();
    pull(r, right, () => {
      paintKeys(); say('');
      if (right) finish(); else if (out) miss(); else paintRow(r + 1);
    });
    if (!right && !out) sh.save();
    sh.paint();
  }
  // the marks land one letter after another
  function pull(r, right, done) {
    paintRow(r); note.classList.remove('is-new');
    const step = calm.matches ? 0 : 170, m = mark(G.guesses[r], word());
    if (!step) { sfx.place(); done(); return; }
    busy = true;
    [...rows[r].children].forEach((t, i) => {
      t.dataset.mark = '';
      later(() => { t.dataset.mark = NAME[m[i]]; replay(t, 'is-out'); if (m[i] === HERE) sfx.clack(); else if (m[i] === NEAR) sfx.place(); else sfx.pencil(); haptic(m[i] === NONE ? 4 : 10); }, 90 + i * step);
    });
    later(() => { busy = false; done(); }, 90 + size() * step + 160);
  }
  function finish() {
    const n = G.guesses.length;
    rows[n - 1].classList.add('is-won'); say(`${WORD()}. That’s it!`);
    if (n <= 3) noteFeat('proof.three', 1, 'add');
    if (G.level === 'hard' && !G.hintsUsed) noteFeat('proof.clean', 1);
    sh.win({ title: TITLES[n - 1] || 'Got there!', stamp: 'Proofed', fewest: n, countName: n === 1 ? 'try' : 'tries', line: `${WORD()}: ${about(size(), G.n)}.`.replace(/([.?!…])\.$/, '$1') });
  }
  function miss() {
    sh.lose({ title: `It was ${WORD()}.`, body: `${about(size(), G.n)}.`.replace(/([.?!…])\.$/, '$1'), stamp: 'Misprint' });
    say(`The word was ${WORD()}.`);
  }

  function hint() {
    const i = hintPlace(G.guesses, G.given, word(), Math.random());
    if (i < 0) { say('You’ve found where every letter goes.'); return false; }
    sh.start(); G.given.push(i);
    paintRow(G.guesses.length); paintKeys(); replay(rows[G.guesses.length].children[i], 'is-hint');
    say(`Letter ${i + 1} is ${WORD()[i]}.`);
  }

  const ro = new ResizeObserver(fit);
  ro.observe(field);
  build(); draw(); say(''); sh.paint();
  return () => { timers.forEach(clearTimeout); ro.disconnect(); pad.dispose(); root.classList.remove('kb-live'); sh.dispose(); };
}
