import test from 'node:test';
import assert from 'node:assert/strict';
import { diameterAt, widestAt, balancePoint, similarity, mostSimilar, describeDifference, volume, fingerAt, gripOn, SAMPLES } from '../js/geometry.js';
import { apply, matches, facetCounts, emptyFilters, activeCount, bounds } from '../js/filters.js';
import { outlinePath, barrel } from '../js/barrel.js';

const flat = Array(SAMPLES).fill(1);
const cyl = (o = {}) => ({ id: 'a', brand: 'X', name: 'A', weight: 23, length: 50, diameter: 7, profile: flat, listOrder: 1, mine: {}, ...o });

test('a plain cylinder measures correctly', () => {
  const c = cyl();
  assert.equal(diameterAt(c, 25), 7);
  assert.equal(diameterAt(c, 50.1), null);
  assert.equal(diameterAt(c, -1), null);
  assert.ok(Math.abs(balancePoint(c) - 25) < 1e-9);
  assert.equal(widestAt(c), 25);
  assert.ok(Math.abs(volume(c) - Math.PI * 3.5 ** 2 * 50) < 1e-6);
});
test('a cone tapers in a straight line and balances towards its fat end', () => {
  const c = cyl({ profile: flat.map((_, i) => 1 - i / 240) });
  assert.ok(Math.abs(diameterAt(c, 25) - 5.25) < 1e-9);
  assert.ok(balancePoint(c) < 25);
});
test('an unsized dart never produces numbers', () => {
  const u = cyl({ length: null, diameter: null });
  for (const v of [diameterAt(u, 1), widestAt(u), balancePoint(u), similarity(u, cyl()), describeDifference(cyl(), u)]) assert.equal(v, null);
  assert.match(barrel(u, 5), /Add your specs/);
});
test('similarity: identical is 100, symmetric, and falls with distance', () => {
  const a = cyl(), near = cyl({ id: 'b', length: 51 }), far = cyl({ id: 'c', length: 42, diameter: 8 });
  assert.equal(similarity(a, cyl()), 100);
  assert.equal(similarity(a, far), similarity(far, a));
  assert.ok(similarity(a, near) > similarity(a, far));
  assert.deepEqual(mostSimilar(a, [a, far, near]).map((x) => x.dart.id), ['b', 'c']);
});
test('a shop dart is suggested in its closest weight', () => {
  const a = cyl({ weight: 25 }), size = { length: 50, diameter: 7 };
  const shop = cyl({ id: 'b', weight: 21, forSale: true, variants: [{ weight: 21, ...size }, { weight: 25, ...size }, { weight: 27, length: null, diameter: null }] });
  assert.equal(mostSimilar(a, [shop], 1, { anyWeight: true })[0].dart.weight, 25);
  assert.equal(mostSimilar(a, [shop], 1, { anyWeight: true })[0].score, 100);
  assert.equal(mostSimilar(a, [shop], 1)[0].dart.weight, 21);
  assert.equal(mostSimilar(a, [{ ...shop, forSale: false }], 1, { anyWeight: true })[0].dart.weight, 21, 'an owned dart is the weight you have');
});
test('differences read as plain English', () => {
  assert.equal(describeDifference(cyl(), cyl({ length: 44, diameter: 7.5, weight: 22 })), '6 mm shorter, 0.5 mm fatter and 1 g lighter');
  assert.equal(describeDifference(cyl(), cyl()), 'the same length, width and weight');
});
test('barrels are drawn exactly to scale', () => {
  const xs = outlinePath(cyl(), 6).match(/-?\d+\.\d+(?=,)/g).map(Number);
  assert.equal(Math.max(...xs) - Math.min(...xs), 300);
  assert.match(barrel(cyl({ image: 'x.webp' }), 6), /width:300\.00px;height:42\.00px/);
});
test('text from data is escaped', () => assert.doesNotMatch(barrel(cyl({ name: '"><script>', image: 'x' }), 6), /<script>/));

const set = [cyl({ shape: 'Straight', balance: 'Centre' }), cyl({ id: 'b', brand: 'Y', listOrder: 2, length: 44, shape: 'Bomb', balance: 'Front', mine: { fav: true } }), cyl({ id: 'c', listOrder: 3, length: null, diameter: null })];
const ids = (f) => apply(set, { ...emptyFilters(), ...f }).map((d) => d.id).join('');
test('filters combine, and unknown sizes sort last', () => {
  assert.equal(ids({}), 'abc');
  assert.equal(ids({ sort: 'long' }), 'abc');
  assert.equal(ids({ sort: 'short' }), 'bac');
  assert.equal(ids({ facets: { brand: ['X'], shape: ['Bomb'] } }), '');
  assert.equal(ids({ facets: { shape: ['Bomb', 'Straight'] } }), 'ab');
  assert.equal(ids({ ranges: { length: [40, 45] } }), 'b');
  assert.equal(ids({ fav: true }), 'b');
  assert.equal(ids({ q: 'y bomb' }), 'b');
  const oc = [cyl({ name: 'O’Connor' })];
  for (const q of ["o'connor", 'O’Connor']) assert.equal(apply(oc, { ...emptyFilters(), q }).length, 1, 'either kind of apostrophe');
});
test('facet counts ignore their own facet but respect the others', () => {
  const f = { ...emptyFilters(), facets: { shape: ['Bomb'] } };
  assert.deepEqual(facetCounts(set, f, 'shape').map((x) => [x.value, x.count]), [['Bomb', 1], ['Straight', 1]]);
  assert.equal(facetCounts(set, f, 'brand').find((x) => x.value === 'X').count, 0);
  assert.equal(activeCount(f), 1);
  assert.deepEqual(bounds(set, 'length'), [44, 50]);
});

test('a shop dart matches every weight it comes in, an owned one only its own', () => {
  const variants = [{ weight: 22 }, { weight: 24 }];
  const f = (w) => ({ ...emptyFilters(), facets: { weight: [w] } });
  const shop = { forSale: true, weight: 22, variants, gripFeatures: [] };
  assert.ok(matches(shop, f('24g')));
  assert.ok(!matches(shop, f('26g')));
  assert.ok(!matches({ ...shop, forSale: false }, f('24g')));
});
test('a finger stays the same distance from the front of every barrel', () => {
  const long = cyl(), short = cyl({ length: 40, diameter: 8 });
  const thumb = fingerAt(long, 28, 1.75, -1);
  assert.deepEqual(gripOn(long, { thumb }), [{ key: 'thumb', at: 28, y: 1.75, from: -1 }]);
  assert.deepEqual(gripOn(short, { thumb }), [{ key: 'thumb', at: 28, y: 2, from: -1 }], 'and as far up the fatter barrel');
  const ats = (f, d, len) => gripOn(d, Object.fromEntries(f.map((at, i) => [i, { at, v: 0, from: 1 }])), len).map((x) => x.at);
  assert.deepEqual(ats([10, 20, 41], short, 50), [6, 16, 37], 'the hand moves forward to keep the last finger on, up to 6 mm from the nose');
  assert.deepEqual(ats([14, 24, 41], short, 50), [7, 17, 34], 'far enough to sit half a fingertip in');
  assert.deepEqual(ats([3, 20, 45], short, 50), [3, 20, 45], 'the front finger never gets pushed off the nose');
  assert.deepEqual(ats([-4, 20, 30], short, 50), [-4, 20, 30], 'a finger on the point stays there');
  assert.deepEqual(ats([-4], short, 50), [-4]);
});
test('a finger swaps sides only once it is clear of the barrel', () => {
  assert.equal(fingerAt(cyl(), 20, 3, -1).from, -1);
  assert.equal(fingerAt(cyl(), 20, 9, -1).from, 1);
  assert.equal(fingerAt(cyl(), 20, -9, 1).from, -1);
  assert.equal(fingerAt(cyl(), 20, 9, 1).v, 1, 'and never leaves it');
});
