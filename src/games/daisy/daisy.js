// Daisy Chain: join daisies with matching numbers into bigger ones. Rules are
// in rules.js.
import { h } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { newSeed, rowOf, colOf, spot } from '../../core/squares.js';
import { fitBoard, strokes, noteLine } from '../../core/puzzle.js';
import { noteFeat } from '../../core/achievements.js';
import { COLS, ROWS, LEVELS, val, grows, canAdd, join, anyChain, newBed, bestChain } from './rules.js';

const HINTS = { easy: null, medium: 8, hard: 6 };
const UNDOS = { easy: null, medium: 3, hard: 2 };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const PETALS = '<svg viewBox="0 0 60 60" aria-hidden="true"><g class="p">' + Array.from({ length: 10 }, (_, k) => `<ellipse cx="30" cy="9.5" rx="6.6" ry="9" transform="rotate(${k * 36} 30 30)"/>`).join('') + '</g><circle class="m" cx="30" cy="30" r="17.5"/></svg>';
const daisy = (e) => `<div class="dc-daisy dc-e${e}">${PETALS}<b class="dc-l${String(val(e)).length}">${val(e)}</b></div>`;
const INTRO = [
  { art: `<div class="dc-mini">${daisy(1)}${daisy(1)}${daisy(2)}</div>`, text: 'Draw a chain through daisies that touch, diagonals too. Start with two that match; each one after is the same or double.' },
  { art: `<div class="dc-mini is-big">${daisy(3)}</div>`, text: 'The chain grows into one daisy worth the lot, rounded up. Grow the big one before your chains run out.' },
];

const usable = (g) => Array.isArray(g.cells) && g.cells.length === COLS * ROWS && g.cells.every(e => e > 0);
const fresh = (level) => ({ level, ...newBed(level, newSeed()), chains: 0, time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 });

export function mount(root, { exit }) {
  let G = loadGame('daisy', usable, fresh);
  let cells = [], chain = [], busy = false, dragging = false, timer = null, hintT = null;

  const grid = h('div', { class: 'pz-grid dc-grid', style: `--n:${COLS}` });
  const lines = h('div', { class: 'dc-lines' });
  const frame = h('div', { class: 'pz-frame dc-frame' }, lines, grid);
  const note = noteLine();
  const field = h('div', { class: 'pz-field' }, note.el, frame);

  const sh = gameShell(root, {
    id: 'daisy', title: 'Daisy Chain', noun: 'bed', levels: LEVELS, exit, field,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, undos: UNDOS, onHint: hint, intro: INTRO,
    snap: () => ({ cells: G.cells, rng: G.rng, chains: G.chains }),
    restore: (s) => { Object.assign(G, s); chain = []; build(); },
    busy: () => busy,
    stats: () => [['time', fmtTime(G.time)], ['biggest', val(Math.max(...G.cells))], ['chains left', LEVELS[G.level].chains - G.chains]],
    onNew: () => { chain = []; build(true); },
  });

  function build(entrance = false) {
    clearTimeout(timer); busy = false; clearHint();
    cells = G.cells.map((e, i) => {
      const el = h('button', { class: 'pz-cell dc-cell', 'data-i': i, 'aria-label': `${spot(i, COLS)}, ${val(e)}`, html: daisy(e) });
      if (entrance) { el.firstChild.style.animationDelay = (rowOf(i, COLS) + colOf(i, COLS)) * 28 + 'ms'; el.classList.add('is-in'); }
      return el;
    });
    grid.replaceChildren(...cells);
    paintChain(); sh?.paint();
  }
  function paintChain() {
    cells.forEach((el, i) => el.classList.toggle('is-on', chain.includes(i)));
    lines.innerHTML = chain.length > 1 ? `<svg viewBox="0 0 ${COLS} ${ROWS}" aria-hidden="true"><path class="o" d="M${chain.map(i => `${colOf(i, COLS) + .5} ${rowOf(i, COLS) + .5}`).join('L')}"/><path d="M${chain.map(i => `${colOf(i, COLS) + .5} ${rowOf(i, COLS) + .5}`).join('L')}"/></svg>` : '';
    const goal = val(LEVELS[G.level].target);
    note.say(chain.length > 1 ? `Grows a ${val(grows(G.cells, chain))}` : chain.length ? `Join another ${val(G.cells[chain[0]])}` : G.state === 'won' ? `You grew a ${goal}` : `Grow a ${goal}`);
  }
  const clearHint = () => { clearTimeout(hintT); cells.forEach(el => el.classList.remove('is-hint')); };
  function add(i) {
    const at = chain.indexOf(i);
    if (at >= 0 && at === chain.length - 2) { chain.pop(); sfx.pencil(); }
    else if (at < 0 && canAdd(G.cells, chain, i)) { chain.push(i); sfx.stamp(chain.length - 1); if (chain.length > 1) replay(cells[i].firstChild, 'is-pop'); }
    else return false;
    paintChain();
    return true;
  }
  const hand = strokes(grid, {
    round: true,
    down(i) {
      if (!sh.live() || busy) return false;
      clearHint(); dragging = false;
      // tapping builds a chain too: tap its last daisy again to grow it
      if (chain.length && (chain.at(-1) === i || canAdd(G.cells, chain, i))) return;
      chain = []; add(i); dragging = true;
    },
    over(i) { if (!dragging && !chain.includes(i)) dragging = true; dragging = true; add(i); },
    up(moved, i) {
      if (moved) { if (chain.length > 1) grow(); else { chain = []; paintChain(); } return; }
      if (dragging) { dragging = false; return; } // the first tap of a chain
      if (chain.at(-1) === i) { if (chain.length > 1) grow(); else { chain = []; paintChain(); } } else add(i);
    },
    cancel() { chain = []; paintChain(); },
  });
  function grow() {
    sh.mark();
    const used = chain, end = used.at(-1), j = join(G, used), L = LEVELS[G.level], was = Math.max(...G.cells);
    chain = []; busy = true;
    if (used.length >= 5) noteFeat('daisy.long', used.length);
    G.cells = j.cells; G.rng = j.rng; G.chains++;
    const won = j.e >= L.target, dry = !won && !anyChain(G.cells), over = !won && (dry || G.chains >= L.chains);
    if (won) sh.win({ title: 'What a daisy.', stamp: 'In bloom', fewest: G.chains, countName: 'chains', delay: 900 });
    else if (over) sh.lose({ title: dry ? 'Nothing matches.' : 'Out of chains.', stamp: 'Wilted', body: `Your biggest daisy was ${val(Math.max(...G.cells))}, and you needed ${val(L.target)}.`, delay: 900 });
    else { sh.paint(); sh.save(); }
    // the chain runs into its last daisy, then everything above drops down
    const s = cells[0].offsetWidth, slow = calm.matches ? 0 : 1;
    used.slice(0, -1).forEach((i, k) => {
      const dx = (colOf(end, COLS) - colOf(i, COLS)) * s, dy = (rowOf(end, COLS) - rowOf(i, COLS)) * s;
      cells[i].firstChild.animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(.5)` }], { duration: 170 * slow, delay: k * 12 * slow, easing: 'ease-in', fill: 'forwards' });
    });
    lines.innerHTML = '';
    cells.forEach(el => el.classList.remove('is-on'));
    for (let k = 0; k < Math.min(used.length, 6); k++) setTimeout(() => { if (!sh.closed()) sfx.burst(k); }, k * 30);
    timer = setTimeout(() => {
      build();
      cells.forEach((el, i) => {
        const rows = rowOf(i, COLS) - Math.floor(j.from[i] / COLS);
        if (rows > 0) el.firstChild.animate([{ transform: `translateY(${-rows * s}px)` }, { transform: 'translateY(4%)', offset: .8 }, { transform: 'none' }], { duration: (130 + rows * 45) * slow, easing: 'ease-in' });
      });
      replay(cells[j.at].firstChild, 'is-grown');
      if (j.e > was && j.e > 4) { sfx.combo(j.e - 5); haptic([14, 40, 20]); } else { sfx.score(Math.min(10, j.e)); haptic(12 + used.length * 2); }
    }, (190 + used.length * 12) * slow);
  }
  function hint() {
    const best = bestChain(G.cells, 2500);
    if (!best) return false;
    chain = []; paintChain(); clearHint();
    best.forEach((i, k) => { cells[i].classList.add('is-hint'); cells[i].style.setProperty('--d', k * 110 + 'ms'); });
    hintT = setTimeout(clearHint, 3600);
    note.say(`That chain grows a ${val(grows(G.cells, best))}`);
  }

  const board = fitBoard(field, frame, () => [COLS, ROWS], { max: 84 });
  build(G.state === 'ready');
  return () => { clearTimeout(timer); clearHint(); hand.stop(); board.stop(); sh.dispose(); };
}
