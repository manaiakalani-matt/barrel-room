// The shops whose darts are on sale in the app. Each has its own tab (#target, #shot), its own data file
// (data/<key>.json and data/<key>-profiles.json) and its own filters (view[key] in js/session.js).
// To add another: add an entry here, the two data files, and a tab in index.html.
export const SHOPS = {
  target: {
    label: 'Target',
    marker: 'squares',
    title: (n) => `Target Swiss Point: ${n} to try`,
    intro: 'Target’s tungsten darts with Swiss Points, the kind you can pull out and swap. Every barrel is drawn to the same scale.',
    order: 'Target’s own order',
    quick: [
      ['My shortlist', { fav: true }],
      ['Under US$100', { ranges: { price: [0, 99.99] } }],
      ['23g in stock', { facets: { weight: ['23g'] } }],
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
    intro: 'Every dart in Shot’s Turbo Point range, with points you can unscrew and swap, plus the Zen Juji. Every barrel is drawn to the same scale.',
    order: 'Shot’s own order',
    quick: [
      ['My shortlist', { fav: true }],
      ['Under $130', { ranges: { price: [0, 129.99] } }],
      ['23g in stock', { facets: { weight: ['23g'] } }],
      ['Maximum grip', { facets: { level: ['5/5', '6/5', '7/5'] } }],
      ['Slim, 6.6 mm or less', { ranges: { diameter: [0, 6.6] } }],
      ['Short, 47 mm or less', { ranges: { length: [0, 47] } }],
      ['Front-weighted', { facets: { balance: ['Front'] } }],
      ['95% tungsten', { facets: { tungsten: ['95%'] } }],
    ],
  },
};
