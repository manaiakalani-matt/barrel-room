// Guards the files in data/. If you add a dart and something is missing or implausible, this says so.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SHAPES, SAMPLES, volume, presetProfile } from '../js/geometry.js';
import { SHOPS, fill, distinct } from '../js/shops.js';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url)));
const { darts } = read('data/darts.json');
const files = Object.keys(SHOPS).map((k) => read(`data/${k}.json`));
const known = new Map([...darts, ...files.flatMap((s) => s.darts)].map((d) => [d.id, d]));
const shops = files.map((s) => ({ ...s, darts: s.darts.map((d) => fill(d, (id) => known.get(id))) }));
const profiles = Object.assign({}, ...['', ...Object.keys(SHOPS).map((k) => `${k}-`)].map((k) => read(`data/${k}profiles.json`)));
const isTeam = (d) => d.id.startsWith('boys-'); // on The Boys Rack, so from any shop
const everyDart = [...darts, ...shops.flatMap((s) => s.darts)];

test('no photos in the public folder', () => assert.deepEqual(readdirSync(new URL('../assets', import.meta.url)), ['fonts']));

test('ids are unique and safe in a link', () => {
  assert.equal(new Set(everyDart.map((d) => d.id)).size, everyDart.length);
  everyDart.forEach((d) => assert.match(d.id, /^[a-z0-9-]+$/));
});

for (const d of everyDart) {
  test(`${d.brand} ${d.name}`, () => {
    assert.ok(d.brand && d.name && d.weight && d.summary);
    assert.doesNotMatch([d.name, d.summary, ...d.notes].join(' '), /'/, 'use ’ in text, like the rest of the app');
    assert.match(d.colour.field, /^#[0-9a-f]{6}$/i);
    assert.match(d.colour.ink, /^#[0-9a-f]{6}$/i);
    assert.ok(contrast(d.colour.field, d.colour.ink) >= 4.5, 'text must be readable on the colour');
    d.sources.forEach((s) => (d.custom && s.url === null ? assert.ok(s.name) : assert.match(s.url, /^https:\/\//)));
    assert.ok(d.length > 30 && d.length < 65, 'length in mm');
    assert.ok(d.diameter > 5 && d.diameter < 10, 'diameter in mm');
    assert.ok(SHAPES.includes(d.shape), `shape must be one of ${SHAPES}`);
    // A custom dart has no published balance, and Target rarely gives one, so it may be unknown.
    assert.ok(['Front', 'Centre', 'Rear', ...(d.custom || d.shop || d.notes.some((n) => /balance/.test(n)) ? [null] : [])].includes(d.balance));
    assert.ok(d.sources.length, 'needs a source');
    const own = d.variants.find((v) => v.weight === d.weight);
    assert.deepEqual([own.length, own.diameter], [d.length, d.diameter], 'headline size must match its own weight in variants');
    const heavier = d.variants.filter((v) => v.length).sort((a, b) => a.weight - b.weight);
    heavier.slice(1).forEach((v, i) => assert.ok(v.length * v.diameter ** 2 >= heavier[i].length * heavier[i].diameter ** 2, 'heavier versions should be bigger'));
    if (d.shop) {
      if (isTeam(d)) assert.match(d.shop.url, /^https:\/\//); else assert.match(d.shop.handle, /^[a-z0-9-]+$/);
      // The owner doesn't want prices or stock in the app.
      assert.deepEqual(Object.keys(d.shop), isTeam(d) ? ['name', 'url'] : ['handle']);
      assert.ok(d.variants.every((v) => !('stock' in v)), 'no stock');
    }
    // Photos stay out of this public repo. Every barrel is drawn from its outline and colours.
    assert.ok(!d.image && !d.photos, 'no photos in the public data');
    const { r, e, at, c } = profiles[d.same || d.id];
    assert.ok(c.length > 1 && c.every((x) => /^#[0-9a-f]{6}$/.test(x)));
    assert.ok(at.length === c.length && at[0] === 0 && at.every((x, i) => !i || x > at[i - 1]) && at.at(-1) < 1000, 'bands run from nose to rear');
    assert.ok(e.length === 361 && Math.max(...e) === 1);
    r.forEach((v, i) => assert.ok(Math.abs(v - e[i * 3]) < 0.06, 'the drawing has the same shape as the outline used for measuring'));
    assert.equal(r.length, SAMPLES);
    assert.ok(Math.max(...r) <= 1.001 && Math.max(...r) > 0.98 && Math.min(...r) > 0.2);
  });

  if (d.tungsten) test(`${d.name}: outline, size and tungsten agree with the weight`, () => {
    // Solid barrel at roughly the alloy's density. Real ones are drilled, so they weigh a bit less than this.
    const density = { 50: 0.0125, 80: 0.0150, 85: 0.0160, 90: 0.0171, 95: 0.0180, 97.5: 0.0185 }[d.tungsten];
    const solid = volume({ ...d, profile: profiles[d.same || d.id].r }) * density;
    assert.ok(solid / d.weight > 0.95 && solid / d.weight < 1.28, `solid weight ${solid.toFixed(1)} g against ${d.weight} g`);
  });
}

test('each shop shelf says where and when it was checked', () => shops.forEach(({ shop, darts: list }) => {
  assert.match(shop.checked, /^\d{4}-\d\d-\d\d$/);
  if (list.every(isTeam)) return; // not a shop
  assert.ok(shop.name && shop.list && shop.path);
  assert.match(shop.url, /^https:\/\//);
}));

test('the Target shelf is only tungsten darts with Swiss Points', () => {
  const target = read('data/target.json').darts;
  assert.ok(target.length > 100);
  target.forEach((d) => {
    assert.equal(d.point.system, 'Swiss Point', d.id);
    assert.ok(d.tungsten >= 50, d.id);
  });
});

test('no maker\'s shelf has a dart that is already on the rack', () => {
  const owned = new Set(darts.map((d) => d.id));
  ['target', 'shot'].flatMap((k) => read(`data/${k}.json`).darts).forEach((d) => assert.ok(!owned.has(d.id.replace(/^(target|shot)-/, '')), d.id));
});

test('the Dart Depot shelf is only darts whose points can be swapped', () => {
  const depot = shops[Object.keys(SHOPS).indexOf('depot')].darts;
  assert.ok(depot.length > 50);
  depot.forEach((d) => {
    assert.ok(['Swiss Point', 'Switch Point', 'Quick Point', 'Turbo Point', 'Ax Point'].includes(d.point.system), d.id);
    assert.ok(d.tungsten >= 50, d.id);
  });
});

test('Dart Depot sizes are the maker\'s, or say why not', () => shops[Object.keys(SHOPS).indexOf('depot')].darts.filter((d) => !d.same).forEach((d) => {
  const maker = d.brand.startsWith('Target') ? 'Target Darts' : d.brand;
  const [first] = d.sources;
  assert.ok((first.name === maker && first.covers.startsWith('Sizes')) || d.notes.some((n) => /^(Size|Width):/.test(n)), d.id);
}));

test('a dart sold in two shops points at a full entry and sells weights it has', () => files.flatMap((s) => s.darts).filter((d) => d.same).forEach((d) => {
  const o = known.get(d.same);
  assert.ok(o && !o.same, `${d.id}: ${d.same} must be a full entry`);
  assert.ok(!profiles[d.id], 'it uses the outline of the original');
  assert.ok(d.weights.includes(d.weight) && d.weights.every((w) => o.variants.some((v) => v.weight === w && v.length)), d.id);
  // Written for the owner's rack, so it would mention their other darts.
  if (darts.includes(o)) assert.ok(d.summary, `${d.id} needs its own summary`);
  assert.ok(!distinct([d, o]).includes(d));
}));

test('preset shapes are valid profiles', () => SHAPES.forEach((s) => {
  const p = presetProfile(s);
  assert.equal(p.length, SAMPLES);
  assert.ok(Math.max(...p) > 0.99 && Math.max(...p) <= 1);
}));

function contrast(a, b) {
  const L = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
  const [x, y] = [L(a), L(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
