// Cribbage against a hedgehog, a squirrel or a raccoon. Lay two cards away,
// play the rest up to 31, then watch every hand counted out a line at a
// time. Rules and card sense live in rules.js, the pegging board in board.js.
import { h, modal, toast } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { setting } from '../../core/settings.js';
import { animalSVG } from '../../core/cardbacks.js';
import { critterAgainst } from '../../core/critters.js';
import { noteFeat } from '../../core/achievements.js';
import { say } from '../../core/a11y.js';
import { cardHTML, placeCard, RANKS } from '../solitaire/cards.js';
import { LEVELS, rank, suit, rng, newDeal, score, lay, play, canPlay, total, gain, showing, throws, chooseThrow, choosePlay } from './rules.js';
import { TARGET, swap, mirror } from './versus.js';
import { boardArt } from './board.js';

const HINTS = { easy: null, medium: 8, hard: 4 };
const byRank = (a, b) => rank(a) - rank(b) || a - b;
const short = (c) => RANKS[rank(c) + 1];
const SUIT_NAMES = ['spades', 'hearts', 'diamonds', 'clubs'];

// What each thing that scores is called.
const NAMES = { fifteen: 'Fifteen', thirtyone: 'Thirty-one', pair: 'Pair', three: 'Three alike', four: 'Four alike', last: 'Last card', lastgo: 'Last to play', heels: 'Jack turned up', jack: 'Right jack' };
const nameOf = (e) => e.kind === 'run' ? `Run of ${e.cards.length}` : e.kind === 'flush' ? `${e.cards.length} ${SUIT_NAMES[suit(e.cards[0])]}` : NAMES[e.kind];

const mini = (...cs) => `<div class="intro-row cb-minis">${cs.map(c => `<div class="card up">${cardHTML(c)}</div>`).join('')}</div>`;
const INTRO = [
  { art: mini([6], [20]), text: 'Cards that add up to 15 score 2. Pairs score 2, and runs score a point a card.' },
  { art: '<div class="intro-row"><span class="cb-introcount mono">31</span></div>', text: 'Lay two cards away, then take turns adding cards to one count, up to 31.' },
  { art: `<div class="intro-row">${['hedgehog', 'squirrel', 'raccoon'].map(a => animalSVG(a)).join('')}</div>`, text: 'Then every hand is counted out for you, line by line. First round the board wins.' },
];
// the "Scoring" card: [cards, name, points]
const TABLE = [
  [[6, 20], 'Cards that make 15', '2'], [[7, 20], 'Two alike', '2'], [[7, 20, 33], 'Three alike', '6'], [[7, 20, 33, 46], 'Four alike', '12'],
  [[2, 16, 43], 'A run of three or more', '1 a card'], [[14, 18, 21, 24], 'Four of one suit in hand', '4, or 5'], [[36, 28], 'Jack of the starter’s suit', '1'],
];

const usable = (g) => g.D && Array.isArray(g.D.hands) && Array.isArray(g.scores) && LEVELS[g.level];
function fresh(level) {
  const seed = Math.floor(Math.random() * 2 ** 31);
  return { level, seed, D: newDeal(seed, 0), scores: [0, 0], was: [0, 0], sel: [], over: false, best: 0, time: 0, state: 'ready', hintsUsed: 0 };
}

// a game with a friend, from your chair. laid: what each has put away so far
function against({ S, seat, over }) {
  const turn = seat ? swap : (x) => x.slice(), scores = turn(S.scores);
  return { level: 'medium', seed: S.seed, D: seat ? mirror(S.D) : structuredClone(S.D), laid: turn(S.laid), scores, was: scores.slice(), sel: [], over: !!S.over, best: 0, time: 0, state: over ? 'won' : 'playing', hintsUsed: 0 };
}

export function mount(root, { exit, vs }) {
  let G = vs ? against(vs) : loadGame('cribbage', usable, fresh);
  let L = {}, art = null, timers = new Set(), busy = false, seen = [0, 0], lit = [], due = false;
  const foe = () => (vs ? { ...vs.foe, target: TARGET } : LEVELS[G.level]);
  // with a friend, seat 0 lays away first, and both have to before the cut
  const canLay = () => !vs || (!G.laid[0] && (!vs.seat || !!G.laid[1]));
  const cast = (k) => rng(G.seed + G.D.n * 1013 + G.D.goes * 13 + k);
  // everything waiting to happen, so a new game or leaving drops it all
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (!sh.closed()) fn(); }, ms); timers.add(t); };
  const drop = () => { timers.forEach(clearTimeout); timers.clear(); busy = due = false; };

  const field = h('div', { class: 'sol-board cb-table' });
  const face = () => h('div', { class: 'cb-face' });
  const them = h('div', { class: 'cb-side cb-side--1' }, face(), h('div', { class: 'cb-tag' }, h('strong', {}), h('span', { class: 'mono' })), h('span', { class: 'cb-say', hidden: true }));
  const pegs = h('div', { class: 'cb-board' });
  const count = h('div', { class: 'cb-count mono', role: 'img' });
  const cribTag = h('div', { class: 'cb-cribtag mono' }), startTag = h('div', { class: 'cb-cribtag mono' }, 'Starter');
  const cribSpot = h('div', { class: 'cb-spot' });
  const note = h('div', { class: 'cb-note', hidden: true });
  const msg = h('span', { class: 'cb-msg' });
  const layBtn = h('button', { class: 'btn btn--mustard cb-btn', onclick: () => putAway() }, 'Lay away');
  const you = h('div', { class: 'cb-row' }, h('div', { class: 'cb-side cb-side--0' }, face(), h('div', { class: 'cb-tag' }, h('strong', {}, 'You'), h('span', { class: 'mono' }))), msg, layBtn);
  const panel = h('div', { class: 'cb-panel', hidden: true });
  field.append(cribSpot, them, pegs, count, cribTag, startTag, you, note, panel);
  const cards = Array.from({ length: 52 }, (_, id) => {
    const el = h('div', { class: 'card', 'data-id': id, html: cardHTML(id) });
    el.append(h('b', { class: 'cb-gain', hidden: true }));
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); tap(id); });
    el.addEventListener('animationend', () => el.classList.remove('shake', 'hint', 'pop'));
    field.append(el); return el;
  });

  const sh = gameShell(root, {
    id: 'cribbage', title: 'Cribbage', noun: 'game', levels: LEVELS, exit, field, vs,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: hint, intro: INTRO, busy: () => busy,
    extra: [{ id: 'scoring', icon: 'chart', label: 'Scoring', onClick: showScoring }],
    stats: () => [['time', fmtTime(G.time)], ['hand', G.D.n + 1], ['first to', foe().target]],
    onNew: () => { drop(); panel.hidden = true; note.hidden = true; seen = [0, 0]; drawBoard(); deal(); },
  });

  // ---------- layout ----------
  function measure() {
    const W = field.clientWidth, H = field.clientHeight;
    if (!art || art.roomy !== (H > 500)) drawBoard(H > 500);
    const  R = Math.min(W, 560), x0 = (W - R) / 2;
    const small = H < 430;
    const foeH = small ? 46 : 58, bw = Math.min(R - 16, 480), bh = Math.round(bw * art.h / art.w);
    const cw = Math.floor(Math.min((R - 20) / 4.9, (H - foeH - bh - 112) / 2.98, 104)), ch = Math.round(cw * 1.42);
    const handY = H - ch - 8, rowY = handY - Math.round(cw * .2) - 44, boardY = foeH + 6;
    const midTop = boardY + bh, midY = Math.round(midTop + 36 + (rowY - midTop - 38 - ch) / 2);
    L = { W, H, R, x0, w: cw, ch, handY, rowY, boardY, midY, foeH };
    field.style.setProperty('--cw', cw + 'px'); field.style.setProperty('--ch', ch + 'px'); field.style.setProperty('--face', (small ? 38 : 46) + 'px');
    L.deck = [x0 + 10, midY]; L.crib = [x0 + R - 10 - cw, midY];
    L.rowX = x0 + 10 + cw + 12; L.rowW = R - 2 * (cw + 22);
    pegs.style.cssText = `width:${bw}px;left:${(W - bw) / 2}px;top:${boardY}px`;
    them.style.cssText = `left:${x0 + 8}px;top:4px`;
    you.style.cssText = `left:${x0 + 8}px;right:${x0 + 8}px;top:${rowY}px`;
    cribSpot.style.transform = `translate(${L.crib[0]}px, ${midY}px)`;
    startTag.style.cssText = `left:${L.deck[0]}px;top:${midY - 17}px`;
    cribTag.style.cssText = `right:${x0 + 10}px;top:${midY - 17}px`;
    count.style.cssText = `left:${W / 2}px;top:${midY - 38}px`;
    note.style.cssText = `right:${x0 + 8}px;top:${rowY + 20}px`;
  }
  function layout() {
    const D = G.D, { w, x0, R } = L, used = new Set(), gains = new Map(), laying = D.phase === 'lay';
    const put = (c, x, y, z, up, cls = '') => {
      const el = cards[c]; used.add(c);
      el.classList.toggle('up', up);
      for (const k of ['is-picked', 'is-gone', 'is-off', 'is-lit', 'is-theirs']) el.classList.toggle(k, cls.includes(k));
      placeCard(el, x, y, z);
    };
    // yours, in order, so runs and pairs sit side by side
    const gone = (laying && G.laid) || [null, null], keeps = (p) => gone[p] ? D.hands[p].filter(c => !gone[p].includes(c)) : D.hands[p];
    const mine = (laying ? keeps(0) : D.left[0]).slice().sort(byRank), can = laying ? mine : canPlay(D, 0);
    const step = Math.min(w + 6, (R - 20 - w) / Math.max(1, mine.length - 1)), left = x0 + R / 2 - (step * (mine.length - 1) + w) / 2;
    mine.forEach((c, k) => {
      const up = G.sel.includes(c), held = laying && cards[c].classList.contains('up');
      put(c, left + k * step, L.handY - (up ? w * .2 : 0), 40 + k, true, (up ? 'is-picked ' : '') + (D.phase === 'play' && D.turn === 0 && !busy && !can.includes(c) ? 'is-off' : ''));
      // a card lifting out of the fan stays in its place in it, so it never
      // covers the next one you're about to tap
      if (held) { clearTimeout(cards[c]._land); cards[c]._land = null; cards[c].style.zIndex = 40 + k; }
      const g = G.level === 'easy' && D.phase === 'play' && D.turn === 0 && !busy && sh.live() && can.includes(c) ? gain(D.row, c) : 0;
      if (g) gains.set(c, g);
    });
    // theirs: a fan of backs beside their face
    const theirs = laying ? keeps(1) : D.left[1], fs = Math.min(w * .42, 30, (R - 190 - w) / 5), fx = x0 + R - 10 - w - fs * (theirs.length - 1);
    theirs.forEach((c, k) => put(c, fx + k * fs, L.foeH - L.ch - 2, 5 + k, false, 'is-theirs'));
    // the row being added up, and the cards already played
    const row = D.row.length ? D.row : D.phase === 'play' || busy ? lit : [];
    const rs = Math.min(w * .62, (L.rowW - w) / Math.max(1, row.length - 1)), rx = x0 + R / 2 - (rs * (row.length - 1) + w) / 2;
    row.forEach((c, k) => { const t = D.table.find(t => t.c === c); put(c, rx + k * rs, L.midY + (t?.p ? -5 : 5), 20 + k, true); });
    D.table.forEach(({ c, p }) => { if (!row.includes(c)) put(c, L.W / 2 - w / 2, p ? -L.ch - 20 : L.H + 20, 1, true, 'is-gone'); });
    (laying ? gone.flat().filter(c => c != null) : D.crib).forEach((c, k) => put(c, L.crib[0] - k * 1.5, L.crib[1] - k * 1.5, 2 + k, false));
    put(D.start, L.deck[0], L.deck[1], 12, D.cut);
    cards.forEach((el, c) => { if (!used.has(c)) { el.classList.remove('up', 'is-gone', 'is-picked', 'is-off', 'is-lit'); placeCard(el, L.deck[0], L.deck[1] + (c % 3) * 1.5, c % 3); } });
    // a card that has left your hand takes its badge off
    cards.forEach((el, c) => { const b = el.lastChild, g = gains.get(c); b.hidden = !g; b.textContent = g ? '+' + g : ''; });
    cribSpot.hidden = false;
  }
  function drawBoard(roomy = field.clientHeight > 500) {
    art = boardArt(foe().target, roomy); art.roomy = roomy; pegs.innerHTML = art.html; pegs.dataset.target = foe().target;
    peg(0, G.scores[0], G.was[0]); peg(1, G.scores[1], G.was[1]);
  }
  function peg(p, at, back) {
    const [b, f] = pegs.querySelectorAll('.cb-peg--' + p);
    for (const [el, n] of [[f, at], [b, back]]) if (n != null) { const [x, y] = art.at(p, n); el.setAttribute('transform', `translate(${x.toFixed(1)} ${y})`); }
  }
  function paintTable() {
    field.classList.toggle('is-live', G.state === 'playing');
    const D = G.D, live = sh.live(), T = foe(), mine = live && !G.over && !busy;
    if (them.dataset.art !== T.art) { them.dataset.art = T.art; them.querySelector('.cb-face').innerHTML = animalSVG(T.art); you.querySelector('.cb-face').innerHTML = critterAgainst(T.art); }
    them.querySelector('strong').textContent = T.foe;
    them.querySelector('.cb-tag span').textContent = seen[1]; you.querySelector('.cb-tag span').textContent = seen[0];
    const playing = D.phase === 'play' && live && !G.over;
    them.classList.toggle('is-turn', (playing && D.turn === 1) || (live && !G.over && D.phase === 'lay' && !canLay())); you.classList.toggle('is-turn', mine && ((D.phase === 'lay' && canLay()) || (playing && D.turn === 0)));
    const showCount = D.phase === 'play' || (busy && lit.length > 0);
    count.hidden = !showCount;
    const t = D.row.length ? total(D) : lit.length && busy ? count.dataset.n : 0;
    count.dataset.n = t; count.textContent = t; count.setAttribute('aria-label', `The count is ${t}`);
    cribTag.textContent = D.dealer ? 'Their crib' : 'Your crib';
    cribTag.classList.toggle('is-yours', !D.dealer);
    layBtn.hidden = D.phase !== 'lay' || G.sel.length !== 2 || busy;
    let text = '';
    if (!live || G.over) text = '';
    else if (D.phase === 'lay' && !canLay()) text = `Waiting for ${T.foe}`;
    else if (D.phase === 'lay') {
      if (G.sel.length === 2) text = G.level === 'easy' ? keeping() : '';
      else text = `Pick two cards for ${D.dealer ? T.foe + '’s' : 'your own'} crib`;
    } else if (D.phase === 'play' && !busy) text = D.turn === 1 ? (vs ? `Waiting for ${T.foe}` : `${T.foe} is thinking`) : D.row.length ? 'Your go: add a card' : 'Your go: start a new count';
    msg.textContent = text;
  }
  function keeping() {
    const n = score(G.D.hands[0].filter(c => !G.sel.includes(c)), null);
    return n ? `You’d keep ${n} point${n === 1 ? '' : 's'}` : 'You’d keep no points yet';
  }
  function render() { layout(); paintTable(); sh.paint(); }

  // ---------- points ----------
  // Points go into the save at once; what's on screen catches up after.
  function bank(events) {
    for (const e of events) {
      if (!e.pts || G.over) { e.pts = 0; continue; }
      G.was[e.p] = G.scores[e.p];
      e.from = G.scores[e.p]; G.scores[e.p] = e.to = Math.min(foe().target, e.from + e.pts);
      if (e.to >= foe().target) G.over = true;
    }
    return events;
  }
  // walk a peg up the board, a tick a hole; returns how long it takes
  function walk(e) {
    const pace = Math.min(55, 420 / e.pts);
    peg(e.p, e.from, e.from);
    for (let n = e.from + 1; n <= e.to; n++) later(() => { peg(e.p, n); seen[e.p] = n; paintTable(); if (e.p === 0) sfx.tap(); else sfx.pick(); }, (n - e.from) * pace);
    return (e.to - e.from) * pace;
  }
  function announce(text, p, big = false) {
    note.textContent = text; note.hidden = false; note.className = `cb-note cb-note--${p}${big ? ' is-big' : ''}`;
    replay(note, 'on'); say(`${p ? foe().foe : 'You'}: ${text}`);
  }
  // show what a card did, one thing at a time, then carry on
  function tell(events, then) {
    busy = true;
    let at = 260;
    for (const e of events) {
      if (e.kind === 'go') { later(() => { if (e.p) bubble('Go'); else announce('You can’t follow: go', 1); sfx.undo(); }, at); at += e.p ? 700 : 1300; continue; }
      if (e.kind === 'clear') { at += 350; later(() => { lit = []; render(); }, at); at += 320; continue; }
      if (!e.pts) continue;
      later(() => {
        announce(`${nameOf(e)} for ${e.pts}`, e.p, e.pts > 3);
        cards.forEach((el, c) => el.classList.toggle('is-lit', e.cards.includes(c)));
        if (e.p === 0) { sfx.score(Math.min(8, e.pts + 1)); haptic(e.pts > 3 ? [18, 40, 24] : 16); } else sfx.ink();
        walk(e);
      }, at);
      at += 1050 + (e.pts > 3 ? 250 : 0);
    }
    later(() => { busy = false; note.hidden = true; cards.forEach(el => el.classList.remove('is-lit')); lit = []; then(); }, at);
  }
  function bubble(t) { const b = them.querySelector('.cb-say'); b.textContent = t; b.hidden = false; replay(b, 'on'); say(`${foe().foe}: ${t}`); later(() => { b.hidden = true; }, 1100); }

  // ---------- the flow of a hand ----------
  function deal() {
    field.classList.add('no-anim'); measure();
    const D = G.D;
    cards.forEach(el => { el.classList.remove('up', 'is-gone', 'is-lit'); el.dataset.t = ''; el.style.transform = `translate(${L.deck[0]}px, ${L.deck[1]}px)`; });
    void field.offsetWidth; field.classList.remove('no-anim');
    const order = [0, 1, 2, 3, 4, 5].flatMap(i => [D.hands[1 - D.dealer][i], D.hands[D.dealer][i]]);
    order.forEach((c, i) => { cards[c].style.transitionDelay = i * 45 + 'ms'; });
    sfx.shuffle(); render(); sh.save();
    setTimeout(() => order.forEach(c => { cards[c].style.transitionDelay = ''; }), 1000);
    if (vs) later(friend, 1100);
  }
  function tap(c) {
    const D = G.D;
    if (!sh.live() || busy || G.over) return;
    if (D.phase === 'lay' && D.hands[0].includes(c)) {
      if (!canLay() || G.laid?.[0]?.includes(c)) return;
      if (G.sel.includes(c)) { G.sel = G.sel.filter(x => x !== c); sfx.undo(); }
      else { G.sel = [...G.sel, c].slice(-2); sfx.pick(); }
      render(); sh.save(); return;
    }
    if (D.phase !== 'play' || !D.left[0].includes(c)) return;
    if (D.turn !== 0) return;
    if (!canPlay(D, 0).includes(c)) { sfx.nope(); replay(cards[c], 'shake'); toast('That would go over 31'); return; }
    vs?.send(['c', c]);
    putDown(c);
  }
  function putAway() {
    if (!sh.live() || busy || G.D.phase !== 'lay' || G.sel.length !== 2 || !canLay()) return;
    sh.start();
    const away = G.sel; G.sel = []; sfx.place();
    if (!vs) return cut(away, chooseThrow(G.D, 1, G.level, cast(3)));
    vs.send(['l', ...away]); G.laid[0] = away;
    if (G.laid[1]) cut(...G.laid); else { render(); friend(); }
  }
  // both have laid away
  function cut(mine, theirs) {
    const D = G.D, events = bank(lay(D, mine, theirs));
    if (vs) G.laid = [null, null];
    sh.save();
    // the crib first, then the cut
    D.cut = false; busy = true; render(); D.cut = true;
    later(() => { sfx.flip(); render(); tell(events, next); }, 620);
    sh.save();
  }
  // a friend's go: show it once it's here
  function friend() {
    const D = G.D, theirs = D.phase === 'lay' ? !canLay() && !G.laid[1] : D.phase === 'play' && D.turn === 1;
    if (!theirs || busy || due || G.over || !sh.live() || !vs.waiting()) return;
    due = true;
    later(() => {
      due = false;
      const [kind, ...cs] = vs.next();
      if (kind === 'c') return putDown(cs[0]);
      G.laid[1] = cs; sfx.place(); bubble('Laid away');
      if (G.laid[0]) cut(...G.laid); else render();
    }, 700);
  }
  function putDown(c) {
    const D = G.D;
    sh.start();
    lit = [...D.row, c];
    const sum = total(D) + Math.min(rank(c) + 1, 10), events = bank(play(D, c));
    busy = true; count.dataset.n = sum;
    sfx.place(); render(); sh.save();
    replay(cards[c], 'pop'); replay(count, 'on');
    tell(events, next);
  }
  // whoever's go it is, or the counting, or the end
  function next() {
    const D = G.D;
    if (!sh.live()) return;
    render();
    if (G.over) return finish();
    if (D.phase === 'show') return showHand();
    if (vs) return friend();
    if (D.phase !== 'play' || D.turn !== 1) return;
    later(() => putDown(choosePlay(D, G.level, cast(7)).c), 750);
  }

  // ---------- the count ----------
  // One hand at a time: its cards, then every way it scores, adding up.
  function showHand() {
    const D = G.D, v = showing(D), T = foe().foe;
    // points are banked once, even if the game was closed half way through
    const first = D.counted !== D.step;
    let e = null;
    if (first) {
      D.counted = D.step;
      [e] = bank([{ p: v.p, kind: 'show', cards: [], pts: v.pts }]);
      if (v.p === 0 && !vs) { G.best = Math.max(G.best || 0, v.pts); noteFeat('cribbage.hand', v.pts); }
      sh.save();
    }
    const title = `${v.p ? T + '’s' : 'Your'} ${v.crib ? 'crib' : 'hand'}`;
    const one = (c, cls = '') => h('div', { class: 'cb-mini ' + cls, 'data-c': c }, h('div', { class: 'card up', html: cardHTML(c) }));
    const hand = v.cards.slice().sort(byRank);
    const list = h('ol', { class: 'cb-lines' + (v.items.length > 6 ? ' is-many' : '') }), sum = h('b', { class: 'cb-sum' }, '0');
    const go = h('button', { class: 'btn btn--teal cb-go' }, 'Skip');
    panel.replaceChildren(h('div', { class: 'cb-card panel' },
      h('div', { class: 'cb-head' }, h('span', { class: 'cb-face', html: v.p ? animalSVG(foe().art) : critterAgainst(foe().art) }), h('h2', { class: 'ink-title' }, title), sum),
      h('div', { class: 'cb-hand' }, ...hand.map(c => one(c)), one(D.start, 'is-start')), list, go));
    panel.hidden = false; sfx.open();
    let k = 0, run = 0, ended = false;
    const lines = v.items;
    const light = (cs) => panel.querySelectorAll('.cb-mini').forEach(m => { m.classList.toggle('is-lit', cs.includes(+m.dataset.c)); });
    const text = (i) => i.kind === 'jack' ? 'same suit as the starter' : i.kind === 'fifteen' ? i.cards.map(short).join(' + ') : i.kind === 'flush' ? '' : i.cards.map(short).join(' ');
    const line = (quiet) => {
      const i = lines[k++]; run += i.pts;
      list.append(h('li', {}, h('strong', {}, nameOf(i)), h('span', { class: 'mono' }, text(i)), h('b', { class: 'mono' }, '+' + i.pts)));
      sum.textContent = run; list.scrollTop = 1e4;
      if (!quiet) { light(i.cards); replay(sum, 'on'); sfx.score(Math.min(9, k)); if (v.p === 0) haptic(10); }
    };
    const end = () => {
      if (ended) return; ended = true;
      while (k < lines.length) line(true);
      light([]);
      if (!lines.length) list.append(h('li', { class: 'is-none' }, 'Nothing this time'));
      say(`${title}: ${v.pts} points`);
      if (e?.pts) walk(e); else { seen = G.scores.slice(); drawBoard(); paintTable(); }
      if (v.pts >= 12 && v.p === 0) { sfx.peak(); haptic([20, 40, 30]); }
      go.textContent = G.over ? 'Finish' : D.step < 2 ? 'Next' : 'Next hand';
    };
    const tick = () => { if (ended) return; if (k < lines.length) { line(); later(tick, 780); } else later(end, 250); };
    go.onclick = () => {
      if (!ended) { sfx.tap(); return end(); }
      if (panel.hidden) return;
      sfx.tap(); drop(); seen = G.scores.slice(); panel.hidden = true; peg(0, G.scores[0]); peg(1, G.scores[1]);
      if (G.over) { paintTable(); return finish(); }
      if (D.step < 2) { D.step++; sh.save(); return showHand(); }
      G.D = newDeal(G.seed, D.n + 1); if (vs) { if (vs.seat) G.D = mirror(G.D); G.laid = [null, null]; } G.sel = []; lit = []; deal();
    };
    paintTable();
    if (setting('cribbageQuick') || !first) end(); else later(tick, 650);
  }
  function finish() {
    if (!sh.live()) return;
    const [a, b] = G.scores, T = foe(), line = `You ${a} · ${T.foe} ${b}`;
    if (vs) { paintTable(); return sh.win({ title: `${Math.max(a, b)} to ${Math.min(a, b)}.` }); }
    if (a > b) {
      const mile = a - b > T.target / 4;
      if (mile && T.target > 100) noteFeat('cribbage.mile', 1, 'add');
      sh.win({ title: 'First home.', stamp: mile ? 'By a mile' : 'Winner', fewest: G.D.n + 1, countName: G.D.n ? 'hands' : 'hand', line: `${line}. Your best hand was ${G.best || 0}.`, delay: 300 });
    } else sh.lose({ title: `${T.foe} got home first.`, body: h('div', {}, h('p', {}, line), h('p', {}, 'Fives, and cards next to each other, are worth holding on to. The Hint button shows a good pair to lay away.')), delay: 300 });
    paintTable();
  }
  function showScoring() {
    modal({ owner: root, title: 'What scores', body: h('div', { class: 'cb-scoring' },
      ...TABLE.map(([cs, name, pts]) => h('div', {}, h('span', { class: 'cb-minis', html: mini(...cs).replace('intro-row ', '') }), h('span', {}, name), h('b', { class: 'mono' }, pts))),
      h('p', {}, 'Faces count as 10 and aces as 1. The turned-up starter counts as a fifth card in every hand. In the play, hitting 31 is 2 and playing the last card is 1.')),
    buttons: [{ label: 'Back', dismiss: true }] });
  }
  function hint() {
    const D = G.D;
    if (busy || G.over || D.phase === 'show') return false;
    if (D.phase === 'lay') {
      const t = throws(D.hands[0], D.dealer === 0)[0];
      G.sel = t.away.slice(); render(); t.away.forEach(c => replay(cards[c], 'hint'));
      toast(`Lay these away. What’s left averages ${Math.round(t.hand)} points once the starter is up`);
      return;
    }
    if (D.turn !== 0) return false;
    const { c, pts } = choosePlay(D, 'hard');
    replay(cards[c], 'hint');
    toast(pts ? `The ${short(c)} scores ${pts}` : `The ${short(c)} is the safest here`);
  }

  function still(fn) { field.classList.add('no-anim'); fn(); void field.offsetWidth; requestAnimationFrame(() => field.classList.remove('no-anim')); }
  const ro = new ResizeObserver(() => { if (!L.W || (L.W === field.clientWidth && L.H === field.clientHeight)) return; still(() => { measure(); layout(); }); });
  ro.observe(field);
  seen = G.scores.slice(); drawBoard();
  requestAnimationFrame(() => {
    if (sh.closed()) return;
    if ((G.state === 'ready' && !G.sel.length) || (vs && !vs.over && G.D.phase === 'lay' && !G.laid[0] && !G.laid[1])) return deal();
    still(() => { measure(); render(); });
    later(next, 500);
  });
  if (vs) vs.wake = () => { if (!busy) friend(); };
  return () => { drop(); ro.disconnect(); sh.dispose(); };
}
