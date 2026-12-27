// The weekly quests: this season's clearing, the three quests of the week,
// and everyone the year can bring. The rules are in core/quest-rules.js, the
// drawings in core/season-art.js. seasonFrame() is also part of the forest.
import { h, topBar } from './core/ui.js';
import { sfx, haptic } from './core/audio.js';
import { icon } from './core/icons.js';
import { setting } from './core/settings.js';
import { dayOf, daysLeft, movedIn, nextIn, seasonOf, SEASONS } from './core/quest-rules.js';
import { progress, prints, settle, seenPrints, markSeen, thisWeek, thisSeason, nextLine, paw, article } from './core/quests.js';
import { clearing, seasonPortrait } from './core/season-art.js';

const left = () => { const n = daysLeft(thisWeek(), dayOf(new Date())); return n === 0 ? 'last day' : n === 1 ? '1 day left' : `${n} days left`; };
// everyone in a season's clearing, and who has come since the last look
const residents = (season) => { const was = seenPrints()[season.id] || 0; return movedIn(season, prints(season)).map(animal => ({ animal, fresh: animal.at > was })); };
const isStill = () => !setting('ambient') || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Tap an animal and it hops. `say` is told what to put under the picture.
function greets(view, season, say) {
  const greet = (el) => {
    const a = season.animals.find(x => x.id === el.dataset.id);
    el.classList.remove('is-hopping'); el.getBoundingClientRect(); el.classList.add('is-hopping');
    sfx.score(season.animals.indexOf(a) * 2); haptic(12);
    say(`${a.name}, here for ${a.at} ${season.id} prints.`);
  };
  view.addEventListener('click', (e) => { const el = e.target.closest('.fst-animal'); if (el) greet(el); });
  view.addEventListener('keydown', (e) => {
    const el = e.target.closest('.fst-animal');
    if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); greet(el); }
  });
}

// ---- on the forest screen: the four clearings side by side, this season first
export function seasonFrame({ still = isStill() } = {}) {
  settle();
  const now = SEASONS.indexOf(thisSeason()), order = SEASONS.map((_, i) => SEASONS[(now + i) % 4]);
  const says = h('p', { class: 'fst-says mono', 'aria-live': 'polite' }, `${nextLine(order[0])}.`);
  const strip = h('div', { class: 'qs-strip' + (still ? ' is-still' : ''), tabindex: '0', role: 'region', 'aria-label': 'Season clearings, scroll sideways to see all four' },
    ...order.map(s => {
      const here = residents(s), view = h('div', { class: 'qs-view', html: clearing(s, here) });
      greets(view, s, (t) => { says.textContent = t; });
      return h('div', { class: 'qs-plot' }, view, h('div', { class: 'qs-plot-name' }, h('strong', {}, s.name), h('span', { class: 'mono' }, `${here.length} of ${s.animals.length}`)));
    }));
  return h('section', { class: 'fst-frame panel qs-frame' }, strip, says,
    h('button', { class: 'btn qs-go', onclick: () => { sfx.tap(); location.hash = '#/quests'; } }, 'This week’s quests'));
}

// ---- the hub's banner ------------------------------------------------------------
export function questBanner() {
  const list = progress(), n = list.filter(q => q.isDone).length, season = thisSeason();
  const next = nextIn(season, prints(season)), show = next || season.animals.at(-1), all = n === list.length;
  return h('button', { class: 'qs-banner panel', 'aria-label': `Weekly quests: ${n} of ${list.length} done`, onclick: () => { sfx.tap(); location.hash = '#/quests'; } },
    h('span', { class: 'qs-banner-art' + (next ? ' is-hidden' : ''), html: seasonPortrait(show.id) }),
    h('span', { class: 'qs-banner-text' },
      h('strong', {}, all ? 'Quests all done' : 'Weekly quests'),
      h('span', { class: 'mono' }, all ? 'New ones on Monday' : left())),
    h('span', { class: 'qs-banner-paws', 'aria-hidden': 'true', html: list.map((q, i) => paw(i < n ? 'var(--tomato)' : 'transparent', i < n ? '' : 'is-empty')).join('') }));
}

// ---- the screen --------------------------------------------------------------------
export function mount(root, { exit, games }) {
  settle();
  const week = thisWeek(), season = seasonOf(week), list = progress(week), n = prints(season);
  const here = residents(season), next = nextIn(season, n), fresh = here.filter(x => x.fresh);
  const tileOf = Object.fromEntries(games.map(g => [g.id, g]));
  markSeen();

  const { bar } = topBar({ title: 'Quests', onBack: exit });
  const main = h('main', { class: 'st qs' });
  root.append(bar, main);
  const still = isStill();

  // ---- the clearing, and how far off the next arrival is
  const view = h('div', { class: 'qs-view' + (still ? ' is-still' : ''), html: clearing(season, here) });
  const says = h('p', { class: 'qs-says', 'aria-live': 'polite' }, fresh.length ? `${fresh.at(-1).animal.name} moved in.`
    : next ? (n ? `${nextLine(season, n)}.` : `Finish quests to leave prints. ${next.at - n} more and ${article(next.name)} moves in.`) : `${nextLine(season, n)}.`);
  greets(view, season, (t) => { says.textContent = t; });
  const from = here.at(-1)?.animal.at || 0;
  const trail = next ? h('div', { class: 'qs-trail', role: 'img', 'aria-label': `${n - from} of ${next.at - from} prints` },
    ...Array.from({ length: next.at - from }, (_, i) => h('i', { html: paw(i < n - from ? 'var(--tomato)' : 'transparent', i < n - from ? '' : 'is-empty') })),
    h('span', { class: 'qs-tile is-hidden', html: seasonPortrait(next.id) })) : null;
  const hero = h('section', { class: 'qs-hero panel' }, view,
    h('div', { class: 'qs-hero-text' },
      h('header', {}, h('h2', { class: 'ink-title' }, season.name), h('span', { class: 'mono' }, `${n} ${n === 1 ? 'print' : 'prints'}`)),
      says, trail));

  // ---- the week's three
  const quest = (q) => h('li', { class: 'qs-quest panel' + (q.isDone ? ' is-done' : '') },
    h('span', { class: 'qs-mark', html: paw(q.isDone ? 'var(--tomato)' : 'transparent', q.isDone ? '' : 'is-empty') }),
    h('div', { class: 'qs-body' },
      h('div', { class: 'qs-line' }, h('strong', {}, q.text), h('b', { class: 'mono' }, q.isDone ? 'Done' : `${q.n}/${q.goal}`)),
      q.games ? h('div', { class: 'qs-games' }, ...q.games.map(({ id, done }) => {
        const g = tileOf[id];
        return h('button', { class: 'qs-game' + (done ? ' is-won' : ''), 'aria-label': `Play ${g.name}${done ? ', won this week' : ''}`, onclick: () => { sfx.tap(); location.hash = '#/' + id; } },
          h('span', { class: 'qs-game-art', style: `--tile-ink:${g.ink}`, html: g.art() }),
          h('span', { class: 'qs-game-name' }, g.name),
          done ? h('i', { class: 'qs-tick', html: icon.check }) : null);
      })) : q.parts ? h('div', { class: 'qs-parts' }, ...q.parts.map(p => h('span', { class: 'qs-part mono' + (p.done ? ' is-won' : ''), html: p.done ? icon.check : '' }, p.label)))
        : h('div', { class: 'qs-meter', 'aria-hidden': 'true' }, ...Array.from({ length: q.goal }, (_, i) => h('i', { class: i < q.n ? 'is-on' : '' }))),
      q.go && !q.isDone ? h('button', { class: 'btn qs-link', onclick: () => { sfx.tap(); location.hash = '#/' + q.go; } }, 'Open the daily') : null));
  const weekly = h('section', { class: 'qs-week' },
    h('header', { class: 'qs-week-head' }, h('h2', { class: 'set-head mono' }, 'This week'), h('span', { class: 'mono' }, left())),
    h('ul', {}, ...list.map(quest)));

  // ---- the whole year
  const year = h('section', { class: 'fst-card panel qs-year' }, h('h2', { class: 'set-head mono' }, 'Through the year'),
    ...SEASONS.map(s => {
      const k = prints(s);
      return h('div', { class: 'qs-season' },
        h('div', { class: 'qs-season-name' }, h('strong', {}, s.name), h('span', { class: 'mono' }, s === season ? 'now' : 'from ' + s.from)),
        h('ul', { class: 'qs-folk' }, ...s.animals.map(a => { const in_ = a.at <= k; return h('li', {},
          h('span', { class: 'qs-tile' + (in_ ? '' : ' is-hidden'), html: seasonPortrait(a.id) }),
          h('strong', {}, in_ ? a.name : '?'), h('span', { class: 'mono' }, `${a.at} prints`)); })));
    }));

  main.append(hero, weekly, year,
    h('p', { class: 'st-foot mono' }, 'Every win counts, dailies too, at any level unless a quest says so. New quests each Monday. Prints are kept, and each season picks up next year where you left it.'));
  if (fresh.length) { sfx.score(4); haptic(14); }
}
