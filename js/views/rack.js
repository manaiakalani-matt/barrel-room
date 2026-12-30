// The rack: every barrel zeroed on one ruler, all at the same scale. Draws two shelves with the same code:
// 'mine' (the collection, #rack) and 'depot' (darts for sale at The Dart Depot, #depot).
import * as store from '../store.js';
import { view, remember } from '../session.js';
import { FACETS, RANGES, SORTS, apply, facetCounts, activeCount, bounds, emptyFilters } from '../filters.js';
import { barrel } from '../barrel.js';
import { hasSize, mostSimilar } from '../geometry.js';
import { lifeSize, isCalibrated, knownScreen } from '../scale.js';
import { esc, field, num, price, safeUrl, shortName, $, $$, debounce, redraw } from '../util.js';
import { openDialog, pick, ruler } from '../ui.js';
import { openEditor } from './edit.js';
import { openCalibrate } from './calibrate.js';

const QUICK = [
  ['My favourites', { fav: true }],
  ['Front-weighted', { facets: { balance: ['Front'] } }],
  ['Centre-weighted', { facets: { balance: ['Centre'] } }],
  ['Slim, under 7 mm', { ranges: { diameter: [0, 6.95] } }],
  ['Short, under 46 mm', { ranges: { length: [0, 46] } }],
  ['Swiss Point', { facets: { points: ['Swiss Point'] } }],
];
const QUICK_DEPOT = [
  ['My shortlist', { fav: true }],
  ['Under $120', { ranges: { price: [0, 119] } }],
  ['23g in stock', { facets: { weight: ['23g'] } }],
  ['Front-weighted', { facets: { balance: ['Front'] } }],
  ['Slim, 6.5 mm or less', { ranges: { diameter: [0, 6.5] } }],
  ['Short, 50 mm or less', { ranges: { length: [0, 50] } }],
  ['Swiss Point', { facets: { points: ['Swiss Point'] } }],
];
const same = (a, b) => JSON.stringify({ ...emptyFilters(), ...a, sort: 0, q: '' }) === JSON.stringify({ ...emptyFilters(), ...b, sort: 0, q: '' });

const amount = (k, v) => (k === 'price' ? price(v) : num(v));
const day = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-NZ', { day: 'numeric', month: 'long', year: 'numeric' });
const load = (shelf) => {
  if (shelf !== 'depot') return store.all();
  const own = store.all();
  return store.shop().map((d) => ({ ...d, match: mostSimilar(d, own, 1)[0] }));
};

export function render(el, shelf = 'mine') {
  const depot = shelf === 'depot';
  const f = depot ? view.depot : view.filters;
  const quick = depot ? QUICK_DEPOT : QUICK;
  const darts = load(shelf);
  const narrow = innerWidth <= 820;
  const life = view.scale === 'life' || (view.scale === 'auto' && narrow);
  const sized = darts.filter(hasSize);
  const lens = sized.map((d) => d.length);

  el.innerHTML = `
  <div class="rackhead" style="padding-inline:var(--pad)">
    <div>${depot ? `<h1>Dart Depot: ${darts.length} to try</h1>
    <p class="soft">Popular darts on sale at The Dart Depot, drawn to the same scale as yours. Prices and stock checked ${esc(day(store.shopInfo.checked))}. The % match is size and outline, not grip.</p>` : `<h1>${darts.length} sets, one ruler</h1>
    <p class="soft">Every barrel is drawn to the same scale, from ${num(Math.min(...lens))} to ${num(Math.max(...lens))} mm long. Tap one for the full story, or + to compare.</p>`}</div>
    <div class="bar">
      <input class="find" id="q" type="search" placeholder="Search name, player, grip…" aria-label="Search" value="${esc(f.q)}">
      <button class="btn quiet" id="openFilters">Filters${activeCount(f) ? `<b class="n">${activeCount(f)}</b>` : ''}</button>
      <select id="sort" aria-label="Sort by">${Object.entries(SORTS).filter(([, s]) => !s.on || s.on === shelf).map(([k, s]) => `<option value="${k}" ${k === f.sort ? 'selected' : ''}>${(depot && s.depotLabel) || s.label}</option>`).join('')}</select>
      <div class="seg" role="group" aria-label="Scale"><button data-scale="life" aria-pressed="${life}">Life size</button><button data-scale="fit" aria-pressed="${!life}">Enlarged</button></div>
    </div>
    <div class="quick">${quick.map(([n, q], i) => `<button class="chip" data-quick="${i}" aria-pressed="${same(q, f)}">${n}</button>`).join('')}
      ${depot ? '' : '<button class="chip" id="add">+ Add a dart</button>'}${life ? '<button class="chip" id="cal">Check life size</button>' : ''}</div>
  </div>
  <div class="ruler" id="ruler"></div>
  <div id="rows"></div>
  <p class="soft small" id="count" style="padding:18px var(--pad) 30px"></p>`;

  const rows = $('#rows', el);

  function draw() {
    const W = el.clientWidth;
    const pad = parseFloat(getComputedStyle($('.rackhead', el)).paddingLeft);
    const names = narrow ? 0 : Math.min(330, W * 0.26);
    const side = depot ? 410 : 330;
    const x0 = narrow ? pad : names;
    const room = narrow ? W - pad * 2 : W - names - side - pad;
    const s = life ? lifeSize() : Math.min(16, room / 55);
    rows.style.cssText = `--s:${s}px;--x0:${x0}px;--names:${names}px`;
    $('#ruler', el).innerHTML = ruler(s, x0, 55);
    const list = apply(darts, f);
    rows.innerHTML = list.map((d) => `
      <article class="row" style="${field(d)}">
        <a href="#dart-${esc(d.id)}" aria-label="${esc(d.brand)} ${esc(d.name)}, ${num(d.weight)} grams">
          <div class="nm"><b>${esc(shortName(d))}</b><span>${esc(d.brand)}${d.shape ? `, ${esc(d.shape.toLowerCase())}` : ''}${d.mine.fav ? ' ♥' : ''}</span>${d.match ? `<span class="match">${d.match.score}% like your ${esc(shortName(d.match.dart))}</span>` : ''}</div>
          <div class="zone">${barrel(d, s, { lazy: true })}</div>
        </a>
        <div class="sp"><div class="long"><b>${num(d.length)}</b><span>mm long</span></div><div class="wide"><b>${num(d.diameter)}</b><span>mm wide</span></div><div class="wt"><b>${num(d.weight)}</b><span>g</span></div>${depot ? `<div class="pr"><b>${price(d.price)}</b><span>NZD</span></div>` : ''}
        ${narrow ? '' : pickBtn(d)}</div>${narrow ? pickBtn(d) : ''}
      </article>`).join('') || `<div class="empty"><p>No darts match those filters.</p><button class="btn" id="clear">Clear filters</button></div>`;
    $('#clear', rows)?.addEventListener('click', () => { Object.assign(f, emptyFilters()); remember(); redraw(); });
    const off = list.length < darts.length ? `Showing ${list.length} of ${darts.length}.` : '';
    if (depot) $('#count', el).innerHTML = `${off} Sizes, prices and stock are from <a href="${esc(safeUrl(store.shopInfo.url) || '#depot')}" target="_blank" rel="noopener">The Dart Depot</a>, in New Zealand dollars. Check the shop before you buy. This page isn’t run by the shop.`;
    else $('#count', el).textContent = `${off} Sizes are the makers’ published figures, or retailers’ where the maker doesn’t list them.`.trim();
  }
  const pickBtn = (d) => { const on = view.picks.includes(d.id); return `<button class="pick" data-pick="${esc(d.id)}" aria-pressed="${on}" aria-label="${on ? 'Remove from' : 'Add to'} comparison: ${esc(d.name)}">${on ? '✓' : '+'}</button>`; };

  draw();
  rows.onclick = (e) => {
    const b = e.target.closest('[data-pick]');
    if (!b) return;
    pick(b.dataset.pick);
    const on = view.picks.includes(b.dataset.pick);
    b.setAttribute('aria-pressed', on);
    b.textContent = on ? '✓' : '+';
  };
  $('#q', el).oninput = debounce((e) => { f.q = e.target.value; remember(); draw(); }, 120);
  $('#sort', el).onchange = (e) => { f.sort = e.target.value; remember(); draw(); };
  $('#openFilters', el).onclick = () => openFilters(shelf, () => redraw());
  $$('[data-scale]', el).forEach((b) => { b.onclick = () => {
      view.scale = b.dataset.scale; remember(); redraw();
      // Browsers don't say how big a computer screen is, so life size there has to be set by hand once.
      if (view.scale === 'life' && !isCalibrated() && !knownScreen()) openCalibrate(() => redraw());
    };
  });
  $$('[data-quick]', el).forEach((b) => {
    b.onclick = () => {
      const q = quick[b.dataset.quick][1];
      const off = same(q, f);
      Object.assign(f, emptyFilters(), { sort: f.sort, q: f.q }, off ? {} : structuredClone(q));
      remember();
      const x = $('.quick', el).scrollLeft;
      redraw();
      $('.quick', el).scrollLeft = x;
    };
  });
  $('#add', el)?.addEventListener('click', () => openEditor(null));
  $('#cal', el)?.addEventListener('click', () => openCalibrate(() => redraw()));
  return { resize: () => { if ((innerWidth <= 820) !== narrow) redraw(); else draw(); }, picks: draw };
}

function openFilters(shelf, done) {
  const depot = shelf === 'depot';
  const f = depot ? view.depot : view.filters;
  const darts = load(shelf);
  const dlg = openDialog('Filters', '<div id="fbody" class="db" style="padding:0"></div>',
    '<button class="btn quiet" id="fclear">Clear all</button><button class="btn solid" id="fshow" data-close></button>');
  const count = () => { $('#fshow', dlg).textContent = `Show ${apply(darts, f).length} darts`; };

  function draw() {
    $('#fbody', dlg).innerHTML = `
      ${Object.entries(RANGES).filter(([k]) => darts.some((d) => d[k])).map(([k, r]) => dual(k, r)).join('')}
      ${Object.entries(FACETS).map(([k, x]) => `<div class="facet"><h3>${x.label}</h3><div class="chips">${facetCounts(darts, f, k).map((o) =>
        `<button class="chip" data-f="${k}" data-v="${esc(o.value)}" aria-pressed="${o.on}" ${!o.count && !o.on ? 'disabled' : ''}>${esc(o.value)} <i>${o.count}</i></button>`).join('')}</div></div>`).join('')}
      <div class="facet"><h3>Mine</h3><button class="chip" id="ffav" aria-pressed="${f.fav}">${depot ? 'My shortlist only' : 'Favourites only'}</button></div>`;
    $$('[data-f]', dlg).forEach((b) => {
      b.onclick = () => {
        const { f: k, v } = b.dataset;
        const cur = f.facets[k] || [];
        const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
        if (next.length) f.facets[k] = next; else delete f.facets[k];
        update();
        $$('[data-f]', dlg).find((x) => x.dataset.f === k && x.dataset.v === v)?.focus();
      };
    });
    $('#ffav', dlg).onclick = () => { f.fav = !f.fav; update(); };
    $$('.dual', dlg).forEach(bindDual);
  }
  function dual(k, r) {
    const [lo, hi] = bounds(darts, k);
    const v = f.ranges[k] || [lo, hi];
    const pc = (x) => ((x - lo) / (hi - lo)) * 100;
    return `<div class="facet"><h3>${r.label} <span class="soft num" data-out="${k}">${amount(k, Math.max(lo, v[0]))} to ${amount(k, Math.min(hi, v[1]))} ${r.unit}</span></h3>
      <div class="dual" data-k="${k}">${darts.filter((d) => d[k]).map((d) => `<i data-at="${d[k]}" style="left:${pc(d[k])}%"></i>`).join('')}
      <div class="track"></div><div class="fill"></div>
      ${[0, 1].map((i) => `<input type="range" aria-label="${r.label}, ${i ? 'maximum' : 'minimum'}" min="${lo}" max="${hi}" step="${r.step}" value="${i ? Math.min(hi, v[1]) : Math.max(lo, v[0])}">`).join('')}</div></div>`;
  }
  function bindDual(box) {
    const { k } = box.dataset;
    const [a, b] = $$('input', box);
    const lo = +a.min, hi = +a.max;
    const paint = () => {
      const x = +a.value, y = +b.value;
      const pc = (v) => ((v - lo) / (hi - lo)) * 100;
      $('.fill', box).style.cssText = `left:${pc(x)}%;right:${100 - pc(y)}%`;
      $$('i', box).forEach((i) => i.classList.toggle('on', +i.dataset.at >= x - 1e-9 && +i.dataset.at <= y + 1e-9));
      $(`[data-out="${k}"]`, dlg).textContent = `${amount(k, x)} to ${amount(k, y)} ${RANGES[k].unit}`;
      a.style.zIndex = x > (lo + hi) / 2 ? 2 : 1;
    };
    const move = (e) => {
      if (+a.value > +b.value) { if (e.target === a) a.value = b.value; else b.value = a.value; }
      const full = +a.value <= lo && +b.value >= hi;
      if (full) delete f.ranges[k]; else f.ranges[k] = [+a.value, +b.value];
      paint(); remember(); count();
    };
    a.oninput = move; b.oninput = move;
    a.onchange = draw; b.onchange = draw;
    paint();
  }
  const update = () => { remember(); draw(); count(); };
  $('#fclear', dlg).onclick = () => { Object.assign(f, emptyFilters(), { sort: f.sort }); update(); };
  dlg.onclose = done;
  draw(); count();
}
