// Achievements screen: every badge, earned or not, grouped into milestones
// across Parlour and then one section per game. Opened from the hub.
import { h, topBar } from './core/ui.js';
import { sfx } from './core/audio.js';
import { GAME_META } from './core/stats.js';
import { progress, evaluate, seal, inkFor } from './core/achievements.js';
import { backForBadge } from './core/cardbacks.js';

const fmtDate = (iso) => {
  const d = new Date(iso), thisYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString(undefined, thisYear ? { day: 'numeric', month: 'short' } : { month: 'short', year: 'numeric' });
};

export function mount(root, { exit, games, focus }) {
  const { bar } = topBar({ title: 'Achievements', onBack: exit });
  const main = h('main', { class: 'st ach' });
  root.append(bar, main);

  evaluate(); // catch anything earned that has not been stamped yet
  const all = progress();
  const done = all.filter(a => a.at).length;
  const inkOf = Object.fromEntries(games.map(g => [g.id, g.ink]));

  const item = (a) => {
    const ink = inkFor(a, a.group === 'all' ? null : inkOf[a.group]);
    const right = a.at
      ? h('span', { class: 'ach-date mono' }, fmtDate(a.at))
      : a.goal > 1
        ? h('span', { class: 'ach-prog mono' },
            h('span', {}, `${a.value}/${a.goal}`),
            h('i', { class: 'ach-bar', style: `--p:${a.value / a.goal}; --bar-ink:${ink}` }))
        : null;
    return h('li', { class: 'ach-item' + (a.at ? ' is-got' : '') },
      h('span', { class: 'ach-seal', html: seal(a, ink, !a.at) }),
      h('span', { class: 'ach-text' }, h('strong', {}, a.name), h('span', {}, a.desc),
        backForBadge(a.id) ? h('em', { class: 'ach-gift mono' }, `Unlocks the ${backForBadge(a.id).name} card back`) : null),
      right);
  };

  const section = (id, title, list, ink) => {
    const got = list.filter(a => a.at).length;
    return h('section', { class: 'st-game panel ach-group', id: 'ach-' + id, style: ink ? `--tile-ink:${ink}` : '' },
      h('header', { class: 'st-head' },
        ink ? h('span', { class: 'st-chip', 'aria-hidden': 'true' }) : null,
        h('h2', { class: 'st-name' }, title),
        h('span', { class: 'ach-count mono' }, `${got}/${list.length}`),
        id !== 'all' ? h('button', { class: 'btn st-play', onclick: () => { sfx.tap(); location.hash = '#/' + id; } }, 'Play') : null),
      h('ul', { class: 'ach-list' }, list.map(item)));
  };

  main.replaceChildren(
    h('section', { class: 'ach-top panel' },
      h('div', { class: 'ach-top-num' }, h('strong', {}, String(done)), h('span', { class: 'mono' }, `of ${all.length} earned`)),
      h('i', { class: 'ach-bar ach-bar--big', style: `--p:${done / all.length}; --bar-ink:var(--tomato)` })),
    section('all', 'Milestones', all.filter(a => a.group === 'all')),
    ...games.filter(g => GAME_META[g.id]).map(g => section(g.id, GAME_META[g.id].name, all.filter(a => a.group === g.id), g.ink)),
    h('p', { class: 'st-foot mono' }, 'Kept on this device. Clearing stats does not take badges away.'),
  );

  if (focus) {
    const el = main.querySelector('#ach-' + focus);
    if (el) { el.scrollIntoView({ block: 'start' }); el.classList.add('is-focus'); }
  }
  return () => {};
}
