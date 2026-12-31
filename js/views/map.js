// Every dart plotted by length and width, so clusters and gaps in the collection stand out.
import * as store from '../store.js';
import { view, remember, filtersFor } from '../session.js';
import { SHOPS, distinct } from '../shops.js';
import { apply, activeCount, emptyFilters } from '../filters.js';
import { barrel } from '../barrel.js';
import { plot } from '../plot.js';
import { hasSize, mostSimilar } from '../geometry.js';
import { esc, field, num, shortName, $, $$, redraw } from '../util.js';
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
  const shown = distinct(used.flatMap(([list, f]) => apply(list, f)));
  const darts = shown.filter(hasSize);
  const missing = shown.filter((d) => !hasSize(d));
  const pair = darts.map((d) => ({ d, m: mostSimilar(d, darts, 1)[0] })).filter((x) => x.m).sort((a, b) => b.m.score - a.m.score);
  const twin = pair[0], loner = pair.at(-1);
  if (!darts.some((d) => d.id === chosen)) chosen = null;

  el.innerHTML = `<div class="wrap" style="padding-block:20px 40px">
    <h1 style="font-size:clamp(34px,5vw,50px)">Long and slim, short and fat</h1>
    <p class="soft" style="margin-top:6px;max-width:64ch">${twin && darts.length > 2 ? `${shelf === 'mine' ? 'My closest twins are' : 'The closest twins are'} ${esc(shortName(twin.d))} and ${esc(shortName(twin.m.dart))}, ${twin.m.score}% alike. ${esc(shortName(loner.d))} has the fewest lookalikes.` : 'Darts close together on this map have similar proportions.'}${missing.length ? ` ${missing.map((d) => esc(shortName(d))).join(', ')} will appear once ${missing.length > 1 ? 'their sizes are' : 'its size is'} added.` : ''}</p>
    <div class="tools"><div class="seg" role="group" aria-label="Which darts">${[...Object.entries(SHOPS).map(([k, s]) => [k, s.short || s.label]), ['all', 'All'], ['mine', 'Mine']].map(([k, l]) => `<button data-shelf="${k}" aria-pressed="${k === shelf}">${l}</button>`).join('')}</div>${shelf === 'mine' ? '' : mineSwitch()}<button class="chip" id="gh" aria-pressed="${view.ghosts}">Show other weights</button>${filtered ? `<button class="chip" id="cf">Showing ${darts.length} filtered. Show all</button>` : ''}${seen.length > 1 ? `<span class="soft small">${cap(new Intl.ListFormat('en').format(seen.map((k) => (k === 'mine' ? 'circles are mine' : `${SHOPS[k].marker} are ${SHOPS[k].whose || `${SHOPS[k].label}’s`}`))))}.</span>` : ''}</div>
    <div class="plot" id="plot"></div><div id="peek"></div></div>`;

  function draw() {
    const box = $('#plot', el), W = box.clientWidth;
    if (!darts.length) { box.innerHTML = '<p class="empty">Nothing to plot with these filters.</p>'; return; }
    box.innerHTML = plot(darts, { W, H: Math.max(420, Math.min(620, W * 0.62)), ghosts: view.ghosts, chosen });
    $$('[data-id]', box).forEach((n) => {
      const go = () => { chosen = n.dataset.id; draw(); peek(); $(`[data-id="${CSS.escape(chosen)}"]`, box)?.focus({ preventScroll: true }); };
      n.onclick = go;
      n.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
    });
  }
  function peek() {
    const p = $('#peek', el), d = chosen && store.get(chosen);
    if (!d) { p.innerHTML = '<p class="soft" style="margin-top:12px">Tap a marker to see the barrel.</p>'; return; }
    const s = Math.max(2, Math.min(12, (el.clientWidth - 90) / 54)), on = view.picks.includes(d.id);
    // Some darts share a size, so their markers hide each other. Offer the ones underneath.
    const under = darts.filter((x) => x.id !== d.id && Math.abs(x.length - d.length) < 0.6 && Math.abs(x.diameter - d.diameter) < 0.06);
    p.innerHTML = `<div class="peek" style="${field(d)}"><b>${esc(shortName(d))}</b>${barrel(d, s)}<p style="font-weight:600">${num(d.length)} × ${num(d.diameter)} mm, ${num(d.weight)}g, ${esc((d.shape || '').toLowerCase())}${d.forSale ? `, ${SHOPS[d.shelf].label}` : ''}</p><div class="bar"><a class="btn" href="#dart-${esc(d.id)}">Open</a><button class="btn" id="pk">${on ? '✓ In comparison' : '+ Compare'}</button></div></div>${under.length ? `<div class="tools"><span class="soft">In the same spot:</span>${under.map((x) => `<button class="chip" data-under="${esc(x.id)}">${esc(shortName(x))}</button>`).join('')}</div>` : ''}`;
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
