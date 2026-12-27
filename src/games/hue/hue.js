// Hue and Cry: get rid of your cards by matching the ink or the number, and
// cry out when you're down to one. Rules and card sense live in rules.js.
import { h, modal } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { animalSVG, backHTML } from '../../core/cardbacks.js';
import { critterAgainst } from '../../core/critters.js';
import { noteFeat } from '../../core/achievements.js';
import { setting } from '../../core/settings.js';
import { placeCard } from '../solitaire/cards.js';
import { LEVELS, INKS, DECK, HUSH, TURN, TWO, ANY, THREE, ink, kind, wild, worth, rng, newRound, playable, play, draw, pass, cry, caught, spoils, choose, bestInk, animalPlay } from './rules.js';

const HINTS = { easy: null, medium: 8, hard: 4 };
const NAMES = { frog: 'Frog', bunny: 'Bunny', fox: 'Fox', cat: 'Cat', owl: 'Owl', raccoon: 'Raccoon' };
const COLOUR = ['Red', 'Yellow', 'Green', 'Purple'];
// each ink has its own shape as well: berry, sun, leaf, moon
const SHAPE = [
  '<circle cx="12" cy="14" r="8"/><path d="M12 6q1-4 5-4-1 4-5 4z"/>',
  '<path d="M12 1l2.6 4.9 5.2-1.7-1.7 5.2L23 12l-4.9 2.6 1.7 5.2-5.2-1.7L12 23l-2.6-4.9-5.2 1.7 1.7-5.2L1 12l4.9-2.6-1.7-5.2 5.2 1.7z"/>',
  '<path d="M21 3Q4 2 4 14q0 2 1 4l-3 4 2 1 3-4q2 1 4 1Q22 20 21 3z"/>',
  '<path d="M15 2a10.5 10.5 0 1 0 7 15A9 9 0 0 1 15 2z"/>',
];
const shape = (i, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${SHAPE[i]}</svg>`;
const line = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" class="hc-act"><path d="${d}"/></svg>`;
const ACT = {
  [HUSH]: line('M4 6h7l-7 9h7M14 11h6l-6 8h6'), // zzz: the next one sleeps
  [TURN]: line('M5 9a8 8 0 0 1 14-1M19 3v5h-5M19 15a8 8 0 0 1-14 1M5 21v-5h5'),
  [TWO]: '<b class="hc-plus" aria-hidden="true">+2</b>', [THREE]: '<b class="hc-plus" aria-hidden="true">+3</b>',
};
const quad = `<span class="hc-quad" aria-hidden="true">${[0, 1, 2, 3].map(i => `<i class="hc-ink${i}">${shape(i)}</i>`).join('')}</span>`;
const nameOf = (c) => {
  const k = kind(c), what = { [HUSH]: 'nap', [TURN]: 'turn round', [TWO]: 'plus two', [ANY]: 'any colour', [THREE]: 'any colour, plus three' }[k] ?? k;
  return wild(c) ? what[0].toUpperCase() + what.slice(1) : `${COLOUR[ink(c)]} ${what}`;
};
function cardHTML(c) {
  const k = kind(c), n = k < 10 ? String(k) : '';
  const corner = n ? `<span class="hc-n">${n}</span>` : `<span class="hc-mark">${k === ANY ? quad : k === THREE ? '<b class="hc-plus" aria-hidden="true">+3</b>' : ACT[k]}</span>`;
  return `<div class="card-inner"><div class="face front hc-front hc-ink${wild(c) ? 'x' : ink(c)}">${corner}${wild(c) ? '' : shape(ink(c), 'hc-pip')}
    <span class="hc-mid" aria-hidden="true">${wild(c) ? quad : n ? shape(ink(c), 'hc-ghost') + `<b>${n}</b>` : ACT[k]}</span></div>${backHTML()}</div>`;
}
const order = (a) => a.slice().sort((x, y) => ink(x) - ink(y) || kind(x) - kind(y) || x - y);

const mini = (...cs) => `<div class="intro-row hc-minis">${cs.map(c => `<div class="card up">${cardHTML(c)}</div>`).join('')}</div>`;
const INTRO = [
  { art: mini(5, 2, 34), text: 'Put down a card with the same colour or the same number. If you can’t, draw one.' },
  { art: mini(2 << 5 | HUSH, 1 << 5 | TURN, 3 << 5 | TWO), text: 'Send the next player to sleep, turn the table round, or hand over two cards.' },
  { art: '<div class="intro-row"><span class="hc-minicry">Cry!</span></div>', text: 'Down to one card? Cry out before you’re caught, or take two more.' },
];

const usable = (g) => g.R && Array.isArray(g.R.hands) && Array.isArray(g.scores) && g.R.hands.length === LEVELS[g.level]?.foes.length + 1;
function fresh(level) {
  const seed = Math.floor(Math.random() * 2 ** 31), n = LEVELS[level].foes.length + 1;
  return { level, seed, R: newRound(seed, 0, n), scores: Array(n).fill(0), sheet: [], time: 0, state: 'ready', hintsUsed: 0 };
}
const PACE = () => setting('hueQuick') ? .55 : 1;

export function mount(root, { exit }) {
  let G = loadGame('hue', usable, fresh);
  let timer = null, cryTimer = null, L = {}, sheet = null, choosing = null, justGot = [];
  const foes = () => LEVELS[G.level].foes, who = (p) => (p ? NAMES[foes()[p - 1]] : 'You');

  const board = h('div', { class: 'sol-board hc-board' });
  const seat = (p) => h(p ? 'button' : 'div', { class: `hc-seat hc-seat--${p ? 'foe' : 'you'}`, ...(p ? { onclick: () => catchOut(p) } : {}) },
    h('span', { class: 'hc-face' }), h('span', { class: 'hc-tag' }, h('strong', {}), h('span', { class: 'mono' })), p ? h('span', { class: 'hc-count mono' }) : null, h('span', { class: 'hc-say', hidden: true }));
  let seats = [];
  const table = h('div', { class: 'hc-table', 'aria-hidden': 'true' });
  const now = h('div', { class: 'hc-now', role: 'status' });
  const msg = h('span', { class: 'hc-msg', role: 'status' });
  const keepBtn = h('button', { class: 'btn hc-btn', onclick: () => keep() }, 'Keep it');
  const cryBtn = h('button', { class: 'btn btn--tomato hc-cry', onclick: () => cryOut() }, h('i', {}), h('span', {}, 'Cry!'));
  const row = h('div', { class: 'hc-row' }, msg, keepBtn, cryBtn);
  const inks = h('div', { class: 'hc-choose panel', role: 'group', 'aria-label': 'Pick a colour', hidden: true }, h('strong', {}, 'Which colour next?'),
    h('div', {}, ...INKS.map((_, i) => h('button', { class: `hc-pick hc-ink${i}`, 'aria-label': COLOUR[i], html: shape(i), onclick: () => { const c = choosing; choosing = null; if (c != null) put(c, i); } }))));
  board.append(table, now, row, inks);
  const cards = new Map(DECK.map(c => {
    const el = h('button', { class: 'card hc-card', 'data-id': c, 'aria-label': nameOf(c), tabindex: '-1', html: cardHTML(c) });
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); tap(c); });
    el.addEventListener('animationend', () => el.classList.remove('shake', 'hint', 'pop'));
    board.append(el); return [c, el];
  }));
  board.addEventListener('pointerdown', (e) => { if (choosing != null && !e.target.closest('.hc-choose')) { choosing = null; sfx.undo(); render(); } });

  const sh = gameShell(root, {
    id: 'hue', title: 'Hue and Cry', noun: 'game', levels: LEVELS, exit, field: board,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: hint, intro: INTRO,
    extra: [{ id: 'catch', icon: 'flag', label: 'Catch', onClick: () => catchOut() }, { id: 'scores', icon: 'chart', label: 'Scores', onClick: () => showScores() }],
    stats: () => [['time', fmtTime(G.time)], ['round', G.R.n + 1], ['first to', LEVELS[G.level].target]],
    onNew: () => { stopAll(); sheet?.(); sheet = null; seat_(); deal(); },
  });
  function stopAll() { clearTimeout(timer); clearTimeout(cryTimer); cryTimer = null; choosing = null; justGot = []; }

  function seat_() { // as many places as this level has players
    seats.forEach(s => s.remove());
    seats = G.scores.map((_, p) => seat(p));
    seats.forEach((el, p) => {
      el.querySelector('.hc-face').innerHTML = p ? animalSVG(foes()[p - 1]) : critterAgainst(...foes());
      el.querySelector('strong').textContent = who(p);
      if (p) board.append(el); else row.prepend(el);
    });
    L.W = 0;
  }

  // ---------- layout ----------
  function measure() {
    const W = board.clientWidth, H = board.clientHeight, wide = W > 640;
    // a tall phone has room for bigger cards, five to a row
    const per = wide ? 14 : H > 460 ? 5 : 7, w = Math.floor(Math.min(per === 5 ? (W - 20) / 4.8 : (W - 20) / 6.1, H * (wide ? .19 : .165), 92)), ch = Math.round(w * 1.42);
    const rowStep = Math.round(ch * .56), handY = H - ch - rowStep - 8, rowY = handY - 48;
    const face = Math.round(Math.min(54, W * .14, H * .105)), foeH = face + 34;
    L = { W, H, w, ch, wide, per, rowStep, handY, face, midY: Math.round((foeH + rowY - ch) / 2) };
    board.style.setProperty('--cw', w + 'px'); board.style.setProperty('--ch', ch + 'px'); board.style.setProperty('--face', face + 'px');
    L.stock = [W / 2 - w - 18, L.midY]; L.pile = [W / 2 + 6, L.midY];
    const n = foes().length, span = Math.min(W, 620) / n;
    L.seat = foes().map((_, i) => W / 2 + (i - (n - 1) / 2) * span);
    seats.slice(1).forEach((el, i) => { el.style.transform = `translate(${Math.round(L.seat[i] - face / 2)}px, 7px)`; });
    row.style.top = rowY + 'px'; row.style.left = row.style.right = Math.max(10, W / 2 - 300) + 'px';
    table.style.cssText = `width:${w * 2 + 50}px;height:${ch + 22}px;transform:translate(${W / 2 - w - 31}px, ${L.midY - 11}px)`;
    now.style.transform = `translate(${W / 2 + w + 34}px, ${L.midY + ch / 2 - 17}px)`;
    // the colour choice fits between the animals' names and your own
    const gap = rowY - foeH - 7;
    inks.classList.toggle('is-tight', gap < 118); inks.style.top = foeH + 5 + gap / 2 + 'px';
  }
  function layout() {
    const R = G.R, { w, ch } = L, placed = new Set(), over = R.winner >= 0;
    const at = (c, x, y, z, up, cls = '') => {
      const el = cards.get(c); placed.add(c);
      el.classList.toggle('up', up);
      for (const k of ['locked', 'is-held', 'is-new', 'is-picked', 'is-stock']) el.classList.toggle(k, cls.includes(k));
      placeCard(el, x, y, z);
    };
    const hand = order(R.hands[0]), n = hand.length, ok = sh.live() && !crying() ? playable(R, 0) : [], mine = R.turn === 0 && !over && !crying();
    const per = L.per, lines = n > (L.wide ? 28 : 18) ? 3 : n > per ? 2 : 1, size = Math.ceil(n / lines), step = lines === 3 ? L.rowStep * .62 : L.rowStep;
    for (let i = 0; i < lines; i++) {
      const r = hand.slice(i * size, (i + 1) * size), sx = Math.min(w * .98, (L.W - 20 - w) / Math.max(1, r.length - 1)), x0 = L.W / 2 - (sx * (r.length - 1) + w) / 2;
      const y = lines === 1 ? L.handY + L.rowStep * (L.wide ? .5 : .7) : L.handY + i * step + (lines === 3 ? -L.rowStep * .24 : 0);
      r.forEach((c, k) => at(c, x0 + k * sx, y - (choosing === c || R.drew === c ? w * .2 : 0), 40 + i * 30 + k, true,
        `${mine && !ok.includes(c) ? 'locked ' : ''}${justGot.includes(c) ? 'is-new ' : ''}${choosing === c ? 'is-picked' : ''}`));
    }
    for (let p = 1; p < R.hands.length; p++) R.hands[p].forEach((c, k) => at(c, L.seat[p - 1] - w / 2, 7 + L.face / 2 - ch / 2, 1, false, 'is-held'));
    // the pile lies a little untidily, the same way every time
    R.pile.forEach((c, k) => { const t = R.pile.length - 1 - k, show = t < 4; at(c, L.pile[0] + (show && t ? (c * 7 % 9) - 4 : 0), L.pile[1] + (show && t ? (c * 5 % 7) - 3 : 0), show ? 10 - t : 0, true, show ? '' : 'is-held'); });
    R.stock.forEach((c, k) => { const t = R.stock.length - 1 - k; at(c, L.stock[0], L.stock[1] + Math.min(t, 3) * 2, t < 4 ? 5 - t : 0, false, t ? '' : 'is-stock'); });
    const top = cards.get(R.stock.at(-1)); if (top) top.setAttribute('aria-label', 'Draw a card');
    R.hands[0].concat(R.pile).forEach(c => cards.get(c).setAttribute('aria-label', nameOf(c)));
  }
  const crying = () => cryTimer != null || (G.R.quiet === 0 && G.R.winner < 0);
  function paintTable() {
    const R = G.R, live = sh.live(), over = R.winner >= 0, mine = live && !over && R.turn === 0 && !crying();
    seats.forEach((el, p) => {
      el.querySelector('.hc-tag span').textContent = G.scores[p];
      el.classList.toggle('is-turn', live && !over && R.turn === p && !crying());
      const n = R.hands[p].length;
      if (p) { const b = el.querySelector('.hc-count'); b.textContent = n; b.classList.toggle('is-low', n === 1); el.setAttribute('aria-label', `${who(p)}: ${n} card${n === 1 ? '' : 's'}, ${G.scores[p]} points. Tap to catch`); }
    });
    now.className = `hc-now hc-ink${R.now}`; now.innerHTML = shape(R.now); now.setAttribute('aria-label', `${COLOUR[R.now]} to match`);
    table.classList.toggle('is-back', R.dir < 0);
    const ok = mine ? playable(R) : [];
    board.classList.toggle('is-draw', mine && !ok.length);
    inks.hidden = choosing == null;
    keepBtn.hidden = !(mine && R.drew != null) || choosing != null;
    cryBtn.hidden = !crying() || !live;
    msg.textContent = over || !live || crying() ? '' : !mine ? `${who(R.turn)} is thinking` : R.drew != null ? 'It fits! Play it?' : ok.length ? 'Your go' : 'Nothing fits: draw one';
  }
  function render() { layout(); paintTable(); sh.paint(); }

  // ---------- the flow of a round ----------
  function deal() {
    board.classList.add('no-anim'); measure();
    cards.forEach(el => { el.classList.remove('up'); el.style.transform = `translate(${L.stock[0]}px, ${L.stock[1]}px)`; el.dataset.t = ''; });
    void board.offsetWidth; board.classList.remove('no-anim');
    const mine = order(G.R.hands[0]);
    mine.forEach((c, i) => { cards.get(c).style.transitionDelay = i * 55 + 'ms'; });
    sfx.shuffle(); render(); sh.save();
    setTimeout(() => mine.forEach(c => { cards.get(c).style.transitionDelay = ''; }), 900);
    step(1100);
  }
  const cast = (k = 0) => rng(G.seed + G.R.n * 1013 + G.R.goes * 17 + G.R.turn * 5 + k);
  function step(wait = 900) {
    clearTimeout(timer);
    const R = G.R, g = G;
    if (!sh.live() || R.winner >= 0 || crying() || R.turn === 0) return;
    timer = setTimeout(() => {
      if (g !== G || sh.closed() || !sh.live() || document.querySelector('.modal-wrap')) return g === G && !sh.closed() ? step(400) : undefined;
      const p = R.turn, m = animalPlay(R, G.level, cast());
      sh.start();
      if (!m) {
        if (R.drew != null) pass(R); else { draw(R); sfx.deal(); if (R.turn !== p) say(p, 'Hmph'); }
        render(); sh.save(); return step(R.turn === p ? 650 : 800);
      }
      down(p, m.c, m.want);
      if (R.quiet === p) { // down to one: does it remember to say so?
        if (cast(3)() < LEVELS[G.level].quiet) { /* silent: that's the tell */ } else { cry(R, p); say(p, 'Cry!', 1500); sfx.horn?.(); }
        sh.save();
      }
    }, wait * PACE());
  }
  // a card goes down, and whatever it does to the table happens
  function down(p, c, want) {
    const R = G.R, did = play(R, c, want);
    justGot = [];
    sfx.place(); haptic(p ? 0 : 10);
    if (did.turned) { sfx.redo(); replay(table, 'is-spun'); }
    if (did.given) {
      sfx.deal(); sfx.deal(2); replay(seats[did.given.p], 'is-hit');
      if (did.given.p === 0) { justGot = did.given.cards; haptic([24, 50, 24]); note(`${who(p)} gave you ${did.given.cards.length}`); } else say(did.given.p, 'Oof');
    } else if (did.hushed >= 0) { if (did.hushed) say(did.hushed, 'Zzz'); else note(kind(c) === TURN ? 'Round it goes again' : `${who(p)} sent you to sleep`); sfx.undo(); }
    if (wild(c)) { sfx.unwrap?.(); if (p) note(`${COLOUR[want]} now`); }
    render(); sh.save();
    cards.get(c).classList.add('pop');
    if (R.winner >= 0) { timer = setTimeout(() => !sh.closed() && endRound(), 1100); return; }
    if (p === 0 && R.quiet === 0) return startCry();
    step(did.given || did.hushed >= 0 ? 1200 : 900);
  }
  function note(text) { msg.textContent = text; clearTimeout(note.t); note.on = text; note.t = setTimeout(() => { note.on = ''; if (!sh.closed()) paintTable(); }, 1500); setTimeout(() => { if (note.on && !sh.closed()) msg.textContent = note.on; }, 0); }
  function say(p, text, ms = 1300) {
    const b = seats[p].querySelector('.hc-say');
    b.textContent = text; b.hidden = false; replay(b, 'on');
    clearTimeout(b.t); b.t = setTimeout(() => { b.hidden = true; }, ms);
  }

  // you're down to one card: cry out before the time runs out
  function startCry() {
    if (setting('hueAuto')) return cryOut();
    const ms = LEVELS[G.level].window;
    cryBtn.style.setProperty('--ms', ms + 'ms'); clearTimeout(cryTimer);
    cryTimer = setTimeout(() => {
      cryTimer = null;
      if (sh.closed() || G.R.quiet !== 0) return;
      const got = caught(G.R); justGot = got.cards;
      say(1, 'You kept quiet!', 1900); sfx.nope(); sfx.deal(1); sfx.deal(3); haptic([40, 60, 40]);
      render(); sh.save(); step(1300);
    }, ms);
    render(); replay(cryBtn, 'is-on');
  }
  function cryOut() {
    if (G.R.quiet !== 0) return;
    clearTimeout(cryTimer); cryTimer = null; cry(G.R, 0);
    sfx.score(5); sfx.clack(); haptic([16, 30, 30]); say(0, 'Cry!');
    render(); sh.save(); step(700);
  }
  // somebody has one card and never said so
  function catchOut(p = null) {
    const R = G.R;
    if (!sh.live() || R.winner >= 0) return;
    if (R.quiet > 0 && (p == null || p === R.quiet)) {
      const got = caught(R);
      say(got.p, 'Caught!', 1700); replay(seats[got.p], 'is-hit');
      sfx.score(6); sfx.deal(2); haptic([20, 40, 20]); noteFeat('hue.caught', 1, 'add');
      render(); sh.save(); return;
    }
    sfx.nope(); const one = R.hands.findIndex((x, q) => q && x.length === 1);
    note(one > 0 ? `${who(one)} did cry out` : 'Nobody is down to one card');
  }

  // ---------- you ----------
  function tap(c) {
    const R = G.R;
    if (!sh.live() || R.winner >= 0) return;
    if (choosing != null) { const was = choosing; choosing = null; if (was === c) { sfx.undo(); return render(); } }
    if (R.turn !== 0 || crying()) { if (R.hands[0].includes(c)) sfx.nope(); return render(); }
    if (R.stock.includes(c)) return take();
    if (!R.hands[0].includes(c)) return;
    if (!playable(R).includes(c)) {
      sfx.nope(); replay(cards.get(c), 'shake'); render();
      note(R.drew != null ? 'Only the card you drew' : `Match ${COLOUR[R.now].toLowerCase()} or the ${kind(R.pile.at(-1)) < 10 ? kind(R.pile.at(-1)) : 'picture'}`);
      return;
    }
    if (wild(c) && R.hands[0].length > 1) { choosing = c; sfx.pick(); return render(); }
    put(c, 0);
  }
  function put(c, want) { sh.start(); down(0, c, want); }
  function take() {
    const R = G.R;
    if (R.drew != null) return keep();
    sh.start();
    const c = draw(R); justGot = c == null ? [] : [c];
    sfx.flip(); render(); sh.save();
    if (R.turn !== 0) { note('It doesn’t fit'); step(1100); }
  }
  function keep() { if (G.R.turn !== 0 || G.R.drew == null) return; pass(G.R); sfx.tap(); render(); sh.save(); step(600); }
  function hint() {
    const R = G.R;
    if (R.turn !== 0 || crying() || R.winner >= 0) return false;
    const c = choose(R);
    if (c == null) { replay(cards.get(R.stock.at(-1)), 'hint'); note('Draw a card'); return; }
    replay(cards.get(c), 'hint'); note(wild(c) ? `This one, and ask for ${COLOUR[bestInk(R.hands[0].filter(x => x !== c))].toLowerCase()}` : 'This one leaves you most to follow with');
  }

  // ---------- the end of a round ----------
  function endRound() {
    if (sh.closed() || !sh.live()) return;
    const R = G.R;
    if (!R.counted) {
      R.counted = true;
      const n = spoils(R); G.scores[R.winner] += n;
      G.sheet.push(G.scores.map((_, p) => (p === R.winner ? n : 0)));
      if (R.winner === 0) { sfx.score(7); haptic(30); noteFeat('hue.haul', n); } else sfx.park();
    }
    paintTable(); sh.save(); showScores(true);
  }
  function showScores(end = false) {
    const R = G.R, tr = (cells, cls = '') => h('tr', { class: cls }, cells.map((c, i) => h(i ? 'td' : 'th', {}, String(c))));
    const done = Math.max(...G.scores) >= LEVELS[G.level].target, n = G.sheet.at(-1)?.[R.winner];
    const left = end ? R.hands.map((x, p) => [p, x.length, x.reduce((a, c) => a + worth(c), 0)]).filter(([, k]) => k).map(([p, k, v]) => `${who(p)} held ${k} (${v})`).join(' · ') : '';
    sheet = modal({ owner: root, stamp: end ? `+${n}` : null, title: !end ? 'Scores' : R.winner ? `${who(R.winner)} went out.` : 'You went out!',
      body: h('div', {}, left ? h('p', {}, left) : null, h('table', { class: 'ht-sheet mono' }, h('thead', {}, tr(['', ...G.scores.map((_, p) => who(p))])),
        h('tbody', {}, ...G.sheet.map((r, i) => tr([i + 1, ...r.map(x => x || '–')])).slice(-5), tr(['all', ...G.scores], 'is-total'))), h('p', {}, `First to ${LEVELS[G.level].target} wins.`)),
      buttons: [!end ? { label: 'Back', dismiss: true } : done ? { label: 'Finish', kind: 'btn--teal', onClick: finish } : { label: 'Next round', kind: 'btn--teal', onClick: next }] });
  }
  function next() { if (!sh.live()) return; stopAll(); G.R = newRound(G.seed, G.R.n + 1, G.scores.length); deal(); }
  function finish() {
    if (!sh.live()) return;
    const best = Math.max(...G.scores), line = G.scores.map((s, p) => `${who(p)} ${s}`).join(' · '), n = G.sheet.length;
    if (G.scores[0] === best) sh.win({ title: 'Loud and clear.', stamp: 'Winner', fewest: n, countName: n === 1 ? 'round' : 'rounds', line, delay: 200 });
    else sh.lose({ title: `${who(G.scores.indexOf(best))} wins.`, body: h('div', {}, h('p', {}, line), h('p', {}, 'Get rid of high cards early, and save the any-colour ones to finish with.')), delay: 200 });
    paintTable();
  }

  const ro = new ResizeObserver(() => { if (!L.W || (L.W === board.clientWidth && L.H === board.clientHeight)) return; board.classList.add('no-anim'); measure(); render(); requestAnimationFrame(() => board.classList.remove('no-anim')); });
  ro.observe(board);
  seat_(); paintTable();
  requestAnimationFrame(() => {
    if (sh.closed()) return;
    if (G.state === 'ready' && !G.R.goes) return deal();
    board.classList.add('no-anim'); measure(); render(); requestAnimationFrame(() => board.classList.remove('no-anim'));
    if (G.R.winner >= 0) { if (G.R.counted) showScores(true); else endRound(); } else if (G.R.quiet === 0) startCry(); else step();
  });
  return () => { stopAll(); clearTimeout(note.t); ro.disconnect(); sh.dispose(); };
}
