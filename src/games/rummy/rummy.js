// Rummy, the gin kind, against a frog, a fox or an owl. Collect sets and runs,
// then knock before the animal does. Rules and card sense live in rules.js.
import { h, modal, toast } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { animalSVG } from '../../core/cardbacks.js';
import { critterAgainst } from '../../core/critters.js';
import { noteFeat } from '../../core/achievements.js';
import { cardHTML, placeCard } from '../solitaire/cards.js';
import { TARGET, mirror, mirrorScores } from './versus.js';
import { LEVELS, KNOCK, GIN, UNDERCUT, suit, rank, rng, newDeal, best, leftOver, after, draw, discard, wantsPile, chooseDiscard } from './rules.js';

const HINTS = { easy: null, medium: 8, hard: 4 };
const bySuit = (a, b) => suit(a) - suit(b) || rank(a) - rank(b);
// a hand laid out the way you'd hold it: melds first, then the rest
function arrange(hand) {
  const b = best(hand);
  return { melds: b.melds.map(m => m.slice().sort((x, y) => rank(x) - rank(y) || x - y)), dead: b.dead.slice().sort(bySuit), left: b.left };
}

const mini = (...cs) => `<div class="intro-row rm-minis">${cs.map(([c, meld]) => `<div class="card up${meld ? ' is-meld' : ''}">${cardHTML(c)}</div>`).join('')}</div>`;
const INTRO = [
  { art: mini([19, 1], [20, 1], [21, 1]), text: 'Collect runs in one suit, or three or four of a kind. They turn mustard.' },
  { art: '<div class="intro-row"><span class="rm-minidown">Knock</span></div>', text: 'Each go, take a card and throw one. With 10 or less left over, you can knock.' },
  { art: `<div class="intro-row">${['frog', 'fox', 'owl'].map(a => animalSVG(a)).join('')}</div>`, text: 'The lower hand scores the difference. Nothing left over is gin, worth 20 more.' },
];

const usable = (g) => g.D && Array.isArray(g.D.hands) && Array.isArray(g.scores);
function fresh(level) {
  const seed = Math.floor(Math.random() * 2 ** 31);
  return { level, seed, D: newDeal(seed, 0), scores: [0, 0], sheet: [], sel: null, time: 0, state: 'ready', hintsUsed: 0 };
}

// a game with a friend, seen from your chair
const against = ({ S, seat, over }) => ({ level: 'easy', seed: S.seed, D: seat ? mirror(S.D) : structuredClone(S.D), ...(seat ? mirrorScores(S) : { scores: S.scores.slice(), sheet: S.sheet.slice() }), sel: null, time: 0, state: over ? 'won' : 'playing', hintsUsed: 0 });

export function mount(root, { exit, vs }) {
  let G = vs ? against(vs) : loadGame('rummy', usable, fresh);
  let timer = null, L = {}, justGot = null, sheet = null, melded = '';
  const foe = () => (vs ? { ...vs.foe, target: TARGET } : LEVELS[G.level]);
  const cast = () => rng(G.seed + G.D.n * 1013 + G.D.goes * 13 + (G.D.phase === 'draw' ? 0 : 7));

  const board = h('div', { class: 'sol-board rm-board' });
  const them = h('div', { class: 'rm-foe' }, h('div', { class: 'rm-face' }), h('div', { class: 'rm-tag' }, h('strong', {}), h('span', { class: 'mono' })), h('span', { class: 'rm-say', hidden: true }));
  const spots = h('div', { class: 'rm-spot rm-spot--pile' });
  const count = h('div', { class: 'rm-count mono' });
  const say = h('span', { class: 'rm-msg' });
  const throwBtn = h('button', { class: 'btn rm-btn', onclick: () => put(false) }, 'Throw');
  const knockBtn = h('button', { class: 'btn btn--mustard rm-btn', onclick: () => put(true) });
  const row = h('div', { class: 'rm-row' }, h('div', { class: 'rm-you' }, h('div', { class: 'rm-face' }), h('div', { class: 'rm-tag' }, h('strong', {}, 'You'), h('span', { class: 'mono' }))), say, throwBtn, knockBtn);
  board.append(spots, them, count, row);
  const cards = Array.from({ length: 52 }, (_, id) => {
    const el = h('div', { class: 'card', 'data-id': id, html: cardHTML(id) });
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); tap(id); });
    el.addEventListener('animationend', () => el.classList.remove('shake', 'hint', 'pop'));
    board.append(el); return el;
  });

  const sh = gameShell(root, {
    id: 'rummy', title: 'Rummy', noun: 'game', levels: LEVELS, exit, field: board, vs,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: hint, intro: INTRO,
    extra: [{ id: 'scores', icon: 'chart', label: 'Scores', onClick: () => showScores() }],
    stats: () => [['time', fmtTime(G.time)], ['hand', G.D.n + 1], ['left over', G.D.hands[0].length > 10 && G.sel != null ? after(G.D.hands[0], G.sel) : lowest()]],
    onNew: () => { clearTimeout(timer); sheet?.(); sheet = null; justGot = null; deal(); },
  });
  // the least you could be left with once this turn is over
  function lowest() {
    const D = G.D, hand = D.hands[0];
    return hand.length > 10 ? Math.min(...hand.filter(c => c !== D.took).map(c => after(hand, c))) : leftOver(hand);
  }

  // ---------- layout ----------
  function measure() {
    const W = board.clientWidth, H = board.clientHeight, wide = W > 640, rows = wide ? 1 : 2;
    const w = Math.floor(Math.min(wide ? 88 : (W - 20) / 6.1, H * (wide ? .19 : .158), 92)), ch = Math.round(w * 1.42), rowStep = Math.round(ch * .7);
    const handH = ch + (rows - 1) * rowStep, handY = H - handH - 10, rowY = handY - 52;
    const face = Math.round(Math.min(56, H * .12)), foeH = Math.max(face + 26, Math.round(ch * .55));
    L = { W, H, w, ch, wide, rowStep, handY, rowY, face, foeH, midY: Math.round((foeH + rowY - ch) / 2) + 4, side: wide ? Math.max(12, W / 2 - 420) : 10 };
    board.style.setProperty('--cw', w + 'px'); board.style.setProperty('--ch', ch + 'px'); board.style.setProperty('--face', face + 'px');
    L.stock = [W / 2 - w - 10, L.midY]; L.pile = [W / 2 + 10, L.midY];
    spots.style.transform = `translate(${L.pile[0]}px, ${L.pile[1]}px)`;
    count.style.transform = `translate(${L.stock[0] - 44}px, ${L.midY + ch / 2 - 10}px)`;
    row.style.top = rowY + 'px'; row.style.left = row.style.right = (wide ? Math.max(12, W / 2 - 300) : 10) + 'px';
    them.style.transform = `translate(${L.side}px, 8px)`;
  }
  function layout() {
    const D = G.D, { w, ch } = L, placed = new Set(), over = D.phase === 'done';
    const put = (c, x, y, z, up, cls = '') => {
      const el = cards[c]; placed.add(c);
      el.classList.toggle('up', up);
      for (const k of ['is-meld', 'is-picked', 'is-new', 'is-foe', 'is-took']) el.classList.toggle(k, cls.includes(k));
      placeCard(el, x, y, z);
    };
    // yours
    const a = arrange(D.hands[0]), flat = [...a.melds.flatMap((m, g) => m.map(c => ({ c, g }))), ...a.dead.map(c => ({ c, g: -1 }))];
    const cut = L.wide ? flat.length : splitAt(flat), lines = [flat.slice(0, cut), flat.slice(cut)].filter(r => r.length);
    lines.forEach((r, i) => {
      const gap = w * .16, breaks = r.filter((t, k) => k && t.g !== r[k - 1].g).length;
      const step = Math.min(w * 1.02, (L.W - 2 * 10 - w - gap * breaks) / Math.max(1, r.length - 1));
      let x = L.W / 2 - (step * (r.length - 1) + w + gap * breaks) / 2;
      r.forEach((t, k) => {
        if (k) x += step + (t.g !== r[k - 1].g ? gap : 0);
        const up = G.sel === t.c;
        put(t.c, x, L.handY + (lines.length === 1 && !L.wide ? L.rowStep : i * L.rowStep) - (up ? w * .26 : 0), 40 + i * 20 + k, true, `${t.g >= 0 ? 'is-meld ' : ''}${up ? 'is-picked ' : ''}${justGot === t.c ? 'is-new ' : ''}${D.took === t.c ? 'is-took' : ''}`);
      });
    });
    const now = JSON.stringify(a.melds);
    if (D.phase === 'discard' && D.turn === 0 && a.melds.flat().includes(justGot) && now !== melded) { sfx.score(a.melds.length * 2); haptic(16); }
    melded = now;
    // theirs: a fan of backs, turned over once the hand is done
    const f = over && D.end.shown ? [...D.end.shown[1].melds.flat(), ...D.end.shown[1].laid.map(l => l.c), ...D.end.shown[1].dead] : D.hands[1];
    const x0 = L.side + L.face + 22, room = Math.min(L.W - x0 - 10 - w, w * .55 * 9 + (over ? w * 2 : 0)), fs = room / Math.max(1, f.length - 1);
    f.forEach((c, k) => put(c, (L.wide ? L.W / 2 - room / 2 - w / 2 : x0) + k * fs, over ? 10 : L.foeH - 8 - ch, 5 + k, over, 'is-foe'));
    // the pile and the stock
    D.pile.forEach((c, k) => { const t = D.pile.length - 1 - k; put(c, L.pile[0] + (t > 1 ? 0 : t ? -1 : 0), L.pile[1] + Math.min(t, 2) * 2, 1 + Math.min(k, 60) * .01, true); if (t > 2) cards[c].style.zIndex = 0; });
    D.stock.forEach((c, k) => { const t = D.stock.length - 1 - k; put(c, L.stock[0], L.stock[1] + Math.min(t, 3) * 2, 1, false); });
    D.pile.slice(-2).forEach((c, k) => { cards[c].dataset.z = 2 + k; if (!cards[c]._land) cards[c].style.zIndex = 2 + k; });
    // only the top of the stock can be reached with the arrow keys (core/a11y.js)
    cards.forEach((el, c) => el.classList.toggle('is-stock', c === D.stock.at(-1)));
    D.stock.slice(-3).forEach((c, k) => { cards[c].dataset.z = 2 + k; if (!cards[c]._land) cards[c].style.zIndex = 2 + k; });
  }
  // where to break the hand over two rows: near the middle, not through a meld
  function splitAt(flat) {
    const n = flat.length; let cut = Math.ceil(n / 2), cost = 99;
    for (let i = n - 7; i <= 7; i++) { const c = Math.abs(i - n / 2) + (flat[i - 1]?.g >= 0 && flat[i]?.g === flat[i - 1].g ? 3 : 0); if (i > 0 && c < cost) { cost = c; cut = i; } }
    return cut;
  }
  function paintTable() {
    const D = G.D, live = sh.live(), mine = live && D.turn === 0 && D.phase !== 'done', T = foe();
    if (them.dataset.art !== T.art) { them.dataset.art = T.art; them.querySelector('.rm-face').innerHTML = animalSVG(T.art); row.querySelector('.rm-face').innerHTML = critterAgainst(T.art); }
    them.querySelector('strong').textContent = T.foe; them.querySelector('.rm-tag span').textContent = G.scores[1];
    row.querySelector('.rm-tag span').textContent = G.scores[0];
    them.classList.toggle('is-turn', live && D.turn === 1 && D.phase !== 'done'); row.classList.toggle('is-turn', mine);
    board.classList.toggle('is-draw', mine && D.phase === 'draw');
    count.textContent = D.stock.length;
    const picking = mine && D.phase === 'discard', left = picking && G.sel != null ? after(D.hands[0], G.sel) : 99;
    throwBtn.hidden = !picking || G.sel == null;
    knockBtn.hidden = left > KNOCK; knockBtn.textContent = left ? `Knock, ${left} left` : 'Gin!';
    say.hidden = !throwBtn.hidden;
    say.textContent = D.phase === 'done' ? '' : !mine ? (vs ? `Waiting for ${T.foe}` : `${T.foe} is thinking`) : D.phase === 'draw' ? 'Your go: take a card' : lowest() <= KNOCK ? 'Throw one. You can knock!' : 'Now throw one away';
  }
  function render() { layout(); paintTable(); sh.paint(); }

  // ---------- the flow of a hand ----------
  function deal() {
    board.classList.add('no-anim'); measure();
    cards.forEach(el => { el.classList.remove('up'); el.style.transform = `translate(${L.stock[0]}px, ${L.stock[1]}px)`; el.dataset.t = ''; });
    void board.offsetWidth; board.classList.remove('no-anim');
    const hand = [...G.D.hands[0], ...G.D.hands[1]];
    hand.forEach((c, i) => { cards[c].style.transitionDelay = (i % 10) * 45 + 'ms'; });
    melded = JSON.stringify(arrange(G.D.hands[0]).melds);
    sfx.shuffle(); render(); sh.save();
    setTimeout(() => hand.forEach(c => { cards[c].style.transitionDelay = ''; }), 900);
    if (G.D.turn === 1) step(1200);
  }
  // the animal's turn, a beat at a time
  function step(wait = 650) {
    clearTimeout(timer);
    const D = G.D, mine = G;
    if (!sh.live() || D.phase === 'done' || D.turn !== 1 || (vs && !vs.waiting())) return;
    timer = setTimeout(() => {
      if (mine !== G || sh.closed()) return;
      const theirs = vs?.next();
      if (D.phase === 'draw') {
        const take = vs ? theirs[0] === 'p' : wantsPile(D, G.level, cast()); sh.start(); draw(D, take);
        if (take) { sfx.flip(); toast(`${foe().foe} took the ${name(D.took)}`); } else sfx.deal();
        render(); sh.save(); step(take ? 1000 : 700);
      } else {
        const m = vs ? { c: theirs[1], down: theirs[0] === 'k' } : chooseDiscard(D, G.level, cast()); discard(D, m.c, m.down);
        sfx.place(); if (D.phase === 'done') knocked();
        render(); sh.save();
        cards[m.c].classList.add('pop');
        if (D.phase === 'done') ending(); else if (vs) step();
      }
    }, wait);
  }
  const NAMES = ['ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'jack', 'queen', 'king'];
  const name = (c) => `${NAMES[rank(c)]} of ${['spades', 'hearts', 'diamonds', 'clubs'][suit(c)]}`;

  function tap(c) {
    const D = G.D;
    if (!sh.live() || D.turn !== 0 || D.phase === 'done') return;
    if (D.phase === 'draw') {
      if (D.stock.includes(c)) take(false); else if (D.pile.includes(c)) take(true);
      else if (D.hands[0].includes(c)) { sfx.nope(); toast('Take a card first'); }
      return;
    }
    if (!D.hands[0].includes(c)) return;
    if (c === D.took) { sfx.nope(); replay(cards[c], 'shake'); toast('You can’t throw back the card you just took'); return; }
    if (G.sel === c) return put(false);
    G.sel = c; sfx.pick(); render(); sh.save();
  }
  function take(fromPile) {
    sh.start(); vs?.send([fromPile ? 'p' : 's']);
    justGot = draw(G.D, fromPile); G.sel = null;
    sfx.flip(); render(); sh.save();
  }
  function put(down) {
    const D = G.D, c = G.sel;
    if (!sh.live() || D.turn !== 0 || D.phase !== 'discard' || c == null || c === D.took) return;
    if (down && after(D.hands[0], c) > KNOCK) return;
    G.sel = null; justGot = null; vs?.send([down ? 'k' : 'd', c]);
    discard(D, c, down);
    sfx.place(); if (down) knocked();
    render(); sh.save(); cards[c].classList.add('pop');
    if (D.phase === 'done') ending(); else step(800);
  }
  function knocked() { sfx.clack(); setTimeout(() => { if (!sh.closed()) sfx.clack(); }, 130); haptic([24, 60, 24]); }

  function ending() {
    clearTimeout(timer);
    const E = G.D.end;
    if (E.by === 1 || E.kind === 'undercut') bubble(E.kind === 'undercut' ? (E.winner ? 'Ha!' : 'Oh no') : E.kind === 'gin' ? 'Gin!' : 'Knock knock');
    timer = setTimeout(() => { if (!sh.closed()) endHand(); }, 1700);
  }
  function bubble(t) { const b = them.querySelector('.rm-say'); b.textContent = t; b.hidden = false; replay(b, 'on'); setTimeout(() => { b.hidden = true; }, 1800); }
  function endHand() {
    if (!sh.live()) return;
    const D = G.D, E = D.end;
    if (!D.counted) {
      D.counted = true;
      if (E.winner >= 0) G.scores[E.winner] += E.points;
      G.sheet.push(E.winner < 0 ? [0, 0] : E.winner ? [0, E.points] : [E.points, 0]);
      if (E.kind === 'gin' && !E.winner && !vs?.local) noteFeat('rummy.gin', 1, 'add');
      if (E.kind === 'undercut' && !E.winner && !vs) noteFeat('rummy.undercut', 1, 'add');
      if (E.winner === 0) { sfx.score(6); haptic(24); }
    }
    paintTable(); sh.save();
    showHand();
  }
  // the end of a hand: both hands face up, and what they were worth
  function showHand() {
    const D = G.D, E = D.end, T = foe().foe, won = Math.max(...G.scores) >= foe().target;
    const who = E.by === 0 ? 'You' : T;
    const title = { gin: `${who} went gin.`, knock: `${who} knocked.`, undercut: E.winner ? `${T} undercut you.` : `You undercut ${T}.`, draw: 'The stock ran out.' }[E.kind];
    const why = { gin: `${GIN} for gin, and all the other hand had left.`, knock: 'The difference between what was left over.', undercut: `${UNDERCUT} for having no more left than the one who knocked, and the difference.`, draw: 'Nobody scores this time.' }[E.kind];
    const mini = (c, cls = '') => h('div', { class: 'rm-mini ' + cls }, h('div', { class: 'card up', html: cardHTML(c) }));
    const line = (p) => { const s = E.shown[p]; return h('div', { class: 'rm-show' },
      h('span', { class: 'mono' }, p ? T : 'You', h('b', {}, s.left ? `${s.left} left` : 'none left')),
      h('div', { class: 'rm-cards' }, ...s.melds.map(m => h('div', { class: 'rm-group is-meld' }, m.slice().sort((a, b) => rank(a) - rank(b) || a - b).map(c => mini(c)))),
        s.laid.length ? h('div', { class: 'rm-group is-laid' }, s.laid.map(l => mini(l.c))) : null,
        s.dead.length ? h('div', { class: 'rm-group' }, s.dead.slice().sort(bySuit).map(c => mini(c))) : null)); };
    sheet = modal({ owner: root, stamp: E.winner < 0 ? 'No score' : `+${E.points} ${E.winner ? 'to ' + T : 'to you'}`, title,
      body: h('div', {}, E.shown ? h('div', { class: 'rm-shows' }, line(0), line(1)) : null, h('p', {}, why + (E.shown?.some(s => s.laid.length) ? ' Dashed cards were added to the other hand’s sets and runs.' : '')),
        h('p', { class: 'mono' }, `You ${G.scores[0]} · ${T} ${G.scores[1]} · first to ${foe().target}`)),
      buttons: [won ? { label: 'Finish', kind: 'btn--teal', onClick: finish } : { label: 'Next hand', kind: 'btn--teal', onClick: nextHand }] });
  }
  function nextHand() {
    if (!sh.live()) return;
    G.D = newDeal(G.seed, G.D.n + 1); if (vs?.seat) G.D = mirror(G.D); G.sel = null; justGot = null; deal();
  }
  function finish() {
    if (!sh.live()) return;
    const [a, b] = G.scores, line = `You ${a} · ${foe().foe} ${b}`;
    if (vs) sh.win({ line, delay: 200 });
    else if (a > b) sh.win({ title: 'Your game.', stamp: b === 0 ? 'Shut out' : 'Winner', fewest: G.sheet.length, countName: G.sheet.length === 1 ? 'hand' : 'hands', line, delay: 200 });
    else sh.lose({ title: `${foe().foe} wins.`, body: h('div', {}, h('p', {}, line), h('p', {}, 'Knocking early with a few points left often beats waiting for a perfect hand.')), delay: 200 });
    paintTable();
  }
  function showScores() {
    const tr = (cells, cls = '') => h('tr', { class: cls }, cells.map((c, i) => h(i ? 'td' : 'th', {}, String(c))));
    modal({ owner: root, title: 'Scores', body: h('div', {}, h('table', { class: 'rm-sheet mono' }, h('thead', {}, tr(['', 'You', foe().foe])),
      h('tbody', {}, ...G.sheet.map((r, i) => tr([i + 1, r[0] || '–', r[1] || '–'])).slice(-7), tr(['all', ...G.scores], 'is-total'))), h('p', {}, `First to ${foe().target} wins.`)),
      buttons: [{ label: 'Back', dismiss: true }] });
  }

  function hint() {
    const D = G.D;
    if (D.turn !== 0 || D.phase === 'done') return false;
    if (D.phase === 'draw') { const p = wantsPile(D, 'hard'); replay(cards[p ? D.pile.at(-1) : D.stock.at(-1)], 'hint'); return; }
    const m = chooseDiscard(D, 'hard');
    G.sel = m.c; render(); replay(cards[m.c], 'hint');
    if (m.down) toast(after(D.hands[0], m.c) ? 'Throw this and knock' : 'Throw this for gin');
  }

  if (vs) vs.wake = () => { if (G.D.phase !== 'done') step(500); };
  const ro = new ResizeObserver(() => { if (!L.W || (L.W === board.clientWidth && L.H === board.clientHeight)) return; board.classList.add('no-anim'); measure(); render(); requestAnimationFrame(() => board.classList.remove('no-anim')); });
  ro.observe(board);
  requestAnimationFrame(() => {
    if (sh.closed()) return;
    if ((G.state === 'ready' || vs) && !G.D.goes && G.D.phase === 'draw' && G.D.stock.length === 31) return deal();
    board.classList.add('no-anim'); measure(); melded = JSON.stringify(arrange(G.D.hands[0]).melds); render(); requestAnimationFrame(() => board.classList.remove('no-anim'));
    if (vs?.over) return; if (G.D.phase === 'done') { if (G.D.counted) showHand(); else ending(); } else step();
  });
  return () => { clearTimeout(timer); ro.disconnect(); sh.dispose(); };
}
