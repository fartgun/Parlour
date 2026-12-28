// Dominoes: match the ends of the line and be the first to go out. Rules and
// the animals' play live in rules.js, the turns in core/versus.js.
import { h, toast } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { replay } from '../../core/shell.js';
import { versus, slide } from '../../core/versus.js';
import { noteFeat } from '../../core/achievements.js';
import * as rules from './rules.js';

const { TILES, spots } = rules;
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 1, 2, 6, 7, 8] };
const half = (n, x) => (PIPS[n] || []).map(k => `<circle cx="${x + 10 + (k % 3 - 1) * 5.4}" cy="${10 + (Math.floor(k / 3) - 1) * 5.4}" r="2.15"/>`).join('');
// a tile lying on its side, a on the left
const face = (a, b) => `<svg viewBox="0 0 40 20" aria-hidden="true"><rect x=".9" y=".9" width="38.2" height="18.2" rx="3.4" fill="#fffaf0" stroke="#1d1b2e" stroke-width="1.8"/><path d="M20 3.6v12.8" stroke="#1d1b2e" stroke-width="1.3"/><g fill="#1d1b2e">${half(a, 0)}${half(b, 20)}</g></svg>`;
const upright = (a, b) => `<span class="dm-up">${face(a, b)}</span>`;

const INTRO = [
  { art: `<div class="intro-row dm-mini">${face(2, 5)}${face(5, 3)}</div>`, text: 'Add a tile to either end of the line. The numbers that touch must match.' },
  { art: '<div class="intro-row dm-mini"><i class="dm-back"></i><i class="dm-back"></i><i class="dm-back"></i></div>', text: 'Nothing that fits? Draw from the stock until something does.' },
  { art: `<div class="intro-row dm-mini">${face(6, 6)}</div>`, text: 'Go out first and you score every spot left in the other hand.' },
];

// Where every tile of the line goes, in half-tile units from the middle of the
// first one. One arm runs right and folds downwards, the other is the same
// turned upside down, so they can never meet. wide: units across the table.
function lay(line, mid, wide) {
  const ends = (x) => { const [a, b] = TILES[x.t]; return x.flip ? [b, a] : [a, b]; };
  const [a, b] = ends(line[mid]), twin = a === b, edge = wide / 2;
  const out = new Array(line.length); out[mid] = { x: 0, y: 0, turn: twin ? 90 : 0, a, b };
  const arm = (list, sign) => {
    let x = twin ? .5 : 1, y = 0, dir = 1, last = twin; // x is the open edge of the last tile
    for (const { i, near, far } of list) {
      const dbl = near === far, long = dbl ? 1 : 2; let at;
      if (dir * x + long > edge) { // turn the corner
        const cx = x - dir * .5, top = y + (last ? 1 : .5);
        at = { x: cx, y: top + 1, turn: 90 }; y = top + 1.5; dir = -dir; x = cx + dir * .5; last = false;
      } else { at = { x: x + dir * long / 2, y, turn: dbl ? 90 : dir > 0 ? 0 : 180 }; x += dir * long; last = dbl; }
      out[i] = { x: at.x * sign, y: at.y * sign, turn: at.turn + (sign < 0 ? 180 : 0), a: near, b: far };
    }
  };
  arm(line.slice(mid + 1).map((t, k) => { const [near, far] = ends(t); return { i: mid + 1 + k, near, far }; }), 1);
  arm(line.slice(0, mid).map((t, i) => { const [far, near] = ends(t); return { i, near, far }; }).reverse(), -1);
  return out;
}
const box = (list) => { const e = (p) => p.turn % 180 ? [.5, 1] : [1, .5]; return [Math.min(...list.map(p => p.x - e(p)[0])), Math.min(...list.map(p => p.y - e(p)[1])), Math.max(...list.map(p => p.x + e(p)[0])), Math.max(...list.map(p => p.y + e(p)[1]))]; };

export function mount(root, { exit, vs }) {
  const theirs = h('div', { class: 'dm-theirs' }), stock = h('span', { class: 'dm-stock mono' });
  const table = h('div', { class: 'dm-table vs-frame' }), hand = h('div', { class: 'dm-hand' }), count = h('div', { class: 'dm-count', hidden: true, 'aria-live': 'polite' });
  const go = h('button', { class: 'btn btn--tomato vs-go', onclick: press }, 'Draw');
  const board = h('div', { class: 'dm-board' }, h('div', { class: 'dm-strip' }, theirs, stock, go), table, hand);
  const down = new Map(); // tiles on the table, by number
  let picked = null, W = 300, H = 400;

  const T = versus(root, { vs,
    id: 'dominoes', title: 'Dominoes', noun: 'game', exit, rules, board, intro: INTRO, undo: false, pace: 750,
    hints: { easy: null, medium: 5, hard: 3 }, noHint: () => T.S.phase !== 'play' || !rules.moves(T.S)[0].side,
    score: (S) => S.score, stats: (S) => [['round', S.round], ['play to', S.goal]],
    note(S) {
      if (S.over || !T.mine()) return S.over ? null : S.phase === 'count' ? 'End of the round' : S.last?.drew ? `${T.nameOf(S.turn)} drew a tile` : S.last?.passed && S.turn !== S.last.who ? `${T.nameOf(S.last.who)} can’t go` : null;
      const m = rules.moves(S)[0];
      return S.phase === 'count' ? 'End of the round' : m.draw ? 'Nothing fits, so draw a tile' : m.pass ? 'Nothing fits, and the stock is gone' : picked != null ? 'Which end?' : S.line.length ? 'Your turn' : 'You start: play any tile';
    },
    linger: (S) => S.phase === 'count' ? 3200 : 350, // time to read the count before their next deal
    fit(w, ht) { W = Math.min(w - 4, 560); H = ht; board.style.width = W + 'px'; if (board.isConnected) render(); },
    draw(entrance) { picked = null; hand.replaceChildren(); down.clear(); table.replaceChildren(count); render(); if (entrance) replay(hand, 'is-new'); },
    show(S, m, was) {
      picked = null;
      if (m.next) { hand.replaceChildren(); down.clear(); table.replaceChildren(count); render(); replay(hand, 'is-new'); sfx.tiles(); return 450; }
      if (m.pass) { render(); sfx.tap(); return 500; }
      const who = was.turn;
      if (m.draw) {
        render();
        const el = who === T.me ? hand.querySelector(`[data-from="${S.hands[who].at(-1)}"]`) : theirs.lastElementChild;
        if (el) slide(el, stock, { ms: 260, lift: 14 }); sfx.pick(); return who === T.me ? 280 : 120;
      }
      const from = (who === T.me ? hand.querySelector(`[data-from="${m.tile}"]`) : theirs.lastElementChild || theirs).getBoundingClientRect();
      render(); slide(down.get(m.tile), from, { ms: 260, lift: 12 });
      setTimeout(() => { if (T.shell.closed()) return; sfx.clack(); if (who === T.me) haptic(9); }, 230);
      if (S.phase === 'count') { setTimeout(() => { if (!T.shell.closed()) { sfx.score(Math.min(8, S.result.got / 4)); if (S.result.win >= 0) T.cheer(them(), S.result.win === them()); } }, 480); return 900; }
      return 300;
    },
    ready() { render(); },
    hint(m) { const el = hand.querySelector(`[data-from="${m.tile}"]`); if (sides(m.tile).length > 1) { picked = m.tile; T.refresh(); replay(table.querySelector(`[data-to="${m.side}"]`), 'is-hint'); } replay(hand.querySelector(`[data-from="${m.tile}"]`) || el, 'is-hint'); },
    onEnd(S) { if (S.over.win === 0 && !S.score[1]) noteFeat('dominoes.shutout', 1, 'add'); },
    ending: (S, foe) => ({ delay: 1500, title: S.over.win ? `${foe} wins.` : 'You win.', line: `${S.score[0]} to ${S.score[1]}, in ${S.round} round${S.round > 1 ? 's' : ''}. ${S.over.win ? 'Get rid of heavy tiles and doubles early.' : `You beat ${foe}.`}` }),
  });

  // the ends a tile can really go on; both ends the same number is no choice
  function sides(t) {
    const S = T.S, can = rules.moves(S).filter(m => m.tile === t).map(m => m.side);
    if (can.length > 1 && S.ends[0] === S.ends[1]) return [S.mid < S.line.length - 1 - S.mid ? 'L' : 'R'];
    return can;
  }
  const them = () => 1 - T.me;
  function render() {
    const S = T.S, my = S.hands[T.me], their = S.hands[them()], live = T.mine() && S.phase === 'play', can = live ? new Set(rules.moves(S).filter(m => m.side).map(m => m.tile)) : new Set();
    const open = S.phase === 'count';
    // their hand: backs, then faces once the round is over
    const n1 = their.length, room = (W - 178) / Math.max(1, n1), gap = room < 9 ? 1 : 3, tw = Math.max(4, Math.min(17, Math.floor(room) - gap));
    theirs.style.setProperty('--t', tw + 'px'); theirs.style.gap = gap + 'px';
    theirs.innerHTML = their.map(t => open ? upright(...TILES[t]) : '<i class="dm-back"></i>').join('');
    theirs.setAttribute('role', 'img'); theirs.setAttribute('aria-label', open ? `Left in their hand: ${their.map(t => TILES[t].join(' and ')).join(', ') || 'nothing'}` : `They hold ${n1}`);
    stock.textContent = `Stock ${S.stock.length}`;
    // yours, in as many rows as it takes
    const n = my.length, rows = n > 16 ? 3 : n > 8 ? 2 : 1, per = Math.max(7, Math.ceil(n / rows));
    const size = Math.min(rows > 1 ? 34 : 42, Math.floor((W - 4) / per) - 5, Math.floor(H * .34 / rows / 2) - 3), high = rows * (size * 2 + 5);
    hand.style.cssText = `--t:${size}px;height:${high}px;max-width:${per * (size + 5) + 2}px`;
    const old = new Map([...hand.children].map(el => [+el.dataset.from, el]));
    hand.replaceChildren(...my.map(t => {
      const el = old.get(t) || h('button', { class: 'vs-sq dm-tile', 'data-from': t, html: upright(...TILES[t]), onclick: () => tap(t) });
      if (live || S.phase !== 'play') { el.classList.toggle('is-can', can.has(t)); el.classList.toggle('is-off', live && !can.has(t)); } // they keep their look through the other go el.classList.toggle('is-picked', picked === t);
      el.setAttribute('aria-label', `${TILES[t].join(' and ')}${can.has(t) ? ', fits' : ''}`);
      return el;
    }));
    const m = T.mine() ? rules.moves(S)[0] : null;
    go.hidden = !(m && (m.draw || m.next)); go.textContent = m?.next ? 'Next' : 'Draw';
    line(Math.max(90, H - high - 46 - 26));
    tally();
  }
  function line(high) {
    const S = T.S; table.style.height = high + 'px';
    table.querySelectorAll('.dm-end').forEach(el => el.remove());
    if (!S.line.length) return;
    const w = W - 14, ht = high - 14, ghosts = picked != null ? sides(picked) : [];
    const [a, b] = picked != null ? TILES[picked] : [], more = S.line.slice(); let mid = S.mid;
    if (ghosts.includes('R')) more.push({ t: picked, flip: a !== S.ends[1] });
    if (ghosts.includes('L')) { more.unshift({ t: picked, flip: b !== S.ends[0] }); mid++; }
    // the biggest size that fits, always leaving room for one more on each end
    const spare = (l, m) => box(lay([{ t: 1, flip: false }, ...l, { t: 1, flip: false }], m + 1, wide));
    let u = 27, wide, B;
    for (; u > 7; u--) { wide = Math.floor(w / u); B = spare(S.line, S.mid); if (B[2] - B[0] <= w / u && B[3] - B[1] <= ht / u) break; }
    const at = lay(more, mid, wide), ox = (W - 6) / 2 - (B[0] + B[2]) / 2 * u, oy = (high - 6) / 2 - (B[1] + B[3]) / 2 * u;
    const put = (el, p) => { el.style.left = ox + p.x * u - u + 'px'; el.style.top = oy + p.y * u - u / 2 + 'px'; el.style.width = 2 * u + 'px'; el.style.height = u + 'px'; el.style.rotate = p.turn + 'deg'; };
    more.forEach((x, i) => {
      const p = at[i];
      if (x.t === picked && (i === 0 || i === more.length - 1) && !S.line.includes(x)) {
        const side = i ? 'R' : 'L', el = h('button', { class: 'vs-sq dm-end is-to', 'data-to': side, 'aria-label': `Put it on the ${S.ends[i ? 1 : 0]}`, onclick: () => T.act({ tile: picked, side }) });
        put(el, p); return table.append(el);
      }
      let el = down.get(x.t);
      if (!el) { el = h('span', { class: 'dm-down', role: 'img', 'aria-label': `${p.a} and ${p.b}`, html: face(p.a, p.b) }); down.set(x.t, el); table.append(el); }
      put(el, p); el.classList.toggle('is-last', S.last?.tile === x.t);
    });
  }
  function tally() {
    const S = T.S, r = S.result; count.hidden = !(S.phase === 'count' && r && !S.over && !T.busy);
    if (count.hidden) return;
    const foe = T.nameOf(them()), mine = spots(S.hands[T.me]), their = spots(S.hands[them()]), lost = r.win === them();
    count.replaceChildren(h('b', {}, r.win < 0 ? 'A tie' : lost ? `${foe} scores ${r.got}` : `You score ${r.got}`),
      h('span', {}, r.how === 'out' ? (lost ? `${foe} went out. You held ${mine}.` : `You went out. ${foe} held ${their}.`) : `Nobody could go. You held ${mine} and ${foe} held ${their}.`));
  }
  function press() { const m = T.mine() && rules.moves(T.S)[0]; if (m && (m.draw || m.next)) T.act(m); }
  function tap(t) {
    const S = T.S; if (!T.mine() || S.phase !== 'play') return;
    const can = sides(t);
    if (!can.length) { sfx.nope(); replay(hand.querySelector(`[data-from="${t}"]`), 'is-no'); if (!rules.moves(S)[0].draw) toast(`The ends are ${S.ends[0]} and ${S.ends[1]}`); else replay(go, 'is-no'); return; }
    if (can.length === 1) return T.act({ tile: t, side: can[0] });
    picked = picked === t ? null : t; sfx.pick(); T.refresh();
  }
  return () => T.dispose();
}
