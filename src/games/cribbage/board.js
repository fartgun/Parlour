// The pegging board: a printed track that winds back and forth, one lane a
// side, with a front and a back peg each. The gap between a pair of pegs is
// what that side scored last.
const STREET = 30, GAP = 5; // holes in a street, and how often there's a gap

// target: 61 or 121; `roomy` spreads the lanes out on a taller screen. Returns { html, w, h, at(side, hole) } in SVG units.
export function boardArt(target, roomy = false) {
  const streets = (target - 1) / STREET, long = streets > 2, lane = long ? (roomy ? 10 : 8) : roomy ? 17 : 11, turn = long ? (roomy ? 15 : 8.5) : roomy ? 24 : 15;
  const w = 330, pad = 24, h = streets * lane + (streets - 1) * turn + 22;
  const step = (w - pad * 2 - 5 * 4) / (STREET - 1);
  const x = (i) => pad + i * step + Math.floor(i / GAP) * 4;
  // lanes swap over in every other street, so each turn nests in the other
  const y = (side, s) => 11 + s * (lane + turn) + ((side + s) % 2 ? 0 : lane);
  const at = (side, n) => {
    if (n >= target) return finish;
    if (n < 1) return [pad - 12, y(side, 0)];
    const s = Math.floor((n - 1) / STREET), i = (n - 1) % STREET;
    return [x(s % 2 ? STREET - 1 - i : i), y(side, s)];
  };
  const finish = [pad - 13, y(0, streets - 1) + (y(1, streets - 1) - y(0, streets - 1)) / 2];
  const track = (side) => {
    let d = `M${pad - 12} ${y(side, 0)}`;
    for (let s = 0; s < streets; s++) {
      const right = s % 2 === 0; d += `H${right ? w - pad : pad}`;
      if (s < streets - 1) { const a = y(side, s), b = y(side, s + 1), r = Math.min((b - a) / 2, 12); d += `${right ? `h2a${r} ${r} 0 0 1 ${r} ${r}V${b - r}a${r} ${r} 0 0 1 -${r} ${r}h-2` : `h-2a${r} ${r} 0 0 0 -${r} ${r}V${b - r}a${r} ${r} 0 0 0 ${r} ${r}h2`}`; }
    }
    return `<path class="cb-track cb-track--${side}" d="${d}"/>`;
  };
  let holes = '';
  for (const side of [0, 1]) for (let n = 1; n < target; n++) { const [a, b] = at(side, n); holes += `<circle cx="${a.toFixed(1)}" cy="${b}" r="${n % 10 ? 1.5 : 2.3}"/>`; }
  const peg = (side, back) => `<g class="cb-peg cb-peg--${side}${back ? ' is-back' : ''}"><circle cx="1" cy="1.4" r="5"/><circle class="cb-pin" r="4.6"/><circle class="cb-dot" r="1.5"/></g>`;
  const [fx, fy] = finish;
  const html = `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${track(1)}${track(0)}<g class="cb-holes">${holes}</g>
    <g class="cb-flag"><circle cx="${fx}" cy="${fy}" r="8"/><path d="M${fx - 2.6} ${fy + 4.6}v-9l6.4 2.6-6.4 2.8"/></g>
    ${peg(1, true)}${peg(0, true)}${peg(1)}${peg(0)}</svg>`;
  return { html, w, h, at };
}
