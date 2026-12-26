// Whale Watch: hide your sea animals, then take turns to look for theirs.
// Rules and the animals' play live in rules.js, the turns in core/versus.js.
import { h, toast } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { replay } from '../../core/shell.js';
import { versus } from '../../core/versus.js';
import { noteFeat } from '../../core/achievements.js';
import * as rules from './rules.js';

const { cellsOf, fits, isHit, spotted, found, NAMES } = rules;
const INK = { 2: 'var(--brown)', 3: 'var(--lilac)', 4: 'var(--teal)', 5: 'var(--sky)' };
// one animal, nose to the left, as many squares long as it takes up
function swimmer(len, down) {
  const L = len * 20, e = L - 4;
  const fin = len >= 4 ? `<path d="M${L * .42} 6q5-6 11-5-3 4-1 7z"/>` : '';
  const ears = len === 2 ? '<path d="M9 5q1-3 4-2l1 3zM14 5" />' : '';
  const flip = `<path d="M${L * .36} 14q2 5 9 5 0-4-3-6z"/>`;
  const body = `<path d="M3 11Q4 4 ${L * .28} 4q${L * .34} 0 ${L * .52} 5l${e - L * .8 - 1}-5q0 4-3 6 3 3 3 7l-${e - L * .8 + 1}-5q-${L * .2} 5-${L * .52} 5Q4 17 3 11z"/>`;
  const art = `<g fill="${INK[len]}" stroke="#1d1b2e" stroke-width="1.8" stroke-linejoin="round">${fin}${ears}${body}${flip}</g><circle cx="10" cy="9.5" r="1.5" fill="#1d1b2e"/><path d="M4.5 13q3 1.5 6 .5" fill="none" stroke="#1d1b2e" stroke-width="1.2" stroke-linecap="round"/>${len === 3 ? '<path d="M5 11l-3-1M5 12l-3 1" stroke="#1d1b2e" stroke-width=".9"/>' : ''}`;
  return down ? `<svg viewBox="0 0 20 ${L}" aria-hidden="true"><g transform="translate(20 0) rotate(90)">${art}</g></svg>` : `<svg viewBox="0 0 ${L} 20" aria-hidden="true">${art}</svg>`;
}
const TAIL = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 34q-3-9-2-14Q8 21 5 9q9-1 15 6 6-7 15-6-3 12-13 11 1 5-2 14z" fill="var(--mustard)" stroke="#1d1b2e" stroke-width="3" stroke-linejoin="round"/></svg>';
const RIPPLE = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M10 20q5-6 10 0t10 0" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>';
const mini = (list) => `<div class="ww-mini">${list.map(x => `<i>${x}</i>`).join('')}</div>`;
const INTRO = [
  { art: `<div class="ww-minipod">${swimmer(4)}${swimmer(3)}${swimmer(2)}</div>`, text: 'Hide your animals. Drag one to move it, tap it to turn it.' },
  { art: mini(['', RIPPLE, '', '', TAIL, '', '', '', RIPPLE]), text: 'Take turns to look at a square of the other sea. See a tail and you look again.' },
  { art: `<div class="ww-minipod">${swimmer(5)}</div>`, text: 'See every part of an animal and it surfaces. Find them all first to win.' },
];

export function mount(root, { exit, vs }) {
  // two seas: [mine, theirs]; you look at theirs
  const seas = [0, 1].map(k => {
    const grid = h('div', { class: 'ww-grid' }), pods = h('div', { class: 'ww-pods', 'aria-hidden': 'true' });
    return { el: h('div', { class: `ww-sea ww-sea--${k}` }, h('div', { class: 'ww-water' }, pods, grid)), grid, pods, cells: [], n: 0 };
  });
  const ready = h('button', { class: 'btn btn--teal', onclick: () => { if (hiding() && T.act({ ready: 1 })) sfx.tap(); } }, 'All hidden');
  const mix = h('button', { class: 'btn', onclick: () => { if (hiding() && T.act({ shuffle: 1 })) sfx.shuffle(); } }, 'Shuffle');
  const setup = h('div', { class: 'ww-setup' }, mix, ready);
  const board = h('div', { class: 'ww-board' }, seas[1].el, seas[0].el, setup);
  let space = [300, 300], flash = null;

  const them = () => 1 - T.me, hiding = () => T.S.phase === 'hide' && T.S.turn === T.me;
  const T = versus(root, { vs, vsTitle: () => 'All found!', linger: (S) => S.phase === 'hide' ? 20 : 350,
    id: 'whales', title: 'Whale Watch', noun: 'game', exit, rules, board, intro: INTRO,
    undo: false, before: (m) => !m.ready, noHint: () => T.S.phase === 'hide', hints: { easy: null, medium: 5, hard: 3 }, pace: 750,
    score: (S) => [0, 1].map(k => `${found(S, k)}/${S.pods[1 - k].length}`),
    note: (S) => S.phase === 'hide' ? (hiding() ? 'Drag to move, tap to turn' : `${T.nameOf(them())} is hiding theirs`) : flash || (S.over ? null : S.turn === T.me ? (S.last?.who === T.me ? 'A tail! Look again' : 'Your look: tap a square') : vs ? null : `${T.nameOf(1)} is looking`),
    fit(w, ht) { space = [w, ht]; size(); },
    draw(entrance) { flash = null; build(); paint(); if (entrance) replay(board, 'is-new'); },
    show(S, m, was) {
      if (typeof m !== 'number') { paint(); if (m.put == null && m.shuffle) replay(seas[0].el, 'is-mixed'); return m.ready ? 350 : 0; }
      const who = was.turn, sea = seas[who === T.me ? 1 : 0], cell = sea.cells[m], hit = isHit(S, who, m);
      const pod = hit && S.pods[1 - who].find(a => cellsOf(S.n, a).includes(m)), whole = pod && spotted(S, who, pod);
      sfx.lob();
      cell.classList.add('is-looked');
      setTimeout(() => {
        if (T.shell.closed() || T.S !== S) return;
        paint(); cell.classList.add('is-in');
        if (!hit) sfx.splat();
        else if (whole) { sfx.freed(found(S, who)); sfx.match(found(S, who) * 2); haptic(who === T.me ? 30 : 18); T.cheer(who, true); toast(who === T.me ? `You found a${/^[aeiou]/.test(NAMES[pod.len]) ? 'n' : ''} ${NAMES[pod.len]}!` : `${T.nameOf(them())} found your ${NAMES[pod.len]}`); }
        else { sfx.gulp(); if (who === T.me) haptic(18); }
      }, 170);
      flash = hit ? (whole ? 'Found one!' : 'A tail!') : 'Only waves';
      setTimeout(() => { flash = null; }, 700);
      return hit ? 800 : 950;
    },
    ready() { flash = null; paint(); },
    hint: (c) => replay(seas[1].cells[c], 'is-hint'),
    onEnd(S) { if (S.over.win === 0) noteFeat('whales.hidden', S.pods[0].filter(a => !cellsOf(S.n, a).some(c => S.seen[1].includes(c))).length); },
    ending: (S, foe) => ({ title: S.over.win ? `${foe} found you all.` : 'All found!', delay: 900,
      line: S.over.win ? `You had found ${found(S, 0)} of ${S.pods[1].length}. Looking at every other square finds the big ones sooner.` : `You found all ${S.pods[1].length} in ${S.seen[0].length} looks.`, fewest: S.over.win ? null : S.seen[0].length, countName: 'looks' }),
  });

  function build() {
    const { n } = T.S;
    seas.forEach((sea, k) => {
      if (sea.n === n) return;
      sea.n = n; sea.el.style.setProperty('--n', n);
      sea.cells = Array.from({ length: n * n }, (_, c) => h(k ? 'button' : 'span', { class: k ? 'vs-sq ww-cell' : 'ww-cell', ...(k ? { onclick: () => look(c) } : {}) }));
      sea.grid.replaceChildren(...sea.cells);
    });
    size();
  }
  // Tall phones show both seas; short ones show whichever is being looked at.
  function size() {
    const [w, ht] = space, n = seas[0].n || 8, hide = !!T && hiding(), both = ht > w * 1.3;
    board.classList.toggle('is-one', !both);
    const big = Math.floor(Math.min(w - 12, both ? (ht - 34) * .66 : ht - 16, 460) / n), small = Math.floor(Math.min(w - 12, (ht - 34) - big * n) / n);
    const lone = Math.floor(Math.min(w - 12, ht - 72, 460) / n);
    seas[1].el.style.setProperty('--s', big + 'px');
    seas[0].el.style.setProperty('--s', (hide ? lone : both ? small : big) + 'px');
  }
  function paint() {
    const S = T.S, hide = hiding(), live = T.shell.live();
    board.classList.toggle('is-hiding', hide);
    board.classList.toggle('is-theirs', S.phase !== 'hide' && S.turn !== T.me && live && !S.over);
    size();
    seas.forEach((sea, k) => {
      const looker = k ? T.me : 1 - T.me, seen = S.seen[looker], owned = S.pods[1 - looker];
      sea.cells.forEach((el, c) => {
        const was = seen.includes(c), hit = was && isHit(S, looker, c);
        el.className = (k ? 'vs-sq ' : '') + 'ww-cell' + (was ? hit ? ' is-hit' : ' is-miss' : '') + (S.last?.who === looker && S.last.c === c ? ' is-last' : '');
        el.innerHTML = was ? (hit ? TAIL : RIPPLE) : '';
        if (k) el.setAttribute('aria-label', `Row ${Math.floor(c / S.n) + 1}, column ${c % S.n + 1}, ${was ? hit ? 'a tail' : 'only waves' : 'not looked at'}`);
      });
      // your own are always drawn; theirs once found, or when it's all over
      sea.pods.replaceChildren(...owned.flatMap((a, i) => {
        const full = spotted(S, looker, a);
        if (k && !full && !S.over) return [];
        const el = h('span', { class: 'ww-pod' + (full ? ' is-found' : '') + (k && !full ? ' is-missed' : ''), 'data-i': i, html: swimmer(a.len, a.down) });
        el.style.cssText = `--x:${a.at % S.n};--y:${Math.floor(a.at / S.n)};--w:${a.down ? 1 : a.len};--h:${a.down ? a.len : 1}`;
        cellsOf(S.n, a).forEach(c => { if (full) sea.cells[c].classList.add('is-found'); });
        return [el];
      }));
    });
  }
  function look(c) {
    if (!T.mine() || T.S.phase === 'hide') return;
    if (T.S.seen[T.me].includes(c)) { sfx.nope(); replay(seas[1].cells[c], 'is-no'); return; }
    T.act(c);
  }

  // ---------- hiding yours ----------
  seas[0].el.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.ww-pod');
    if (!el || T.S.phase !== 'hide' || !T.mine()) return;
    e.preventDefault(); el.setPointerCapture(e.pointerId);
    const i = +el.dataset.i, a = T.S.pods[T.me][i], { n } = T.S, s = seas[0].grid.getBoundingClientRect().width / n;
    let to = a, moved = false;
    const place = (b) => { to = b; el.style.setProperty('--x', b.at % n); el.style.setProperty('--y', Math.floor(b.at / n)); el.classList.toggle('is-bad', !fits(n, T.S.pods[T.me], b, i)); };
    const move = (m) => {
      const dx = Math.round((m.clientX - e.clientX) / s), dy = Math.round((m.clientY - e.clientY) / s);
      if (dx || dy) { if (!moved) { sfx.pick(); el.classList.add('is-held'); } moved = true; }
      const x = Math.min(n - (a.down ? 1 : a.len), Math.max(0, a.at % n + dx)), y = Math.min(n - (a.down ? a.len : 1), Math.max(0, Math.floor(a.at / n) + dy));
      if (y * n + x !== to.at) place({ ...a, at: y * n + x });
    };
    const up = () => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      if (!moved) to = turned(a, i);
      if (to && fits(n, T.S.pods[T.me], to, i) && T.mine()) { if (to !== a) { sfx.place(); T.act({ put: i, a: to }); } } else { sfx.nope(); toast(moved ? 'Someone is there already' : 'No room to turn there'); }
      paint();
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  });
  // turned round its nose, or shuffled along to the nearest spot where it fits
  function turned(a, i) {
    const { n } = T.S, b = { ...a, down: !a.down };
    const tries = Array.from({ length: a.len }, (_, k) => a.at - k * (b.down ? n : 1));
    const at = tries.find((t) => t >= 0 && (b.down || Math.floor(t / n) === Math.floor(a.at / n)) && fits(n, T.S.pods[T.me], { ...b, at: t }, i));
    return at == null ? null : { ...b, at };
  }
  return () => T.dispose();
}
