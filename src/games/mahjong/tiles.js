// Inkpress mahjong tiles: original glyphs drawn as SVG in a 40x52 box.
// Kinds: 0-8 dots, 9-17 bars, 18-26 numbers, 27-30 winds, 31-33 dragons,
// 34-37 flowers, 38-41 seasons. Any flower matches any flower; same for seasons.

export const matchKey = (k) => (k >= 38 ? 38 : k >= 34 ? 34 : k);
export const KIND_COUNT = 42;

const INK = 'var(--ink)', TOM = 'var(--tomato)', TEAL = 'var(--teal)', MUS = 'var(--mustard)', LIL = 'var(--lilac)', PAP = 'var(--paper)';

const DOTS = {
  1: [[20, 26]], 2: [[20, 14], [20, 38]], 3: [[10, 12], [20, 26], [30, 40]],
  4: [[11, 14], [29, 14], [11, 38], [29, 38]], 5: [[11, 12], [29, 12], [20, 26], [11, 40], [29, 40]],
  6: [[12, 10], [28, 10], [12, 26], [28, 26], [12, 42], [28, 42]],
  7: [[9, 8], [20, 14], [31, 20], [12, 33], [28, 33], [12, 45], [28, 45]],
  8: [[12, 8], [28, 8], [12, 20], [28, 20], [12, 32], [28, 32], [12, 44], [28, 44]],
  9: [[9, 10], [20, 10], [31, 10], [9, 26], [20, 26], [31, 26], [9, 42], [20, 42], [31, 42]],
};
function dots(n) {
  const r = n === 1 ? 13 : n <= 4 ? 8 : n <= 6 ? 6.8 : 5.4;
  return DOTS[n].map(([x, y], i) => {
    const c = n === 1 ? TOM : (Math.floor(i / (n > 6 ? 3 : 2)) % 2 ? TOM : TEAL);
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${INK}" stroke-width="1.6"/>` +
      `<circle cx="${x}" cy="${y}" r="${r * 0.36}" fill="${PAP}"/>`;
  }).join('');
}

const BAR_ROWS = { 1: [1], 2: [2], 3: [3], 4: [2, 2], 5: [3, 2], 6: [3, 3], 7: [1, 3, 3], 8: [4, 4], 9: [3, 3, 3] };
function bars(n) {
  const rows = BAR_ROWS[n];
  const rowH = 44 / rows.length;
  let out = '', k = 0;
  rows.forEach((count, r) => {
    const bw = count >= 4 ? 5 : 6, len = rowH - 4;
    const span = 34 / count;
    for (let i = 0; i < count; i++, k++) {
      const x = 3 + span * i + span / 2 - bw / 2, y = 4 + r * rowH + 2;
      const middle = (n === 5 || n === 7 || n === 9) && r === rows.length - 1 - (n === 7 ? 1 : 0) && i === Math.floor(count / 2);
      const fill = n === 1 ? TEAL : middle ? TOM : TEAL;
      out += `<rect x="${x}" y="${y}" width="${bw}" height="${len}" rx="${bw / 2}" fill="${fill}" stroke="${INK}" stroke-width="1.4"/>` +
        `<path d="M${x} ${y + len / 2}h${bw}" stroke="${INK}" stroke-width="1.4"/>`;
    }
  });
  if (n === 1) out = `<rect x="14" y="6" width="12" height="40" rx="6" fill="${TEAL}" stroke="${INK}" stroke-width="2"/>` +
    `<path d="M14 19h12M14 33h12" stroke="${INK}" stroke-width="2"/><circle cx="20" cy="26" r="4" fill="${MUS}" stroke="${INK}" stroke-width="1.5"/>`;
  return out;
}

function numeral(n) {
  return `<text x="21.5" y="35" text-anchor="middle" font-family="Bricolage" font-weight="800" font-size="32" fill="${TOM}">${n}</text>` +
    `<text x="20" y="33.5" text-anchor="middle" font-family="Bricolage" font-weight="800" font-size="32" fill="${INK}">${n}</text>` +
    `<path d="M9 44q3.5-4 7 0t7 0 7 0" fill="none" stroke="${TOM}" stroke-width="2.4" stroke-linecap="round"/>`;
}

const WIND_ARROW = { E: 'M33 8l4 3-4 3', S: 'M32 9l3 4 3-4', W: 'M37 8l-4 3 4 3', N: 'M32 13l3-4 3 4' };
function wind(letter) {
  return `<text x="20" y="38" text-anchor="middle" font-family="Bricolage" font-weight="800" font-size="30" fill="${TEAL}">${letter}</text>` +
    `<path d="${WIND_ARROW[letter]}" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M10 45h20" stroke="${INK}" stroke-width="1.6" stroke-dasharray="2 3"/>`;
}

function dragon(i) {
  if (i === 2) return `<rect x="7" y="8" width="26" height="36" rx="4" fill="none" stroke="${INK}" stroke-width="2.4"/>` +
    `<rect x="12" y="13" width="16" height="26" rx="2" fill="none" stroke="${LIL}" stroke-width="2.4"/>`;
  const c = i === 0 ? TOM : TEAL;
  return `<rect x="7" y="8" width="26" height="36" rx="5" fill="${c}" stroke="${INK}" stroke-width="2"/>` +
    `<path d="M20 14l7 12-7 12-7-12z" fill="${PAP}" stroke="${INK}" stroke-width="1.8"/>` +
    `<circle cx="20" cy="26" r="2.6" fill="${INK}"/>`;
}

function flower(i) {
  const c = [TOM, MUS, LIL, TEAL][i];
  let petals = '';
  for (let a = 0; a < 5; a++) {
    const t = (a / 5) * Math.PI * 2 - Math.PI / 2;
    petals += `<circle cx="${20 + Math.cos(t) * 8}" cy="${24 + Math.sin(t) * 8}" r="6.5" fill="${c}" stroke="${INK}" stroke-width="1.5"/>`;
  }
  return `<path d="M20 30q-2 10 2 18" fill="none" stroke="${INK}" stroke-width="2"/>` + petals +
    `<circle cx="20" cy="24" r="4" fill="${PAP}" stroke="${INK}" stroke-width="1.5"/>`;
}

function season(i) {
  if (i === 0) return `<path d="M20 46V24" stroke="${INK}" stroke-width="2.2"/><path d="M20 30c-10 0-13-8-12-14 7 0 12 5 12 14z" fill="${TEAL}" stroke="${INK}" stroke-width="1.6"/><path d="M20 26c8 0 11-7 10-12-6 0-10 4-10 12z" fill="${TEAL}" stroke="${INK}" stroke-width="1.6"/>`;
  if (i === 1) {
    let rays = '';
    for (let a = 0; a < 8; a++) { const t = (a / 8) * Math.PI * 2; rays += `<path d="M${20 + Math.cos(t) * 12} ${26 + Math.sin(t) * 12}L${20 + Math.cos(t) * 17} ${26 + Math.sin(t) * 17}" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`; }
    return rays + `<circle cx="20" cy="26" r="9" fill="${MUS}" stroke="${INK}" stroke-width="1.8"/>`;
  }
  if (i === 2) return `<path d="M20 8c10 8 12 22 0 36C8 30 10 16 20 8z" fill="${TOM}" stroke="${INK}" stroke-width="1.8"/><path d="M20 12v36M20 22l-5-4M20 30l6-5M20 37l-5-3" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`;
  let arms = '';
  for (let a = 0; a < 3; a++) arms += `<path d="M20 10v32M16 14l4 4 4-4M16 38l4-4 4 4" stroke="${LIL}" stroke-width="2.6" stroke-linecap="round" fill="none" transform="rotate(${a * 60} 20 26)"/>`;
  return arms + `<circle cx="20" cy="26" r="3" fill="${INK}"/>`;
}

// what a screen reader calls it
export function tileName(k) {
  if (k < 27) return `${k % 9 + 1} of ${['dots', 'bars', 'numbers'][Math.floor(k / 9)]}`;
  if (k < 31) return ['East', 'South', 'West', 'North'][k - 27] + ' wind';
  if (k < 34) return `Dragon ${k - 30}`;
  return k < 38 ? `Flower ${k - 33}` : `Season ${k - 37}`;
}

export function tileSVG(k) {
  let body;
  if (k < 9) body = dots(k + 1);
  else if (k < 18) body = bars(k - 8);
  else if (k < 27) body = numeral(k - 17);
  else if (k < 31) body = wind('ESWN'[k - 27]);
  else if (k < 34) body = dragon(k - 31);
  else if (k < 38) body = flower(k - 34);
  else body = season(k - 38);
  return `<svg viewBox="0 0 40 52" aria-hidden="true">${body}</svg>`;
}
