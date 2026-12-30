// Pure filtering, sorting and facet counting for the rack and the map.
import { balancePoint, slimness, hasSize } from './geometry.js';

const uniq = (a) => [...new Set(a)];
// A shop dart counts as every weight that's in stock. An owned one is just the weight you have.
const weights = (d) => (d.forSale ? d.variants.filter((v) => v.stock).map((v) => v.weight) : d.weight ? [d.weight] : []);

// Each facet returns the list of values a dart has for it.
export const FACETS = {
  brand: { label: 'Brand', of: (d) => [d.brand] },
  stock: { label: 'Stock', on: 'shop', of: (d) => [d.soldOut ? 'Sold out' : 'In stock'] },
  range: { label: 'Range', on: 'shop', of: (d) => (d.range ? [d.range] : []) },
  weight: { label: 'Weight', of: (d) => weights(d).map((w) => `${w}g`) },
  shape: { label: 'Shape', of: (d) => (d.shape ? [d.shape] : []) },
  balance: { label: 'Balance', of: (d) => (d.balance ? [d.balance] : []) },
  grip: { label: 'Grip', of: (d) => d.gripFeatures || [] },
  level: { label: 'Grip level', of: (d) => (d.gripLevel ? [`${d.gripLevel}/5`] : []) },
  finish: { label: 'Finish', of: (d) => (d.finishGroup ? [d.finishGroup] : []) },
  points: { label: 'Point system', of: (d) => (d.point?.system ? [d.point.system] : []) },
  tungsten: { label: 'Tungsten', of: (d) => (d.tungsten ? [`${d.tungsten}%`] : []) },
};

export const RANGES = {
  price: { label: 'Price', step: 5 }, // shown in the shop's own currency
  length: { label: 'Barrel length', unit: 'mm', step: 0.5 },
  diameter: { label: 'Maximum diameter', unit: 'mm', step: 0.05 },
};

export const SORTS = {
  list: { label: 'My list order', by: (d) => d.listOrder, dir: 1 },
  cheap: { label: 'Cheapest first', on: 'shop', by: (d) => d.price, dir: 1 },
  dear: { label: 'Dearest first', on: 'shop', by: (d) => d.price, dir: -1 },
  alike: { label: 'Most like mine', on: 'shop', by: (d) => d.match?.score, dir: -1 },
  fresh: { label: 'Least like mine', on: 'shop', by: (d) => d.match?.score, dir: 1 },
  long: { label: 'Longest first', by: (d) => d.length, dir: -1 },
  short: { label: 'Shortest first', by: (d) => d.length, dir: 1 },
  fat: { label: 'Fattest first', by: (d) => d.diameter, dir: -1 },
  slim: { label: 'Slimmest first', by: (d) => d.diameter, dir: 1 },
  heavy: { label: 'Heaviest first', by: (d) => d.weight, dir: -1 },
  front: { label: 'Most front-weighted', by: (d) => (hasSize(d) ? balancePoint(d) / d.length : null), dir: 1 },
  grippy: { label: 'Most grip first', by: (d) => d.gripLevel, dir: -1 },
  rating: { label: 'My rating', on: 'mine', by: (d) => d.mine?.rating || null, dir: -1 },
  ratio: { label: 'Slimmest for its length', by: slimness, dir: -1 },
};

export const emptyFilters = () => ({ q: '', sort: 'list', fav: false, facets: {}, ranges: {} });

export function bounds(darts, key) {
  const v = darts.map((d) => d[key]).filter((x) => x > 0);
  if (!v.length) return [0, 1];
  const { step } = RANGES[key];
  return [Math.floor(Math.min(...v) / step) * step, Math.ceil(Math.max(...v) / step) * step]
    .map((x) => +x.toFixed(2));
}

const text = (d) =>
  [d.brand, d.name, d.range, d.player, ...(d.aliases || []), d.shape, d.balance, d.gripType,
    ...(d.gripFeatures || []), d.finish, ...weights(d).map((w) => `${w}g`), d.point?.system, d.mine?.notes]
    .filter(Boolean).join(' ').toLowerCase();

export function matches(d, f, skipFacet) {
  if (f.fav && !d.mine?.fav) return false;
  if (f.q) {
    const hay = text(d);
    if (!f.q.toLowerCase().trim().split(/\s+/).every((w) => hay.includes(w))) return false;
  }
  for (const [k, wanted] of Object.entries(f.facets)) {
    if (k === skipFacet || !wanted?.length || !FACETS[k]) continue;
    if (!FACETS[k].of(d).some((v) => wanted.includes(v))) return false;
  }
  for (const [k, r] of Object.entries(f.ranges)) {
    if (!r) continue;
    // A dart with no published size can't satisfy a size filter.
    if (!(d[k] >= r[0] - 1e-9 && d[k] <= r[1] + 1e-9)) return false;
  }
  return true;
}

export function apply(darts, f) {
  const s = SORTS[f.sort] || SORTS.list;
  return darts.filter((d) => matches(d, f)).sort((a, b) => {
    const x = s.by(a), y = s.by(b);
    if (x == null && y == null) return a.listOrder - b.listOrder;
    if (x == null) return 1; // unknown always last
    if (y == null) return -1;
    return (x - y) * s.dir || a.listOrder - b.listOrder;
  });
}

/** Options for one facet, with how many darts each would leave given the other filters. */
export function facetCounts(darts, f, key) {
  const pool = darts.filter((d) => matches(d, f, key));
  const values = uniq(darts.flatMap(FACETS[key].of)).sort((a, b) =>
    a.localeCompare(b, 'en', { numeric: true }));
  return values.map((value) => ({
    value,
    count: pool.filter((d) => FACETS[key].of(d).includes(value)).length,
    on: !!f.facets[key]?.includes(value),
  }));
}

export function activeCount(f) {
  return Object.values(f.facets).reduce((n, v) => n + (v?.length || 0), 0)
    + Object.values(f.ranges).filter(Boolean).length + (f.fav ? 1 : 0);
}
