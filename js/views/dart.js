// One dart: caliper, width profile, full specs, other weights, similar darts, photos, my notes, sources.
import * as store from '../store.js';
import { view, remember } from '../session.js';
import { barrel, outlinePath } from '../barrel.js';
import { diameterAt, widestAt, balancePoint, slimness, mostSimilar, describeDifference, hasSize, envelope } from '../geometry.js';
import { esc, field, num, mm, price, cost, safeUrl, shortName, $, $$, debounce, redraw } from '../util.js';
import { pick, toast, mineSwitch, bindMine } from '../ui.js';
import { openEditor } from './edit.js';
import { SHOPS } from '../shops.js';

const SPAN = 54; // every dart page shows this many mm, so barrels stay comparable between pages
let zoomed = false;

export function render(el, id) {
  const d = store.get(id);
  if (!d) { el.innerHTML = '<div class="empty"><p>That dart isn’t in the collection.</p><a class="btn" href="#rack">Back to the rack</a></div>'; return {}; }
  const sized = hasSize(d);
  const sale = d.forSale;
  const all = sale ? store.shop(d.shelf) : store.all();
  const buy = sale && safeUrl(`${store.shopInfo[d.seller].url}${store.shopInfo[d.seller].path}${d.shop.handle}`);
  const i = all.findIndex((x) => x.id === id);
  const prev = all[(i + all.length - 1) % all.length], next = all[(i + 1) % all.length];

  el.innerHTML = `
  <section class="hero" style="${field(d)}"><div class="wrap">
    <div class="crumb"><a href="${sale ? `#${d.shelf}">← ${SHOPS[d.shelf].label}` : '#rack">← Rack'}</a><span><a href="#dart-${esc(prev.id)}" aria-label="Previous: ${esc(prev.name)}" style="display:inline-flex">‹</a><a href="#dart-${esc(next.id)}" aria-label="Next: ${esc(next.name)}" style="display:inline-flex">›</a></span></div>
    <p style="font-weight:650">${esc(d.brand)}${d.range && !shortName(d).includes(d.range) ? `, ${esc(d.range)}` : ''}</p>
    <h1>${esc(shortName(d))}</h1>
    ${d.summary ? `<p class="lede">${esc(d.summary)}</p>` : ''}
    <div id="stage"></div>
    ${sale ? `<div class="wts" role="group" aria-label="Weight">${d.variants.map((v) => `<button class="chip" data-w="${num(v.weight)}" aria-pressed="${v.weight === d.weight}" ${v.length ? '' : 'disabled'}>${num(v.weight)}g${v.length ? (v.stock ? '' : ' <i>sold out</i>') : ' <i>size not listed</i>'}</button>`).join('')}</div>` : ''}
    <div class="bar" style="margin-top:14px">${buy ? `<a class="btn solid" href="${esc(buy)}" target="_blank" rel="noopener">See it at ${SHOPS[d.seller].label}, ${price(d.price, d.currency)}</a>` : ''}<button class="btn ${sale ? '' : 'solid'}" id="cmp"></button><button class="btn" id="fav"></button>${sized ? '<button class="btn" id="zoom"></button>' : ''}${sale ? '' : `<button class="btn" id="edit">${sized ? 'Edit specs' : 'Add specs'}</button>`}</div>
  </div></section>
  <div class="facts">
    <div><b>${num(d.weight)}<small> g</small></b><span>weight</span></div>
    <div><b>${num(d.length)}<small> mm</small></b><span>barrel length</span></div>
    <div><b>${num(d.diameter)}<small> mm</small></b><span>widest point</span></div>
    ${sale ? `<div><b>${price(d.price, d.currency)}</b><span>${[d.nzd ? `about NZ$${d.nzd}` : 'NZD', d.soldOut ? 'sold out' : d.was ? `was ${price(d.was, d.currency)}` : 'for the set'].join(', ')}</span></div>` : `<div><b>${num(d.tungsten)}<small> %</small></b><span>tungsten</span></div>`}
  </div>
  <div class="wrap">
    <div class="cols">
      <section><h2>Specs</h2><dl class="spec">${specs(d).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></section>
      <div style="display:grid;gap:40px;align-content:start">
        ${d.gripZones?.length ? `<section><h2>The grip, front to back</h2><ul class="zones">${d.gripZones.map((z) => `<li><b>${esc(z.at)}</b>${esc(z.what)}</li>`).join('')}</ul></section>` : ''}
        ${sale ? '<section id="fam"></section>' : ''}
        ${sized ? '<section id="like"></section>' : ''}
        ${!sale && d.variants?.length > 1 && sized ? '<section id="fam"></section>' : ''}
      </div>
    </div>
    <section class="block" id="gal" style="padding-bottom:36px"></section>
    <div class="cols" style="border-top:1px solid var(--line)">
      <section><h2>My notes</h2><div class="mine" id="mine"></div></section>
      <section><h2>Where this came from</h2>
        ${d.notes?.length ? `<div class="flag">${d.notes.map((n) => `<p>${esc(n)}</p>`).join('')}</div>` : ''}
        <ul class="src" style="margin-top:12px">${(d.sources || []).map((s) => `<li>${safeUrl(s.url) ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>` : esc(s.name)}<br><span class="soft small">${esc(s.covers || '')}</span></li>`).join('') || '<li class="soft">No published source.</li>'}</ul>
        <p class="soft small" style="margin-top:12px">${d.traced ? 'The outline is traced from the maker’s product photo, then stretched to the published size. Widths between the ends are close estimates, not caliper readings.' : 'There is no photo to trace, so this outline is a generic shape at the size given.'}</p>
      </section>
    </div>
  </div>`;

  // ---- hero stage
  let at = sized ? ridgeNear(d, widestAt(d)) : 0;
  function stage() {
    const box = $('#stage', el);
    const W = box.clientWidth;
    const s = W / SPAN;
    if (!sized) { box.innerHTML = `<div class="stage" style="cursor:default;padding-block:20px">${barrel(d, s)}</div>`; return; }
    if (zoomed) { box.innerHTML = `<div class="scroller">${barrel(d, Math.max(s * 2.6, 22))}</div><p class="small" style="font-weight:600">Swipe along the barrel to see the grip up close.</p>`; return; }
    const h = Math.max(8.6 * s, 60), chart = 86, w = d.length * s;
    box.innerHTML = `
      <div class="stage" id="grab"><div class="hold" style="height:${h}px">${barrel(d, s)}</div>
        <svg style="display:block;overflow:visible" width="${w}" height="${chart}" aria-hidden="true">${chartSvg(d, w, chart)}</svg>
        <svg class="over" width="100%" height="100%" aria-hidden="true"><g id="jaws" fill="currentColor"></g></svg></div>
      <input class="cal" id="cal" type="range" min="0" max="${d.length}" step="0.1" value="${at}" aria-label="Caliper position, millimetres from the nose" style="width:${w + 30}px;margin-left:-15px">
      <p class="read"><b id="dia"></b><span id="where"></span></p>`;
    const cal = $('#cal', box);
    const paint = () => {
      at = +cal.value;
      const x = at * s, half = (diameterAt(d, at) * s) / 2, c = h / 2;
      $('#jaws', box).innerHTML = `<path d="M${x - 7},${c - half - 22}h14v14l-7,8l-7,-8z M${x - 7},${c + half + 22}h14v-14l-7,-8l-7,8z"/><path d="M${x - 0.75},${c + half + 22}h1.5V${h + chart}h-1.5z" opacity=".55"/>`;
      $('#dia', box).textContent = `${diameterAt(d, at).toFixed(2)} mm`;
      $('#where', box).textContent = `wide, ${at.toFixed(1)} mm from the nose`;
      cal.setAttribute('aria-valuetext', `${diameterAt(d, at).toFixed(2)} millimetres wide at ${at.toFixed(1)} millimetres from the nose`);
    };
    cal.oninput = paint;
    const grab = $('#grab', box);
    const drag = (e) => { cal.value = (e.clientX - grab.getBoundingClientRect().left) / s; paint(); };
    grab.onpointerdown = (e) => { grab.setPointerCapture(e.pointerId); drag(e); };
    grab.onpointermove = (e) => { if (grab.hasPointerCapture(e.pointerId)) drag(e); };
    paint();
  }

  function buttons() {
    const on = view.picks.includes(id);
    $('#cmp', el).textContent = on ? '✓ In comparison' : '+ Compare';
    $('#fav', el).textContent = `${store.get(id).mine.fav ? '♥' : '♡'} ${sale ? 'Shortlist' : 'Favourite'}`;
    if (sized) $('#zoom', el).textContent = zoomed ? 'Back to caliper' : 'Zoom in';
  }
  $('#cmp', el).onclick = () => { pick(id); buttons(); };
  $('#fav', el).onclick = () => { store.save(id, { fav: !store.get(id).mine.fav }, { quiet: true }); buttons(); };
  $('#zoom', el)?.addEventListener('click', () => { zoomed = !zoomed; stage(); buttons(); });
  $$('[data-w]', el).forEach((b) => { b.onclick = () => { view.weights[id] = +b.dataset.w; remember(); const y = scrollY; redraw(); scrollTo(0, y); $(`[data-w="${b.dataset.w}"]`, el)?.focus({ preventScroll: true }); }; });
  $('#edit', el)?.addEventListener('click', () => openEditor(id));

  // A shop dart is only set beside the owner's when they ask for it.
  if (sized) $('#like', el).innerHTML = (sale ? `<p style="margin-bottom:18px">${mineSwitch()}</p>` : '') + (!sale || view.withMine ? likeHtml(d, 'Closest in my collection', store.all(), 3) : '') + likeHtml(d, sale ? 'Others like it in the shops' : 'Closest in the shops', store.shop(), 3) + (d.profile ? '<p class="soft small" style="margin-top:8px">Based on length, width, weight and outline. Grip isn’t counted.</p>' : '');
  bindMine(el);
  const family = () => { const f = $('#fam', el); if (!f) return;
    f.innerHTML = famHtml(d, f.clientWidth);
  };
  stage(); buttons(); family();
  gallery($('#gal', el), d);
  mineForm($('#mine', el), d);
  return { resize: () => { stage(); family(); }, picks: buttons };
}

function specs(d) {
  const bp = balancePoint(d), w = widestAt(d);
  const p = d.point || {}, st = d.stem || {}, fl = d.flight || {};
  const len = (x) => (x ? `, ${num(x)} mm` : '');
  return [
    ['Tungsten', d.tungsten && `${num(d.tungsten)}%`],
    ['Shape', d.shape && esc(d.shape)],
    ['Balance', d.balance && `${esc(d.balance)}-weighted`],
    ['Balance point', bp && `about ${bp.toFixed(1)} mm from the nose <span class="soft">(estimate, bare barrel)</span>`],
    ['Widest at', w && `${w.toFixed(1)} mm from the nose`],
    ['Nose', d.nose && esc(d.nose)],
    ['Grip', d.gripType && esc(d.gripType)],
    ['Grip level', d.gripLevel ? `${num(d.gripLevel)} out of 5 <span class="soft">(${esc(d.gripLevelSource || 'my rating')}${d.gripLevel > 5 ? ', who really do go past 5' : ''})</span>` : 'Not published'],
    ['Finish', d.finish && esc(d.finish)],
    ['Length ÷ width', hasSize(d) && num(slimness(d), 1)],
    ['Points', p.name && `${esc(p.name)}${len(p.length)}${p.colour ? `, ${esc(p.colour.toLowerCase())}` : ''} ${p.name === p.system ? '' : `<span class="soft">(${esc(p.system)})</span>`}`],
    ['Stems', st.name && st.name !== 'Not listed' && `${esc(st.name)}${len(st.length)}`],
    ['Flights', fl.name && `${esc(fl.name)}${fl.shape && fl.shape !== 'Not listed' ? `, ${esc(fl.shape)}` : ''}`],
    ['Thread', d.thread && esc(d.thread)],
    ['Designed with', d.player && esc(d.player)],
    ['Also called', d.aliases?.length && esc(d.aliases.join(', '))],
    ['Product code', d.sku && esc(d.sku)],
  ].filter(([, v]) => v);
}

// The full-width ridge closest to the middle of the widest section, so the caliper never opens in a groove.
function ridgeNear(d, mm) {
  const n = d.profile.length - 1;
  const top = d.profile.flatMap((r, i) => (r >= 0.99 ? [(i / n) * d.length] : []));
  return top.sort((a, b) => Math.abs(a - mm) - Math.abs(b - mm))[0] ?? mm;
}

// Width along the barrel, exaggerated vertically so subtle tapers show.
function chartSvg(d, w, h) {
  const lo = Math.floor(d.diameter * 0.45), hi = Math.ceil(d.diameter);
  const y = (v) => 8 + (1 - (v - lo) / (hi - lo)) * (h - 14);
  const r = d.profile;
  const pts = r.map((v, i) => `${((i / (r.length - 1)) * w).toFixed(1)},${y(Math.max(lo, v * d.diameter)).toFixed(1)}`);
  return `<path d="M${pts.join('L')}L${w},${h}L0,${h}Z" fill="currentColor" opacity=".16"/><path d="M${pts.join('L')}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`;
}

function likeHtml(d, title, all, n) {
  const list = mostSimilar(d, all, n);
  if (!list.length) return '';
  return `<h2>${title}</h2><div class="like">${list.map(({ dart, score }) => `
    <a href="#dart-${esc(dart.id)}" style="${field(dart)}"><b>${esc(shortName(dart))}</b><b class="pc">${score}%</b><p>${dart.forSale ? `${SHOPS[dart.shelf].label}, ${cost(dart)}. ` : ''}${esc(cap(describeDifference(d, dart)))}</p></a>`).join('')}</div>`;
}
const cap = (s) => s && s[0].toUpperCase() + s.slice(1);

function famHtml(d, W) {
  const s = Math.max(2, (W - 62) / SPAN);
  return `<h2>Every weight it comes in</h2><ul class="fam" style="${field(d)}">${d.variants.map((v) => {
    const me = v.weight === d.weight;
    const note = d.forSale ? `, ${v.stock ? 'in stock' : 'sold out'}` : me ? ', mine' : '';
    if (!v.length) return `<li><b>${num(v.weight)}g</b><p>Size not listed${note}</p></li>`;
    const x = { ...d, ...v, profile: envelope(d.profile, 1) };
    return `<li class="${me ? 'me' : ''}"><b>${num(v.weight)}g</b><div><svg width="${v.length * s}" height="${v.diameter * s + 2}" aria-hidden="true"><path d="${outlinePath(x, s, { cy: (v.diameter * s) / 2 + 1 })}"/></svg><p>${mm(v.length)} × ${mm(v.diameter)}${note}</p></div></li>`;
  }).join('')}</ul>`;
}

function gallery(el, d) {
  const own = d.mine.photos || [];
  const shots = d.photos || [];
  const can = store.canStorePhotos();
  if (!own.length && !shots.length && !can) { el.remove(); return; }
  el.innerHTML = `<div class="bar" style="justify-content:space-between;margin-bottom:12px"><h2>Photos</h2>${can ? '<label class="btn">Add my photo<input id="file" type="file" accept="image/*" hidden></label>' : ''}</div>
    <div class="gal">${own.map((p) => `<figure><img src="/_blob/${encodeURIComponent(p.asset)}" alt="My photo of ${esc(d.name)}" loading="lazy"><figcaption>My photo<button class="btn quiet" data-del="${esc(p.asset)}">Remove</button></figcaption></figure>`).join('')}
    ${shots.map((p) => `<figure><img src="${esc(p.src)}" width="${+p.w}" height="${+p.h}" alt="${esc(d.name)} product photo" loading="lazy"><figcaption>Product photo: ${esc(p.credit)}</figcaption></figure>`).join('')}</div>`;
  $('#file', el)?.addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    toast('Saving your photo…');
    try { await store.addPhoto(d.id, f); gallery(el, store.get(d.id)); toast('Photo saved'); } catch (err) { toast(err?.message || 'That photo couldn’t be saved'); }
  });
  $$('[data-del]', el).forEach((b) => {
    b.onclick = () => { if (b.dataset.sure) { store.removePhoto(d.id, b.dataset.del); gallery(el, store.get(d.id)); } else { b.dataset.sure = 1; b.textContent = 'Tap again to remove'; } };
  });
}

function mineForm(el, d) {
  const m = d.mine, set = m.setup || {};
  const shop = SHOPS[d.seller]?.label;
  const owned = d.shop && `<div><button class="btn" id="own">${m.owned ? `Move back to ${shop}` : `I bought these in ${num(d.weight)}g`}</button><p class="soft small" style="margin-top:8px">${m.owned ? 'Takes them off your rack. Your notes stay.' : 'Moves them onto your own rack.'}</p></div>`;
  if (d.forSale) {
    el.innerHTML = `<label>Notes<textarea id="notes" placeholder="Tried them in the shop? Saw them on sale?">${esc(m.notes || '')}</textarea></label><p class="soft small" id="sync"></p>${owned}`;
  } else el.innerHTML = `
    <div><p style="font-weight:600">How do they feel?</p><div class="stars">${[1, 2, 3, 4, 5].map((n) => `<button data-n="${n}" class="${n <= (m.rating || 0) ? 'on' : ''}" aria-label="${n} out of 5" aria-pressed="${n === m.rating}">★</button>`).join('')}</div></div>
    <label>Status<select id="status">${['', 'Playing with now', 'In the case', 'Backup', 'Retired', 'Lent out'].map((x) => `<option ${x === (m.status || '') ? 'selected' : ''} value="${x}">${x || 'Not set'}</option>`).join('')}</select></label>
    <div class="two">${[['points', 'My points'], ['stems', 'My stems'], ['flights', 'My flights']].map(([k, l]) => `<label>${l}<input type="text" id="set-${k}" value="${esc(set[k] || '')}" autocomplete="off"></label>`).join('')}</div>
    <label>Notes<textarea id="notes" placeholder="Grip, release, what you’d change…">${esc(m.notes || '')}</textarea></label>
    <p class="soft small" id="sync"></p>${owned || ''}`;
  $('#own', el)?.addEventListener('click', () => { store.setOwned(d.id, !m.owned); toast(m.owned ? `Back on the ${shop} shelf` : 'Added to your rack'); });
  const sync = () => {
    $('#sync', el).textContent = { account: 'Saved to this page, on all your devices.', offline: 'Saved on this device. It will sync when the connection is back.', device: 'Saved on this device.' }[store.state.sync];
  };
  const save = (patch) => { store.save(d.id, patch, { quiet: true }); sync(); };
  $$('[data-n]', el).forEach((b) => {
    b.onclick = () => {
      const n = +b.dataset.n === store.get(d.id).mine.rating ? null : +b.dataset.n;
      save({ rating: n });
      $$('[data-n]', el).forEach((x) => { x.classList.toggle('on', +x.dataset.n <= (n || 0)); x.setAttribute('aria-pressed', +x.dataset.n === n); });
    };
  });
  const status = $('#status', el);
  if (status) status.onchange = (e) => save({ status: e.target.value });
  const text = () => save(!status ? { notes: $('#notes', el).value } : { notes: $('#notes', el).value, setup: Object.fromEntries(['points', 'stems', 'flights'].map((k) => [k, $(`#set-${k}`, el).value.trim()])) });
  const later = debounce(text, 500);
  $$('textarea,input[type=text]', el).forEach((x) => { x.oninput = later; x.onchange = text; });
  sync();
}
