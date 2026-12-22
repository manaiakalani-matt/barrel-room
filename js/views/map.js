// Every dart plotted by length and width, so clusters and gaps in the collection stand out.
import * as store from '../store.js';
import { view, remember } from '../session.js';
import { apply, activeCount, emptyFilters } from '../filters.js';
import { barrel } from '../barrel.js';
import { hasSize, mostSimilar } from '../geometry.js';
import { esc, field, hex, num, shortName, $, $$ } from '../util.js';
import { pick } from '../ui.js';

let chosen = null;

export function render(el) {
  const all = store.all();
  const f = view.filters;
  const filtered = activeCount(f) || f.q;
  const darts = apply(all, f).filter(hasSize);
  const missing = apply(all, f).filter((d) => !hasSize(d));
  const pair = darts.map((d) => ({ d, m: mostSimilar(d, darts, 1)[0] })).filter((x) => x.m).sort((a, b) => b.m.score - a.m.score);
  const twin = pair[0], loner = pair.at(-1);
  if (!darts.some((d) => d.id === chosen)) chosen = null;

  el.innerHTML = `<div class="wrap" style="padding-block:20px 40px">
    <h1 style="font-size:clamp(34px,5vw,50px)">Long and slim, short and fat</h1>
    <p class="soft" style="margin-top:6px;max-width:64ch">${twin && darts.length > 2 ? `Your closest twins are ${esc(shortName(twin.d))} and ${esc(shortName(twin.m.dart))}, ${twin.m.score}% alike. ${esc(shortName(loner.d))} has the fewest lookalikes.` : 'Darts close together on this map have similar proportions.'}${missing.length ? ` ${missing.map((d) => esc(shortName(d))).join(', ')} will appear once ${missing.length > 1 ? 'their sizes are' : 'its size is'} added.` : ''}</p>
    <div class="tools"><button class="chip" id="gh" aria-pressed="${view.ghosts}">Show other weights</button>${filtered ? `<button class="chip" id="cf">Showing ${darts.length} filtered. Show all</button>` : ''}</div>
    <div class="plot" id="plot"></div><div id="peek"></div></div>`;

  function draw() {
    const box = $('#plot', el), W = box.clientWidth, H = Math.max(420, Math.min(620, W * 0.62));
    const m = { l: 44, r: 16, t: 14, b: 46 };
    const pool = [...darts, ...(view.ghosts ? darts.flatMap((d) => (d.variants || [])) : [])];
    if (!pool.length) { box.innerHTML = '<p class="empty">Nothing to plot with these filters.</p>'; return; }
    const ext = (k, pad) => [Math.min(...pool.map((d) => d[k])) - pad, Math.max(...pool.map((d) => d[k])) + pad];
    const [x0, x1] = ext('length', 1.2), [y0, y1] = ext('diameter', 0.15);
    const X = (v) => m.l + ((v - x0) / (x1 - x0)) * (W - m.l - m.r);
    const Y = (v) => m.t + (1 - (v - y0) / (y1 - y0)) * (H - m.t - m.b);
    let g = '';
    for (let v = Math.ceil(x0 / 2) * 2; v <= x1; v += 2) g += `<line class="gl" x1="${X(v)}" x2="${X(v)}" y1="${m.t}" y2="${H - m.b}"/><text class="ax" x="${X(v)}" y="${H - m.b + 18}" text-anchor="middle">${v}</text>`;
    for (let v = Math.ceil(y0 * 2) / 2; v <= y1; v += 0.5) g += `<line class="gl" y1="${Y(v)}" y2="${Y(v)}" x1="${m.l}" x2="${W - m.r}"/><text class="ax" x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${v.toFixed(1)}</text>`;
    g += `<text class="ax" x="${W - m.r}" y="${H - 8}" text-anchor="end">Barrel length, mm →</text><text class="ax" x="${m.l}" y="${H - 8}">↑ Width, mm</text>`;
    if (view.ghosts) darts.forEach((d) => { const v = [...(d.variants || [])]; if (v.length > 1) g += `<polyline class="gh" points="${v.map((x) => `${X(x.length)},${Y(x.diameter)}`).join(' ')}"/>${v.filter((x) => x.weight !== d.weight).map((x) => `<circle class="gh" cx="${X(x.length)}" cy="${Y(x.diameter)}" r="4"/>`).join('')}`; });
    // Greedy label placement: take the first spot that hits nothing.
    const boxes = darts.map((d) => [X(d.length) - 12, Y(d.diameter) - 12, 24, 24]);
    const hit = (a) => boxes.reduce((s, b) => s + Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1])), 0)
      + (a[0] < m.l ? 999 : 0) + (a[0] + a[2] > W ? 999 : 0) + (a[1] < 0 ? 999 : 0);
    const dots = [...darts].sort((a, b) => a.diameter - b.diameter).map((d) => {
      const x = X(d.length), y = Y(d.diameter), n = shortName(d), w = n.length * 6.9 + 4;
      const spots = [[x + 14, y - 8], [x - 14 - w, y - 8], [x - w / 2, y - 30], [x - w / 2, y + 13], [x + 10, y + 8], [x + 10, y - 26], [x - 10 - w, y + 8], [x - 10 - w, y - 26]].map((p) => [...p, w, 16]);
      const best = spots.map((sp) => [hit(sp), sp]).sort((a, b) => a[0] - b[0])[0][1];
      boxes.push(best);
      const on = d.id === chosen;
      return `<g role="button" tabindex="0" data-id="${esc(d.id)}" aria-label="${esc(d.name)}: ${num(d.length)} by ${num(d.diameter)} mm"><circle cx="${x}" cy="${y}" r="22" fill="transparent"/><circle class="dot" cx="${x}" cy="${y}" r="${on ? 13 : 9}" fill="${hex(d.colour?.field, '#5b6470')}" stroke="var(--ink)" stroke-width="${on ? 3 : 1.5}"/><text x="${best[0] + 2}" y="${best[1] + 12}">${esc(n)}</text></g>`;
    }).join('');
    box.innerHTML = `<svg width="${W}" height="${H}">${g}${dots}</svg>`;
    $$('[data-id]', box).forEach((n) => {
      const go = () => { chosen = n.dataset.id; draw(); peek(); $(`[data-id="${CSS.escape(chosen)}"]`, box)?.focus({ preventScroll: true }); };
      n.onclick = go;
      n.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
    });
  }
  function peek() {
    const p = $('#peek', el), d = chosen && store.get(chosen);
    if (!d) { p.innerHTML = '<p class="soft" style="margin-top:12px">Tap a dot to see the barrel.</p>'; return; }
    const s = Math.min(12, (el.clientWidth - 90) / 54), on = view.picks.includes(d.id);
    p.innerHTML = `<div class="peek" style="${field(d)}"><b>${esc(shortName(d))}</b>${barrel(d, s)}<p style="font-weight:600">${num(d.length)} × ${num(d.diameter)} mm, ${num(d.weight)}g, ${esc((d.shape || '').toLowerCase())}</p><div class="bar"><a class="btn" href="#dart-${esc(d.id)}">Open</a><button class="btn" id="pk">${on ? '✓ In comparison' : '+ Compare'}</button></div></div>`;
    $('#pk', p).onclick = () => { pick(d.id); peek(); };
  }
  $('#gh', el).onclick = () => { view.ghosts = !view.ghosts; remember(); $('#gh', el).setAttribute('aria-pressed', view.ghosts); draw(); };
  $('#cf', el)?.addEventListener('click', () => { Object.assign(f, emptyFilters(), { sort: f.sort }); remember(); render(el); });
  draw(); peek();
  return { resize: () => { draw(); peek(); }, picks: peek };
}
