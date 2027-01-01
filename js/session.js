// Small bits of view state that are remembered on this device: filters, picks, toggles.
import { FACETS, RANGES, SORTS, emptyFilters } from './filters.js';
import { SHOPS } from './shops.js';

const KEY = 'barrel-room:view';
export const MAX_PICKS = 5;
// `filters` is for Our darts. Each shop has its own, under the shop's key.
const start = { filters: emptyFilters(), ...Object.fromEntries(Object.keys(SHOPS).map((k) => [k, emptyFilters()])), mapShelf: 'all', withOurs: false, weights: {}, picks: [], scale: 'auto', align: 'nose', mode: 'stack', onlyDiff: false, exaggerate: false, ghosts: false };

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY)) || {};
    const saved = Object.fromEntries(['filters', ...Object.keys(SHOPS)].map((k) => [k, { ...emptyFilters(), ...(v[k] || {}) }]));
    if (['mine', 'boys'].includes(v.mapShelf)) v.mapShelf = 'ours'; // what it was called before
    return tidy({ ...start, ...v, ...saved, weights: v.weights || {} });
  } catch { return structuredClone(start); }
}
// Drops saved orders and filters that don't exist (any more), such as price. Two orders also only mean something
// while shop darts are being compared with ours.
function tidy(v) {
  ['filters', ...Object.keys(SHOPS)].forEach((k) => {
    const f = v[k];
    if (!Object.hasOwn(SORTS, f.sort) || (!v.withOurs && ['alike', 'fresh'].includes(f.sort))) f.sort = 'list';
    f.facets = Object.fromEntries(Object.entries(f.facets).filter(([x]) => Object.hasOwn(FACETS, x)));
    f.ranges = Object.fromEntries(Object.entries(f.ranges).filter(([x]) => Object.hasOwn(RANGES, x)));
  });
  return v;
}
export const view = load();
/** Turns "Compare with our darts" on or off, everywhere at once. Off until someone asks for it, so visitors see the shops on their own. */
export function toggleOurs() {
  view.withOurs = !view.withOurs;
  tidy(view);
  remember();
}
export const filtersFor = (shelf) => (shelf === 'ours' ? view.filters : view[shelf]);
export function remember() {
  try { localStorage.setItem(KEY, JSON.stringify(view)); } catch { /* storage blocked */ }
}
export function togglePick(id) {
  if (view.picks.includes(id)) view.picks = view.picks.filter((x) => x !== id);
  else if (view.picks.length < MAX_PICKS) view.picks = [...view.picks, id];
  else return false;
  remember();
  return true;
}
