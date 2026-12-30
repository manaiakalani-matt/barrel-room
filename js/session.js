// Small bits of view state that are remembered on this device: filters, picks, toggles.
import { emptyFilters } from './filters.js';
import { SHOPS } from './shops.js';

const KEY = 'barrel-room:view';
export const MAX_PICKS = 5;
// `filters` is for the owner's rack. Each shop has its own, under the shop's key.
const start = { filters: emptyFilters(), ...Object.fromEntries(Object.keys(SHOPS).map((k) => [k, emptyFilters()])), mapShelf: 'mine', weights: {}, picks: [], scale: 'auto', align: 'nose', mode: 'stack', onlyDiff: false, exaggerate: false, ghosts: false };

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY)) || {};
    const saved = Object.fromEntries(['filters', ...Object.keys(SHOPS)].map((k) => [k, { ...emptyFilters(), ...(v[k] || {}) }]));
    return { ...start, ...v, ...saved, weights: v.weights || {} };
  } catch { return structuredClone(start); }
}
export const view = load();
export const filtersFor = (shelf) => (shelf === 'mine' ? view.filters : view[shelf]);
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
