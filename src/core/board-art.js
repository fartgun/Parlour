// Hub tile drawings for the board games, in the house style (see app.js).
const I = 'stroke="var(--ink)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
const svg = (inner) => `<svg viewBox="0 0 120 90">${inner}</svg>`;

export function artFourRow() {
  const on = { '1,2': 'tomato', '2,1': 'mustard', '2,2': 'mustard', '3,0': 'mustard', '1,1': 'tomato', '0,2': 'tomato', '3,1': 'tomato', '3,2': 'tomato' };
  let out = `<rect x="16" y="24" width="88" height="62" rx="6" fill="var(--teal-deep)" ${I}/>`;
  for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) out += `<circle cx="${29 + c * 20.6}" cy="${36 + r * 19}" r="7.6" fill="var(--${on[c + ',' + r] || 'paper'})" stroke="var(--ink)" stroke-width="2.5"/>`;
  return svg(out + `<circle cx="49.6" cy="12" r="8" fill="var(--mustard)" ${I}/>`);
}
export function artTicTacToe() {
  const x = (a, b, c) => `<path d="M${a} ${b}l14 14m0-14-14 14" stroke="var(--${c})" stroke-width="6" stroke-linecap="round"/>`;
  return svg(`<path d="M49 8v74M73 8v74M24 33h74M24 58h74" ${I}/>${x(30, 14, 'mustard')}${x(28, 12, 'tomato')}${x(54, 40, 'mustard')}${x(52, 38, 'tomato')}
    <circle cx="87" cy="21" r="8" fill="none" stroke="var(--mustard)" stroke-width="5"/><circle cx="85" cy="19" r="8" fill="none" stroke="var(--ink)" stroke-width="5"/><circle cx="36" cy="71" r="8" fill="none" stroke="var(--ink)" stroke-width="5"/>`);
}
export function artDots() {
  let dots = '';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) dots += `<circle cx="${21 + c * 26}" cy="${19 + r * 26}" r="5" fill="var(--ink)"/>`;
  return svg(`<path d="M47 19h26v26H47z" fill="var(--mustard)"/><path d="M73 45h26v26H73z" fill="var(--lilac)"/><path d="M21 19h52v26H47V19M47 45v26" fill="none" stroke="var(--tomato)" stroke-width="6" stroke-linecap="round"/><path d="M73 45h26v26H73zM21 45v26" fill="none" stroke="var(--ink)" stroke-width="6" stroke-linecap="round"/>${dots}`);
}
export function artCheckers() {
  let sq = '';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) if ((r + c) % 2) sq += `<path d="M${16 + c * 22} ${12 + r * 22}h22v22h-22z" fill="var(--ink)"/>`;
  const man = (x, y, f, crown = '') => `<ellipse cx="${x}" cy="${y + 5}" rx="16" ry="11" fill="var(--ink)" ${I}/><ellipse cx="${x}" cy="${y}" rx="16" ry="11" fill="var(--${f})" ${I}/>${crown}`;
  return svg(`<path d="M16 12h88v66H16z" fill="var(--paper)" ${I}/>${sq}${man(49, 45, 'paper')}${man(82, 62, 'tomato')}${man(71, 23, 'tomato', '<path d="M62 25l-2-12 7 5 4-8 4 8 7-5-2 12z" fill="var(--mustard)" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round"/>')}`);
}
export function artMancala() {
  const nut = (x, y, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-4-1h8q0 7-4 9-4-2-4-9z" fill="var(--mustard)" stroke="var(--ink)" stroke-width="1.8"/><path d="M-5-1q0-5 5-5t5 5z" fill="var(--ink)"/></g>`;
  let pits = '';
  for (let c = 0; c < 3; c++) for (const y of [32, 58]) pits += `<ellipse cx="${41 + c * 19}" cy="${y}" rx="8" ry="10" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.5"/>`;
  return svg(`<rect x="8" y="14" width="104" height="62" rx="20" fill="var(--brown)" ${I}/>${pits}<rect x="14" y="24" width="14" height="42" rx="7" fill="var(--tomato)" stroke="var(--ink)" stroke-width="2.5"/><rect x="92" y="24" width="14" height="42" rx="7" fill="var(--teal)" stroke="var(--ink)" stroke-width="2.5"/>${nut(41, 32, -10)}${nut(60, 57, 20)}${nut(79, 32)}${nut(21, 36, 8)}${nut(21, 53, -14)}${nut(99, 47, 12)}`);
}
export function artWhales() {
  return svg(`<path d="M8 58q9-9 18 0t18 0 18 0 18 0 18 0 14 0v26H8z" fill="var(--teal)" ${I}/>
    <path d="M22 56q0-30 32-30 24 0 30 22 5-2 6-13-10-2-12-13 11 0 14 8 4-8 15-7-3 11-12 12 0 17-13 21z" fill="var(--lilac)" ${I}/><circle cx="37" cy="46" r="3" fill="var(--ink)"/><path d="M50 20q-1-9-9-10M50 20q1-9 9-10M50 22v-7" fill="none" ${I}/>
    <path d="M8 66q9-9 18 0t18 0 18 0 18 0 18 0 14 0" fill="none" stroke="var(--paper)" stroke-width="3" stroke-linecap="round"/>`);
}
export function artChess() {
  return svg(`<path d="M14 66h92v14H14z" fill="var(--ink)" ${I}/><path d="M14 66h23v14H14zM60 66h23v14H60z" fill="var(--paper)" ${I}/>
    <path d="M30 63q0-13 9-20-10 1-14 6l-6-7q7-19 25-24l4-7 5 8q15 9 13 44z" fill="var(--tomato)" ${I}/><circle cx="42" cy="30" r="2.6" fill="var(--ink)"/>
    <path d="M78 63q8-9 7-24h14q-1 15 7 24z" fill="var(--paper)" ${I}/><circle cx="92" cy="31" r="10" fill="var(--paper)" ${I}/>`);
}
export function artChessPuzzles() {
  return svg(`<path d="M20 8h40v36H20zM60 44h40v38H60z" fill="var(--ink)"/><path d="M60 8h40v36H60zM20 44h40v38H20z" fill="var(--mustard)"/><path d="M20 8h80v74H20z" fill="none" ${I}/>
    <path d="M44 70q-3-12-10-22 9-4 16 0 1-6 6-8v-6h-5v-6h5v-5h7v5h5v6h-5v6q5 2 6 8 7-4 16 0-7 10-10 22z" fill="var(--paper)" ${I}/><path d="M43 70h33v7H43z" fill="var(--tomato)" ${I}/>`);
}
export function artBackgammon() {
  let pts = '';
  for (let k = 0; k < 6; k++) pts += `<path d="M${17 + k * 14.4} 12h14.4l-7.2 28z" fill="var(--${k % 2 ? 'tomato' : 'mustard'})" stroke="var(--ink)" stroke-width="2"/><path d="M${17 + k * 14.4} 78h14.4l-7.2-28z" fill="var(--${k % 2 ? 'mustard' : 'tomato'})" stroke="var(--ink)" stroke-width="2"/>`;
  const man = (k, y, f) => `<circle cx="${24.2 + k * 14.4}" cy="${y}" r="6.6" fill="var(--${f})" stroke="var(--ink)" stroke-width="2.5"/>`;
  return svg(`<rect x="12" y="7" width="96" height="76" rx="5" fill="var(--teal-deep)" ${I}/>${pts}${man(0, 19, 'paper')}${man(0, 32, 'paper')}${man(3, 19, 'ink')}${man(5, 71, 'ink')}${man(5, 58, 'ink')}${man(2, 71, 'paper')}`);
}
export function artLudo() {
  const pawn = (x, y, f) => `<path d="M${x - 9} ${y + 13}q5-8 5-15h8q0 7 5 15z" fill="var(--${f})" ${I}/><circle cx="${x}" cy="${y - 6}" r="7" fill="var(--${f})" ${I}/>`;
  return svg(`<path d="M45 6h30v24h29v30H75v24H45V60H16V30h29z" fill="var(--paper)" ${I}/><path d="M60 45 45 30h30z" fill="var(--mustard)" stroke="var(--ink)" stroke-width="2"/><path d="M60 45 75 30v30z" fill="var(--teal)" stroke="var(--ink)" stroke-width="2"/><path d="M60 45 75 60H45z" fill="var(--lilac)" stroke="var(--ink)" stroke-width="2"/><path d="M60 45 45 60V30z" fill="var(--tomato)" stroke="var(--ink)" stroke-width="2"/>${pawn(27, 66, 'tomato')}${pawn(93, 24, 'teal')}`);
}
export function artDominoes() {
  const tile = (x, y, r, a, b, f) => { const pip = (n, dy) => ({ 1: [[0, 0]], 2: [[-5, -5], [5, 5]], 3: [[-6, -6], [0, 0], [6, 6]], 5: [[-6, -6], [6, -6], [0, 0], [-6, 6], [6, 6]], 6: [[-6, -7], [6, -7], [-6, 0], [6, 0], [-6, 7], [6, 7]] }[n].map(([px, py]) => `<circle cx="${px}" cy="${py + dy}" r="2.7" fill="var(--ink)"/>`).join(''));
    return `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-10" y="-20" width="28" height="50" rx="5" fill="var(--ink)"/><rect x="-14" y="-25" width="28" height="50" rx="5" fill="var(--${f})" ${I}/><path d="M-10 0h20" stroke="var(--ink)" stroke-width="2.5"/>${pip(a, -12)}${pip(b, 12)}</g>`; };
  return svg(tile(32, 46, -10, 5, 2, 'paper') + tile(64, 45, 6, 2, 6, 'mustard') + tile(95, 48, -4, 6, 1, 'paper'));
}
