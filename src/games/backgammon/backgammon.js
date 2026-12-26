// Backgammon: race fifteen pieces home. Rules and the animals' play live in
// rules.js, the turns in core/versus.js. Your home is the bottom right.
import { h, toast } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { replay } from '../../core/shell.js';
import { versus, slide, dieFace } from '../../core/versus.js';
import { noteFeat } from '../../core/achievements.js';
import * as rules from './rules.js';

const { BAR, OFF, pips } = rules;
const man = (s) => `<span class="bg-man bg-man--${s}"></span>`;
const pt = (n, s, cls = '') => `<div class="bg-minipt ${cls}">${man(s).repeat(n)}</div>`;
const INTRO = [
  { art: `<div class="intro-row">${dieFace(5)}${dieFace(3)}</div>`, text: 'Roll, then move one piece by each number. Doubles are played twice over.' },
  { art: `<div class="intro-row bg-mini">${pt(1, 1)}${pt(3, 1)}${pt(1, 0)}</div>`, text: 'Two pieces make a point safe. A piece on its own can be hit and sent back to the start.' },
  { art: `<div class="intro-row bg-mini">${pt(3, 0)}${pt(2, 0)}${pt(3, 0)}</div>`, text: 'Your home is the bottom right. Get everyone there, then take them off to win.' },
];

export function mount(root, { exit, vs }) {
  const far = vs?.seat === 1; // your home is always the bottom right, so the board turns over for the second player
  const point = (i) => h('button', { class: `vs-sq bg-pt ${(i > 11) !== far ? 'is-top' : ''} ${i % 2 ? 'is-odd' : ''}`, 'data-from': i, 'data-to': i, onclick: () => tap(i) }, h('span', { class: 'bg-spike' }), h('span', { class: 'bg-stack' }));
  const pts = Array.from({ length: 24 }, (_, i) => point(i));
  const bars = [0, 1].map(s => h('button', { class: `vs-sq bg-bar ${s === (far ? 1 : 0) ? 'is-low' : ''}`, 'data-from': s ? 'x' : BAR, onclick: () => tap(BAR) }, h('span', { class: 'bg-stack' })));
  const half = (list) => h('div', { class: 'bg-half' }, list.map(i => pts[i]));
  const dice = h('div', { class: 'bg-dice' }), go = h('button', { class: 'btn btn--tomato vs-go', onclick: press }, 'Roll');
  const off = h('button', { class: 'vs-sq bg-off', 'data-to': OFF, onclick: () => tap(OFF) }, h('span', {}, 'Off'), h('b', { class: 'mono' }));
  const rows = [h('div', { class: 'bg-row' }, half([12, 13, 14, 15, 16, 17]), bars[1], half([18, 19, 20, 21, 22, 23])),
    h('div', { class: 'bg-row' }, half([11, 10, 9, 8, 7, 6]), bars[0], half([5, 4, 3, 2, 1, 0]))];
  if (far) rows.reverse();
  const board = h('div', { class: 'vs-frame bg-board' }, rows[0], h('div', { class: 'bg-mid' }, dice, go, off), rows[1]);
  let picked = null, size = 24, tall = 100;

  const T = versus(root, { vs,
    id: 'backgammon', title: 'Backgammon', noun: 'game', exit, rules, board, intro: INTRO,
    names: ['Red', 'Cream'], undo: 'turn', slow: true, pace: 700,
    hints: { easy: null, medium: 5, hard: 3 }, undos: {}, noHint: () => T.S.phase !== 'move',
    chip: man, stats: (S) => [['to go', pips(S, vs ? vs.seat : 0)], ['theirs', pips(S, vs ? 1 - vs.seat : 1)]],
    score: (S) => S.off,
    note: (S) => {
      if (S.over || !T.mine()) return !S.over && S.phase === 'move' && rules.moves(S)[0].pass ? `${T.pair() || S.turn !== T.me ? T.nameOf(S.turn) + ' has' : 'You have'} nowhere to go` : null;
      const who = T.pair() ? T.nameOf(S.turn) + ': ' : '';
      return S.phase === 'roll' ? (T.pair() ? `${T.nameOf(S.turn)} to roll` : 'Your turn to roll') : S.phase === 'done' ? (vs ? null : `${who}Undo, or press Done`) : S.bar[S.turn] ? `${who}Bring your piece back in first` : null;
    },
    fit(w, ht) {
      const W = Math.min(w - 8, 540); size = Math.floor((W - 10 - 8) / 13); tall = Math.floor(Math.min(size * 6.4, (ht - 74) / 2));
      board.style.setProperty('--p', size + 'px'); board.style.setProperty('--h', tall + 'px'); if (pts[0].isConnected && T) stacks();
    },
    draw(entrance) { picked = null; stacks(); faces(false); if (entrance) replay(board, 'is-new'); },
    show(S, m, was) {
      if (m.roll) { picked = null; stacks(); faces(true); sfx.tiles(); setTimeout(() => sfx.clack(), 380); return 620; }
      if (m.pass || m.end) { picked = null; faces(false); if (m.end) sfx.tap(); return m.pass ? 200 : 120; }
      const who = was.turn, src = m.from === BAR ? bars[who] : pts[m.from], start = (src.querySelector('.bg-man:last-child') || src).getBoundingClientRect();
      const hitFrom = S.hit ? pts[m.to].getBoundingClientRect() : null;
      stacks(); faces(false);
      const end = m.to === OFF ? off : pts[m.to].querySelector('.bg-man:last-child');
      if (m.to === OFF) { replay(off, 'is-in'); sfx.score(S.off[who]); haptic(who === T.me ? 12 : 9); } else { slide(end, start, { ms: 240, lift: 16 }); setTimeout(() => sfx.clack(), 200); }
      if (S.hit) { const back = bars[1 - who].querySelector('.bg-man:last-child'); slide(back, hitFrom, { ms: 320, lift: 30, delay: 200 }); setTimeout(() => { sfx.munch(); haptic(26); T.cheer(who, true); }, 230); if (who !== T.me && !T.pair()) toast(`${T.nameOf(who)} hit your piece`); }
      // the same piece stays in hand, to carry on with the other number
      picked = who === T.me || T.pair() ? m.to : null;
      return S.hit ? 520 : 290;
    },
    ready() {
      const S = T.S, mine = T.mine(), can = mine && S.phase === 'move' ? rules.moves(S).filter(m => m.die) : [];
      const from = new Set(can.map(m => m.from));
      if (!from.has(picked)) picked = from.size === 1 || from.has(BAR) ? [...from][0] : null;
      const to = new Set(can.filter(m => m.from === picked).map(m => m.to)), who = S.turn;
      pts.forEach((el, i) => {
        el.classList.toggle('is-can', from.has(i)); el.classList.toggle('is-picked', picked === i); el.classList.toggle('is-to', to.has(i));
        const n = S.p[i];
        el.setAttribute('aria-label', `Point ${i + 1}, ${n ? `${Math.abs(n)} ${T.names[n > 0 ? 0 : 1]}` : 'empty'}${to.has(i) ? ', can move here' : ''}`);
      });
      bars.forEach((el, s) => { el.classList.toggle('is-picked', picked === BAR && who === s); el.dataset.from = who === s ? BAR : 'x'; el.setAttribute('aria-label', `Bar, ${S.bar[s]} ${T.names[s]}`); });
      off.classList.toggle('is-to', to.has(OFF)); off.lastChild.textContent = S.off[T.pair() ? who : T.me]; off.setAttribute('aria-label', `Off the board: ${S.off[T.pair() ? who : T.me]}`);
      go.hidden = !(mine && S.phase !== 'move') || (!!vs && S.phase === 'done');
      go.textContent = S.phase === 'done' ? 'Done' : 'Roll';
      faces(false);
    },
    hint(m) { picked = m.from; T.refresh(); replay(m.to === OFF ? off : pts[m.to], 'is-hint'); },
    onEnd(S, pair) { if (!pair && S.over.win === 0 && S.over.gammon) noteFeat('backgammon.gammon', 1, 'add'); },
    ending: (S, foe) => { const n = 15 - S.off[1 - S.over.win]; return S.over.win
      ? { title: `${foe} got home.`, line: `You had ${n} still to take off. Two pieces side by side beat one on its own.` }
      : { title: S.over.gammon ? 'A gammon!' : 'All home.', stamp: S.over.gammon ? 'Gammon' : 'Winner', line: S.over.gammon ? `${foe} didn’t get a single piece off.` : `${foe} had ${n} still to take off.`, pairLine: S.over.gammon ? 'And a gammon: not one piece off on the other side.' : `With ${n} still to come off on the other side.` }; },
  });

  function fill(el, n, s, room) {
    const stack = el.querySelector('.bg-stack'), step = n > 1 ? Math.min(size - 1, (room - size) / (n - 1)) : 0;
    stack.innerHTML = Array.from({ length: n }, (_, k) => `<span class="bg-man bg-man--${s}" style="--at:${(k * step).toFixed(1)}px"></span>`).join('');
  }
  function stacks() {
    const S = T.S;
    pts.forEach((el, i) => fill(el, Math.abs(S.p[i]), S.p[i] < 0 ? 1 : 0, tall - 3));
    bars.forEach((el, s) => fill(el, S.bar[s], s, tall - 3));
  }
  function faces(rolling) {
    const S = T.S;
    if (!S.dice || S.phase === 'roll') { if (S.phase === 'roll' && !rolling) dice.innerHTML = ''; return; }
    const left = S.left.slice(), list = S.dice[0] === S.dice[1] ? Array(4).fill(S.dice[0]) : S.dice;
    dice.innerHTML = list.map(d => { const k = left.indexOf(d); if (k >= 0) left.splice(k, 1); return dieFace(d, (k < 0 ? 'is-used' : '') + (rolling ? ' is-rolling' : ''), S.turn ? '#f3ebdd' : 'var(--mustard)'); }).join('');
    dice.classList.toggle('is-four', list.length > 2);
  }
  function press() { if (T.mine() && T.S.phase !== 'move') T.act(T.S.phase === 'roll' ? { roll: 1 } : { end: 1 }); }
  function tap(i) {
    const S = T.S;
    if (!T.mine() || S.phase !== 'move') { if (T.mine() && S.phase === 'roll') { replay(go, 'is-no'); } return; }
    const can = rules.moves(S).filter(m => m.die), m = can.filter(x => x.from === picked && x.to === i).sort((a, b) => a.die - b.die)[0];
    if (m) return T.act(m);
    if (i === picked) { // tapped again: play the bigger number
      const big = can.filter(x => x.from === i).sort((a, b) => b.die - a.die)[0]; if (big) return T.act(big);
    }
    if (can.some(x => x.from === i)) { picked = i; sfx.pick(); return T.refresh(); }
    const own = i >= 0 && i < 24 && S.p[i] * (S.turn ? -1 : 1) > 0;
    if (own) { sfx.nope(); replay(pts[i], 'is-no'); if (S.bar[S.turn]) toast('Your piece on the bar goes first'); }
  }
  return () => T.dispose();
}
