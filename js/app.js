// Entry point: loads the data, routes on the hash, re-renders when data changes.
import * as store from './store.js';
import { $, $$ } from './util.js';
import { drawTray } from './ui.js';
import { updateGrip } from './grip.js';
import * as rack from './views/rack.js';
import * as dart from './views/dart.js';
import * as compare from './views/compare.js';
import * as map from './views/map.js';
import { restoreDraft } from './views/edit.js';
import { setUpPhotos } from './views/unlock.js';
import { SHOPS } from './shops.js';

const HOME = 'target'; // where a link without a # lands. Our darts are a few tabs along, so visitors see a shop first.
const el = $('#view');
let live = {};
let stale = false;
let lastHash = null;
const scrolls = {};

function route() {
  let h = location.hash.slice(1) || HOME;
  if (h === 'rack' || h === 'boys') h = 'ours'; // links from before these became one
  if (h.startsWith('dart-')) {
    const d = store.get(h.slice(5));
    return [d?.forSale ? d.shelf : 'ours', () => dart.render(el, h.slice(5))];
  }
  if (Object.hasOwn(SHOPS, h)) return [h, () => rack.render(el, h)];
  if (h === 'compare') return ['compare', () => compare.render(el)];
  if (h === 'map') return ['map', () => map.render(el)];
  if (h === 'ours') return ['ours', () => rack.render(el)];
  return [HOME, () => rack.render(el, HOME)];
}
function show() {
  const hash = location.hash || `#${HOME}`;
  const moved = hash !== lastHash;
  if (moved && lastHash) scrolls[lastHash] = lastY;
  const [tab, draw] = route();
  document.body.dataset.tab = tab;
  $$('.tabs a').forEach((a) => { if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  live = draw() || {};
  drawTray();
  stale = false;
  if (moved) { scrollTo(0, ['#ours', '#map', ...Object.keys(SHOPS).map((k) => `#${k}`)].includes(hash) ? scrolls[hash] || 0 : 0); if (lastHash) el.focus({ preventScroll: true }); }
  lastHash = hash;
}
// Remember where the rack was scrolled to, so coming back from a dart lands in the same place.
let lastY = 0;
addEventListener('scroll', () => { lastY = scrollY; }, { passive: true });

// Never redraw under someone's fingers: wait until they leave the field or close the dialog.
const busy = () => $('#dlg').open || (el.contains(document.activeElement) && document.activeElement.matches('input,textarea,select'));
function refresh() { if (busy()) stale = true; else show(); }

const start = async (saved) => {
  try { await store.init(); } catch (e) {
    el.innerHTML = '<div class="empty"><p>The darts didn’t load. Check your connection and open the page again.</p></div>';
    console.error(e);
    return;
  }
  updateGrip(store.get);
  store.onChange(refresh);
  document.addEventListener('focusout', () => setTimeout(() => { if (stale && !busy()) show(); }, 0));
  $('#dlg').addEventListener('close', () => setTimeout(() => { if (stale && !busy()) show(); }, 0));
  document.addEventListener('rerender', show);
  document.addEventListener('picks', () => live.picks?.());
  addEventListener('hashchange', show);
  let w = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; live.resize?.(); } });
  show();
  restoreDraft(saved?.draft);
  if (!store.all().some((d) => d.image)) setUpPhotos(refresh); // the private copy shows photos already
};
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data);
