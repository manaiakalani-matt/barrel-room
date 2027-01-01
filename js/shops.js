// The shelves that can be browsed in the app. Each has its own tab (#target, #shot, #depot, #boys), its own data file
// (data/<key>.json and data/<key>-profiles.json) and its own filters (view[key] in js/session.js).
// `team` marks The Boys Rack, which isn't a shop: its darts come from anywhere, and each says where in its own `shop`.
// To add another: add an entry here (with its own map marker, see js/plot.js), the two data files, and a tab in index.html.
export const SHOPS = {
  target: {
    label: 'Target',
    marker: 'squares',
    title: (n) => `Target: ${n} to try`,
    intro: 'Tungsten darts with Swiss Points, which you can pull out and swap. All drawn to one scale.',
    order: 'Target’s order',
    quick: [
      ['My shortlist', { fav: true }],
      ['Comes in 23g', { facets: { weight: ['23g'] } }],
      ['Bolide', { facets: { range: ['Bolide Envy', 'Bolide Void'] } }],
      ['Luke Littler', { facets: { range: ['Luke Littler'] } }],
      ['Target Japan', { facets: { brand: ['Target Japan'] } }],
      ['Slim, 6.5 mm or less', { ranges: { diameter: [0, 6.5] } }],
      ['Short, 47 mm or less', { ranges: { length: [0, 47] } }],
      ['95% tungsten or more', { facets: { tungsten: ['95%', '97.5%'] } }],
    ],
  },
  shot: {
    label: 'Shot',
    marker: 'diamonds',
    title: (n) => `Shot: ${n} to try`,
    intro: 'The Turbo Point range, with points you can unscrew and swap, plus the Zen Juji. All drawn to one scale.',
    order: 'Shot’s order',
    quick: [
      ['My shortlist', { fav: true }],
      ['Comes in 23g', { facets: { weight: ['23g'] } }],
      ['Maximum grip', { facets: { level: ['5/5', '6/5', '7/5'] } }],
      ['Slim, 6.6 mm or less', { ranges: { diameter: [0, 6.6] } }],
      ['Short, 47 mm or less', { ranges: { length: [0, 47] } }],
      ['Front-weighted', { facets: { balance: ['Front'] } }],
      ['95% tungsten', { facets: { tungsten: ['95%'] } }],
    ],
  },
  depot: {
    label: 'Dart Depot',
    short: 'Depot', // where there isn't room for the label
    marker: 'triangles',
    title: (n) => `Dart Depot: ${n} to try`,
    intro: 'Steel tip darts with points you can swap, whichever system they use. All drawn to one scale.',
    order: 'Best sellers first',
    quick: [
      ['My shortlist', { fav: true }],
      ['Swiss Point', { facets: { points: ['Swiss Point'] } }],
      ['Switch Point', { facets: { points: ['Switch Point'] } }],
      ['Quick Point', { facets: { points: ['Quick Point'] } }],
      ['Turbo Point', { facets: { points: ['Turbo Point'] } }],
      ['Ax Point', { facets: { points: ['Ax Point'] } }],
      ['Comes in 23g', { facets: { weight: ['23g'] } }],
      ['Slim, 6.5 mm or less', { ranges: { diameter: [0, 6.5] } }],
      ['Short, 47 mm or less', { ranges: { length: [0, 47] } }],
    ],
  },
  boys: {
    label: 'The Boys Rack',
    short: 'Boys',
    team: true,
    whose: 'the boys’',
    marker: 'stars',
    title: (n) => `The Boys Rack: ${n} ${n === 1 ? 'dart' : 'darts'}`,
    intro: 'The boys’ darts, from any maker or shop. All drawn to one scale.',
    order: 'Order added',
    quick: [],
  },
};

/** Every rack as [key, name], for a row of buttons. The same order as the tabs. */
export const RACKS = [['all', 'All'], ...Object.entries(SHOPS).map(([k, s]) => [k, s.short || s.label]), ['mine', 'Mine']];

/**
 * A shop can sell a dart that is already in the app. Its entry then has `same`, the id of that dart, and only what
 * differs: the weights this shop sells, and a summary or notes if the original's wouldn't read right here.
 * This fills in the rest. `find(id)` returns the original.
 */
export function fill(entry, find) {
  if (!entry.same) return entry;
  const o = find(entry.same), { weights, ...own } = entry;
  const variants = o.variants.filter((v) => weights.includes(v.weight));
  const { length, diameter, sku } = variants.find((v) => v.weight === own.weight);
  return { ...o, length, diameter, sku, ...own, variants, sources: [...o.sources, ...own.sources] };
}
/** Leaves out a dart that is in the list twice because two shops sell it. The original stays. */
export const distinct = (darts) => {
  const ids = new Set(darts.map((d) => d.id));
  return darts.filter((d) => !ids.has(d.same));
};
