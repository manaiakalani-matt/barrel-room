// Every dart plotted by length and width, so clusters and gaps in the collection stand out.
import * as store from '../store.js';
import { view, remember, filtersFor } from '../session.js';
import { SHOPS } from '../shops.js';
import { apply, activeCount, emptyFilters } from '../filters.js';
import { barrel } from '../barrel.js';
import { hasSize, mostSimilar } from '../geometry.js';
import { esc, field, hex, num, cost, shortName, $, $$, redraw } from '../util.js';
import { pick, mineSwitch, bindMine } from '../ui.js';

const cap = (s) => s[0].toUpperCase() + s.slice(1);

let chosen = null;

export function render(el) {
  const shops = Object.keys(SHOPS), shelves = ['mine', ...shops];
  const shelf = shelves.includes(view.mapShelf) ? view.mapShelf : 'all';
  // The owner's darts are on their own tab, and join the shops' only when asked to.
  const seen = shelf === 'mine' ? ['mine'] : [...(view.withMine ? ['mine'] : []), ...(shelf === 'all' ? shops : [shelf])];
  const used = seen.map((k) => [k === 'mine' ? store.all() : store.shop(k), filtersFor(k)]);
  const filtered = used.some(([, f]) => activeCount(f) || f.q);
  const shown = used.flatMap(([list, f]) => apply(list, f));
  const darts = shown.filter(hasSize);
  const missing = shown.filter((d) => !hasSize(d));
  const pair = darts.map((d) => ({ d, m: mostSimilar(d, darts, 1)[0] })).filter((x) => x.m).sort((a, b) => b.m.score - a.m.score);
  const twin = pair[0], loner = pair.at(-1);
  if (!darts.some((d) => d.id === chosen)) chosen = null;

  el.innerHTML = `<div class="wrap" style="padding-block:20px 40px">
    <h1 style="font-size:clamp(34px,5vw,50px)">Long and slim, short and fat</h1>
    <p class="soft" style="margin-top:6px;max-width:64ch">${twin && darts.length > 2 ? `${shelf === 'mine' ? 'My closest twins are' : 'The closest twins are'} ${esc(shortName(twin.d))} and ${esc(shortName(twin.m.dart))}, ${twin.m.score}% alike. ${esc(shortName(loner.d))} has the fewest lookalikes.` : 'Darts close together on this map have similar proportions.'}${missing.length ? ` ${missing.map((d) => esc(shortName(d))).join(', ')} will appear once ${missing.length > 1 ? 'their sizes are' : 'its size is'} added.` : ''}</p>
    <div class="tools"><div class="seg" role="group" aria-label="Which darts">${[...Object.entries(SHOPS).map(([k, s]) => [k, s.label]), ['all', 'Both'], ['mine', 'Mine']].map(([k, l]) => `<button data-shelf="${k}" aria-pressed="${k === shelf}">${l}</button>`).join('')}</div>${shelf === 'mine' ? '' : mineSwitch()}<button class="chip" id="gh" aria-pressed="${view.ghosts}">Show other weights</button>${filtered ? `<button class="chip" id="cf">Showing ${darts.length} filtered. Show all</button>` : ''}${seen.length > 1 ? `<span class="soft small">${cap(new Intl.ListFormat('en').format(seen.map((k) => (k === 'mine' ? 'circles are mine' : `${SHOPS[k].marker} are ${SHOPS[k].label}’s`))))}.</span>` : ''}</div>
    <div class="plot" id="plot"></div><div id="peek"></div></div>`;

  function draw() {
    const box = $('#plot', el), W = box.clientWidth, H = Math.max(420, Math.min(620, W * 0.62));
    const m = { l: 44, r: 16, t: 14, b: 46 };
    const pool = [...darts, ...(view.ghosts ? darts.flatMap((d) => (d.variants || []).filter((v) => v.length)) : [])];
    if (!pool.length) { box.innerHTML = '<p class="empty">Nothing to plot with these filters.</p>'; return; }
    const ext = (k, pad) => [Math.min(...pool.map((d) => d[k])) - pad, Math.max(...pool.map((d) => d[k])) + pad];
    const [x0, x1] = ext('length', 1.2), [y0, y1] = ext('diameter', 0.15);
    const X = (v) => m.l + ((v - x0) / (x1 - x0)) * (W - m.l - m.r);
    const Y = (v) => m.t + (1 - (v - y0) / (y1 - y0)) * (H - m.t - m.b);
    let g = '';
    for (let v = Math.ceil(x0 / 2) * 2; v <= x1; v += 2) g += `<line class="gl" x1="${X(v)}" x2="${X(v)}" y1="${m.t}" y2="${H - m.b}"/><text class="ax" x="${X(v)}" y="${H - m.b + 18}" text-anchor="middle">${v}</text>`;
    for (let v = Math.ceil(y0 * 2) / 2; v <= y1; v += 0.5) g += `<line class="gl" y1="${Y(v)}" y2="${Y(v)}" x1="${m.l}" x2="${W - m.r}"/><text class="ax" x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${v.toFixed(1)}</text>`;
    g += `<text class="ax" x="${W - m.r}" y="${H - 8}" text-anchor="end">Barrel length, mm →</text><text class="ax" x="${m.l}" y="${H - 8}">↑ Width, mm</text>`;
    if (view.ghosts) darts.forEach((d) => { const v = (d.variants || []).filter((x) => x.length); if (v.length > 1) g += `<polyline class="gh" points="${v.map((x) => `${X(x.length)},${Y(x.diameter)}`).join(' ')}"/>${v.filter((x) => x.weight !== d.weight).map((x) => `<circle class="gh" cx="${X(x.length)}" cy="${Y(x.diameter)}" r="4"/>`).join('')}`; });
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
      return `<g role="button" tabindex="0" data-id="${esc(d.id)}" aria-label="${esc(d.name)}: ${num(d.length)} by ${num(d.diameter)} mm"><circle cx="${x}" cy="${y}" r="22" fill="transparent"/>${d.forSale ? `<rect ${paint} x="${x - r * 0.9}" y="${y - r * 0.9}" width="${r * 1.8}" height="${r * 1.8}" rx="2"${SHOPS[d.shelf].marker === 'diamonds' ? ` transform="rotate(45 ${x} ${y})"` : ''}/>` : `<circle ${paint} cx="${x}" cy="${y}" r="${r}"/>`}${named ? `<text x="${best[0] + 2}" y="${best[1] + 12}">${esc(n)}</text>` : ''}</g>`;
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
    if (!d) { p.innerHTML = '<p class="soft" style="margin-top:12px">Tap a marker to see the barrel.</p>'; return; }
    const s = Math.min(12, (el.clientWidth - 90) / 54), on = view.picks.includes(d.id);
    // Some darts share a size, so their markers hide each other. Offer the ones underneath.
    const under = darts.filter((x) => x.id !== d.id && Math.abs(x.length - d.length) < 0.6 && Math.abs(x.diameter - d.diameter) < 0.06);
    p.innerHTML = `<div class="peek" style="${field(d)}"><b>${esc(shortName(d))}</b>${barrel(d, s)}<p style="font-weight:600">${num(d.length)} × ${num(d.diameter)} mm, ${num(d.weight)}g, ${esc((d.shape || '').toLowerCase())}${d.forSale ? `, ${cost(d)} at ${SHOPS[d.shelf].label}` : ''}</p><div class="bar"><a class="btn" href="#dart-${esc(d.id)}">Open</a><button class="btn" id="pk">${on ? '✓ In comparison' : '+ Compare'}</button></div></div>${under.length ? `<div class="tools"><span class="soft">In the same spot:</span>${under.map((x) => `<button class="chip" data-under="${esc(x.id)}">${esc(shortName(x))}</button>`).join('')}</div>` : ''}`;
    $$('[data-under]', p).forEach((b) => { b.onclick = () => { chosen = b.dataset.under; draw(); peek(); }; });
    $('#pk', p).onclick = () => { pick(d.id); peek(); };
  }
  bindMine(el);
  $('#gh', el).onclick = () => { view.ghosts = !view.ghosts; remember(); $('#gh', el).setAttribute('aria-pressed', view.ghosts); draw(); };
  $('#cf', el)?.addEventListener('click', () => { used.forEach(([, f]) => Object.assign(f, emptyFilters(), { sort: f.sort })); remember(); redraw(); });
  $$('[data-shelf]', el).forEach((b) => { b.onclick = () => { view.mapShelf = b.dataset.shelf; remember(); redraw(); $(`[data-shelf=${view.mapShelf}]`, el)?.focus(); }; });
  draw(); peek();
  return { resize: () => { draw(); peek(); }, picks: peek };
}
