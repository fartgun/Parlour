// Masquerade: everyone at the ball came with a secret guest. Ask questions to
// find out who your opponent came with before they find yours. Rules and the
// animals' wits live in rules.js, the guests' portraits in guests.js.
import { h, modal } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { animalSVG } from '../../core/cardbacks.js';
import { setting } from '../../core/settings.js';
import { noteFeat } from '../../core/achievements.js';
import { LEVELS, QUESTIONS, rng, question, newBall, left, ask, ruleOut, name, useful, think, describe } from './rules.js';
import { mirror } from './versus.js';
import { guestSVG, backMask } from './guests.js';

const HINTS = { easy: null, medium: 4, hard: 2 };
const usable = (g) => g.B && Array.isArray(g.B.guests) && Array.isArray(g.B.secret) && LEVELS[g.level];
const cap = (t) => t[0].toUpperCase() + t.slice(1);

// The animal's turn, with chance drawn from the save so a ball repeats.
function foeTurn(G) {
  const B = G.B, m = think(B, 1, G.level, rng(G.seed + 7919 * (B.asked[1].length + 1)));
  if ('name' in m) return { guess: m.name, yes: name(B, m.name) };
  const a = ask(B, m.ask); ruleOut(B, 1, a.gone);
  return B.asked[1].at(-1);
}
function fresh(level) {
  const seed = Math.floor(Math.random() * 2 ** 31), G = { level, seed, B: newBall(seed, level), time: 0, state: 'ready', hintsUsed: 0 };
  if (G.B.turn === 1) foeTurn(G); // on Hard they've already asked when you sit down
  return G;
}

const INTRO_GUEST = { animal: 'fox', mask: 'teal', hat: 'crown', neck: 'none' };
const INTRO = [
  { art: guestSVG(INTRO_GUEST, 'mq-mini'), text: 'You each came to the ball with a secret guest.' },
  { art: '<div class="intro-row mq-minichips"><b>Crown?</b><b>Mask?</b></div>', text: 'Take turns to ask a yes or no question. Guests it can’t be are turned over.' },
  { art: `<div class="intro-row mq-minirow">${guestSVG({ animal: 'cat', mask: 'none', hat: 'none', neck: 'bow' })}<span>${backMask}</span></div>`, text: 'Sure who it is? Tap them and name them. A wrong name costs your turn.' },
];

// a ball with a friend, from your chair
const against = ({ S, seat, over }) => ({ level: 'medium', B: seat ? mirror(S.B) : structuredClone(S.B), time: 0, state: over ? 'won' : 'playing', hintsUsed: 0 });

export function mount(root, { exit, vs }) {
  let G = vs ? against(vs) : loadGame('masquerade', usable, fresh);
  let timers = [], naming = false, tip = '', busy = false, closeAsk = null;
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const byHand = () => !vs && setting('masqueradeByHand');
  const foe = () => (vs?.foe || LEVELS[G.level]).foe;

  const face = h('div', { class: 'mq-face' }), foeTag = h('span', { class: 'mq-tag' });
  const who = h('b', {}), line = h('span', {});
  const bubble = h('div', { class: 'mq-bubble', 'aria-live': 'polite' }, who, line);
  const mine = h('div', { class: 'mq-mine' });
  const grid = h('div', { class: 'mq-grid' });
  const main = h('div', { class: 'mq-main' }, grid);
  const field = h('div', { class: 'mq-field' }, h('div', { class: 'mq-top' }, h('div', { class: 'mq-foe' }, face, foeTag), bubble, mine), main);
  let guests = [];

  const sh = gameShell(root, {
    id: 'masquerade', title: 'Masquerade', noun: 'ball', levels: LEVELS, exit, field, vs,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: hint, busy: () => busy, intro: INTRO,
    extra: [{ id: 'ask', icon: 'more', label: 'Ask', onClick: () => showQuestions() }, { id: 'name', icon: 'flag', label: 'Name', onClick: () => setNaming(!naming) }],
    stats: () => [['time', fmtTime(G.time)], ['asked', G.B.asked[0].length], ['left', left(G.B, 0).length]],
    onNew: () => { stop(); build(); draw(); guests.forEach((el, i) => { el.style.animationDelay = i * 22 + 'ms'; replay(el, 'is-in'); }); },
    onPaint: () => { root.classList.toggle('mq-live', G.state !== 'ready'); },
  });
  function stop() { timers.forEach(clearTimeout); timers = []; busy = false; naming = false; tip = ''; closeAsk?.(); closeAsk = null; }

  // ---------- drawing ----------
  function build() {
    guests = G.B.guests.map((g, i) => h('button', { class: 'mq-guest', onclick: () => tapGuest(i) },
      h('span', { class: 'mq-pic', html: guestSVG(g) }), h('span', { class: 'mq-over', html: backMask }), i === G.B.secret[0] ? h('span', { class: 'mq-yours' }, 'Yours') : null));
    grid.replaceChildren(...guests);
    face.innerHTML = animalSVG((vs?.foe || LEVELS[G.level]).art);
    mine.innerHTML = guestSVG(G.B.guests[G.B.secret[0]]);
    mine.append(h('span', { class: 'mq-tag' }, 'Yours'));
    mine.setAttribute('role', 'img'); mine.setAttribute('aria-label', 'You came with ' + describe(G.B.guests[G.B.secret[0]]));
    fit();
  }
  // however many across lets the guests be drawn largest
  function fit() {
    const W = main.clientWidth - 16, H = main.clientHeight - 16, n = guests.length, gap = 6;
    if (W < 50 || H < 50) return;
    let best = null;
    for (let c = 3; c <= 10; c++) {
      const r = Math.ceil(n / c), w = (W - gap * (c - 1)) / c, t = (H - gap * (r - 1)) / r, size = Math.min(w / 64, t / 84);
      if (!best || size > best.size + (n % c ? .02 : -.02)) best = { c, size, w: Math.min(w, size * 64 * 1.3, 150), t: Math.min(t, size * 84 * 1.12, 180) };
    }
    grid.style.gridTemplateColumns = `repeat(${best.c}, ${Math.floor(best.w)}px)`;
    grid.style.gridAutoRows = Math.floor(best.t) + 'px';
  }
  function draw() {
    const B = G.B, over = B.winner >= 0;
    guests.forEach((el, i) => {
      const own = i === B.secret[0], out = B.out[0].includes(i) && !own, them = over && i === B.secret[1];
      el.classList.toggle('is-out', out && !them); el.classList.toggle('is-own', own); el.classList.toggle('is-them', them);
      el.setAttribute('aria-label', cap(describe(B.guests[i])) + (own ? ', yours' : out ? ', ruled out' : ''));
    });
    grid.classList.toggle('is-naming', naming);
    foeTag.textContent = foe(); bubble.dataset.who = '';
    talk();
    const mineTurn = sh.live() && B.turn === 0 && !busy;
    sh.play.btns.ask.disabled = sh.play.btns.name.disabled = !mineTurn;
    sh.play.btns.ask.classList.toggle('is-next', mineTurn && !naming);
    sh.play.btns.name.setAttribute('aria-pressed', String(naming));
  }
  // what was said last, and how it was answered
  function talk() {
    const B = G.B, over = B.winner >= 0;
    let w = '', t = '';
    if (over) { w = foe(); t = B.winner === 0 ? 'You found my guest!' : 'Found yours!'; }
    else if (tip) { w = 'Hint'; t = tip; }
    else if (naming) { w = 'You'; t = 'Tap the guest you want to name.'; }
    else if (B.turn === 1 || busy) {
      const a = B.asked[0].at(-1);
      w = foe(); t = !a ? '…' : a.id ? (a.yes ? 'Yes. ' + question(a.id).yes : 'No. ' + question(a.id).no) + '.' : 'No, not that one!';
    } else {
      const a = B.asked[1].at(-1);
      if (!a) { w = foe(); t = 'You ask first.'; }
      else { w = foe() + ' asked'; t = (a.id ? question(a.id).text : 'Is it ' + describe(B.guests[a.guess]) + '?') + (a.yes ? ' Yes.' : ' No.') + ` That leaves ${left(B, 1).length}.`; }
    }
    who.textContent = w; line.textContent = t;
  }

  // ---------- your turn ----------
  const myTurn = () => sh.live() && !busy && G.B.turn === 0;
  function setNaming(on) { if (!myTurn()) return; naming = on; tip = ''; sfx.tap(); draw(); }
  function showQuestions() {
    if (!myTurn()) return;
    sfx.open(); naming = false; draw();
    const known = Object.fromEntries(G.B.asked[0].filter(a => a.id).map(a => [a.id, a.yes]));
    // a question whose answer the table already gives is no use, so it's greyed
    const use = new Set(useful(G.B, 0).map(x => x.q.id));
    const groups = [...new Set(QUESTIONS.map(q => q.group))];
    const body = h('div', { class: 'mq-ask' }, groups.map(g => h('div', { role: 'group', 'aria-label': g }, h('h3', {}, g),
      h('div', { class: 'mq-chips' }, QUESTIONS.filter(q => q.group === g).map(q => {
        const said = known[q.id];
        return h('button', { class: 'mq-chip' + (said === undefined ? '' : said ? ' is-yes' : ' is-no'), disabled: said !== undefined || !use.has(q.id), 'aria-label': said === undefined ? q.text : said ? q.yes : q.no,
          onclick: () => { closeAsk?.(); closeAsk = null; put(q.id); } }, q.chip);
      })))));
    closeAsk = modal({ owner: root, title: 'Ask', body, buttons: [{ label: 'Not yet', dismiss: true }] });
  }
  function put(id) {
    if (!myTurn()) return;
    tip = ''; sh.mark(); vs?.send(['a', id]);
    const a = ask(G.B, id, 0);
    if (!byHand()) ruleOut(G.B, 0, a.gone);
    sfx.place(); haptic(a.yes ? [10, 30, 10] : 10);
    said(byHand() ? 0 : a.gone.length);
  }
  function tapGuest(i) {
    if (!myTurn() || i === G.B.secret[0]) { sfx.tap(); return; }
    const out = G.B.out[0].includes(i);
    if (naming) { if (!out) nameGuest(i); else sfx.nope(); return; }
    if (byHand()) { // turning them over is up to you
      if (out) G.B.out[0] = G.B.out[0].filter(x => x !== i); else G.B.out[0].push(i);
      tip = ''; sh.start(); sfx.flip(); haptic(6); draw(); sh.paint(); sh.save();
      return;
    }
    if (out) { sfx.tap(); return; }
    sfx.pick();
    modal({ owner: root, title: 'This one?', body: h('div', {}, h('div', { class: 'mq-big', html: guestSVG(G.B.guests[i]) }), h('p', {}, `Did ${foe()} come with ${describe(G.B.guests[i])}?`)),
      buttons: [{ label: 'Name them', kind: 'btn--tomato', onClick: () => nameGuest(i) }, { label: 'Not yet', dismiss: true }] });
  }
  function nameGuest(i) {
    if (!myTurn()) return;
    naming = false; tip = ''; sh.mark(); vs?.send(['n', i]);
    if (name(G.B, i, 0)) {
      const n = G.B.asked[0].length;
      draw(); replay(guests[i], 'is-found'); sfx.peak(); haptic([20, 40, 30]);
      if (n <= 4 && !vs) noteFeat('masquerade.quick', 1, 'add');
      sh.win({ title: 'Unmasked!', stamp: 'Found out', fewest: n, countName: n === 1 ? 'turn' : 'turns', line: `${foe()} came with ${describe(G.B.guests[i])}.`, delay: 1000 });
      return;
    }
    sfx.nope(); haptic([14, 40, 14]);
    said(1);
  }
  // the answer has been given: cards turn over, and then it's their go
  function said(turned) {
    busy = true;
    for (let i = 0; i < Math.min(turned, 6); i++) later(() => sfx.flip(), 180 + i * 70);
    draw(); replay(bubble, 'is-new'); sh.paint(); sh.save();
    later(theirs, 1900);
  }
  function friendTurn([kind, v]) {
    if (kind === 'n') name(G.B, v, 1); else ruleOut(G.B, 1, ask(G.B, v, 1).gone);
    return G.B.asked[1].at(-1);
  }
  function theirs() {
    busy = false;
    if (sh.closed() || !sh.live() || G.B.turn !== 1) { draw(); return; }
    if (vs && !vs.waiting(2200)) { draw(); return; }
    const a = vs ? friendTurn(vs.next()) : foeTurn(G);
    draw(); replay(bubble, 'is-new'); replay(face, 'is-talking'); sfx.tap(); haptic(8);
    if (G.B.winner === 1) {
      sh.lose({ title: 'They found yours!', stamp: 'Unmasked', delay: 1000, body: `${foe()} named your guest. Theirs was ${describe(G.B.guests[G.B.secret[1]])}.` });
      later(() => replay(guests[G.B.secret[1]], 'is-found'), 300);
      return;
    }
    if (a.guess != null) sfx.pick();
    sh.paint(); sh.save();
  }
  function hint() {
    if (!myTurn()) return false;
    const room = left(G.B, 0), best = useful(G.B, 0)[0];
    naming = false;
    if (room.length === 1) { tip = 'It can only be one guest now.'; replay(guests[room[0]], 'is-hint'); }
    else if (!best) { sfx.nope(); return false; }
    else tip = `Try “${best.q.text}”`;
    draw(); replay(bubble, 'is-new');
  }

  if (vs) vs.wake = () => { if (!busy) theirs(); };
  const ro = new ResizeObserver(fit);
  ro.observe(main);
  build(); draw(); sh.paint();
  // left while they were thinking? they carry on from there
  if (sh.live() && G.B.turn === 1) { busy = true; draw(); later(theirs, 1200); }
  return () => { stop(); ro.disconnect(); root.classList.remove('mq-live'); sh.dispose(); };
}
