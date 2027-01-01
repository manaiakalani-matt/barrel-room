// "Most similar darts": the section on a dart's page, and on Compare when only one dart is picked.
import * as store from './store.js';
import { view, remember } from './session.js';
import { SHOPS, RACKS, distinct } from './shops.js';
import { barrel, outlinePath } from './barrel.js';
import { mostSimilar, describeDifference } from './geometry.js';
import { esc, field, list, num, shortName, $, $$ } from './util.js';
import { pick, oursSwitch, bindOurs } from './ui.js';

let rack = 'all'; // which rack to suggest from. Kept while moving from dart to dart.
const cap = (s) => s && s[0].toUpperCase() + s.slice(1);
// Grip labels that don't read well after "with".
const GRIPS = { Milled: 'milling', Shark: 'shark cuts', Pyramid: 'pyramids', Pixel: 'pixels' };

/** The darts to suggest from. Ours only join in for our own darts, or when someone asks for them. */
function pool(key, d) {
  if (key === 'ours') return store.all();
  if (key !== 'all') return store.shop(key);
  return distinct([...(view.withOurs || !d.forSale ? store.all() : []), ...store.shop()]);
}

/** What the two have in common that the score leaves out, such as "Both torpedo, front-weighted, with rings". */
function inCommon(a, b) {
  const both = [];
  if (a.shape && a.shape === b.shape) both.push(a.shape.toLowerCase());
  if (a.balance && a.balance === b.balance) both.push(`${a.balance.toLowerCase()}-weighted`);
  const grip = (a.gripFeatures || []).filter((g) => (b.gripFeatures || []).includes(g)).map((g) => GRIPS[g] || g.toLowerCase());
  if (!both.length && !grip.length) return '';
  return `Both ${both.join(', ')}${grip.length ? `${both.length ? ', ' : ''}with ${list(grip)}` : ''}.`;
}

function where(d) {
  const racks = d.forSale ? [d, ...store.alsoAt(d)].map((x) => SHOPS[x.shelf].label) : [];
  const others = racks.filter((r) => !d.brand.startsWith(r)); // no need to say that a Target dart is on Target
  const also = others.length ? `, ${others.length < racks.length ? 'also ' : ''}on ${list(others)}` : '';
  return `${esc(d.brand)}, ${num(d.weight)}g${d.forSale ? also : ', one of ours'}`;
}

/** Fills `el` with the darts closest to `d`. `picked` runs after one is added to or taken out of the comparison. */
export function similar(el, d, { picked } = {}) {
  let more = 0;
  function draw() {
    const racks = RACKS.filter(([k]) => pool(k, d).some((x) => x.id !== d.id));
    const from = racks.some(([k]) => k === rack) ? rack : 'all';
    const W = Math.max(280, el.clientWidth), gap = 12, cols = Math.max(1, Math.floor((W + gap) / (300 + gap)));
    const show = Math.max(3, cols * 2) + more;
    const found = mostSimilar(d, pool(from, d), show + 1, { anyWeight: true });
    const s = Math.min(7, ((W - gap * (cols - 1)) / cols - 32) / 57); // room for the longest barrel
    el.innerHTML = `<h2>Most similar darts</h2>
      <p class="soft">The dashed line is the ${esc(shortName(d))}’s outline, to the same scale.</p>
      <div class="tools"><div class="seg" role="group" aria-label="Suggest from">${racks.map(([k, l]) => `<button data-from="${k}" aria-pressed="${k === from}">${l}</button>`).join('')}</div>${d.forSale && from === 'all' ? oursSwitch() : ''}</div>
      <div class="twins" style="grid-template-columns:repeat(${cols},1fr)">${found.slice(0, show).map((x) => card(d, x, s)).join('')}</div>
      ${found.length > show ? '<button class="btn" id="moreLike" style="margin-top:12px">Show more</button>' : ''}
      <p class="soft small" style="margin-top:10px">The % is length, width, weight and outline, using whichever weight is closest. It doesn’t count grip.</p>`;
    $$('[data-from]', el).forEach((b) => { b.onclick = () => { rack = b.dataset.from; more = 0; draw(); $(`[data-from=${rack}]`, el).focus({ preventScroll: true }); }; });
    $('#moreLike', el)?.addEventListener('click', () => { more += Math.max(3, cols * 2); draw(); $$('.twin a', el)[show]?.focus({ preventScroll: true }); });
    // Open or compare it in the weight that matched.
    const use = (id) => { const x = found.find((f) => f.dart.id === id).dart; if (x.forSale) { view.weights[id] = x.weight; remember(); } };
    $$('.twin a', el).forEach((a) => { a.onclick = () => use(a.dataset.id); });
    $$('.twin [data-pick]', el).forEach((b) => {
      b.onclick = () => {
        const { pick: id } = b.dataset;
        if (!view.picks.includes(id)) use(id);
        pick(id);
        mark(b);
        picked?.();
      };
      mark(b);
    });
    bindOurs(el);
  }
  const mark = (b) => {
    const on = view.picks.includes(b.dataset.pick);
    b.setAttribute('aria-pressed', on);
    b.setAttribute('aria-label', `${on ? 'Remove from' : 'Add to'} comparison: ${b.dataset.name}`);
    b.textContent = on ? '✓' : '+';
  };
  draw();
  return { resize: draw, picks: () => $$('.twin [data-pick]', el).forEach(mark) };
}

function card(d, { dart, score }, s) {
  const h = Math.max(d.diameter, dart.diameter) * s + 4, line = outlinePath(d, s, { x: 2, cy: h / 2, smoothGrooves: true });
  const common = inCommon(d, dart);
  return `<article class="twin" style="${field(dart)}">
    <a href="#dart-${esc(dart.id)}" data-id="${esc(dart.id)}"><b>${esc(shortName(dart))}</b><b class="pc">${score}%</b>
      <div class="fit" style="height:${h.toFixed(1)}px">${barrel(dart, s)}<svg class="ghost" width="${(d.length * s + 4).toFixed(1)}" height="${h.toFixed(1)}" aria-hidden="true"><path d="${line}" stroke="#000" stroke-opacity=".55" stroke-width="2.6"/><path d="${line}" stroke="#fff" stroke-width="1.4" stroke-dasharray="5 4"/></svg></div>
      <p><strong>${where(dart)}</strong></p><p>${esc(cap(describeDifference(d, dart)))}.</p>${common ? `<p>${esc(common)}</p>` : ''}</a>
    <button class="pick" data-pick="${esc(dart.id)}" data-name="${esc(dart.name)}"></button></article>`;
}
