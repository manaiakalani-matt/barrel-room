// The length by width grid, as an SVG string. Used by the map and by the comparison page.
import { SHOPS } from './shops.js';
import { esc, hex, num, shortName } from './util.js';

const square = (x, y, r, paint, turn = '') => `<rect ${paint} x="${x - r * 0.9}" y="${y - r * 0.9}" width="${r * 1.8}" height="${r * 1.8}" rx="2"${turn}/>`;
const MARKERS = {
  circles: (x, y, r, paint) => `<circle ${paint} cx="${x}" cy="${y}" r="${r}"/>`,
  squares: square,
  diamonds: (x, y, r, paint) => square(x, y, r, paint, ` transform="rotate(45 ${x} ${y})"`),
  triangles: (x, y, r, paint) => `<path ${paint} stroke-linejoin="round" d="M${x} ${y - r * 1.25}L${x + r * 1.15} ${y + r * 0.8}H${x - r * 1.15}Z"/>`,
  stars: (x, y, r, paint) => `<path ${paint} stroke-linejoin="round" d="M${Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5, q = r * (i % 2 ? 0.68 : 1.4); return `${(x + q * Math.sin(a)).toFixed(1)} ${(y - q * Math.cos(a)).toFixed(1)}`; }).join('L')}Z"/>`,
};

/**
 * Darts by length (across) and width (up). Every dart needs a size. Each marker is a button with data-id.
 * `span` is the least the axes may cover in mm, so that near-identical darts don't look far apart.
 */
export function plot(darts, { W, H, ghosts = false, chosen = null, span = [0, 0] }) {
  const m = { l: 44, r: 16, t: 14, b: 46 };
  const pool = [...darts, ...(ghosts ? darts.flatMap((d) => (d.variants || []).filter((v) => v.length)) : [])];
  const ext = (k, pad, least) => {
    const v = pool.map((d) => d[k]), lo = Math.min(...v) - pad, hi = Math.max(...v) + pad;
    const more = Math.max(0, least - (hi - lo)) / 2;
    return [lo - more, hi + more];
  };
  const [x0, x1] = ext('length', 1.2, span[0]), [y0, y1] = ext('diameter', 0.15, span[1]);
  const X = (v) => m.l + ((v - x0) / (x1 - x0)) * (W - m.l - m.r);
  const Y = (v) => m.t + (1 - (v - y0) / (y1 - y0)) * (H - m.t - m.b);
  let g = '';
  for (let v = Math.ceil(x0 / 2) * 2; v <= x1; v += 2) g += `<line class="gl" x1="${X(v)}" x2="${X(v)}" y1="${m.t}" y2="${H - m.b}"/><text class="ax" x="${X(v)}" y="${H - m.b + 18}" text-anchor="middle">${v}</text>`;
  for (let v = Math.ceil(y0 * 2) / 2; v <= y1; v += 0.5) g += `<line class="gl" y1="${Y(v)}" y2="${Y(v)}" x1="${m.l}" x2="${W - m.r}"/><text class="ax" x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${v.toFixed(1)}</text>`;
  g += `<text class="ax" x="${W - m.r}" y="${H - 8}" text-anchor="end">Barrel length, mm →</text><text class="ax" x="${m.l}" y="${H - 8}">↑ Width, mm</text>`;
  if (ghosts) darts.forEach((d) => { const v = (d.variants || []).filter((x) => x.length); if (v.length > 1) g += `<polyline class="gh" points="${v.map((x) => `${X(x.length)},${Y(x.diameter)}`).join(' ')}"/>${v.filter((x) => x.weight !== d.weight).map((x) => `<circle class="gh" cx="${X(x.length)}" cy="${Y(x.diameter)}" r="4"/>`).join('')}`; });
  // Greedy label placement: take the first spot that hits nothing.
  const boxes = darts.map((d) => [X(d.length) - 12, Y(d.diameter) - 12, 24, 24]);
  const hit = (a) => boxes.reduce((s, b) => s + Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1])), 0)
    + (a[0] < m.l ? 999 : 0) + (a[0] + a[2] > W ? 999 : 0) + (a[1] < 0 ? 999 : 0);
  const dots = [...darts].sort((a, b) => a.diameter - b.diameter).map((d) => {
    const x = X(d.length), y = Y(d.diameter), n = shortName(d), w = n.length * 6.9 + 4;
    const spots = [[x + 14, y - 8], [x - 14 - w, y - 8], [x - w / 2, y - 30], [x - w / 2, y + 13], [x + 10, y + 8], [x + 10, y - 26], [x - 10 - w, y + 8], [x - 10 - w, y - 26]].map((p) => [...p, w, 16]);
    const [clash, best] = spots.map((sp) => [hit(sp), sp]).sort((a, b) => a[0] - b[0])[0];
    const on = d.id === chosen;
    const named = on || darts.length < 18 || clash < 12; // on a crowded map, drop the names that won't fit
    if (named) boxes.push(best);
    const r = on ? 13 : 9, paint = `class="dot" fill="${hex(d.colour?.field, '#5b6470')}" stroke="var(--ink)" stroke-width="${on ? 3 : 1.5}"`;
    return `<g role="button" tabindex="0" data-id="${esc(d.id)}" aria-label="${esc(d.name)}: ${num(d.length)} by ${num(d.diameter)} mm"><circle cx="${x}" cy="${y}" r="22" fill="transparent"/>${MARKERS[d.forSale ? SHOPS[d.shelf].marker : 'circles'](x, y, r, paint)}${named ? `<text x="${best[0] + 2}" y="${best[1] + 12}">${esc(n)}</text>` : ''}</g>`;
  }).join('');
  return `<svg width="${W}" height="${H}">${g}${dots}</svg>`;
}
