// Spades, with a bear for a partner against a fox and an owl. Say how many
// tricks you'll take, then take them. Rules and card sense live in rules.js.
import { h, modal, confetti } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { animalSVG } from '../../core/cardbacks.js';
import { critterAgainst } from '../../core/critters.js';
import { noteFeat } from '../../core/achievements.js';
import { setting } from '../../core/settings.js';
import { cardHTML, placeCard, RANKS } from '../solitaire/cards.js';
import { LEVELS, SPADE, NIL, BAGS, BAG_COST, suit, high, rng, newDeal, bid, legal, play, collect, winning, tally, addUp, victor, chooseBid, animalBid, animalPlay, ponder } from './rules.js';

const HINTS = { easy: null, medium: 8, hard: 4 };
const SEATS = [{ name: 'You' }, { name: 'Fox', art: 'fox' }, { name: 'Bear', art: 'bear' }, { name: 'Owl', art: 'owl' }];
const SUIT = ['spades', 'hearts', 'diamonds', 'clubs'];
// hands are fanned diamonds, clubs, hearts, spades: the colours alternate and
// trumps come last. By suit: spades, hearts, diamonds, clubs
const ORDER = [3, 2, 0, 1];
const sorted = (a) => a.slice().sort((x, y) => ORDER[suit(x)] - ORDER[suit(y)] || high(x) - high(y));
const says = (n) => (n ? String(n) : 'nil');

const usable = (g) => g.D && Array.isArray(g.scores) && Array.isArray(g.bags);
function fresh(level) {
  const seed = Math.floor(Math.random() * 2 ** 31);
  return { level, seed, D: newDeal(seed, 0), scores: [0, 0], bags: [0, 0], sheet: [], want: null, time: 0, state: 'ready', hintsUsed: 0 };
}

const mini = (...cs) => `<div class="intro-row ht-minis">${cs.map(([c, cls]) => `<div class="card up ${cls || ''}">${cardHTML(c)}</div>`).join('')}</div>`;
const INTRO = [
  { art: '<div class="intro-row"><span class="sp-mini">4</span><b>+</b><span class="sp-mini">3</span></div>', text: 'Say how many tricks you’ll win. Yours and Bear’s are added up: take that many between you.' },
  { art: mini([38], [36], [3, 'is-top']), text: 'Follow the suit that was led. If you can’t, a spade beats everything.' },
  { art: '<div class="intro-row"><span class="sp-mini sp-mini--bag">+1</span></div>', text: `Made it? 10 points a trick. Extra tricks are bags, and every ${BAGS} bags cost ${BAG_COST}.` },
];
const PACE = () => setting('spadesQuick') ? .5 : 1;

export function mount(root, { exit }) {
  let G = loadGame('spades', usable, fresh);
  let timer = null, L = {}, sheetOpen = null;

  const board = h('div', { class: 'sol-board ht-board sp-board' });
  const spot = h('div', { class: 'ht-spot' });
  const seats = SEATS.map((s, p) => h('div', { class: `ht-seat ht-seat--${p}` },
    h('div', { class: 'ht-face', html: p ? animalSVG(s.art) : critterAgainst('fox', 'owl', 'bear') }),
    h('div', { class: 'ht-tag' }, h('strong', {}, s.name), h('span', { class: 'mono' })),
    h('span', { class: 'ht-say', hidden: true })));
  const msg = h('div', { class: 'ht-msg' }, h('span', {}));
  // the bid: a stepper in the middle of the table
  const amount = h('output', { class: 'sp-amount', 'aria-live': 'polite' });
  const step1 = (by, label, sign) => h('button', { class: 'btn btn--icon sp-step', 'aria-label': label, onclick: () => nudge(by) }, sign);
  const less = step1(-1, 'One fewer', '−'), more = step1(1, 'One more', '+');
  const bidBtn = h('button', { class: 'btn btn--mustard', onclick: () => putBid() }, 'Bid');
  const bidNote = h('p', { class: 'sp-bidnote' });
  const bidBox = h('div', { class: 'sp-bid panel', role: 'group', 'aria-label': 'Your bid' }, h('strong', {}, 'How many tricks?'), h('div', { class: 'sp-steps' }, less, amount, more), bidNote, bidBtn);
  const slip = h('div', { class: 'ht-note', role: 'status' });
  function note(text, ms = 2200) {
    if (!L.wide) slip.style.maxWidth = L.W - 28 - seats[0].offsetWidth + 'px'; else slip.style.maxWidth = '';
    slip.textContent = text; replay(slip, 'on');
    clearTimeout(note.t); note.t = setTimeout(() => slip.classList.remove('on'), ms);
  }
  board.append(spot, ...seats, msg, bidBox, slip);
  const cards = Array.from({ length: 52 }, (_, id) => {
    const el = h('div', { class: 'card', 'data-id': id, html: cardHTML(id) });
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); tap(id); });
    el.addEventListener('animationend', () => el.classList.remove('shake', 'hint', 'pop'));
    board.append(el); return el;
  });
  board.addEventListener('pointerdown', () => { if (G.D.trick.length === 4) step(0); });

  const sh = gameShell(root, {
    id: 'spades', title: 'Spades', noun: 'game', levels: LEVELS, exit, field: board,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: hint, intro: INTRO,
    extra: [
      { id: 'last', icon: 'copy', label: 'Last', onClick: showLast },
      { id: 'scores', icon: 'chart', label: 'Scores', onClick: () => showScores() },
    ],
    stats: () => [['time', fmtTime(G.time)], ['you', G.scores[0]], ['them', G.scores[1]]],
    onNew: () => { clearTimeout(timer); sheetOpen?.(); sheetOpen = null; slip.classList.remove('on'); deal(); },
    onPaint: () => { sh?.play && (sh.play.btns.last.disabled = !G.D.last); },
  });

  // ---------- layout ----------
  function measure() {
    const W = board.clientWidth, H = board.clientHeight, wide = W > 640, per = wide ? 13 : 7;
    const w = Math.floor(Math.min(wide ? (W - 40) / 8 : (W - 20) / (1 + (per - 1) * .84), H * (wide ? .2 : .16), 92));
    const ch = Math.round(w * 1.42), rows = wide ? 1 : 2, rowStep = Math.round(ch * .6);
    const handY = H - ch - (rows - 1) * rowStep - 8;
    const face = Math.round(Math.min(58, W * .15, H * .11));
    const topY = face + 26, midY = (topY + handY - 34) / 2;
    L = { W, H, w, ch, per, rowStep, handY, face, midY, wide };
    board.style.setProperty('--cw', w + 'px'); board.style.setProperty('--ch', ch + 'px'); board.style.setProperty('--face', face + 'px');
    const side = wide ? Math.max(12, W / 2 - 330) : Math.round(Math.max(22, 50 - face / 2)); // room for "Owl 10/4" under the face
    const at = [[wide ? side + 4 : 10, handY - face * .62 - 14], [side, midY - face * .8], [W / 2 - face / 2, 8], [W - side - face, midY - face * .8]];
    seats.forEach((el, p) => { el.style.transform = `translate(${Math.round(at[p][0])}px, ${Math.round(at[p][1])}px)`; });
    L.home = [[W / 2 - w / 2, H], [side + face / 2 - w / 2, midY - ch / 2], [W / 2 - w / 2, 8 + face / 2 - ch / 2], [W - side - face / 2 - w / 2, midY - ch / 2]];
    const dx = Math.min(w * .62, (W - 2 * (side + face) - w * 1.1) / 2 - 4), dy = Math.min(ch * .36, (handY - 40 - topY - ch) / 2);
    const cx = W / 2 - w / 2, cy = midY - ch / 2;
    L.spots = [[cx, cy + dy], [cx - dx, cy], [cx, cy - dy], [cx + dx, cy]];
    spot.style.cssText = `width:${w * 1.5 + dx * 2}px;height:${ch * 1.15 + dy * 2}px;transform:translate(${W / 2 - (w * 1.5 + dx * 2) / 2}px, ${midY - (ch * 1.15 + dy * 2) / 2}px)`;
    msg.style.top = midY + 'px';
    bidBox.style.top = (topY + handY - face * .62 - 14) / 2 + 2 + 'px';
    slip.style.bottom = H - handY + (wide ? 14 : 10) + 'px';
  }
  function layout() {
    const D = G.D, { w } = L, hand = sorted(D.hands[0]), n = hand.length;
    // two rows break between suits when that keeps them near enough even
    let cut = Math.floor(n / 2);
    for (let i = n - 8; i <= 8; i++) if (i > 0 && i < n && suit(hand[i]) !== suit(hand[i - 1]) && (suit(hand[cut]) === suit(hand[cut - 1]) || Math.abs(i - n / 2) < Math.abs(cut - n / 2))) cut = i;
    const rows = !L.wide && n > L.per ? [hand.slice(0, cut), hand.slice(cut)] : [hand];
    const ok = D.phase === 'play' && D.turn === 0 && D.trick.length < 4 ? legal(D) : null;
    const placed = new Set();
    rows.forEach((row, r) => {
      const stepX = Math.min(w * .9, row.length > 1 ? (L.W - 20 - w) / (row.length - 1) : 0);
      const x0 = L.W / 2 - (stepX * (row.length - 1) + w) / 2;
      const y = rows.length === 1 && !L.wide ? L.handY + L.rowStep : L.handY + r * L.rowStep;
      row.forEach((c, i) => {
        const el = cards[c]; placed.add(c);
        el.classList.add('up'); el.classList.remove('is-held');
        el.classList.toggle('locked', !!ok && !ok.includes(c));
        placeCard(el, x0 + i * stepX, y, 20 + r * 20 + i);
      });
    });
    const top = D.trick.length > 1 ? winning(D.trick).c : -1;
    cards.forEach((el, c) => el.classList.toggle('is-top', c === top));
    D.trick.forEach(({ p, c }, i) => {
      const el = cards[c]; placed.add(c);
      el.classList.add('up'); el.classList.remove('is-held', 'locked');
      placeCard(el, ...L.spots[p], 5 + i);
    });
    cards.forEach((el, c) => {
      if (placed.has(c)) return;
      let p = D.hands.findIndex(x => x.includes(c));
      if (p < 0) p = el.dataset.gone != null ? +el.dataset.gone : 2;
      el.classList.remove('up', 'locked'); el.classList.add('is-held');
      placeCard(el, ...L.home[p], 1);
    });
  }
  function paintSeats() {
    const D = G.D;
    seats.forEach((el, p) => {
      const b = D.bids[p];
      el.querySelector('.ht-tag span').textContent = b == null ? '–' : D.phase === 'bid' ? says(b) : `${D.won[p]}/${says(b)}`;
      el.querySelector('.ht-tag').setAttribute('aria-label', `${SEATS[p].name}: ${b == null ? 'no bid yet' : `bid ${says(b)}, won ${D.won[p]}`}`);
      el.classList.toggle('is-turn', D.turn === p && D.trick.length < 4 && D.phase !== 'done');
      el.classList.toggle('is-ours', p % 2 === 0);
    });
    const mine = D.turn === 0 && sh.live(), asking = D.phase === 'bid' && mine;
    msg.classList.toggle('on', D.phase === 'play' && mine && !D.trick.length);
    msg.firstChild.textContent = 'Your lead';
    bidBox.hidden = !asking; spot.style.visibility = asking ? 'hidden' : '';
    if (!asking) return;
    const want = wanted();
    amount.textContent = want || 'Nil';
    less.disabled = want === 0; more.disabled = want === 13;
    const mate = D.bids[2];
    bidNote.textContent = !want ? `Take none for +${NIL}. One spoils it.` : mate == null ? 'Bear bids after you.' : mate ? `Bear bid ${mate}, so ${mate + want} together.` : 'Bear bid nil: help it take none.';
  }
  function draw() { measure(); layout(); paintSeats(); sh.paint(); }

  // ---------- the flow of a hand ----------
  function deal() {
    board.classList.add('no-anim'); measure();
    cards.forEach(el => { el.classList.remove('up'); delete el.dataset.gone; el.style.transform = `translate(${L.W / 2 - L.w / 2}px, ${L.midY - L.ch / 2}px)`; el.dataset.t = ''; });
    void board.offsetWidth; board.classList.remove('no-anim');
    const hand = sorted(G.D.hands[0]);
    hand.forEach((c, i) => { cards[c].style.transitionDelay = i * 32 + 'ms'; });
    sfx.shuffle(); draw(); sh.save();
    setTimeout(() => hand.forEach(c => { cards[c].style.transitionDelay = ''; }), 800);
    step(900);
  }
  // each animal's choice comes from the deal itself, so a daily repeats
  const cast = () => { const D = G.D; return rng(G.seed + D.n * 101 + D.played.length * 13 + D.trick.length * 3 + D.turn + (D.phase === 'bid' ? 999 : 0)); };
  function step(wait) {
    clearTimeout(timer);
    const D = G.D, mine = G, still = () => mine === G && !sh.closed() && sh.live();
    if (!sh.live() || D.phase === 'done') return;
    if (D.phase === 'bid') {
      if (D.turn > 0) timer = setTimeout(() => { if (still()) theirBid(); }, (wait ?? 620) * PACE());
    } else if (D.trick.length === 4) timer = setTimeout(() => still() && sweep(), (wait ?? 850) * PACE());
    else if (D.turn > 0) timer = setTimeout(() => still() && put(animalPlay(D, G.level, cast())), (wait ?? 430) * PACE());
    // the last card of a hand plays itself
    else if (D.hands[0].length === 1) timer = setTimeout(() => still() && put(D.hands[0][0]), 520 * PACE());
  }
  function theirBid() {
    const D = G.D, p = D.turn, n = animalBid(D, G.level, cast());
    bid(D, n); sfx.pencil(); say(p, n ? `${n}` : 'Nil!');
    paintSeats(); sh.save(); layout(); step();
  }
  const wanted = () => G.want ?? 3;
  function nudge(by) { G.want = Math.max(0, Math.min(13, wanted() + by)); sfx.tap(); paintSeats(); }
  function putBid() {
    const D = G.D;
    if (D.phase !== 'bid' || D.turn !== 0 || !sh.live()) return;
    sh.start(); bid(D, wanted()); G.want = null;
    sfx.stamp(3); haptic(12); layout(); paintSeats(); sh.paint(); sh.save();
    if (D.phase === 'play') note(`You need ${D.bids[0] + D.bids[2]}, they need ${D.bids[1] + D.bids[3]}`, 2600);
    step();
  }
  function put(c) {
    const D = G.D, p = D.turn, was = D.broken;
    play(D, c);
    sfx.place();
    if (!was && D.broken) { note('Spades are open'); sfx.peak(); }
    layout(); paintSeats(); sh.paint(); sh.save();
    if (p === 0 || D.trick.length === 4) cards[c].classList.add('pop');
    step();
  }
  function sweep() {
    const D = G.D, cs = D.trick.map(t => t.c), w = collect(D), ours = w % 2 === 0, need = D.bids[w % 2] + D.bids[w % 2 + 2], got = D.won[w % 2] + D.won[w % 2 + 2];
    cs.forEach(c => { cards[c].dataset.gone = w; });
    sfx.deal(); sfx.deal(2);
    if (D.bids[w] === 0 && D.won[w] === 1) { say(w, 'Oh no!'); if (w === 0) { sfx.nope(); haptic([30, 50, 40]); } }
    else if (ours && got <= need) { sfx.score(got); haptic(got === need ? [16, 40, 24] : 12); if (got === need) note('That’s your bid made'); }
    else if (ours && got > need) sfx.park();
    replay(seats[w], 'is-hit');
    layout(); paintSeats(); sh.paint(); sh.save();
    if (D.phase === 'done') { timer = setTimeout(endHand, 800); return; }
    step(D.turn ? 560 : 0);
  }
  function say(p, text) {
    const b = seats[p].querySelector('.ht-say');
    b.textContent = text; b.hidden = false; replay(b, 'on');
    clearTimeout(b.t); b.t = setTimeout(() => { b.hidden = true; }, 1500);
  }

  function endHand() {
    if (sh.closed() || !sh.live()) return;
    const D = G.D;
    if (!D.counted) {
      D.counted = true;
      const t = tally(D), u = addUp(G.scores, G.bags, t);
      G.sheet.push(t.map((r, s) => ({ need: r.need, got: r.got, nils: r.nils.map(n => n.made), points: r.points, fine: u.fines[s], total: u.scores[s] })));
      G.scores = u.scores; G.bags = u.bags;
      if (t[0].nils.some(n => n.p === 0 && n.made)) noteFeat('spades.nil', 1, 'add');
      if (t[0].made && !t[0].bags && t[0].need > 0) noteFeat('spades.exact', 1, 'add');
      if (t[0].made) { sfx.score(6); haptic(24); if (D.bids[0] === 0 && !D.won[0]) confetti(30); } else { sfx.nope(); haptic(30); }
    }
    paintSeats(); sh.paint(); sh.save();
    showScores(true);
  }
  function finish() {
    if (!sh.live()) return;
    const [a, b] = G.scores, line = `You and Bear ${a} · Fox and Owl ${b}`;
    if (victor(G.scores, LEVELS[G.level].target) === 0) sh.win({ title: 'Bid and made.', stamp: 'Winners', fewest: G.sheet.length, countName: G.sheet.length === 1 ? 'hand' : 'hands', line, delay: 200 });
    else sh.lose({ title: 'Fox and Owl win.', body: h('div', {}, h('p', {}, line), h('p', {}, 'Missing a bid costs more than a bag or two. When in doubt, bid one lower.')), delay: 200 });
  }
  function nextHand() {
    if (!sh.live()) return;
    G.D = newDeal(G.seed, G.D.n + 1); G.want = null; deal();
  }

  // the score sheet: this hand line by line, or every hand so far
  function showScores(end = false) {
    const row = (cells, cls = '') => h('tr', { class: cls }, cells.map((c, i) => h(i ? 'td' : 'th', {}, String(c))));
    const head = h('thead', {}, row(['', 'You + Bear', 'Fox + Owl'])), plus = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '0'), num = (n) => (n < 0 ? '−' + -n : n);
    const won = victor(G.scores, LEVELS[G.level].target) >= 0;
    let rows, r = G.sheet.at(-1);
    if (end) {
      const nil = r.some(x => x.nils.length) ? row(['nil', ...r.map(x => x.nils.length ? x.nils.map(m => (m ? '+' : '−') + NIL).join(' ') : '–')]) : null;
      rows = [row(['took', ...r.map(x => `${x.got} of ${x.need}`)]), nil, row(['points', ...r.map(x => plus(x.points))]), r.some(x => x.fine) ? row(['bags cost', ...r.map(x => x.fine ? '−' + x.fine : '–')]) : null, row(['total', ...G.scores.map(num)], 'is-total')];
    } else rows = [...G.sheet.map((x, i) => row([i + 1, ...x.map(y => plus(y.points - y.fine))])).slice(-6), row(['total', ...G.scores.map(num)], 'is-total')];
    const title = !end ? 'Scores' : r[0].got >= r[0].need ? (r[0].got === r[0].need ? 'Right on the bid.' : 'Bid made.') : 'Short of the bid.';
    sheetOpen = modal({ owner: root, stamp: end ? plus(r[0].points - r[0].fine) : null, title,
      body: h('div', {}, h('table', { class: 'ht-sheet mono' }, head, h('tbody', {}, ...rows.filter(Boolean))),
        h('p', {}, `Bags: you ${G.bags[0]}, them ${G.bags[1]}. Every ${BAGS} cost ${BAG_COST}.`), h('p', {}, `First to ${LEVELS[G.level].target} wins.`)),
      buttons: [!end ? { label: 'Back', dismiss: true } : won ? { label: 'Finish', kind: 'btn--teal', onClick: finish } : { label: 'Next hand', kind: 'btn--teal', onClick: nextHand }] });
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
    if (!sh.live() || !D.hands[0].includes(c) || D.turn !== 0) return;
    if (D.phase === 'bid') { sfx.nope(); replay(bidBox, 'is-nudged'); return; }
    if (D.phase !== 'play') return;
    if (!legal(D).includes(c)) {
      sfx.nope(); replay(cards[c], 'shake');
      note(!D.trick.length ? 'Spades aren’t open yet' : `Follow suit: ${SUIT[suit(D.trick[0].c)]}`);
      return;
    }
    put(c);
  }
  function hint() {
    const D = G.D;
    if (D.turn !== 0 || D.trick.length === 4) return false;
    if (D.phase === 'bid') { G.want = chooseBid(D.hands[0], D.bids[2]); paintSeats(); note(G.want ? `This hand looks good for ${G.want}` : 'This hand could take none', 2800); return; }
    const c = ponder(D, 0, rng(G.seed + D.played.length), 50);
    replay(cards[c], 'hint'); note(reasonFor(D, c), 2800);
  }
  // a few words on why a card is worth playing
  function reasonFor(D, c) {
    if (legal(D).length === 1) return 'Only this one is allowed';
    const need = D.bids[0] + D.bids[2] - D.won[0] - D.won[2], name = RANKS[(high(c) - 1) % 13 + 1];
    if (D.bids[0] === 0 && !D.won[0]) return 'Stay under and take nothing';
    if (!D.trick.length) return high(c) > 12 ? `Lead the ${name} and win it` : need > 0 ? 'Lead low and keep your winners' : 'Lead low: you have enough';
    const now = winning(D.trick), over = suit(c) === suit(now.c) ? high(c) > high(now.c) : suit(c) === SPADE;
    if (over) return suit(c) === SPADE && suit(D.trick[0].c) !== SPADE ? 'Trump it' : 'Take this one';
    return now.p === 2 ? 'Bear has this one: play low' : need > 0 ? 'Can’t win it cheaply: play low' : 'Leave them this one';
  }
  function onKey(e) {
    if (G.D.phase !== 'bid' || G.D.turn !== 0 || document.querySelector('.modal-wrap') || document.activeElement?.closest('button')) return;
    if (e.key === 'Enter') putBid(); else if (e.key === 'ArrowUp' || e.key === '+') nudge(1); else if (e.key === 'ArrowDown' || e.key === '-') nudge(-1); else return;
    e.preventDefault();
  }
  document.addEventListener('keydown', onKey, true);

  // ---------- go ----------
  const ro = new ResizeObserver(() => { if (!L.W || (L.W === board.clientWidth && L.H === board.clientHeight)) return; board.classList.add('no-anim'); draw(); requestAnimationFrame(() => board.classList.remove('no-anim')); });
  ro.observe(board);
  requestAnimationFrame(() => {
    if (sh.closed()) return;
    if (G.state === 'ready' && G.D.bids.every(b => b == null)) return deal();
    board.classList.add('no-anim'); draw(); requestAnimationFrame(() => board.classList.remove('no-anim'));
    if (G.D.phase === 'done') { if (G.D.counted) showScores(true); else endHand(); } else step(700);
  });
  return () => { clearTimeout(timer); clearTimeout(note.t); document.removeEventListener('keydown', onKey, true); ro.disconnect(); sh.dispose(); };
}
