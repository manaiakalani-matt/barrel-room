// Add a dart, or correct one. "Look it up" asks Claude to search the web when the page runs in Claude.
import * as store from '../store.js';
import { SHAPES } from '../geometry.js';
import { barrel } from '../barrel.js';
import { presetProfile, hasSize } from '../geometry.js';
import { esc, num, safeUrl, $, $$ } from '../util.js';
import { openDialog, toast } from '../ui.js';

const COLOURS = [['#2357c5', '#ffffff'], ['#c4161f', '#ffffff'], ['#f5e100', '#15140a'], ['#f7a400', '#171004'], ['#2c7a4b', '#ffffff'], ['#009e94', '#04211f'], ['#4a2a8c', '#ffffff'], ['#c9ced6', '#121418'], ['#d9c08c', '#17130a'], ['#17246b', '#ffffff'], ['#e8557f', '#1c060d'], ['#3a3d42', '#ffffff']];
const FIELDS = {
  brand: ['Brand', 'text'], name: ['Name', 'text'], weight: ['Weight (g)', 'number', 10, 50], length: ['Barrel length (mm)', 'number', 20, 80], diameter: ['Widest point (mm)', 'number', 4, 14],
  tungsten: ['Tungsten (%)', 'number', 0, 100], shape: ['Shape', ['', ...SHAPES]], balance: ['Balance', ['', 'Front', 'Centre', 'Rear']], gripType: ['Grip', 'text'],
  finish: ['Finish', 'text'], finishGroup: ['Finish colour', ['', 'Silver', 'Black', 'Black and silver', 'Colour']], pointSystem: ['Point system', ['', 'Fixed', 'Swiss Point', 'Quick Point', 'Switch Point', 'Turbo Point', 'Ax Point', 'Other']], url: ['Product link', 'url'],
};
let draft = null;
window.claude?.hot?.snapshot?.(() => ({ draft: $('#dlg')?.open ? draft : null }));
export const restoreDraft = (d) => { if (d?.values) openEditor(d.id, d.values); };

const flat = (d) => ({ ...Object.fromEntries(Object.keys(FIELDS).map((k) => [k, d[k] ?? ''])), pointSystem: d.point?.system || '', url: d.sources?.[0]?.url || '', field: d.colour?.field || COLOURS[0][0] });

export function openEditor(id, values) {
  const d = id ? store.get(id) : null;
  const v = values || (d ? flat(d) : { ...flat({}), field: COLOURS[Math.floor(Math.random() * COLOURS.length)][0] });
  draft = { id, values: v };
  const added = !!d?.mine.added;
  const dlg = openDialog(d ? `Edit ${d.shortName || d.name}` : 'Add a dart', `
    <div id="ai" hidden class="flag"><p>Type the brand, name and weight, then let Claude search for the rest. Check what it finds before saving.</p><button class="btn" id="look">Look it up</button><p id="aimsg" class="small" role="status"></p></div>
    <div id="prev" style="border-radius:12px;padding:18px 14px;overflow:hidden"></div>
    <div class="two">${Object.entries(FIELDS).map(([k, [l, t, lo, hi]]) => `<label>${l}${Array.isArray(t)
      ? `<select id="e-${k}">${t.map((o) => `<option value="${o}" ${o === v[k] ? 'selected' : ''}>${o || 'Not known'}</option>`).join('')}</select>`
      : `<input id="e-${k}" type="${t}" value="${esc(v[k])}" ${t === 'number' ? `step="any" min="${lo}" max="${hi}" inputmode="decimal"` : ''} autocomplete="off">`}</label>`).join('')}</div>
    <div><p style="font-weight:600;margin-bottom:8px">Colour</p><div class="chips">${COLOURS.map(([c]) => `<button class="chip" data-c="${c}" aria-label="Colour ${c}" aria-pressed="${c === v.field}" style="background:${c};width:44px;height:44px;padding:0;border-width:4px"></button>`).join('')}</div></div>
    <p id="err" role="alert" style="color:light-dark(#b3121b,#ff8b8b);font-weight:600"></p>`,
  `${added ? '<button class="btn quiet" id="del" style="margin-right:auto">Delete</button>' : ''}${d && d.mine.specs ? '<button class="btn quiet" id="undo" style="margin-right:auto">Undo my edits</button>' : ''}<button class="btn solid" id="ok">Save</button>`);
  dlg.onclose = () => { draft = null; };

  const paint = () => {
    Object.keys(FIELDS).forEach((k) => { v[k] = $(`#e-${k}`, dlg).value; });
    const base = d && d.traced ? d.profile : presetProfile(v.shape);
    const x = { ...(d || {}), name: v.name || 'New dart', length: +v.length, diameter: +v.diameter, finishGroup: v.finishGroup, shape: v.shape, profile: base };
    const [bg, on] = COLOURS.find((c) => c[0] === v.field) || [v.field, '#ffffff'];
    const p = $('#prev', dlg);
    p.style.background = bg; p.style.color = on;
    p.innerHTML = barrel(x, Math.max(2, Math.min(9, (p.clientWidth - 28) / Math.max(54, x.length || 0))));
  };
  $$('input,select', dlg).forEach((i) => { i.oninput = paint; });
  $$('[data-c]', dlg).forEach((b) => { b.onclick = () => { v.field = b.dataset.c; $$('[data-c]', dlg).forEach((x) => x.setAttribute('aria-pressed', x === b)); paint(); }; });
  paint();

  $('#ok', dlg).onclick = () => {
    paint();
    const err = check(v);
    $('#err', dlg).textContent = err || '';
    if (err) return;
    const out = toSpecs(v);
    if (d && !added) {
      // Store only what differs from the library, so later library fixes still come through.
      const was = flat(d), prevSpecs = d.mine.specs || {}, changed = { ...prevSpecs };
      const map = { pointSystem: 'point', url: 'sources', field: 'colour' };
      Object.keys(was).forEach((k) => { if (String(was[k]) !== String(v[k])) changed[map[k] || k] = out[map[k] || k]; });
      if (changed.point) changed.point = { ...(d.point || {}), system: v.pointSystem };
      store.save(d.id, { specs: Object.keys(changed).length ? changed : null });
      dlg.close(); toast('Specs saved');
    } else if (added) { store.save(d.id, { added: { ...d.mine.added, ...out } }); dlg.close(); toast('Saved'); } else {
      const nid = store.addDart(out);
      dlg.close(); toast('Added to your rack'); location.hash = `dart-${nid}`;
    }
  };
  $('#undo', dlg)?.addEventListener('click', () => { store.save(d.id, { specs: null }); dlg.close(); toast('Back to the published specs'); });
  $('#del', dlg)?.addEventListener('click', (e) => {
    if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'Tap again to delete'; return; }
    dlg.close(); location.hash = 'rack'; store.removeAdded(d.id); toast('Deleted');
  });
  if (!d || !hasSize(d)) lookup(dlg, v, paint);
}

function check(v) {
  if (!v.brand.trim() || !v.name.trim()) return 'Add a brand and a name.';
  for (const [k, [l, t, lo, hi]] of Object.entries(FIELDS)) {
    if (t !== 'number' || v[k] === '') continue;
    if (!(+v[k] >= lo && +v[k] <= hi)) return `${l} should be between ${lo} and ${hi}.`;
  }
  if (!v.length !== !v.diameter) return 'Add both length and width, so the barrel can be drawn to scale.';
  if (v.url && !safeUrl(v.url)) return 'The product link should start with https://';
  return null;
}

function toSpecs(v) {
  const n = (x) => (x === '' ? null : +x);
  return {
    brand: v.brand.trim(), name: v.name.trim(), weight: n(v.weight), length: n(v.length), diameter: n(v.diameter), tungsten: n(v.tungsten),
    shape: v.shape || null, balance: v.balance || null, gripType: v.gripType.trim() || null, finish: v.finish.trim() || null, finishGroup: v.finishGroup || null,
    point: v.pointSystem ? { system: v.pointSystem, name: v.pointSystem } : null,
    sources: v.url ? [{ name: new URL(v.url).hostname.replace(/^www\./, ''), url: v.url, covers: 'Added by me' }] : [],
    colour: { field: v.field, ink: (COLOURS.find((c) => c[0] === v.field) || [0, '#ffffff'])[1], accent: '#ffffff' },
  };
}

async function lookup(dlg, v, paint) {
  const sample = await window.claude?.use?.('sample').catch(() => null);
  const caps = sample && await sample.limits().catch(() => null);
  if (!caps?.webSearch || !dlg.open) return;
  $('#ai', dlg).hidden = false;
  $('#look', dlg).onclick = async (e) => {
    paint();
    const msg = $('#aimsg', dlg);
    if (!v.brand.trim() || !v.name.trim() || !v.weight) { msg.textContent = 'Add the brand, name and weight first.'; return; }
    e.target.disabled = true;
    msg.textContent = 'Searching. This can take up to a minute.';
    try {
      const r = await sample.json(`Search the web for the published specifications of this steel-tip dart barrel.
Brand: ${v.brand}\nModel: ${v.name}\nWeight: ${v.weight} g
Prefer the maker's own page, then specialist dart retailers. Dimensions must be for exactly this weight: barrels in other weights have different diameters. Never guess: use null for anything you do not find published.
Reply with only one JSON object:
{"length": barrel length in mm or null, "diameter": maximum barrel diameter in mm or null, "tungsten": percent or null, "shape": one of ${JSON.stringify(SHAPES)} or null, "balance": "Front" | "Centre" | "Rear" | null, "gripType": short text or null, "finish": short text or null, "finishGroup": "Silver" | "Black" | "Black and silver" | "Colour" | null, "pointSystem": "Fixed" | "Swiss Point" | "Switch Point" | "Other" | null, "url": the https page the dimensions came from or null}`, { webSearch: true });
      let filled = 0;
      Object.keys(FIELDS).forEach((k) => {
        const inp = $(`#e-${k}`, dlg);
        if (['brand', 'name', 'weight'].includes(k) || r?.[k] == null || inp.value !== '') return;
        if (k === 'url' && !safeUrl(String(r[k]))) return;
        inp.value = String(r[k]).slice(0, 300);
        if (inp.value) filled++;
      });
      paint();
      msg.textContent = filled ? `Filled in ${num(filled)} fields. Check them against the product page before you save.` : 'Nothing reliable turned up. You’ll need to fill this one in yourself.';
    } catch (err) {
      msg.textContent = err?.code === 'not_granted' ? 'Claude isn’t allowed to search from this page, so fill this one in yourself.' : 'The search didn’t work this time. You can try again, or fill it in yourself.';
    }
    e.target.disabled = false;
  };
}
