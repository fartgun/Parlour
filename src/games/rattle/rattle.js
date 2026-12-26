// Rattle: roll five dice up to three times, keep the good ones, and fill
// thirteen boxes before an animal fills its own. Rules live in rules.js.
import { h, toast } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { animalSVG } from '../../core/cardbacks.js';
import { critterAgainst } from '../../core/critters.js';
import { noteFeat } from '../../core/achievements.js';
import { mirror, keepBits, keepFrom } from './versus.js';
import { LEVELS, ROUNDS, ROLLS, BONUS, BONUS_AT, BOXES, rng, newGame, roll, points, upper, total, write, bestBox, chooseKeep } from './rules.js';

const HINTS = { easy: null, medium: 8, hard: 4 };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const TUMBLE = 420;
const PIPS = [[], [4], [2, 6], [2, 4, 6], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const dieSVG = (v) => `<svg viewBox="0 0 100 100" aria-hidden="true">${PIPS[v].map(p => `<circle cx="${24 + p % 3 * 26}" cy="${24 + Math.floor(p / 3) * 26}" r="${v === 1 ? 14 : 10}"/>`).join('')}</svg>`;

const mini = (vs, keep = []) => `<div class="intro-row rt-minis">${vs.map((v, i) => `<i class="rt-die${keep.includes(i) ? ' is-kept' : ''}">${dieSVG(v)}</i>`).join('')}</div>`;
const INTRO = [
  { art: mini([5, 2, 5], [0, 2]), text: 'Roll, then tap the dice you want to keep. You get three rolls a turn.' },
  { art: '<div class="rt-minibox"><span>Full house</span><b class="mono">25</b></div>', text: 'Tap a box to see it, then write your score in. Each box is used once, even for 0.' },
  { art: mini([3, 3, 3]), text: `Three of each number is ${BONUS_AT}, and that earns ${BONUS} more. The bigger total wins.` },
];

const usable = (g) => g.D && Array.isArray(g.D.card) && Array.isArray(g.D.dice);
const fresh = (level) => ({ level, seed: Math.floor(Math.random() * 2 ** 31), D: newGame(), sel: -1, time: 0, state: 'ready', hintsUsed: 0 });

// a game with a friend, with your card first
const against = ({ S, seat, over }) => ({ level: 'easy', seed: S.seed, D: seat ? mirror(S.D) : structuredClone(S.D), sel: -1, time: 0, state: over ? 'won' : 'playing', hintsUsed: 0 });

export function mount(root, { exit, vs }) {
  let G = vs ? against(vs) : loadGame('rattle', usable, fresh);
  let timer = null, spin = null, rolling = false, last = -1;
  const foe = () => vs?.foe || LEVELS[G.level];

  const side = (cls) => h('div', { class: 'rt-side ' + cls }, h('span', { class: 'rt-pic' }), h('strong', {}), h('b', { class: 'mono' }));
  const you = side('is-you'), them = side('is-foe');
  const boxes = BOXES.map((name, i) => h('button', { class: 'rt-box', 'data-i': i, onclick: () => pick(i) },
    h('span', { class: 'rt-name' }, name), h('span', { class: 'rt-foe mono' }), h('b', { class: 'rt-mine mono' })));
  const bonus = h('div', { class: 'rt-box is-bonus' }, h('span', { class: 'rt-name' }, 'Bonus'), h('span', { class: 'rt-foe mono' }), h('b', { class: 'rt-mine mono' }));
  const card = h('div', { class: 'rt-card' }, h('div', { class: 'rt-col' }, ...boxes.slice(0, 6), bonus), h('div', { class: 'rt-col' }, ...boxes.slice(6)));
  const dice = Array.from({ length: 5 }, (_, i) => h('button', { class: 'rt-die', 'data-i': i, onclick: () => keep(i) }));
  const say = h('div', { class: 'rt-say' });
  const tray = h('div', { class: 'rt-tray' }, dice);
  const field = h('div', { class: 'rt-field' }, h('div', { class: 'rt-top' }, you, them), card, say, tray);

  const sh = gameShell(root, {
    id: 'rattle', title: 'Rattle', noun: 'game', levels: LEVELS, exit, field, vs, intro: INTRO,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: hint, busy: () => rolling,
    extra: [{ id: 'roll', icon: 'dice', label: 'Roll', onClick: () => throwDice() }, { id: 'write', icon: 'check', label: 'Write', onClick: () => put() }],
    stats: () => [['time', fmtTime(G.time)], ['round', `${Math.min(G.D.round + 1, ROUNDS)}/${ROUNDS}`]],
    onNew: () => { clearTimeout(timer); clearInterval(spin); rolling = false; last = -1; draw(); },
    onPaint: () => {
      if (!sh?.play) return;
      const { roll: r, write: w } = sh.play.btns, mine = myGo(), left = ROLLS - G.D.rolls;
      let badge = r.querySelector('.play-badge'); if (!badge) { badge = h('span', { class: 'play-badge mono' }); r.append(badge); }
      badge.textContent = mine ? left : ROLLS;
      r.disabled = !mine || rolling || !left; w.disabled = !mine || rolling || G.sel < 0;
      r.classList.toggle('btn--teal', mine && !rolling && left === ROLLS); w.classList.toggle('btn--mustard', mine && G.sel >= 0);
      if (!vs) sh.play.btns.hint.disabled ||= !mine || rolling;
    },
  });
  const myGo = () => sh.live() && !G.D.over && G.D.who === 0;

  // ---------- drawing ----------
  function draw() {
    const D = G.D, T = foe(), mine = myGo(), rolled = D.rolls > 0;
    if (them.dataset.art !== T.art) { them.dataset.art = T.art; them.firstChild.innerHTML = animalSVG(T.art); you.firstChild.innerHTML = critterAgainst(T.art); }
    them.children[1].textContent = T.foe; you.children[1].textContent = vs?.you || 'You';
    const a = total(D.card[0]), b = total(D.card[1]);
    you.lastChild.textContent = a; them.lastChild.textContent = b;
    you.classList.toggle('is-turn', mine); them.classList.toggle('is-turn', sh.live() && !D.over && D.who === 1);
    boxes.forEach((el, i) => {
      const v = D.card[0][i], f = D.card[1][i], could = mine && rolled && !rolling && v == null ? points(i, D.dice) : null;
      el.children[1].textContent = f ?? ''; el.children[2].textContent = v ?? could ?? '';
      el.classList.toggle('is-done', v != null); el.classList.toggle('is-could', could != null); el.classList.toggle('is-nil', could === 0);
      el.classList.toggle('is-sel', G.sel === i && mine); el.classList.toggle('is-last', last === i);
      el.disabled = v != null || !mine;
      el.setAttribute('aria-label', `${BOXES[i]}: ${v != null ? `you have ${v}` : could != null ? `worth ${could} now` : 'open'}${f != null ? `, ${T.foe} has ${f}` : ''}`);
    });
    [0, 1].forEach(p => { const u = upper(D.card[p]); bonus.children[p ? 1 : 2].textContent = u >= BONUS_AT ? '+' + BONUS : p ? '' : `${u}/${BONUS_AT}`; });
    bonus.classList.toggle('is-done', upper(D.card[0]) >= BONUS_AT);
    tray.classList.toggle('is-foe', D.who === 1 && !D.over); tray.classList.toggle('is-idle', !rolled);
    dice.forEach((el, i) => {
      if (!rolling || D.keep[i]) face(el, D.dice[i]);
      el.classList.toggle('is-kept', rolled && D.keep[i]);
      el.disabled = !mine || !rolled || rolling || D.rolls >= ROLLS;
      el.setAttribute('aria-label', `Die ${i + 1}: ${D.dice[i]}${D.keep[i] ? ', kept' : ''}`); el.setAttribute('aria-pressed', String(!!D.keep[i]));
    });
    say.textContent = D.over || !sh.live() ? '' : D.who === 1 ? (vs && !rolling && !D.rolls && !vs.waiting() ? `Waiting for ${T.foe}` : `${T.foe} is rolling`) : !rolled ? (vs?.you ? `${vs.you}: roll the dice` : 'Your go: roll the dice') : rolling ? '' : D.rolls < ROLLS ? 'Tap dice to keep, or pick a box' : 'Pick a box to write in';
    sh.paint();
  }
  function face(el, v) { if (el.dataset.v !== String(v)) { el.dataset.v = v; el.innerHTML = dieSVG(v); } }

  // ---------- rolling ----------
  function tumble(then) {
    const D = G.D, mine = G;
    rolling = true;
    roll(D, G.seed);
    sfx.tiles(); draw();
    const loose = dice.filter((_, i) => D.rolls === 1 || !D.keep[i]);
    loose.forEach((el, k) => { el.style.setProperty('--turn', (k % 2 ? 1 : -1) * (260 + k * 40) + 'deg'); if (!calm.matches) replay(el, 'is-rolling'); });
    let n = 0; clearInterval(spin);
    // sounds and flickering faces only; what was rolled is already settled
    spin = setInterval(() => { n++; loose.forEach((el, k) => face(el, (n + k * 2) % 6 + 1)); }, 70);
    clearTimeout(timer);
    timer = setTimeout(() => {
      clearInterval(spin); if (sh.closed() || mine !== G) return;
      rolling = false; sfx.clack(); draw();
      if (points(11, D.dice)) { sfx.peak(); haptic([20, 40, 30]); toast('Five alike!'); if (D.who === 0 && !vs?.local) noteFeat('rattle.five', 1, 'add'); }
      then?.();
    }, calm.matches ? 60 : TUMBLE);
  }
  function throwDice() {
    const D = G.D;
    if (!myGo() || rolling || D.rolls >= ROLLS) return;
    if (D.rolls && D.keep.every(Boolean)) { sfx.nope(); toast('Every die is kept. Let one go to roll again'); return; }
    sh.start(); G.sel = -1; last = -1; vs?.send(['r', D.rolls ? keepBits(D.keep) : 0]);
    haptic(14); tumble(() => sh.save()); sh.save();
  }
  function keep(i) {
    const D = G.D;
    if (!myGo() || rolling || !D.rolls || D.rolls >= ROLLS) return;
    D.keep[i] = !D.keep[i];
    if (D.keep[i]) sfx.place(); else sfx.pick();
    draw(); sh.save();
  }
  function pick(i) {
    const D = G.D;
    if (!myGo() || rolling || D.card[0][i] != null) return;
    if (!D.rolls) { sfx.nope(); toast('Roll the dice first'); return; }
    if (G.sel === i) return put();
    G.sel = i; sfx.pencil(); draw(); sh.save();
  }
  function put() {
    const D = G.D, i = G.sel;
    if (!myGo() || rolling || i < 0 || !D.rolls) return;
    const before = upper(D.card[0]), v = points(i, D.dice);
    vs?.send(['w', i]);
    write(D, i); G.sel = -1; last = i;
    if (v >= 25) { sfx.score(Math.min(9, Math.floor(v / 5))); haptic(22); } else if (v) sfx.ink(); else sfx.park();
    if (before < BONUS_AT && upper(D.card[0]) >= BONUS_AT) { toast(`Bonus! ${BONUS} more`); sfx.peak(); haptic([18, 40, 26]); }
    draw(); replay(boxes[i], 'is-written'); sh.save();
    if (D.over) finish(); else foeTurn(650);
  }

  // ---------- the animal's turn ----------
  function foeTurn(wait) {
    if (vs) return friendTurn();
    clearTimeout(timer);
    const D = G.D, mine = G;
    if (!sh.live() || D.over || D.who !== 1) return;
    timer = setTimeout(() => {
      if (sh.closed() || mine !== G) return;
      if (!D.rolls) return tumble(() => { sh.save(); foeTurn(500); });
      const c = D.card[1], luck = rng(G.seed + D.round * 97 + D.rolls);
      if (D.rolls < ROLLS) {
        D.keep = chooseKeep(c, D.dice, ROLLS - D.rolls, G.level, luck); draw();
        if (!D.keep.every(Boolean)) { sfx.place(); timer = setTimeout(() => { if (!sh.closed() && mine === G) tumble(() => { sh.save(); foeTurn(500); }); }, 520); return; }
      }
      const b = bestBox(c, D.dice, G.level), v = points(b, D.dice);
      write(D, b); last = b; sfx.ink(); draw(); replay(boxes[b], 'is-written'); sh.save();
      toast(`${foe().foe}: ${v} in ${BOXES[b]}`);
      if (D.over) finish();
    }, wait);
  }
  // or a friend's, one move at a time as each arrives
  let acting = false;
  function friendTurn() {
    const D = G.D, on = () => { draw(); friendTurn(); };
    if (acting || rolling || sh.closed() || !sh.live() || D.over || D.who !== 1 || !vs.waiting()) return;
    const [kind, v] = vs.next();
    if (kind === 'r') {
      if (!D.rolls) return tumble(on);
      D.keep = keepFrom(v); draw(); sfx.place(); acting = true;
      timer = setTimeout(() => { acting = false; if (!sh.closed()) tumble(on); }, 520);
      return;
    }
    const pts = points(v, D.dice);
    write(D, v); last = v; sfx.ink(); draw(); replay(boxes[v], 'is-written');
    toast(`${foe().foe}: ${pts} in ${BOXES[v]}`);
    if (D.over) finish();
  }
  function finish() {
    const [a, b] = G.D.card.map(total), T = foe().foe;
    if (!vs?.local) noteFeat('rattle.best', a);
    if (vs) { sh.win({ title: a === b ? 'A dead heat.' : `${Math.max(a, b)} to ${Math.min(a, b)}.`, line: a === b ? '' : a > b ? `You beat ${T} by ${a - b}.` : `${T} finished ${b - a} ahead.` }); return draw(); }
    if (a >= b) sh.win({ title: a === b ? 'A dead heat.' : `${a} to ${b}.`, stamp: a === b ? 'Yours on a tie' : 'Winner', line: a === b ? 'Ties go to you.' : `You beat ${T} by ${a - b}.` });
    else sh.lose({ title: `${b} to ${a}.`, body: `${T} finished ${b - a} ahead. Three of each number earns the bonus, which is often the difference.` });
    draw();
  }

  function hint() {
    const D = G.D, c = D.card[0];
    if (!myGo() || rolling) return false;
    if (!D.rolls) { sfx.nope(); toast('Roll the dice first'); return false; }
    if (D.rolls < ROLLS) {
      const k = chooseKeep(c, D.dice, ROLLS - D.rolls);
      if (!k.every(Boolean)) { D.keep = k; G.sel = -1; draw(); toast(k.some(Boolean) ? 'Keep these and roll again' : 'Roll them all again'); return; }
    }
    G.sel = bestBox(c, D.dice); draw(); replay(boxes[G.sel], 'is-hint');
  }

  // R rolls, 1 to 5 keep a die, Enter writes
  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || !sh.live() || document.querySelector('.modal-wrap')) return;
    const k = e.key.toLowerCase();
    if (k === 'r') { e.preventDefault(); throwDice(); }
    else if (k >= '1' && k <= '5') { e.preventDefault(); keep(+k - 1); }
    else if (k === 'enter' && G.sel >= 0 && !e.target.closest?.('button:not(.rt-box)')) { e.preventDefault(); put(); }
  }
  document.addEventListener('keydown', onKey);

  if (vs) vs.wake = friendTurn;
  draw();
  if (G.D.over && !vs?.over) finish(); else foeTurn(900);
  return () => { clearTimeout(timer); clearInterval(spin); document.removeEventListener('keydown', onKey); sh.dispose(); };
}
