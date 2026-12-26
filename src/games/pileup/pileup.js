// Pileup: drop numbered blocks, and join the ones that match. Rules are in
// rules.js.
import { h } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { newSeed } from '../../core/squares.js';
import { fitBoard, noteLine } from '../../core/puzzle.js';
import { noteFeat } from '../../core/achievements.js';
import { COLS, ROWS, LEVELS, val, highest, nextBlock, canDrop, stuck, drop, bestColumn } from './rules.js';

const HINTS = { easy: null, medium: 10, hard: 8 };
const UNDOS = { easy: null, medium: 5, hard: 3 };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wait = (ms) => new Promise(r => setTimeout(r, calm.matches ? 20 : ms));

const block = (e, cls = '') => `<div class="pu-block pu-e${e} ${cls}"><b class="pu-l${String(val(e)).length}">${val(e)}</b></div>`;
const INTRO = [
  { art: `<div class="pu-mini"><span>${block(3)}</span><span>${block(2)}${block(3)}</span></div>`, text: 'Tap a column to drop the block there. The one after it is shown beside it.' },
  { art: `<div class="pu-mini is-row">${block(3)}<em>+</em>${block(3)}<em>=</em>${block(4)}</div>`, text: 'Blocks with the same number join when they touch, sideways or on top. One join can set off another.' },
];

const usable = (g) => Array.isArray(g.stacks) && g.stacks.length === COLS && g.now > 0;
function fresh(level) {
  const G = { level, rng: newSeed(), stacks: Array.from({ length: COLS }, () => []), id: 1, drops: 0, score: 0, time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 };
  G.now = nextBlock(G); G.then = nextBlock(G);
  return G;
}

export function mount(root, { exit }) {
  let G = loadGame('pileup', usable, fresh);
  let busy = false, turn = 0;
  const els = new Map();

  const cols = Array.from({ length: COLS }, (_, c) => h('button', { class: 'pu-col', 'data-c': c, onclick: () => play(c) }));
  const pile = h('div', { class: 'pu-pile' });
  const frame = h('div', { class: 'pz-frame pu-frame' }, h('div', { class: 'pu-cols' }, ...cols), pile);
  const next = h('div', { class: 'pu-next' });
  const note = noteLine();
  const field = h('div', { class: 'pz-field pu-field' }, next, frame);

  const sh = gameShell(root, {
    id: 'pileup', title: 'Pileup', noun: 'pile', levels: LEVELS, exit, field,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, undos: UNDOS, onHint: hint, intro: INTRO,
    snap: () => ({ stacks: G.stacks, now: G.now, then: G.then, rng: G.rng, id: G.id, drops: G.drops, score: G.score }),
    restore: (s) => { Object.assign(G, s); build(); },
    busy: () => busy,
    stats: () => [['time', fmtTime(G.time)], ['score', G.score], ['top', val(highest(G.stacks) || G.now)]],
    onNew: () => { turn++; busy = false; build(); },
  });

  function build() {
    els.clear(); pile.replaceChildren();
    paintPile(G.stacks); paintNext(); sh?.paint();
  }
  const put = (el, c, k) => { el.style.transform = `translate(calc(var(--s) * ${c}), calc(var(--s) * ${ROWS - 1 - k}))`; };
  function make(b, c, k) {
    const el = h('div', { class: 'pu-at', html: block(b.e) });
    put(el, c, k); els.set(b.id, el); pile.append(el);
    return el;
  }
  function paintPile(stacks) {
    const here = new Set();
    stacks.forEach((s, c) => s.forEach((b, k) => {
      here.add(b.id);
      const el = els.get(b.id) || make(b, c, k);
      put(el, c, k);
      if (el.dataset.e !== String(b.e)) { el.dataset.e = b.e; el.innerHTML = block(b.e); }
    }));
    for (const [id, el] of els) if (!here.has(id)) { el.remove(); els.delete(id); }
    cols.forEach((el, c) => {
      const s = stacks[c];
      el.disabled = !canDrop(stacks, c, G.now) || !sh?.live?.();
      el.classList.toggle('is-high', s.length >= ROWS - 1);
      el.setAttribute('aria-label', `Column ${c + 1}: ${s.length ? s.map(b => val(b.e)).reverse().join(', ') : 'empty'}. Drop ${val(G.now)} here`);
    });
  }
  function paintNext() {
    next.innerHTML = `<span class="pu-now">${block(G.now)}</span><span class="pu-then"><small class="mono">then</small>${block(G.then)}</span><span class="pu-goal mono">make<b>${val(LEVELS[G.level].target)}</b></span>`;
    next.setAttribute('aria-label', `Now ${val(G.now)}, then ${val(G.then)}`);
  }

  async function play(c) {
    if (!sh.live() || busy) return;
    if (!canDrop(G.stacks, c, G.now)) { sfx.nope(); replay(cols[c], 'is-shake'); return; }
    sh.mark(); clearHint();
    const mine = ++turn, was = highest(G.stacks), b = { id: G.id++, e: G.now };
    const { stacks, steps, gained } = drop(G.stacks, c, b);
    // the save moves on at once; the screen plays it out
    G.stacks = stacks; G.score += gained; G.drops++; G.now = G.then; G.then = nextBlock(G);
    const top = highest(stacks), won = top >= LEVELS[G.level].target, over = !won && stuck(stacks, G.now);
    if (steps.length > 5) noteFeat('pileup.chain', steps.length - 1);
    if (won) sh.win({ title: `${val(top)}!`, stamp: 'Stacked', fewest: G.drops, countName: 'drops', delay: 500 + steps.length * 190, line: `Score ${G.score}` });
    else if (over) sh.lose({ title: 'Piled too high.', stamp: 'Full up', body: `Nowhere left for that ${val(G.now)}. Your biggest block was ${val(top)}.`, delay: 400 + steps.length * 190 });
    else { sh.paint(); sh.save(); }
    busy = true;
    const el = make(b, c, ROWS); el.dataset.e = b.e; void el.offsetWidth;
    paintNext(); el.classList.add('is-drop');
    put(el, c, steps[0].stacks[c].length - 1);
    await wait(130);
    if (mine !== turn || sh.closed()) return;
    sfx.place(); replay(el.firstChild, 'is-land');
    for (const [k, st] of steps.slice(1).entries()) {
      await wait(k ? 150 : 60);
      if (mine !== turn || sh.closed()) return;
      const grown = els.get(st.id);
      st.gone.forEach(id => { const g = els.get(id); if (!g) return; els.delete(id); g.classList.add('is-gone'); g.style.transform = grown.style.transform; setTimeout(() => g.remove(), 140); });
      paintPile(st.stacks);
      replay(grown.firstChild, 'is-join');
      sfx.run(k + (st.gone.length - 1)); haptic(12 + k * 4);
    }
    if (top > was && top >= 6 && !won) { sfx.combo(top - 6); note.say(`A ${val(top)}`); }
    busy = false; paintPile(G.stacks);
  }
  let hintT = null;
  function clearHint() { clearTimeout(hintT); cols.forEach(c => c.classList.remove('is-hint')); }
  function hint() {
    const c = bestColumn(G.stacks, G.now, G.then);
    if (c == null) return false;
    clearHint(); cols[c].classList.add('is-hint'); hintT = setTimeout(clearHint, 3000);
  }
  // 1 to 5 drop on a column; the arrows and Enter work as well
  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.modal-wrap')) return;
    if (/^[1-5]$/.test(e.key)) { e.preventDefault(); play(+e.key - 1); return; }
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const at = cols.indexOf(document.activeElement);
    cols[at < 0 ? 2 : (at + d + COLS) % COLS].focus();
  }
  document.addEventListener('keydown', onKey);

  const board = fitBoard(field, frame, () => [COLS, ROWS], { max: 72, after: (s) => field.style.setProperty('--b', Math.min(s, 56) + 'px') });
  build();
  return () => { turn++; clearHint(); document.removeEventListener('keydown', onKey); board.stop(); sh.dispose(); };
}
