// Compare up to five darts: true-scale stack, overlaid outlines, shared caliper, spec table.
import * as store from '../store.js';
import { view, remember, toggleOurs, togglePick, MAX_PICKS } from '../session.js';
import { barrel, outlinePath } from '../barrel.js';
import { diameterAt, widestAt, balancePoint, slimness, similarity, mostSimilar, describeDifference, hasSize } from '../geometry.js';
import { esc, field, inSentence, list, num, shortName, $, $$, redraw } from '../util.js';
import { drawTray, oursSwitch, bindOurs, toast } from '../ui.js';
import { SHOPS, RACKS, distinct } from '../shops.js';
import { similar } from '../similar.js';
import { plot } from '../plot.js';
import { held, makeRoom } from '../grip.js';
import { gripSwitch, bindGrip } from './grip.js';

const LINES = ['#e0301e', '#1f6fe5', '#12936a', '#b45ad9', '#e08a00'];
const ALIGN = { nose: 'Nose', middle: 'Middle', widest: 'Widest', rear: 'Rear' };
let cursor = 20;
let chosen = null; // the dart tapped on the map

export function render(el) {
  const darts = view.picks.map(store.get).filter(Boolean);
  if (darts.length < 2) return darts.some(hasSize) ? one(el, darts[0]) : empty(el);
  const sized = darts.filter(hasSize);
  const withOurs = view.withOurs || darts.some((d) => !d.forSale);

  el.innerHTML = `<div class="wrap page">
    <div class="tools split"><h1>${darts.length} darts, one scale</h1><button class="btn quiet" id="clear">Clear</button></div>
    <div class="tools"><div class="seg" role="group" aria-label="View"><button data-mode="stack" aria-pressed="${view.mode === 'stack'}">Side by side</button><button data-mode="over" aria-pressed="${view.mode === 'over'}">Overlay</button></div>
    <div class="seg" role="group" aria-label="Line up by">${Object.entries(ALIGN).map(([k, l]) => `<button data-align="${k}" aria-pressed="${view.align === k}">${l}</button>`).join('')}</div><button class="chip" id="xw" aria-pressed="${view.exaggerate}">Double the widths</button>${sized.length && view.mode === 'stack' ? gripSwitch() : ''}</div>
    ${sized.length ? '<div class="cmp" id="cmp"></div><input class="cal" id="cal" type="range" min="0" max="55" step="0.1" aria-label="Shared caliper position"><p class="soft small">Drag across the barrels to read every width at the same spot.</p><ul class="key" id="key"></ul>' : ''}
    <div class="tools">${darts.length < MAX_PICKS ? `<select id="addsel" aria-label="Add another dart" style="width:auto;max-width:100%"><option value="">+ Add another dart</option>${[...Object.entries(SHOPS).map(([k, s]) => [s.label, store.shop(k)]), ...(withOurs ? [['Our darts', store.all()]] : [])].map(([l, rack]) => `<optgroup label="${l}">${rack.filter((d) => !view.picks.includes(d.id)).map((d) => `<option value="${esc(d.id)}">${esc(d.brand)} ${esc(shortName(d))} ${num(d.weight)}g</option>`).join('')}</optgroup>`).join('')}${withOurs ? '' : '<option value="ours">List our darts here too</option>'}</select>` : ''}
    ${darts.length > 2 ? `<label style="display:flex;align-items:center;gap:8px">Measure against<select id="base" style="width:auto;margin:0">${darts.map((d) => `<option value="${esc(d.id)}">${esc(shortName(d))}</option>`).join('')}</select></label>` : ''}</div>
    <section class="block"><h2>What changes</h2><ul class="say">${darts.slice(1).map((d) => say(darts[0], d)).join('')}</ul></section>
    ${sized.length > 1 ? `<section class="block"><div class="tools split"><h2>On the map</h2><button class="chip" id="gh" aria-pressed="${view.ghosts}">Other weights</button></div><p class="soft small">Longer barrels sit further right, fatter ones higher up.${sharing(sized)}</p><div class="plot" id="plot"></div><div id="peek"></div></section>` : ''}
    <section class="block"><div class="tools split"><h2>Every spec</h2><button class="chip" id="diff" aria-pressed="${view.onlyDiff}">Only show differences</button></div><div class="scroll">${table(darts)}</div></section></div>`;

  const s = () => $('#cmp', el).clientWidth;
  // How far back each nose sits, in mm.
  function offsets() {
    const L = Math.max(...sized.map((d) => d.length));
    const wide = sized.map(widestAt), far = Math.max(...wide);
    return sized.map((d, i) => ({ nose: 0, rear: L - d.length, middle: (L - d.length) / 2, widest: far - wide[i] }[view.align]));
  }
  let off = [], sc = 1, left = 14; // `left` is where 0 on the caliper is, in px
  function stage() {
    if (!sized.length) return;
    const box = $('#cmp', el), W = s();
    $('#xw', el).hidden = view.mode !== 'over';
    const back = offsets();
    // "Widest" can push barrels past the longest one's end, so measure the real span.
    const span = Math.max(54, ...sized.map((d, i) => back[i] + d.length));
    sc = Math.min(20, (W - 28) / span); left = 14;
    if (view.mode === 'stack') { const r = makeRoom(sized, { s: sc, room: W - 28, free: 10, span, shift: (d, i) => back[i] }); sc = r.s; left += r.lead; }
    off = back.map((mm) => left + mm * sc);
    cursor = Math.min(cursor, (W - 15 - left) / sc);
    if (view.mode === 'stack') {
      const h = 9.2 * sc + 40;
      box.className = 'cmp';
      box.innerHTML = sized.map((d, i) => `<div class="band" style="${field(d)};height:${h}px"><span class="lab">${esc(shortName(d))}</span><span class="val"></span><div style="position:absolute;left:${off[i]}px;top:${32 + ((8.2 - d.diameter) * sc) / 2}px">${held(barrel(d, sc), d, sc, 4.6 * sc + 14)}</div><button class="drop" data-drop="${esc(d.id)}" aria-label="Remove ${esc(d.name)}">×</button></div>`).join('') + '<div class="cur"></div>';
    } else {
      const k = view.exaggerate ? 2 : 1, h = 10.5 * k * sc + 30, cy = h / 2;
      box.className = 'cmp lay';
      box.innerHTML = `<svg height="${h}" role="img" aria-label="Outlines laid over each other">${sized.map((d, i) => `<path d="${outlinePath({ ...d, diameter: d.diameter * k }, sc, { x: off[i], cy, smoothGrooves: true })}" fill="${LINES[darts.indexOf(d)]}" fill-opacity=".07" stroke="${LINES[darts.indexOf(d)]}" stroke-width="2" stroke-linejoin="round"/>`).join('')}</svg><div class="cur"></div>`;
    }
    const cal = $('#cal', el);
    cal.max = ((W - 15 - left) / sc).toFixed(1);
    cal.value = cursor;
    cal.style.cssText = `width:${W + 15 - left}px;margin-left:calc(var(--pad)*-1 + ${left - 15}px)`;
    read();
    $$('[data-drop]', box).forEach((b) => { b.onpointerdown = (e) => e.stopPropagation(); b.onclick = () => { togglePick(b.dataset.drop); drawTray(); redraw(); }; });
  }
  function read() {
    const x = left + cursor * sc;
    $('.cur', el).style.left = `${x}px`;
    const vals = sized.map((d, i) => diameterAt(d, (x - off[i]) / sc));
    const txt = (v) => (v == null ? 'off the end' : `${v.toFixed(2)} mm`);
    $$('.band .val', el).forEach((v, i) => { v.textContent = txt(vals[i]); });
    $('#key', el).innerHTML = view.mode === 'over' ? sized.map((d, i) => `<li><i style="background:${LINES[darts.indexOf(d)]}"></i>${esc(shortName(d))}<span>${txt(vals[i])}</span></li>`).join('') : '';
  }
  function grid() {
    const box = $('#plot', el);
    if (!box) return;
    const W = box.clientWidth;
    if (!sized.some((d) => d.id === chosen)) chosen = null;
    box.innerHTML = plot(sized, { W, H: Math.max(320, Math.min(460, W * 0.5)), ghosts: view.ghosts, chosen, span: [10, 1.2] });
    $$('[data-id]', box).forEach((n) => {
      const go = () => { chosen = n.dataset.id; grid(); $(`[data-id="${CSS.escape(chosen)}"]`, box)?.focus({ preventScroll: true }); };
      n.onclick = go;
      n.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
    });
    const d = sized.find((x) => x.id === chosen);
    $('#peek', el).innerHTML = d ? `<div class="peek" style="${field(d)}"><b>${esc(shortName(d))}</b>${barrel(d, Math.max(2, Math.min(12, (W - 40) / 54)))}<p style="font-weight:600">${num(d.length)} × ${num(d.diameter)} mm, ${num(d.weight)}g${d.shape ? `, ${esc(d.shape.toLowerCase())}` : ''}</p><p><a class="btn" href="#dart-${esc(d.id)}">Full details</a></p></div>` : '<p class="soft small" style="margin-top:12px">Tap a marker to see the barrel.</p>';
  }

  if (sized.length) {
    const box = $('#cmp', el);
    const drag = (e) => { cursor = Math.max(0, Math.min((s() - 15 - left) / sc, (e.clientX - box.getBoundingClientRect().left - left) / sc)); $('#cal', el).value = cursor; read(); };
    box.onpointerdown = (e) => { box.setPointerCapture(e.pointerId); drag(e); };
    box.onpointermove = (e) => { if (box.hasPointerCapture(e.pointerId)) drag(e); };
    $('#cal', el).oninput = (e) => { cursor = +e.target.value; read(); };
  }
  $$('[data-mode]', el).forEach((b) => { b.onclick = () => { view.mode = b.dataset.mode; remember(); redraw(); $(`[data-mode=${view.mode}]`, el)?.focus({ preventScroll: true }); }; });
  $$('[data-align]', el).forEach((b) => { b.onclick = () => { view.align = b.dataset.align; press('align', b); }; });
  function press(k, b) { remember(); $$(`[data-${k}]`, el).forEach((x) => x.setAttribute('aria-pressed', x === b)); stage(); }
  $('#xw', el).onclick = (e) => { view.exaggerate = !view.exaggerate; remember(); e.target.setAttribute('aria-pressed', view.exaggerate); stage(); };
  $('#gh', el)?.addEventListener('click', (e) => { view.ghosts = !view.ghosts; remember(); e.target.setAttribute('aria-pressed', view.ghosts); grid(); });
  $('#clear', el).onclick = () => { view.picks = []; remember(); drawTray(); redraw(); };
  $('#addsel', el)?.addEventListener('change', (e) => {
    if (e.target.value === 'ours') { const y = scrollY; toggleOurs(); redraw(); scrollTo(0, y); toast('Our darts are at the end of the list'); } else if (e.target.value) { togglePick(e.target.value); drawTray(); redraw(); }
  });
  $('#base', el)?.addEventListener('change', (e) => { view.picks = [e.target.value, ...view.picks.filter((x) => x !== e.target.value)]; remember(); redraw(); });
  $('#diff', el).onclick = () => { view.onlyDiff = !view.onlyDiff; remember(); const y = scrollY; redraw(); scrollTo(0, y); };
  bindGrip(el);
  stage(); grid();
  return { resize: () => { stage(); grid(); }, picks() {} };
}

/** Darts of exactly the same size cover each other on the map, so say which. */
function sharing(darts) {
  const spots = new Map();
  darts.forEach((d) => { const k = `${d.length} ${d.diameter}`; spots.set(k, [...(spots.get(k) || []), shortName(d)]); });
  return [...spots.values()].filter((n) => n.length > 1).map((n) => ` ${esc(list(n))} are the same size, so they share a spot.`).join('');
}

function say(a, b) {
  const t = describeDifference(a, b);
  if (!t) return `<li>${esc(shortName(hasSize(a) ? b : a))} needs its length and width added before it can be measured.</li>`;
  const grip = a.gripType && b.gripType && a.gripType !== b.gripType ? ` The grip changes from “${esc(inSentence(a.gripType))}” to “${esc(inSentence(b.gripType))}”.` : '';
  const bal = a.balance && b.balance && a.balance !== b.balance ? ` Balance moves from ${a.balance.toLowerCase()} to ${b.balance.toLowerCase()}.` : '';
  return `<li><b>${esc(shortName(b))}</b> is ${esc(t)} ${t.startsWith('the same') ? 'as' : 'than'} ${esc(shortName(a))}.${bal}${grip} <span class="soft">${similarity(a, b)}% alike.</span></li>`;
}

function table(darts) {
  const n = (get, unit, dp = 2, est) => ({ get, unit, dp, est });
  const rows = [
    ['From', (d) => (d.forSale ? SHOPS[d.shelf].label : 'Our darts')],
    ['Weight', n((d) => d.weight, 'g')], ['Length', n((d) => d.length, 'mm')], ['Widest', n((d) => d.diameter, 'mm')],
    ['Length ÷ width', n(slimness, '', 1)], ['Widest at', n(widestAt, 'mm', 1)], ['Balance point (est.)', n(balancePoint, 'mm', 1)],
    ['Tungsten', n((d) => d.tungsten, '%')], ['Grip level', n((d) => d.gripLevel, '/5')],
    ['Shape', (d) => d.shape], ['Balance', (d) => d.balance], ['Nose', (d) => d.nose], ['Grip', (d) => d.gripType], ['Finish', (d) => d.finish],
    ['Point system', (d) => d.point?.system], ['Points', (d) => d.point && `${d.point.name}${d.point.length ? `, ${d.point.length} mm` : ''}`],
    ['Stems', (d) => (d.stem?.name === 'Not listed' ? null : d.stem?.name)], ['Flights', (d) => d.flight && [d.flight.name, d.flight.shape].filter((x) => x && x !== 'Not listed').join(', ')], ['My rating', (d) => (d.mine.rating ? '★'.repeat(d.mine.rating) : null)],
  ];
  const body = rows.map(([label, r]) => {
    const isNum = typeof r === 'object';
    const vals = darts.map(isNum ? r.get : r);
    if (vals.every((v) => v == null)) return '';
    const same = vals.every((v) => (isNum ? num(v, r.dp) === num(vals[0], r.dp) : v === vals[0]));
    if (same && view.onlyDiff) return '';
    return `<tr class="${same ? 'same' : ''}"><th scope="row">${label}</th>${vals.map((v, i) => {
      if (v == null) return '<td><span class="soft">Not known</span></td>';
      if (!isNum) return `<td>${esc(v)}</td>`;
      const df = i && vals[0] != null ? +(+v.toFixed(r.dp) - +vals[0].toFixed(r.dp)).toFixed(r.dp) : 0; // from the rounded figures, so the sums add up on screen
      const u = r.unit && !'/%'.includes(r.unit[0]) ? ` ${r.unit}` : r.unit;
      return `<td>${num(v, r.dp)}${u}${df ? `<small>${df > 0 ? '+' : '−'}${num(Math.abs(df), r.dp)}</small>` : ''}</td>`;
    }).join('')}</tr>`;
  }).join('');
  return `<table class="t"><thead><tr><th><span class="soft small" style="font-weight:500;font-stretch:100%">Compared with ${esc(shortName(darts[0]))}</span></th>${darts.map((d) => `<th scope="col">${esc(shortName(d))}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`;
}

const racks = () => `<div class="tools"><span class="soft">Or pick from a rack:</span>${RACKS.slice(1).map(([k, l]) => `<a class="chip" href="#${k}">${l}</a>`).join('')}</div>`;

/** One dart picked: suggest what to put beside it. */
function one(el, d) {
  el.innerHTML = `<div class="wrap page"><h1>${esc(shortName(d))} against what?</h1>
    <p class="soft">Tap + on a suggestion to compare them, or + on any dart in the racks.</p>
    <section class="block" id="like"></section>${racks()}</div>`;
  return { ...similar($('#like', el), d, { picked: redraw }), picks() {} };
}

/** Nothing picked: ready-made sets to start from. */
function empty(el) {
  const own = store.all().filter(hasSize), shops = distinct([...own, ...store.shop()]).filter((d) => d.forSale && hasSize(d));
  const by = (rack, k, dir) => [...rack].sort((a, b) => (a[k] - b[k]) * dir)[0];
  const these = (...ids) => ids.map(store.get).filter(Boolean);
  const near = !view.withOurs ? [] : shops.map((d) => ({ d, m: mostSimilar(d, own, 1)[0] })).filter((x) => x.m).sort((a, b) => b.m.score - a.m.score);
  const starts = [
    ...(near.length > 1 ? [
      ['Nearly the same', 'The shop dart closest to one of ours', [near[0].d, near[0].m.dart]],
      ['Something different', 'The shop dart least like ours, beside our nearest', [near.at(-1).d, near.at(-1).m.dart]],
    ] : []),
    ...(view.withOurs ? [
      ['One shape, three colours', 'Our Bolide 05 with Target’s Void and Envy versions', these('bolide-05', 'target-bolide-void-05', 'target-bolide-envy-05')],
      ['Our longest and shortest', 'The two extremes from our darts', [by(own, 'length', -1), by(own, 'length', 1)]],
      ['Our slimmest and fattest', 'The two extremes from our darts', [by(own, 'diameter', 1), by(own, 'diameter', -1)]],
      ['Our player darts', 'Bunting, Humphries and Littler', these('bunting-gen5', 'humphries-tx1-sp', 'littler-loadout')],
      ['Short and fat', 'Three of ours that look alike on paper', these('bolide-05', 'redux-02', 'black-marque-pw2')],
    ] : []),
    ['Five shapes, one range', 'Straight, torpedo, missile, scallop and bomb, all from Shot’s Zen range', these('shot-zen-straight', 'shot-zen-torpedo', 'shot-zen-missile', 'shot-zen-scallop', 'shot-zen-bomber')],
    ['The Bolide family', 'Five shapes from Target’s Bolide Void range', these(...[1, 2, 3, 4, 5].map((n) => `target-bolide-void-0${n}`))],
    ['Luke Littler’s darts', 'The first Target dart beside the Nuke Fallout and the Edge', these('target-luke-littler-g1', 'target-luke-littler-nuke-fallout', 'target-luke-littler-edge')],
    ['Three ways to swap a point', 'A Switch Point, a Quick Point and an Ax Point dart from Dart Depot', these('depot-sable-01', 'depot-torrent-parallel', 'depot-armoured-3')],
    ['Longest and shortest', 'The two extremes from all three shops', [by(shops, 'length', -1), by(shops, 'length', 1)]],
    ['Slimmest and fattest', 'The two extremes from all three shops', [by(shops, 'diameter', 1), by(shops, 'diameter', -1)]],
    ['World champions', 'Phil Taylor, Raymond van Barneveld and Rob Cross', these('target-phil-taylor-9five-g11', 'target-raymond-van-barneveld-95k', 'target-rob-cross-95k')],
  ].filter((x) => new Set(x[2]).size > 1);
  el.innerHTML = `<div class="wrap page"><h1>Pick two to five darts</h1>
    <p class="soft">Tap + on any dart to choose your own, or start with one of these.</p>
    <div class="tools">${oursSwitch()}</div>
    <div class="starts">${starts.map(([name, about, set], i) => `<button data-i="${i}" style="${field(set[0])}"><b>${name}</b>${set.map((d) => barrel(d, 3.6)).join('')}<span>${about}</span></button>`).join('')}</div>
    ${racks()}</div>`;
  bindOurs(el);
  $$('[data-i]', el).forEach((b) => { b.onclick = () => { view.picks = starts[b.dataset.i][2].map((d) => d.id); remember(); drawTray(); redraw(); }; });
  return { resize() {}, picks() {} };
}
