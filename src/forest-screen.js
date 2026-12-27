// The forest: a wide printed scene that grows with every win in any game.
// Opened from the hub. It never asks for anything, never shrinks, and never
// interrupts a game. The rules are in core/forest.js, the drawings in
// core/forest-art.js.
import { h, topBar } from './core/ui.js';
import { sfx, haptic } from './core/audio.js';
import { setting } from './core/settings.js';
import { PLANTS, ANIMALS, growth, planted, arrived, nextArrival, seen, markSeen } from './core/forest.js';
import { seasonFrame } from './quests-screen.js';
import { markSeen as markPrints } from './core/quests.js';
import { scene, portrait, plantIcon, homeX, newestPlantX } from './core/forest-art.js';

const count = (n, one, many) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
const join = (l) => (l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l.at(-1) : l[0]);
const article = (name) => (/^[aeio]/i.test(name) ? 'an ' : 'a ') + name.toLowerCase();

export function mount(root, { exit, games }) {
  const g = growth(games), before = seen(), was = before || {};
  const here = arrived(g.total), next = nextArrival(g.total);
  const isNew = (a) => a.at > (was.total || 0);
  // one of each animal: a later dragon replaces the earlier one
  const living = [...new Map(here.map(a => [a.id, a])).values()];
  markSeen(g);

  const { bar } = topBar({ title: 'Forest', onBack: exit });
  const main = h('main', { class: 'st fst' });
  root.append(bar, main);
  const still = !setting('ambient') || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // ---- the scene, wider than a phone: swipe or drag to look round
  const view = h('div', { class: 'fst-view' + (still ? ' is-still' : ''), tabindex: '0', role: 'region', 'aria-label': 'Forest, scroll sideways to look round',
    html: scene(g, was, living.map(a => ({ animal: a, fresh: isNew(a), label: a.name }))) });
  const says = h('p', { class: 'fst-says mono', 'aria-live': 'polite' });
  const news = headline();
  says.textContent = news;

  function headline() {
    if (!g.total) return 'Win any game and something grows here.';
    if (!before) return `Grown from the ${count(g.total, 'win', 'wins')} you already had.`;
    const fresh = here.filter(isNew).map(a => article(a.name));
    for (const p of PLANTS) {
      const n = planted(p.plots, g.wins[p.id]) - planted(p.plots, was[p.id] || 0);
      if (n > 0) fresh.push(count(n, p.one, p.many));
    }
    if (fresh.length) return `New since last time: ${join(fresh.length > 4 ? [...fresh.slice(0, 3), 'more'] : fresh)}.`;
    return 'All quiet. Tap an animal to say hello.';
  }

  const hop = (el) => { el.classList.remove('is-hopping'); el.getBoundingClientRect(); el.classList.add('is-hopping'); };
  function greet(el) {
    const a = living.find(x => x.id === el.dataset.id);
    hop(el); sfx.score(living.indexOf(a)); haptic(12);
    says.textContent = `${a.name}, here since win ${a.at}.`;
  }
  let drag = null, dragged = false;
  view.addEventListener('pointerdown', (e) => { dragged = false; if (e.pointerType === 'mouse' && e.button === 0) drag = { x: e.clientX, left: view.scrollLeft }; });
  const onMove = (e) => {
    if (!drag) return;
    if (Math.abs(e.clientX - drag.x) > 5) dragged = true;
    if (dragged) view.scrollLeft = drag.left - (e.clientX - drag.x);
  };
  const onUp = () => { drag = null; };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  view.addEventListener('click', (e) => { const el = e.target.closest('.fst-animal'); if (el && !dragged) greet(el); });
  view.addEventListener('keydown', (e) => {
    const el = e.target.closest('.fst-animal');
    if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); greet(el); }
  });
  // now and then somebody hops
  const idle = still ? null : setInterval(() => {
    if (document.hidden) return;
    const all = main.querySelectorAll('.fst-animal');
    if (all.length) hop(all[Math.floor(Math.random() * all.length)]);
  }, 4200);

  // ---- who's next
  const nextCard = h('section', { class: 'fst-next panel' }, ...(next
    ? [h('span', { class: 'fst-next-art is-hidden', html: portrait(next) }),
      h('span', { class: 'fst-next-text' },
        h('strong', {}, `${count(next.at - g.total, 'more win', 'more wins')}`),
        h('span', {}, `until ${article(next.name)} moves in. Any game counts, at any level.`))]
    : [h('span', { class: 'fst-next-art', html: portrait(ANIMALS.at(-1)) }),
      h('span', { class: 'fst-next-text' }, h('strong', {}, 'Everyone’s home'), h('span', {}, `${g.total.toLocaleString()} wins grew all this.`))]));

  // ---- what grows, and who lives here
  const plants = h('section', { class: 'fst-card panel' }, h('h2', { class: 'set-head mono' }, 'What grows'),
    h('ul', { class: 'fst-plants' }, ...PLANTS.map(p => {
      const n = planted(p.plots, g.wins[p.id]);
      return h('li', { class: n ? '' : 'is-none' },
        h('span', { class: 'fst-plant-art', html: plantIcon(p.id) }),
        h('span', { class: 'fst-plant-text' }, h('strong', {}, p.from), h('span', {}, `${p.id === 'bee' ? 'bring' : 'grow'} ${p.many}`)),
        h('b', { class: 'mono' }, n === p.plots ? 'full' : String(n)));
    })));
  const folk = h('section', { class: 'fst-card panel' }, h('h2', { class: 'set-head mono' }, 'Who lives here'),
    h('ul', { class: 'fst-folk' }, ...ANIMALS.map(a => {
      const in_ = a.at <= g.total;
      return h('li', { class: in_ ? '' : 'is-hidden' }, h('span', { class: 'fst-folk-art', html: portrait(a) }),
        h('strong', {}, in_ ? a.name : '?'), h('span', { class: 'mono' }, `${a.at} wins`));
    })));

  // ---- the four clearings, and whoever the weekly quests have brought
  const glade = seasonFrame({ still });
  markPrints();

  main.append(h('section', { class: 'fst-frame panel' }, view, says), nextCard, glade, plants, folk,
    h('p', { class: 'st-foot mono' }, 'Grown from your stats. Losses and days away never take anything back.'));

  // open on whatever is new, otherwise on the middle
  const newest = here.filter(isNew).at(-1);
  const x = before && newest ? homeX(newest.id) : (before && newestPlantX(g, was)) || .5;
  view.scrollLeft = x * view.scrollWidth - view.clientWidth / 2;
  if (before && newest) { sfx.score(4); haptic(14); }

  return () => { clearInterval(idle); window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
}
