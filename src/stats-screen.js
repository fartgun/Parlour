// Stats screen: personal records for every game and difficulty, kept on
// this device. Opened from the hub, or by tapping a game's streak strip.
import { h, topBar, modal, toast } from './core/ui.js';
import { sfx } from './core/audio.js';
import { fmtTime } from './core/store.js';
import { GAME_META, getRecord, clearRecords, winPct } from './core/stats.js';
import { dailyStatsCard } from './daily.js';
import { progress } from './core/achievements.js';
import { icon } from './core/icons.js';
import { listGames, clearGames, summary } from './games/spider/log.js';

export function mount(root, { exit, games, focus }) {
  const { bar } = topBar({ title: 'Stats', onBack: exit });
  const main = h('main', { class: 'st' });
  root.append(bar, main);

  function render() {
    // totals across every game and level
    let played = 0, won = 0, bestStreak = 0, hot = 0;
    for (const id of Object.keys(GAME_META)) for (const [lv] of GAME_META[id].levels) {
      const r = getRecord(id, lv);
      played += r.played; won += r.won;
      bestStreak = Math.max(bestStreak, r.bestStreak); hot = Math.max(hot, r.streak);
    }
    const counter = (label, value, cls = '') => h('div', { class: 'st-count ' + cls }, h('b', { class: 'mono' }, label), h('strong', {}, String(value)));

    main.replaceChildren(
      h('section', { class: 'st-top' },
        counter('won', won),
        counter('win rate', played ? Math.round(100 * won / played) + '%' : '–'),
        counter('hot streak', hot, hot ? 'is-hot' : ''),
        counter('best streak', bestStreak)),
      dailyStatsCard(),
      achLink(),
      recapLink(),
      ...games.filter(g => GAME_META[g.id]).map(g => gameCard(g)),
      h('p', { class: 'st-foot mono' }, 'Kept on this device. A loss, or leaving a started game for a new one, ends the streak.'),
    );
  }

  function achLink() {
    const all = progress(), got = all.filter(a => a.at).length;
    return h('button', { class: 'btn st-ach', onclick: () => { sfx.tap(); location.hash = '#/achievements'; } },
      h('span', { class: 'st-ach-ico', html: icon.award }),
      h('span', { class: 'st-ach-label' }, 'Achievements'),
      h('span', { class: 'mono st-ach-count' }, `${got}/${all.length}`));
  }

  function recapLink() {
    return h('button', { class: 'btn st-ach', onclick: () => { sfx.tap(); location.hash = '#/recap'; } },
      h('span', { class: 'st-ach-ico', html: icon.star }),
      h('span', { class: 'st-ach-label' }, 'Your Parlour so far'),
      h('span', { class: 'mono st-ach-count' }, 'Look back'));
  }

  function gameCard(g) {
    const meta = GAME_META[g.id];
    const recs = meta.levels.map(([lv, label]) => ({ label, r: getRecord(g.id, lv) }));
    const row = (name, fn, cls = '') => h('tr', { class: cls }, h('th', {}, name), ...recs.map(({ r }) => h('td', {}, fn(r))));
    const table = h('table', { class: 'st-table mono' },
      h('thead', {}, h('tr', {}, h('th', {}), ...recs.map(({ label }) => h('th', { scope: 'col' }, label)))),
      h('tbody', {},
        row('played', r => r.played),
        row('won', r => r.won),
        row('win %', r => winPct(r)),
        row('streak', r => h('span', { class: r.streak ? 'st-hot' : '' }, r.streak)),
        row('best streak', r => r.bestStreak),
        row('best time', r => r.bestTime == null ? '–' : fmtTime(r.bestTime)),
        meta.fewest ? row('fewest ' + meta.fewest, r => r.fewest ?? '–') : null));
    const any = recs.some(({ r }) => r.played || r.bestTime != null);
    return h('section', { class: 'st-game panel', id: 'st-' + g.id, style: `--tile-ink:${g.ink}` },
      h('header', { class: 'st-head' },
        h('span', { class: 'st-chip', 'aria-hidden': 'true' }),
        h('h2', { class: 'st-name' }, meta.name),
        any ? h('button', { class: 'st-clear mono', onclick: () => confirmClear(g.id, meta.name) }, 'clear') : null,
        h('button', { class: 'btn st-play', onclick: () => { sfx.tap(); location.hash = '#/' + g.id; } }, 'Play')),
      h('div', { class: 'st-scroll' }, table),
      g.id === 'spider' ? spiderGames(meta) : null);
  }

  // Spider keeps its last games one by one, so it can say more: the latest
  // twenty as bars (as tall as the sets cleared), then averages by level.
  function spiderGames(meta) {
    const games = listGames();
    if (!games.length) return null;
    const last = games.slice(0, 20).reverse();
    const levels = meta.levels.map(([lv, label]) => ({ label, r: summary(+lv, games) }));
    const row = (name, fn) => h('tr', {}, h('th', {}, name), ...levels.map(({ r }) => h('td', {}, (r && fn(r)) ?? '–')));
    const wins = last.filter(g => g.won).length;
    return h('div', { class: 'st-spider' },
      h('p', { class: 'set-head mono' }, last.length === 1 ? 'Last game' : `Last ${last.length} games`),
      h('div', { class: 'st-bars', role: 'img', 'aria-label': `${wins} won of the last ${last.length}` },
        ...last.map(g => h('i', { class: g.won ? 'is-won' : '', style: `--sets:${g.sets}` }))),
      h('p', { class: 'st-key mono' }, 'Taller is more sets cleared. Coloured is a win.'),
      h('div', { class: 'st-scroll' }, h('table', { class: 'st-table mono' },
        h('thead', {}, h('tr', {}, h('th', {}), ...levels.map(({ label }) => h('th', { scope: 'col' }, label)))),
        h('tbody', {},
          row('avg win', r => r.avgTime == null ? null : fmtTime(r.avgTime)),
          row('avg moves', r => r.avgMoves == null ? null : Math.round(r.avgMoves)),
          row('no-hint wins', r => r.noHints),
          row('sets if lost', r => r.lostSets?.toFixed(1))))));
  }

  function confirmClear(id, name) {
    sfx.tap();
    modal({ title: `Clear ${name}?`, body: 'Wins, streaks and best times for every difficulty go back to zero.', buttons: [
      { label: 'Clear', kind: 'btn--tomato', onClick: () => { clearRecords(id); if (id === 'spider') clearGames(); render(); toast(`${name} stats cleared`); } },
      { label: 'Keep', dismiss: true }] });
  }

  render();
  if (focus) {
    const el = main.querySelector('#st-' + focus);
    if (el) { el.scrollIntoView({ block: 'start' }); el.classList.add('is-focus'); }
  }
  return () => {};
}
