// Small bits of view state that are remembered on this device: filters, picks, toggles.
import { emptyFilters } from './filters.js';

const KEY = 'barrel-room:view';
export const MAX_PICKS = 5;
const start = { filters: emptyFilters(), depot: emptyFilters(), mapShelf: 'mine', weights: {}, picks: [], scale: 'auto', align: 'nose', mode: 'stack', onlyDiff: false, exaggerate: false, ghosts: false };

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY)) || {};
    return { ...start, ...v, filters: { ...emptyFilters(), ...(v.filters || {}) }, depot: { ...emptyFilters(), ...(v.depot || {}) }, weights: v.weights || {} };
  } catch { return structuredClone(start); }
}
export const view = load();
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
