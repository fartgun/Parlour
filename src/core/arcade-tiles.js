// The hub pictures for the arcade and sports games.
import { animalSVG } from './cardbacks.js';
const S = 'stroke="var(--cb-ink,var(--ink))" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"', P = 'var(--cb-light,var(--paper))', I = 'var(--cb-ink,var(--ink))';
const art = (s) => `<svg viewBox="0 0 120 90">${s}</svg>`;
const beast = (id, x, y, s, turn = 0) => `<g${turn ? ` transform="rotate(${turn} ${x + s / 2} ${y + s / 2})"` : ''}>${animalSVG(id).replace('<svg ', `<svg x="${x}" y="${y}" width="${s}" height="${s}" `)}</g>`;

export const artSnake = () => {
  const d = 'M22 72H62Q74 72 74 60V44Q74 32 62 32H34Q24 32 24 22 24 14 34 14H84';
  return art(`<path d="${d}" fill="none" ${S} style="stroke-width:19"/><path d="${d}" fill="none" stroke="var(--teal)" stroke-width="13" stroke-linecap="round"/>
    <g fill="var(--mustard)"><circle cx="40" cy="72" r="2.6"/><circle cx="58" cy="72" r="2.6"/><circle cx="74" cy="52" r="2.6"/><circle cx="62" cy="32" r="2.6"/><circle cx="42" cy="32" r="2.6"/><circle cx="46" cy="14" r="2.6"/><circle cx="64" cy="14" r="2.6"/></g>
    <circle cx="86" cy="14" r="11" fill="var(--teal)" ${S}/><circle cx="89" cy="9" r="3.6" fill="${P}" ${S} style="stroke-width:1.8"/><circle cx="89" cy="19" r="3.6" fill="${P}" ${S} style="stroke-width:1.8"/><circle cx="90" cy="9" r="1.6" fill="${I}"/><circle cx="90" cy="19" r="1.6" fill="${I}"/>
    <circle cx="100" cy="56" r="10" fill="var(--tomato)" ${S}/><path d="M100 46q1-8 9-9-1 8-9 9z" fill="var(--moss)" ${S} style="stroke-width:2.4"/>`);
};
export const artTreehouse = () => {
  const room = (x, y, w, c) => `<g ${S}><path d="M${x - w} ${y}v14l${w} ${w / 2}v-14z" fill="var(--${c})"/><path d="M${x + w} ${y}v14l-${w} ${w / 2}v-14z" fill="var(--ink-soft)"/><path d="M${x - w} ${y}l${w}-${w / 2} ${w} ${w / 2}-${w} ${w / 2}z" fill="${P}"/></g>`;
  return art(`<path d="M52 74h16l3 20H49z" fill="var(--brown)" ${S}/>${room(60, 61, 30, 'mustard')}${room(63, 46, 25, 'tomato')}${room(64, 31, 22, 'teal')}${room(82, 14, 20, 'lilac')}<path d="M34 12H22m5-5-5 5 5 5" fill="none" ${S}/>`);
};
export const artFlutter = () => {
  const hoop = (a) => `<path d="M84 14${a}" fill="none" ${S} style="stroke-width:11"/><path d="M84 14${a}" fill="none" stroke="var(--mustard)" stroke-width="5.5" stroke-linecap="round"/>`;
  return art(`${hoop('q-13 0-13 31t13 31')}${beast('robin', 42, 18, 48, -8)}<path d="M54 46q-18-12-28 0 10 12 28 8z" fill="var(--ink-soft)" ${S}/>${hoop('q13 0 13 31t-13 31')}<path d="M10 28q6 3 12 0M6 62q8 4 16 0" fill="none" ${S}/>`);
};
export const artWoodpile = () => {
  const log = (x, y, c) => `<rect x="${x}" y="${y}" width="17" height="17" rx="4" fill="var(--${c})" ${S}/><circle cx="${x + 8.5}" cy="${y + 8.5}" r="4" fill="none" stroke="${I}" stroke-width="1.8"/><circle cx="${x + 8.5}" cy="${y + 8.5}" r="1" fill="${I}"/>`;
  const at = (l) => l.map(([x, y, c]) => log(9 + x * 17, 2 + y * 17, c)).join('');
  return art(at([[0, 4, 'mustard'], [1, 4, 'mustard'], [2, 4, 'tomato'], [4, 4, 'teal'], [5, 4, 'teal'], [0, 3, 'mustard'], [1, 3, 'tomato'], [2, 3, 'tomato'], [5, 3, 'teal'], [2, 0, 'lilac'], [3, 0, 'lilac'], [4, 0, 'lilac'], [3, 1, 'lilac']]) + `<path d="M68.5 45v10m-5-5 5 5 5-5" fill="none" ${S}/>`);
};
export const artSandfall = () => art(`<path d="M6 84V66q16-20 34-14 16 5 28 14t46-4v22z" fill="var(--mustard)" ${S}/><path d="M56 60q18-20 34-16 14 4 24 18v2q-30 14-46 2z" fill="var(--teal)" ${S}/>
  <path d="M38 6h45v15H68v15H53V21H38z" fill="var(--tomato)" ${S}/><g fill="var(--tomato)">${[[56, 41], [62, 44], [59, 50], [65, 39], [54, 47], [67, 49]].map(([x, y]) => `<rect x="${x}" y="${y}" width="3.4" height="3.4"/>`).join('')}</g><g fill="${I}" opacity=".35">${[[20, 66], [32, 72], [47, 68], [26, 78], [58, 78], [84, 56], [96, 62], [78, 76], [100, 76], [48, 12], [73, 15], [60, 27]].map(([x, y]) => `<rect x="${x}" y="${y}" width="3" height="3"/>`).join('')}</g>`);
export const artHollow = () => {
  const shelf = (y, a, b, c) => `<path d="M${a} ${y}q${(b - a) / 2} 10 ${b - a} 0v8q-${(b - a) / 2} 10-${b - a} 0z" fill="var(--${c})" ${S}/>`;
  return art(`<rect x="51" y="-6" width="18" height="102" fill="var(--mustard)" ${S}/>${shelf(20, 16, 62, 'teal')}${shelf(42, 56, 106, 'tomato')}${shelf(68, 14, 58, 'teal')}${shelf(68, 78, 106, 'teal')}
    <g fill="${P}" ${S} style="stroke-width:2.2"><path d="M66 44l4-9 4 9M78 45l4-9 4 9M90 44l4-9 4 9"/></g>
    <g transform="translate(32 6)"><path d="M-9 0q0 13 9 15 9-2 9-15z" fill="var(--mustard)" ${S}/><path d="M-11.5 1q0-12 11.5-12t11.5 12z" fill="var(--brown)" ${S}/></g>`);
};
export const artRollaway = () => art(`<path d="M45 14h30l38 82H7z" fill="var(--mustard)" ${S}/><path d="M39 28h42M31 46h58M20 70h80M55 14 47 96M65 14l8 82" fill="none" ${S} style="stroke-width:2.4"/>
  <circle cx="86" cy="36" r="8" fill="var(--ink-soft)" ${S}/><circle cx="38" cy="40" r="5" fill="var(--tomato)" ${S}/><path d="M12 20q6-9 14-4 8-5 11 4zM86 14q5-8 12-4 7-3 9 4z" fill="${P}" ${S}/>${beast('hedgehog', 37, 40, 48, 14)}`);
export const artTotter = () => {
  const b = (x, y, w, h, c, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="var(--${c})" ${S}${r ? ` transform="rotate(${r} ${x + w / 2} ${y + h / 2})"` : ''}/>`;
  return art(`${b(20, 77, 80, 10, 'brown')}${b(34, 54, 50, 22, 'mustard')}${beast('bear', 48, 53, 23)}${b(38, 32, 26, 22, 'lilac')}${beast('owl', 40, 32, 21)}${b(66, 32, 22, 22, 'tomato')}${beast('fox', 67, 33, 20)}${b(36, 8, 42, 18, 'moss', -9)}${beast('frog', 48, 7, 19, -9)}`);
};
export const artTangle = () => {
  const worm = (d, c) => `<path d="${d}" fill="none" ${S} style="stroke-width:17"/><path d="${d}" fill="none" stroke="var(--${c})" stroke-width="11.5" stroke-linecap="round"/>`;
  return art(`${worm('M112 76Q86 84 80 62T54 40 20 58', 'moss')}${worm('M8 20Q34 2 52 18T88 26', 'tomato')}${beast('frog', 4, 48, 28, -14)}${beast('cat', 80, 12, 30, 8)}<g fill="var(--mustard)" ${S} style="stroke-width:2.2"><circle cx="50" cy="66" r="4"/><circle cx="38" cy="80" r="4"/><circle cx="62" cy="80" r="4"/><circle cx="106" cy="54" r="4"/></g>`);
};
export const artFidget = () => art([0, 1, 2].map(j => [0, 1, 2, 3].map(i => { const x = 21 + i * 24 + (j % 2 ? 6 : 0), y = 18 + j * 27, on = (i + j * 2) % 5 !== 2; return `<circle cx="${x}" cy="${y}" r="10.5" fill="var(--${on ? 'rose' : 'ink-soft'})" ${S}/>` + (on ? `<path d="M${x - 5.5} ${y - 1}q1-5 6-5.5" fill="none" stroke="${P}" stroke-width="3" stroke-linecap="round"/>` : `<path d="M${x - 5} ${y + 2}q5 5 10 0" fill="none" stroke="${P}" stroke-width="2.4" stroke-linecap="round"/>`); }).join('')).join(''));
