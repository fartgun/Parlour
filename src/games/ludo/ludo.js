// Ludo: roll a six to come out, run a lap, and get all four home. Rules and
// the animals' play live in rules.js, the turns in core/versus.js.
import { h, toast } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { replay } from '../../core/shell.js';
import { versus, dieFace } from '../../core/versus.js';
import { noteFeat } from '../../core/achievements.js';
import * as rules from './rules.js';

const { HOME, SAFE } = rules;
// the lap as [column, row] on a 15 by 15 board, from your start square
const run = (n, f) => Array.from({ length: n }, (_, k) => f(k));
const LAP = [...run(5, k => [6, 13 - k]), ...run(6, k => [5 - k, 8]), [0, 7], ...run(6, k => [k, 6]), ...run(6, k => [6, 5 - k]), [7, 0], ...run(6, k => [8, k]), ...run(6, k => [9 + k, 6]), [14, 7], ...run(6, k => [14 - k, 8]), ...run(6, k => [8, 9 + k]), [7, 14], [6, 14]];
const YARD = [[1.4, 10.4], [3.6, 10.4], [1.4, 12.6], [3.6, 12.6]];
// where a piece stands, for the player sitting at the bottom left (0) or top right (1)
function spotFor(who, at, k) {
  if (at < 0) { const [x, y] = YARD[k]; return who ? [14 - x, 14 - y] : [x, y]; }
  if (at > 50) { const [x, y] = at === HOME ? [6.45 + (k % 2) * 1.1, 8.1 + (k > 1 ? .55 : 0)] : [7, 13 - (at - 51)]; return who ? [14 - x, 14 - y] : [x, y]; }
  return LAP[rules.spot(who, at)];
}
const INKS = ['var(--tomato)', 'var(--teal)'];
const pawn = (s) => `<svg class="lu-pawn" viewBox="0 0 40 46" aria-hidden="true"><path d="M7 42q0-6 5-9 3-3 3-9h10q0 6 3 9 5 3 5 9z" fill="${INKS[s]}" stroke="#1d1b2e" stroke-width="3.5" stroke-linejoin="round"/><circle cx="20" cy="15" r="10.5" fill="${INKS[s]}" stroke="#1d1b2e" stroke-width="3.5"/><path d="M14 13q1-4 5-5" fill="none" stroke="#fffaf0" stroke-width="3" stroke-linecap="round"/></svg>`;
const STAR = 'M.5 .14l.11.24.26.03-.19.18.05.26-.23-.13-.23.13.05-.26-.19-.18.26-.03z';
function boardSVG(INKS) {
  const sq = ([x, y], fill) => `<rect x="${x}" y="${y}" width="1" height="1" fill="${fill}"/>`;
  let out = '';
  LAP.forEach((p, i) => { out += sq(p, i === 0 ? INKS[0] : i === 26 ? INKS[1] : '#fffaf0'); if (SAFE.has(i) && i % 26) out += `<path transform="translate(${p[0]} ${p[1]})" d="${STAR}" fill="var(--mustard)" stroke-width=".05"/>`; });
  for (let k = 0; k < 5; k++) out += sq([7, 13 - k], INKS[0]) + sq([7, 1 + k], INKS[1]) + sq([1 + k, 7], '#dccdb2') + sq([13 - k, 7], '#dccdb2');
  const yard = (x, y, s) => `<rect x="${x + .12}" y="${y + .12}" width="5.76" height="5.76" rx=".7" fill="${INKS[s]}" stroke-width=".12"/><rect x="${x + .8}" y="${y + .8}" width="4.4" height="4.4" rx=".6" fill="#fffaf0"/>` + YARD.map((_, k) => { const [a, b] = spotFor(s, -1, k); return `<circle cx="${a + .5}" cy="${b + .5}" r=".72" fill="#dccdb2"/>`; }).join('');
  // the two spare corners are trays for the dice
  const tray = (x, y) => `<rect x="${x + .12}" y="${y + .12}" width="5.76" height="5.76" rx=".7" fill="#dccdb2" stroke-width=".12"/><rect x="${x + .5}" y="${y + .5}" width="5" height="5" rx=".6" fill="var(--teal-deep)"/>`;
  return `<svg class="lu-map" viewBox="-.1 -.1 15.2 15.2" aria-hidden="true"><g stroke="#1d1b2e" stroke-width=".07" stroke-linejoin="round">${out}
    <path d="M6 6h3L7.5 7.5z" fill="${INKS[1]}"/><path d="M6 9h3L7.5 7.5z" fill="${INKS[0]}"/><path d="M6 6v3l1.5-1.5z" fill="#dccdb2"/><path d="M9 6v3L7.5 7.5z" fill="#dccdb2"/>${yard(0, 9, 0)}${yard(9, 0, 1)}${tray(0, 0)}${tray(9, 9)}</g></svg>`;
}
const INTRO = [
  { art: `<div class="intro-row">${dieFace(6)}<span class="lu-one">${pawn(0)}</span></div>`, text: 'Roll a six to bring a piece out of the yard. A six also rolls again.' },
  { art: `<div class="intro-row"><span class="lu-one">${pawn(0)}</span><span class="lu-one is-tipped">${pawn(1)}</span></div>`, text: 'Land on one of theirs to send it back to its yard, unless it’s on a star.' },
  { art: `<div class="lu-minihome">${'<i></i>'.repeat(4)}</div>`, text: 'Go once round, then up your own colour. Get all four home first to win.' },
];

export function mount(root, { exit, vs }) {
  const far = vs?.seat === 1, place = (who, at, k) => spotFor(far ? 1 - who : who, at, k); // your yard is always the bottom left
  const men = [0, 1].map(s => [0, 1, 2, 3].map(k => h('button', { class: `vs-sq lu-man lu-man--${s}`, 'data-from': s ? 'x' + k : k, html: pawn(s), onclick: () => tap(s, k) })));
  const go = h('button', { class: 'btn btn--tomato vs-go', onclick: () => { if (T.mine() && T.S.phase === 'roll') T.act({ roll: 1 }); } }, 'Roll');
  const dice = [0, 1].map(() => h('span', { class: 'lu-die' })), corner = [h('div', { class: 'lu-corner lu-corner--0' }, dice[0], go), h('div', { class: 'lu-corner lu-corner--1' }, dice[1])];
  const board = h('div', { class: 'lu-board' }, h('div', { class: 'lu-wrap', html: boardSVG(far ? [INKS[1], INKS[0]] : INKS) }), corner, men[1], men[0]);

  const T = versus(root, { vs,
    id: 'ludo', title: 'Ludo', noun: 'game', exit, rules, board, intro: INTRO,
    names: ['Red', 'Green'], undo: false, pace: 600,
    hints: { easy: null, medium: 5, hard: 3 }, noHint: () => T.S.phase !== 'move' || !!rules.moves(T.S)[0]?.pass,
    chip: pawn, score: (S) => [0, 1].map(s => S.at[s].filter(a => a === HOME).length),
    note(S) {
      if (S.over) return null;
      const who = T.nameOf(S.turn), me = S.turn === T.me && !T.pair();
      if (S.phase === 'move') return rules.moves(S)[0].pass ? `${S.die}: nowhere to go` : T.mine() ? `${me ? '' : who + ': '}${S.die}. Pick a piece` : `${who} rolled ${S.die}`;
      if (S.last?.burnt != null) return `Three sixes, so that turn is lost`;
      return T.mine() ? (S.last?.who === S.turn || S.sixes ? (me ? 'Roll again!' : `${who} rolls again`) : me ? 'Your turn to roll' : `${who} to roll`) : null;
    },
    fit(w, ht) { board.style.setProperty('--b', Math.min(w - 8, ht - 8, 560) + 'px'); },
    draw(entrance) { stand(); faces(); if (entrance) replay(board, 'is-new'); },
    show(S, m, was) {
      const who = was.turn;
      if (m.roll) {
        // a third six hands the die on, so look at what was rolled, not whose turn it is
        dice.forEach((d, s) => { d.innerHTML = s === (who === T.me ? 0 : 1) ? dieFace(S.die, 'is-rolling', INKS_LIGHT[who]) : ''; });
        go.hidden = true; sfx.tiles(); setTimeout(() => sfx.clack(), 340);
        if (S.die === 6 && S.last?.burnt == null) setTimeout(() => { sfx.score(6); if (who === T.me) haptic(14); }, 460);
        return 620;
      }
      if (m.pass) return 150;
      const { was: a, to, sent } = S.last, el = men[who][m.token], steps = a < 0 ? [-1, 0] : run(to - a + 1, k => a + k);
      const pos = steps.map(x => place(who, x, m.token)), end = pos.at(-1), cell = board.clientWidth / 15.2, ms = Math.max(170, (steps.length - 1) * 105);
      men.flat().forEach(x => x.classList.remove('is-can'));
      stand(sent.length ? { side: 1 - who, keep: sent } : null);
      const dx = parseFloat(el.style.getPropertyValue('--dx') || 0), dy = parseFloat(el.style.getPropertyValue('--dy') || 0);
      el.style.zIndex = 60;
      el.animate(pos.flatMap(([x, y], k) => { const p = `${(x - end[0] - dx * (k < pos.length - 1)) * cell}px ${(y - end[1] - dy * (k < pos.length - 1)) * cell}px`; return k ? [{ translate: `${(x + pos[k - 1][0] - 2 * end[0]) / 2 * cell}px ${((y + pos[k - 1][1] - 2 * end[1]) / 2 - .5) * cell}px` }, { translate: p }] : [{ translate: p }]; }), { duration: ms }).onfinish = () => { if (T.S === S) stand(); };
      for (let k = 1; k < steps.length; k++) setTimeout(() => { if (T.S === S) sfx.stamp(k); }, k * 105 - 20);
      let more = 90;
      if (sent.length) { more = 420; setTimeout(() => {
        if (T.shell.closed() || T.S !== S) return;
        sent.forEach(j => { const x = men[1 - who][j], from = place(1 - who, was.at[1 - who][j], j), back = place(1 - who, -1, j); put(1 - who, j); x.animate([{ translate: `${(from[0] - back[0]) * cell}px ${(from[1] - back[1]) * cell}px` }, { translate: '0 0', rotate: '360deg' }], { duration: 380, easing: 'cubic-bezier(.3,.7,.3,1)' }); });
        sfx.munch(); haptic(26); T.cheer(who, true); if (!T.pair()) toast(who === T.me ? 'Sent home!' : `${T.nameOf(who)} sent you home`);
      }, ms); }
      if (to === HOME) setTimeout(() => { sfx.freed(m.token); sfx.combo(1); haptic(24); T.cheer(who, true); }, ms);
      return ms + more;
    },
    ready() {
      const S = T.S, can = T.mine() && S.phase === 'move' ? rules.moves(S).filter(m => m.token != null).map(m => m.token) : [];
      men.forEach((l, s) => l.forEach((el, k) => {
        const at = S.at[s][k], on = S.turn === s && can.includes(k);
        el.classList.toggle('is-can', on); el.dataset.from = S.turn === s ? k : 'x' + k;
        el.setAttribute('aria-label', `${T.nameOf(s)}, piece ${k + 1}: ${at < 0 ? 'in the yard' : at === HOME ? 'home' : `${HOME - at} to go`}${on ? ', can move' : ''}`);
      }));
      go.hidden = !(T.mine() && S.phase === 'roll'); faces();
    },
    hint: (m) => replay(men[T.S.turn][m.token], 'is-hint'),
    onEnd(S, pair) { if (!pair && S.over.win === 0 && !S.at[1].includes(HOME)) noteFeat('ludo.clean', 1, 'add'); },
    ending: (S, foe) => { const n = S.at[1 - S.over.win].filter(a => a === HOME).length; return { delay: 900, title: S.over.win ? `${foe} is home.` : 'All home!', line: S.over.win ? `You got ${n} of 4 in. Stars are safe, so stop on them when you can.` : `${foe} had ${n} of 4 in.` }; },
  });

  // pieces sharing a square stand a little apart
  function put(s, k) {
    const S = T.S, at = S.at[s][k], [x, y] = place(s, at, k), key = (q, j) => { const a = S.at[q][j]; return a < 0 || a === HOME ? null : String(place(q, a, j)); };
    const here = key(s, k), group = here ? [0, 1].flatMap(q => [0, 1, 2, 3].filter(j => key(q, j) === here).map(j => q * 4 + j)) : [], n = group.length, i = group.indexOf(s * 4 + k);
    const dx = n > 1 ? (i % 2 ? .2 : -.2) : 0, dy = n > 2 ? (i > 1 ? .16 : -.16) : 0;
    const el = men[s][k]; el.style.cssText = `--x:${x};--y:${y};--dx:${dx};--dy:${dy};z-index:${Math.round(y * 3 + (i > 1 ? 1 : 0)) + 5}`;
    el.classList.toggle('is-home', at === HOME); el.classList.toggle('is-many', n > 1);
  }
  function stand(hold) { men.forEach((l, s) => l.forEach((_, k) => { if (!(hold && hold.side === s && hold.keep.includes(k))) put(s, k); })); }
  function faces() {
    const S = T.S, mineSide = S.turn === T.me ? 0 : 1;
    if (S.phase === 'move') dice.forEach((d, s) => { if (s !== mineSide) d.innerHTML = ''; else if (!d.firstChild) d.innerHTML = dieFace(S.die, '', INKS_LIGHT[S.turn]); });
    else if (T.mine()) dice[0].innerHTML = '';
    corner[0].classList.toggle('is-on', T.shell.live());
  }
  function tap(s, k) {
    if (!T.mine()) return;
    const S = T.S;
    if (S.phase === 'roll') return replay(go, 'is-no');
    if (S.turn !== s) return;
    if (rules.moves(S).some(m => m.token === k)) return T.act({ token: k });
    sfx.nope(); replay(men[s][k], 'is-no'); if (S.at[s][k] < 0) toast('It needs a six to come out'); else if (S.at[s][k] < HOME) toast('Too far: home needs the exact number');
  }
  return () => T.dispose();
}
const INKS_LIGHT = ['var(--mustard)', '#fffaf0'];
