// Balloons: guess the words a letter at a time, and keep a hedgehog out of the
// pond. Rules live in rules.js.
import { h } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { letterPad } from '../../core/keys.js';
import { animalSVG } from '../../core/cardbacks.js';
import { noteFeat } from '../../core/achievements.js';
import { LEVELS, LEGS, newFlight, leg, found, tryLetter, onward, hintLetter } from './rules.js';

const HINTS = { easy: 3, medium: 2, hard: 1 };
const INKS = ['tomato', 'mustard', 'lilac', 'teal'];
const SAID = { here: 'found', none: 'not there' };
// where each balloon hangs, and the knot they all hang from
const SPOTS = [[100, 14], [82, 20], [118, 20], [91, 33], [109, 33], [66, 31], [134, 31], [76, 44], [124, 44]], KNOT = 66;

const balloon = (i) => {
  const [x, y] = SPOTS[i];
  return `<g class="bl-b" data-i="${i}"><path class="bl-string" d="M${x} ${y + 12}Q${(x + 100) / 2 + (x < 100 ? -2 : 2)} ${y + 30} 100 ${KNOT}"/>
    <g class="bl-skin" style="transform-origin:${x}px ${y}px"><path d="M${x - 2.5} ${y + 14.5}h5l-2.5-4z" fill="var(--${INKS[i % 4]})"/><ellipse cx="${x}" cy="${y}" rx="10" ry="12" fill="var(--${INKS[i % 4]})"/><path class="bl-shine" d="M${x - 4.5} ${y - 3}q.5-4 4-5"/></g>
    <path class="bl-burst" style="transform-origin:${x}px ${y}px" d="M${x} ${y - 14}l3 8 8-4-3 8 8 2-8 3 3 8-8-4-3 8-3-8-8 4 3-8-8-3 8-2-3-8 8 4z"/></g>`;
};
const wave = (y, cls) => `<path class="bl-water ${cls}" d="M-240 ${y}${'q10-5 20 0t20 0'.repeat(17)}V260H-240z"/>`;
const cloud = (x, y, s) => `<path class="bl-cloud" transform="translate(${x} ${y}) scale(${s})" d="M4 14a6 6 0 0 1 1-12 9 9 0 0 1 16-1 7 7 0 0 1 11 5 4.5 4.5 0 0 1-1 8z"/>`;
const SCENE = `<svg class="bl-svg" viewBox="0 0 200 130" aria-hidden="true">
  ${cloud(4, 20, 1)}${cloud(158, 52, .9)}
  ${wave(112, 'bl-far')}
  <g class="bl-rig"><g class="bl-sway"><g class="bl-bunch"></g><svg class="bl-hog" x="83" y="${KNOT - 5}" width="34" height="34">${animalSVG('hedgehog')}</svg></g></g>
  <g class="bl-frog"><ellipse cx="33" cy="121" rx="19" ry="5"/><svg x="20" y="96" width="26" height="26">${animalSVG('frog')}</svg></g>
  <g class="bl-splash"><path d="M84 112q-5-12-13-13M91 108q-2-13-7-19M109 108q2-13 7-19M116 112q5-12 13-13"/></g>
  ${wave(119, 'bl-near')}</svg>`;

const miniWord = (s) => `<div class="intro-row bl-mini">${[...s].map(c => `<b>${c === '_' ? '' : c}</b>`).join('')}</div>`;
const INTRO = [
  { art: miniWord('_EA_'), text: 'Guess a letter. If it’s there, it’s filled in everywhere it appears.' },
  { art: `<svg viewBox="60 0 80 105" class="bl-svg bl-mini-hog">${[0, 1, 2].map(balloon).join('')}<svg x="83" y="${KNOT - 5}" width="34" height="34">${animalSVG('hedgehog')}</svg></svg>`, text: 'If it isn’t, a balloon pops. Keep the hedgehog out of the pond.' },
  { art: '<div class="intro-row bl-legs"><i class="is-done"></i><i class="is-on"></i><i></i></div>', text: 'Two words and then a saying. Each one you finish ties balloons back on.' },
];

const usable = (g) => g.F && Array.isArray(g.F.legs) && g.F.legs.length === LEGS && g.F.up > 0 && LEVELS[g.level];
const fresh = (level) => ({ level, F: newFlight(Math.floor(Math.random() * 2 ** 31), level), time: 0, state: 'ready', hintsUsed: 0 });

export function mount(root, { exit }) {
  let G = loadGame('balloons', usable, fresh);
  let busy = false, timers = [], view = null; // view: a finished word, while it's being admired
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));

  const scene = h('div', { class: 'bl-scene', html: SCENE });
  const legs = h('div', { class: 'bl-legs' }, Array.from({ length: LEGS }, () => h('i', {})));
  const topic = h('strong', {});
  const words = h('div', { class: 'bl-words', role: 'group' });
  const field = h('div', { class: 'bl-field' }, scene, h('div', { class: 'bl-about', 'aria-live': 'polite' }, topic, legs), words);
  const bunch = scene.querySelector('.bl-bunch'), rig = scene.querySelector('.bl-rig');

  const sh = gameShell(root, {
    id: 'balloons', title: 'Balloons', noun: 'flight', levels: LEVELS, exit, field,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, busy: () => busy, intro: INTRO,
    onHint: () => { const l = hintLetter(G.F); if (!l) return false; guess(l); },
    stats: () => [['time', fmtTime(G.time)], ['round', `${G.F.at + 1}/${LEGS}`], ['balloons', G.F.up]],
    onNew: () => { timers.forEach(clearTimeout); timers = []; busy = false; view = null; scene.className = 'bl-scene'; draw(); },
    onPaint: () => { root.classList.toggle('kb-live', G.state !== 'ready'); },
  });
  const pad = letterPad({ press: guess });
  root.querySelector('.game-foot').append(pad.el);

  // ---------- drawing ----------
  const shown = () => view || { text: leg(G.F).text, about: leg(G.F).about, tried: G.F.tried, at: G.F.at };
  function draw() { build(); paintLetters(); paintBunch(); }
  function build() {
    const v = shown(), lost = G.state === 'lost';
    topic.textContent = v.about;
    [...legs.children].forEach((el, i) => { el.className = i < v.at || (view && i === v.at) || G.state === 'won' ? 'is-done' : i === v.at ? 'is-on' : ''; });
    legs.setAttribute('aria-label', `Round ${v.at + 1} of ${LEGS}`);
    words.replaceChildren(...v.text.split(' ').map(w => h('span', { class: 'bl-word' }, [...w].map(l => {
      const on = v.tried.includes(l);
      return h('b', { class: on ? 'is-found' : lost ? 'is-missed' : '', 'data-l': l }, h('i', {}, on || lost ? l : ''));
    }))));
    words.setAttribute('aria-label', v.text.split(' ').map(w => [...w].map(l => v.tried.includes(l) || lost ? l : 'blank').join(' ')).join(', '));
    fit();
  }
  // the biggest letters that fit the words on the lines there's room for
  function fit() {
    const W = field.clientWidth - 20, room = Math.max(64, field.clientHeight * .42), list = shown().text.split(' ').map(w => w.length);
    let s = 46;
    for (; s > 20; s--) {
      let lines = 1, x = 0;
      for (const n of list) { const w = n * s; if (x && x + s * .6 + w > W) { lines++; x = 0; } x += (x ? s * .6 : 0) + w; if (w > W) lines = 99; }
      if (lines * s * 1.32 <= room) break;
    }
    words.style.setProperty('--s', s + 'px');
  }
  function paintLetters() {
    const t = shown();
    pad.paint(Object.fromEntries([...t.tried].map(l => [l, t.text.includes(l) ? 'here' : 'none'])), SAID);
  }
  // the fewer balloons, the nearer the water
  function sink() {
    const up = G.F.up, top = LEVELS[G.level].max;
    rig.style.transform = `translateY(${up ? Math.round((1 - (up - 1) / (top - 1)) * 15) - 1 : 32}px)`;
    scene.classList.toggle('is-low', up === 1 && sh.live());
  }
  function paintBunch() {
    bunch.innerHTML = SPOTS.slice(0, G.F.up).map((_, i) => balloon(i)).reverse().join('');
    scene.classList.toggle('is-wet', !G.F.up);
    sink();
  }

  // ---------- playing ----------
  function guess(l) {
    if (!sh.live() || busy) return;
    const F = G.F;
    if (F.tried.includes(l)) { sfx.tap(); return; }
    sh.mark();
    const was = { ...leg(F), at: F.at }, n = tryLetter(F, l);
    if (n) {
      sfx.place(); haptic(10);
      const done = found(F);
      if (done) land({ ...was, tried: F.tried });
      else build();
      words.querySelectorAll(`[data-l="${l}"]`).forEach(el => replay(el, 'is-new'));
    } else {
      const b = bunch.querySelector(`[data-i="${F.up}"]`);
      sfx.cork(); haptic([14, 30, 10]);
      if (b) { b.classList.add('is-pop'); later(() => b.remove(), 320); }
      replay(scene, 'is-jolt'); sink();
      if (!F.up) { fall(); return; }
    }
    paintLetters(); sh.paint(); sh.save();
  }
  // a word finished: admire it, tie some balloons on, and off to the next.
  // The game itself has already moved on, so leaving now loses nothing.
  function land(v) {
    const F = G.F;
    if (F.at === LEGS - 1) {
      build(); words.classList.add('is-cheer'); later(() => words.classList.remove('is-cheer'), 900);
      if (!F.popped) noteFeat('balloons.none', 1);
      if (F.up === 1) noteFeat('balloons.last', 1);
      sh.win({ title: F.popped ? 'Home and dry!' : 'Not one popped!', stamp: 'Landed', fewest: F.popped, countName: 'popped' });
      build();
      return;
    }
    const before = F.up;
    view = v; busy = true; onward(F, G.level);
    build(); words.classList.add('is-cheer'); later(() => { sfx.peak(); haptic([10, 40, 20]); }, 200);
    for (let i = before; i < F.up; i++) later(() => {
      bunch.insertAdjacentHTML('afterbegin', balloon(i)); bunch.firstElementChild.classList.add('is-tied'); sfx.puff(); sink();
    }, 650 + (i - before) * 260);
    later(() => { view = null; busy = false; words.classList.remove('is-cheer'); draw(); replay(words, 'is-in'); sfx.flip(); sh.paint(); }, 1750);
  }
  function fall() {
    const F = G.F, all = leg(F).text;
    scene.classList.add('is-wet'); later(() => sfx.gulp(), 380);
    sh.lose({ title: 'Splash!', stamp: 'Soggy', delay: 1300, body: `It was “${all[0] + all.slice(1).toLowerCase()}”.` });
    build(); paintLetters();
  }

  const ro = new ResizeObserver(fit);
  ro.observe(field);
  draw(); sh.paint();
  return () => { timers.forEach(clearTimeout); ro.disconnect(); pad.dispose(); root.classList.remove('kb-live'); sh.dispose(); };
}
