// Guards data/darts.json. If you add a dart and something is missing or implausible, this says so.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { SHAPES, SAMPLES, volume, presetProfile } from '../js/geometry.js';
import { SHOPS } from '../js/shops.js';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url)));
const { darts } = read('data/darts.json');
const shops = Object.keys(SHOPS).map((k) => read(`data/${k}.json`));
const profiles = Object.assign({}, ...['', ...Object.keys(SHOPS).map((k) => `${k}-`)].map((k) => read(`data/${k}profiles.json`)));
const everyDart = [...darts, ...shops.flatMap((s) => s.darts)];
const here = (p) => existsSync(new URL(`../${p}`, import.meta.url));

test('ids are unique and safe in a link', () => {
  assert.equal(new Set(everyDart.map((d) => d.id)).size, everyDart.length);
  everyDart.forEach((d) => assert.match(d.id, /^[a-z0-9-]+$/));
});

for (const d of everyDart) {
  test(`${d.brand} ${d.name}`, () => {
    assert.ok(d.brand && d.name && d.weight && d.summary);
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
      // Shop photos stay out of this public repo. These barrels are drawn from the outline and colours.
      assert.ok(!d.image && !d.photos, 'no shop photos in the public data');
      assert.ok(profiles[d.id].c.every((c) => /^#[0-9a-f]{6}$/.test(c)));
      assert.match(d.shop.handle, /^[a-z0-9-]+$/);
      assert.ok(d.shop.price > 0 && (!d.shop.was || d.shop.was > d.shop.price), 'has a price, and the usual price is higher');
      const canBuy = d.variants.filter((v) => v.stock && v.length);
      assert.ok(own.stock || !canBuy.length, 'the weight shown first is in stock, unless every weight is sold out');
    } else {
      assert.ok(here(d.image), d.image);
      d.photos.forEach((p) => assert.ok(here(p.src), p.src));
    }
    const r = profiles[d.id].r;
    assert.equal(r.length, SAMPLES);
    assert.ok(Math.max(...r) <= 1.001 && Math.max(...r) > 0.98 && Math.min(...r) > 0.2);
  });

  if (d.tungsten) test(`${d.name}: outline, size and tungsten agree with the weight`, () => {
    // Solid barrel at roughly the alloy's density. Real ones are drilled, so they weigh a bit less than this.
    const density = { 50: 0.0125, 80: 0.0150, 85: 0.0160, 90: 0.0171, 95: 0.0180, 97.5: 0.0185 }[d.tungsten];
    const solid = volume({ ...d, profile: profiles[d.id].r }) * density;
    assert.ok(solid / d.weight > 0.95 && solid / d.weight < 1.28, `solid weight ${solid.toFixed(1)} g against ${d.weight} g`);
  });
}

test('each shop shelf says where and when it was checked', () => shops.forEach(({ shop }) => {
  assert.ok(shop.name && shop.list && shop.path);
  assert.ok(shop.currency === 'NZD' || (shop.nzd > 0 && shop.nzdDate), 'another currency needs a dated New Zealand rate');
  assert.match(shop.url, /^https:\/\//);
  assert.match(shop.checked, /^\d{4}-\d\d-\d\d$/);
}));

test('the Target shelf is only tungsten darts with Swiss Points', () => {
  const target = read('data/target.json').darts;
  assert.ok(target.length > 100);
  target.forEach((d) => {
    assert.equal(d.point.system, 'Swiss Point', d.id);
    assert.ok(d.tungsten >= 50, d.id);
  });
});

test('no shop sells a dart that is already on the rack', () => {
  const owned = new Set(darts.map((d) => d.id));
  shops.flatMap((s) => s.darts).forEach((d) => assert.ok(!owned.has(d.id.replace(/^(target|shot)-/, '')), d.id));
});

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
