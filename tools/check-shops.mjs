// Refreshes prices and stock for the shop shelves, from each shop's public product list.
//   npm run check-shops                 every shop: show what changed and save it
//   npm run check-shops -- shot         one shop
//   npm run check-shops -- --dry        only show what changed
// Shot's shop publishes a product list. Target's doesn't, so its shelf is skipped: see "Refreshing Target" in
// docs/DATA.md.
// It changes price, usual price, stock and the date checked, nothing else. Sizes and descriptions stay as reviewed.
import { readFile, writeFile } from 'node:fs/promises';
import { SHOPS } from '../js/shops.js';

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const wanted = args.filter((a) => a !== '--dry');
const unknown = wanted.find((k) => !SHOPS[k]);
if (unknown) throw new Error(`No shop called ${unknown}. Use one of: ${Object.keys(SHOPS).join(', ')}`);

for (const key of wanted.length ? wanted : Object.keys(SHOPS)) await check(key);

// A dart outside the range, such as the Zen Juji, isn't in the list, so ask for its own page. This one gives cents.
async function single(db, d) {
  const r = await fetch(`${db.shop.url}${db.shop.path}${d.shop.handle}.js`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`${db.shop.name} answered ${r.status}. Its file was not changed.`);
  const p = await r.json();
  return { ...p, variants: p.variants.map((v) => ({ ...v, price: v.price / 100, compare_at_price: v.compare_at_price / 100 })) };
}

async function check(key) {
  const file = new URL(`../data/${key}.json`, import.meta.url);
  const db = JSON.parse(await readFile(file, 'utf8'));
  if (db.shop.path !== '/products/') {
    console.log(`\n${db.shop.name}\n  Skipped: no public product list. Last checked ${db.shop.checked}. See docs/DATA.md.`);
    return;
  }
  const found = new Map();
  for (let page = 1; page < 10; page++) {
    const r = await fetch(`${db.shop.url}/collections/${db.shop.list}/products.json?limit=250&page=${page}`);
    if (!r.ok) throw new Error(`${db.shop.name} answered ${r.status}. Its file was not changed.`);
    const { products } = await r.json();
    if (!products.length) break;
    products.forEach((p) => found.set(p.handle, p));
  }
  if (!found.size) throw new Error(`${db.shop.name} returned no products. Its file was not changed.`);

  console.log(`\n${db.shop.name}`);
  const say = (d, text) => console.log(`  ${d.brand} ${d.name}: ${text}`);
  for (const d of db.darts) {
    const p = found.get(d.shop.handle) || await single(db, d);
    if (!p) {
      say(d, 'no longer listed. Consider removing it.');
      d.variants.forEach((v) => { v.stock = false; });
      continue;
    }
    const price = +p.variants[0].price;
    if (price !== d.shop.price) say(d, `$${d.shop.price} is now $${price}`);
    d.shop.price = price;
    const was = +p.variants[0].compare_at_price;
    if (was > price) d.shop.was = was; else delete d.shop.was;
    for (const v of d.variants) {
      // A dart sold in a single weight may have one unnamed option.
      const option = p.variants.find((x) => parseFloat(x.title) === v.weight) || (d.variants.length === 1 ? p.variants[0] : null);
      const stock = !!option?.available;
      if (stock !== v.stock) say(d, `${v.weight}g is now ${stock ? 'in stock' : 'sold out'}`);
      v.stock = stock;
    }
    const shown = d.variants.find((v) => v.weight === d.weight);
    if (!shown.stock && d.variants.some((v) => v.stock && v.length)) {
      say(d, `the weight shown first (${d.weight}g) is sold out. Pick another: set weight, length, diameter and sku.`);
    }
  }
  // The Shot shelf is meant to be the whole Turbo Point range, so point out anything new.
  if (key === 'shot') {
    const have = new Set(db.darts.map((d) => d.shop.handle));
    [...found.values()].filter((p) => !have.has(p.handle)).forEach((p) => console.log(`  New in the range, not in the app yet: ${p.title}`));
  }
  db.shop.checked = new Date().toISOString().slice(0, 10);
  if (!dry) await writeFile(file, `${JSON.stringify(db, null, 2)}\n`);
  console.log(`  Checked ${db.darts.length} darts.`);
}
