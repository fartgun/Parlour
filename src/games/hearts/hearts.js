// Hearts, against a fox, an owl and a bear. Duck the hearts and the queen of
// spades, or take every one of them. Rules and card sense live in rules.js.
import { h, modal, confetti } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { animalSVG } from '../../core/cardbacks.js';
import { critterAgainst } from '../../core/critters.js';
import { noteFeat } from '../../core/achievements.js';
import { setting } from '../../core/settings.js';
import { cardHTML, placeCard, RANKS } from '../solitaire/cards.js';
import { LEVELS, QUEEN, HEART, suit, high, sum, rng, newDeal, begin, passCards, legal, play, collect, tally, choosePass, animalPass, animalPlay, ponder, winner, settled, stopEarly, points, SPADE } from './rules.js';

const HINTS = { easy: null, medium: 8, hard: 4 };
const SEATS = [{ name: 'You' }, { name: 'Fox', art: 'fox' }, { name: 'Owl', art: 'owl' }, { name: 'Bear', art: 'bear' }];
const TO = { 1: 'to Fox', 2: 'to Owl', 3: 'to Bear' };
// what an animal says when it picks up a trick with points in it
const OUCH = ['Oof', 'Hmph', 'Oh no', 'Drat', 'Eek'], QUEENED = ['Not her!', 'The queen!', 'Why me?'];
// hands are fanned clubs, diamonds, spades, hearts, so the colours alternate
const ORDER = [2, 3, 1, 0];
const sorted = (a) => a.slice().sort((x, y) => ORDER[suit(x)] - ORDER[suit(y)] || high(x) - high(y));

const usable = (g) => g.D && Array.isArray(g.scores);
function fresh(level) {
  const seed = Math.floor(Math.random() * 2 ** 31);
  const D = newDeal(seed, 0);
  return { level, seed, D, scores: [0, 0, 0, 0], sheet: [], picks: [], time: 0, state: 'ready', hintsUsed: 0 };
}

const mini = (...cs) => `<div class="intro-row ht-minis">${cs.map(([c, cls]) => `<div class="card up ${cls || ''}">${cardHTML(c)}</div>`).join('')}</div>`;
const INTRO = [
  { art: mini([29], [37, 'is-top'], [32]), text: 'Play the suit that was led if you can. The highest card of it takes them all.' },
  { art: mini([16], [QUEEN]), text: 'You don’t want points. A heart is 1 and the queen of spades is 13.' },
  { art: '<div class="intro-row">' + ['fox', 'owl', 'bear'].map(a => animalSVG(a)).join('') + '</div>', text: 'Can’t follow suit? Throw your worst card at whoever is winning. Lowest score wins.' },
];
const PACE = () => setting('heartsQuick') ? .5 : 1;

export function mount(root, { exit }) {
  let G = loadGame('hearts', usable, fresh);
  let timer = null, L = {}, justGot = [], sheetOpen = null;

  const board = h('div', { class: 'sol-board ht-board' });
  const spot = h('div', { class: 'ht-spot' });
  const seats = SEATS.map((s, p) => h('div', { class: `ht-seat ht-seat--${p}` },
    h('div', { class: 'ht-face', html: p ? animalSVG(s.art) : critterAgainst('fox', 'owl', 'bear') }),
    h('div', { class: 'ht-tag' }, h('strong', {}, s.name), h('span', { class: 'mono' })),
    h('span', { class: 'ht-took mono', hidden: true }), h('span', { class: 'ht-say', hidden: true })));
  const msg = h('div', { class: 'ht-msg' }, h('span', {}), h('button', { class: 'btn btn--mustard', onclick: () => pass() }));
  // a line of text above your cards, where a toast would cover them
  const slip = h('div', { class: 'ht-note', role: 'status' });
  function note(text, ms = 2200) {
    // beside your name, however much is written there
    if (!L.wide) slip.style.maxWidth = L.W - 28 - seats[0].offsetWidth + 'px'; else slip.style.maxWidth = '';
    slip.textContent = text; replay(slip, 'on');
    clearTimeout(note.t); note.t = setTimeout(() => slip.classList.remove('on'), ms);
  }
  board.append(spot, ...seats, msg, slip);
  const cards = Array.from({ length: 52 }, (_, id) => {
    const el = h('div', { class: 'card', 'data-id': id, html: cardHTML(id) });
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); tap(id); });
    el.addEventListener('animationend', () => el.classList.remove('shake', 'hint', 'pop'));
    board.append(el); return el;
  });
  // tapping the table while a finished trick lies there sweeps it up at once
  board.addEventListener('pointerdown', () => { if (G.D.trick.length === 4) step(0); });

  const sh = gameShell(root, {
    id: 'hearts', title: 'Hearts', noun: 'game', levels: LEVELS, exit, field: board,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: hint, intro: INTRO,
    extra: [
      { id: 'last', icon: 'copy', label: 'Last', onClick: showLast },
      { id: 'scores', icon: 'chart', label: 'Scores', onClick: () => showScores() },
    ],
    stats: () => [['time', fmtTime(G.time)], ['hand', G.D.n + 1], ['ends at', LEVELS[G.level].target]],
    onNew: () => { clearTimeout(timer); sheetOpen?.(); sheetOpen = null; justGot = []; slip.classList.remove('on'); deal(); },
    onPaint: () => { sh?.play && (sh.play.btns.last.disabled = !G.D.last); },
  });

  // ---------- layout ----------
  function measure() {
    const W = board.clientWidth, H = board.clientHeight;
    const wide = W > 640;
    // two rows of cards on a phone, one on a wider screen
    const per = wide ? 13 : 7;
    const w = Math.floor(Math.min(wide ? (W - 40) / 8 : (W - 20) / (1 + (per - 1) * .84), H * (wide ? .2 : .16), 92));
    const ch = Math.round(w * 1.42);
    const rows = wide ? 1 : 2, rowStep = Math.round(ch * .6);
    const handH = ch + (rows - 1) * rowStep;
    const handY = H - handH - 8;
    const face = Math.round(Math.min(58, W * .15, H * .11));
    // the trick sits midway between the owl and the hand
    const topY = face + 26, midY = (topY + handY - 34) / 2;
    L = { W, H, w, ch, per, rowStep, handY, face, cx: W / 2, midY, wide };
    board.style.setProperty('--cw', w + 'px'); board.style.setProperty('--ch', ch + 'px'); board.style.setProperty('--face', face + 'px');
    const lift = Math.max(14, Math.round(w * .3) + 8); // clear of a card picked to pass
    const side = Math.max(12, wide ? W / 2 - 330 : 17);
    const at = [[wide ? side + 4 : 10, handY - face * .62 - lift], [side, midY - face * .8], [W / 2 - face / 2, 8], [W - side - face, midY - face * .8]];
    seats.forEach((el, p) => { el.style.transform = `translate(${Math.round(at[p][0])}px, ${Math.round(at[p][1])}px)`; });
    L.home = [[W / 2 - w / 2, H], [side + face / 2 - w / 2, midY - ch / 2], [W / 2 - w / 2, 8 + face / 2 - ch / 2], [W - side - face / 2 - w / 2, midY - ch / 2]];
    const dx = Math.min(w * .62, (W - 2 * (side + face) - w * 1.1) / 2 - 2), dy = Math.min(ch * .36, (handY - 40 - topY - ch) / 2);
    const cx = W / 2 - w / 2, cy = midY - ch / 2;
    L.spots = [[cx, cy + dy], [cx - dx, cy], [cx, cy - dy], [cx + dx, cy]];
    spot.style.cssText = `width:${w * 1.5 + dx * 2}px;height:${ch * 1.15 + dy * 2}px;transform:translate(${W / 2 - (w * 1.5 + dx * 2) / 2}px, ${midY - (ch * 1.15 + dy * 2) / 2}px)`;
    msg.style.top = midY + 'px';
    slip.style.bottom = H - handY + (wide ? lift : 10) + 'px';
  }
  function layout() {
    const D = G.D, { w } = L;
    const hand = sorted(D.hands[0]), n = hand.length;
    // two rows break between suits when that keeps them near enough even
    let cut = Math.floor(n / 2);
    for (let i = n - 8; i <= 8; i++) if (i > 0 && i < n && suit(hand[i]) !== suit(hand[i - 1]) && (suit(hand[cut]) === suit(hand[cut - 1]) || Math.abs(i - n / 2) < Math.abs(cut - n / 2))) cut = i;
    const rows = !L.wide && n > L.per ? [hand.slice(0, cut), hand.slice(cut)] : [hand];
    const mine = D.phase === 'play' && D.turn === 0 && D.trick.length < 4;
    const ok = mine ? legal(D) : null;
    const placed = new Set();
    rows.forEach((row, r) => {
      const stepX = Math.min(w * .9, row.length > 1 ? (L.W - 20 - w) / (row.length - 1) : 0);
      const x0 = L.W / 2 - (stepX * (row.length - 1) + w) / 2;
      const y = rows.length === 1 && !L.wide ? L.handY + L.rowStep : L.handY + r * L.rowStep;
      row.forEach((c, i) => {
        const picked = D.phase === 'pass' && G.picks.includes(c);
        const el = cards[c]; placed.add(c);
        el.classList.add('up'); el.classList.remove('is-held');
        el.classList.toggle('locked', !!ok && !ok.includes(c));
        el.classList.toggle('is-picked', picked);
        el.classList.toggle('is-new', justGot.includes(c));
        placeCard(el, x0 + i * stepX, y - (picked ? w * .3 : 0), 20 + r * 20 + i);
      });
    });
    // ring whichever card is taking the trick so far
    const top = D.trick.length > 1 ? D.trick.find(t => t.p === winner(D.trick)).c : -1;
    cards.forEach((el, c) => el.classList.toggle('is-top', c === top));
    D.trick.forEach(({ p, c }, i) => {
      const el = cards[c]; placed.add(c);
      el.classList.add('up'); el.classList.remove('is-held', 'locked', 'is-picked', 'is-new');
      placeCard(el, ...L.spots[p], 5 + i);
    });
    cards.forEach((el, c) => {
      if (placed.has(c)) return;
      // held by an animal, or already swept up: tucked behind a seat
      let p = D.hands.findIndex(x => x.includes(c));
      if (p < 0) p = el.dataset.gone != null ? +el.dataset.gone : 2;
      el.classList.remove('up', 'locked', 'is-picked', 'is-new'); el.classList.add('is-held');
      placeCard(el, ...L.home[p], 1);
    });
  }
  function paintSeats() {
    const D = G.D, lead = Math.min(...G.scores);
    seats.forEach((el, p) => {
      el.querySelector('.ht-tag span').textContent = G.scores[p];
      const got = sum(D.took[p]), t = el.querySelector('.ht-took');
      t.hidden = !got; t.textContent = '+' + got; t.classList.toggle('has-queen', D.took[p].includes(QUEEN));
      el.classList.toggle('is-turn', D.turn === p && D.trick.length < 4);
      el.classList.toggle('is-ahead', G.scores.some(x => x !== lead) && G.scores[p] === lead);
    });
    const span = msg.firstChild, btn = msg.lastChild;
    const passing = D.phase === 'pass';
    msg.classList.toggle('on', passing || (D.turn === 0 && !D.trick.length && sh.live()));
    btn.hidden = !passing; btn.disabled = G.picks.length !== 3;
    btn.textContent = passing ? `Pass ${TO[D.dir]}` : '';
    span.textContent = passing ? `Pick 3 cards to pass ${TO[D.dir]}` : 'Your lead';
  }
  function draw() { measure(); layout(); paintSeats(); sh.paint(); }

  // ---------- the flow of a deal ----------
  function deal() {
    const D = G.D;
    if (D.phase === 'play' && D.turn < 0 && !D.trick.length) begin(D);
    board.classList.add('no-anim'); measure();
    cards.forEach(el => { el.classList.remove('up'); delete el.dataset.gone; el.style.transform = `translate(${L.cx - L.w / 2}px, ${L.midY - L.ch / 2}px)`; el.dataset.t = ''; });
    void board.offsetWidth; board.classList.remove('no-anim');
    const hand = sorted(D.hands[0]);
    hand.forEach((c, i) => { cards[c].style.transitionDelay = i * 32 + 'ms'; });
    sfx.shuffle();
    draw(); sh.save();
    setTimeout(() => hand.forEach(c => { cards[c].style.transitionDelay = ''; }), 800);
    if (D.phase === 'play') { if (!D.dir) note('No passing this hand'); step(900); }
  }
  // Do whatever comes next: an animal's turn, sweeping up a trick, or nothing
  // when it's your turn.
  function step(wait) {
    clearTimeout(timer);
    const D = G.D, mine = G;
    if (!sh.live() || D.phase !== 'play') return;
    if (D.trick.length === 4) timer = setTimeout(() => mine === G && sweep(), (wait ?? 850) * PACE());
    else if (D.turn > 0) timer = setTimeout(() => {
      if (mine !== G || sh.closed()) return;
      // each animal's choice comes from the deal itself, so a daily plays the same for everyone
      put(animalPlay(D, G.level, rng(G.seed + D.n * 101 + D.played.length * 13 + D.trick.length)));
    }, (wait ?? 430) * PACE());
    // the last card of a hand plays itself
    else if (D.hands[0].length === 1) timer = setTimeout(() => mine === G && !sh.closed() && put(D.hands[0][0]), 520 * PACE());
  }
  function put(c) {
    const D = G.D, p = D.turn, wasBroken = D.broken;
    sh.start();
    play(D, c);
    justGot = [];
    if (c === QUEEN) { sfx.place(); sfx.peak(); haptic(30); } else sfx.place();
    if (!wasBroken && D.broken && suit(c) === HEART) note('Hearts are open');
    layout(); paintSeats(); sh.paint(); sh.save();
    if (p === 0 || D.trick.length === 4) cards[c].classList.add('pop');
    step();
  }
  function sweep() {
    const D = G.D, cs = D.trick.map(t => t.c), pts = sum(cs);
    const w = collect(D);
    cs.forEach(c => { cards[c].dataset.gone = w; });
    sfx.deal(); sfx.deal(2);
    if (pts) {
      replay(seats[w], 'is-hit');
      if (w) say(w, cs.includes(QUEEN) ? QUEENED : OUCH);
      if (w === 0) { sfx.park(); haptic(pts >= 13 ? [30, 50, 40] : 16); }
      else if (pts >= 13) { sfx.score(6); haptic(24); }
    }
    layout(); paintSeats(); sh.paint(); sh.save();
    if (settled(D)) {
      D.hands.forEach((x, p) => x.forEach(c => { cards[c].dataset.gone = p; }));
      stopEarly(D); note('All the points are taken');
      layout(); paintSeats(); sh.save();
      timer = setTimeout(endDeal, 1300); return;
    }
    if (D.phase === 'done') { timer = setTimeout(endDeal, 700); return; }
    step(D.turn ? 560 : 0);
  }
  function say(p, list) {
    const b = seats[p].querySelector('.ht-say');
    b.textContent = list[Math.floor((G.D.played.length / 4 + p) % list.length)];
    b.hidden = false; replay(b, 'on');
    clearTimeout(b.t); b.t = setTimeout(() => { b.hidden = true; }, 1500);
  }

  function endDeal() {
    if (sh.closed() || !sh.live()) return;
    const D = G.D, { moon, add } = tally(D);
    if (!D.counted) {
      D.counted = true;
      G.scores = G.scores.map((s, p) => s + add[p]); G.sheet.push(add);
      if (moon === 0) { noteFeat('hearts.moon', 1, 'add'); confetti(); haptic([20, 40, 30, 40, 40]); sfx.win(); }
      if (add[0] === 0 && moon < 0) noteFeat('hearts.clean', 1, 'add');
    }
    paintSeats(); sh.save();
    const over = Math.max(...G.scores) >= LEVELS[G.level].target;
    if (!over) return showScores(true, moon);
    const best = Math.min(...G.scores), won = G.scores[0] === best;
    const line = SEATS.map((s, p) => `${s.name} ${G.scores[p]}`).join(' · ');
    if (won) sh.win({ title: 'You kept clear.', stamp: 'Winner', fewest: G.scores[0], countName: 'points', line, delay: 500 });
    else sh.lose({ title: `${SEATS[G.scores.indexOf(best)].name} wins.`, body: h('div', {}, h('p', {}, line), h('p', {}, 'Lowest score takes the game.')), delay: 500 });
  }
  function nextDeal() {
    if (!sh.live()) return;
    G.D = newDeal(G.seed, G.D.n + 1); G.picks = []; justGot = [];
    deal();
  }

  // the score sheet: one row a hand, totals underneath
  function showScores(end = false, moon = -1) {
    const row = (cells, cls = '') => h('tr', { class: cls }, cells.map((c, i) => h(i ? 'td' : 'th', {}, String(c))));
    const rows = G.sheet.map((r, i) => row([i + 1, ...r])).slice(-6);
    const table = h('table', { class: 'ht-sheet mono' },
      h('thead', {}, row(['', ...SEATS.map(s => s.name)])),
      h('tbody', {}, ...rows, row(['all', ...G.scores], 'is-total')));
    const title = !end ? 'Scores' : moon === 0 ? 'You shot the moon!' : moon > 0 ? `${SEATS[moon].name} shot the moon.` : `Hand ${G.D.n + 1} done.`;
    sheetOpen = modal({ owner: root, stamp: end ? (moon === 0 ? 'All 26' : G.sheet.at(-1)[0] === 0 ? 'Clean' : `+${G.sheet.at(-1)[0]}`) : null, title,
      body: h('div', {}, table, h('p', {}, `First to ${LEVELS[G.level].target} ends it. Lowest score wins.`)),
      buttons: [end ? { label: 'Next hand', kind: 'btn--teal', onClick: nextDeal } : { label: 'Back', dismiss: true }] });
  }
  function showLast() {
    const t = G.D.last; if (!t) return;
    sfx.flip();
    modal({ owner: root, title: 'Last trick', body: h('div', { class: 'ht-last' }, t.map(({ p, c }) =>
      h('div', {}, h('div', { class: 'ht-mini' }, h('div', { class: 'card up', html: cardHTML(c) })), h('span', { class: 'mono' }, SEATS[p].name)))),
      buttons: [{ label: 'Back', dismiss: true }] });
  }

  // ---------- you ----------
  function tap(c) {
    const D = G.D;
    if (D.trick.length === 4) return step(0);
    if (!sh.live() || !D.hands[0].includes(c)) return;
    if (D.phase === 'pass') {
      if (G.picks.includes(c)) { G.picks = G.picks.filter(x => x !== c); sfx.undo(); }
      else if (G.picks.length === 3) { sfx.nope(); replay(cards[c], 'shake'); return; }
      else { G.picks.push(c); sfx.pick(); }
      layout(); paintSeats(); sh.save();
      return;
    }
    if (D.turn !== 0) return;
    if (!legal(D).includes(c)) {
      sfx.nope(); replay(cards[c], 'shake');
      const first = !D.played.length && D.trick.length < 4;
      note(!D.trick.length ? (first ? 'The two of clubs leads' : 'Hearts aren’t open yet')
        : legal(D).some(x => suit(x) === suit(D.trick[0].c)) ? `Follow suit: ${['spades', 'hearts', 'diamonds', 'clubs'][suit(D.trick[0].c)]}` : 'No points on the first trick');
      return;
    }
    put(c);
  }
  function pass() {
    const D = G.D;
    if (D.phase !== 'pass' || G.picks.length !== 3) return;
    sh.start();
    const before = D.hands[0];
    passCards(D, [G.picks, ...[1, 2, 3].map(p => animalPass(D.hands[p], G.level, rng(G.seed + D.n * 101 + p)))]);
    justGot = D.hands[0].filter(c => !before.includes(c)); G.picks = [];
    sfx.flip(); sfx.deal(1); sfx.deal(3); haptic(12);
    draw(); sh.save();
    step(1300);
  }
  function hint() {
    const D = G.D;
    if (D.phase === 'pass') {
      G.picks = choosePass(D.hands[0]); layout(); paintSeats(); note('Pass high spades, short suits', 2800); return;
    }
    if (D.turn !== 0) return false;
    const c = ponder(D, 0, rng(G.seed + D.played.length), 60);
    replay(cards[c], 'hint'); note(reasonFor(D, c), 2800);
  }
  // a few words on why a card is worth playing
  function reasonFor(D, c) {
    const queenOut = !D.played.includes(QUEEN) && !D.hands[0].includes(QUEEN);
    if (legal(D).length === 1) return 'Only this one is allowed';
    if (!D.trick.length) return suit(c) === SPADE && queenOut && high(c) < 12 ? 'Try to draw out the queen' : high(c) < 8 ? 'Lead low and let them win' : 'Lead this while it’s safe';
    const led = suit(D.trick[0].c), top = Math.max(...D.trick.filter(t => suit(t.c) === led).map(t => high(t.c)));
    if (suit(c) !== led) return c === QUEEN ? 'Give the queen away' : suit(c) === HEART ? 'Hand someone a heart' : 'Throw a dangerous card away';
    if (high(c) < top) return 'Duck under the ' + RANKS[(top - 1) % 13 + 1];
    return D.trick.some(t => points(t.c)) ? 'This costs you the least' : 'Safe to use up a high card';
  }
  function onKey(e) { if (e.key === 'Enter' && G.D.phase === 'pass' && !document.querySelector('.modal-wrap')) pass(); }
  document.addEventListener('keydown', onKey);

  // ---------- go ----------
  const ro = new ResizeObserver(() => { if (!L.W || (L.W === board.clientWidth && L.H === board.clientHeight)) return; board.classList.add('no-anim'); draw(); requestAnimationFrame(() => board.classList.remove('no-anim')); });
  ro.observe(board);
  requestAnimationFrame(() => {
    if (sh.closed()) return;
    if (G.state === 'ready' && !G.D.played.length && !G.D.trick.length) return deal();
    board.classList.add('no-anim'); draw(); requestAnimationFrame(() => board.classList.remove('no-anim'));
    if (G.D.phase === 'done') { if (G.D.counted) showScores(true); else endDeal(); } else step(700);
  });
  return () => { clearTimeout(timer); clearTimeout(note.t); document.removeEventListener('keydown', onKey); ro.disconnect(); sh.dispose(); };
}
