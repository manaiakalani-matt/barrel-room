// Refreshes prices and stock in data/depot.json from The Dart Depot's public product list.
//   npm run check-depot            show what changed and save it
//   npm run check-depot -- --dry   only show what changed
// It changes price, stock and the date checked, nothing else. Sizes and descriptions stay as reviewed.
import { readFile, writeFile } from 'node:fs/promises';

const file = new URL('../data/depot.json', import.meta.url);
const db = JSON.parse(await readFile(file, 'utf8'));
const found = new Map();
for (let page = 1; page < 10; page++) {
  const r = await fetch(`${db.shop.url}/collections/darts/products.json?limit=250&page=${page}`);
  if (!r.ok) throw new Error(`The shop answered ${r.status}. Nothing was changed.`);
  const { products } = await r.json();
  if (!products.length) break;
  products.forEach((p) => found.set(p.handle, p));
}
if (!found.size) throw new Error('The shop returned no products. Nothing was changed.');

const say = (d, text) => console.log(`${d.brand} ${d.name}: ${text}`);
for (const d of db.darts) {
  const p = found.get(d.shop.handle);
  if (!p) {
    say(d, 'no longer listed. Consider replacing it.');
    d.variants.forEach((v) => { v.stock = false; });
    continue;
  }
  const price = +p.variants[0].price;
  if (price !== d.shop.price) {
    say(d, `$${d.shop.price} is now $${price}`);
    d.shop.price = price;
  }
  for (const v of d.variants) {
    const stock = !!p.variants.find((x) => parseFloat(x.title) === v.weight)?.available;
    if (stock !== v.stock) {
      say(d, `${v.weight}g is now ${stock ? 'in stock' : 'sold out'}`);
      v.stock = stock;
    }
  }
  if (!d.variants.find((v) => v.weight === d.weight).stock) {
    say(d, `the weight shown first (${d.weight}g) is sold out. Pick another: set weight, length and diameter.`);
  }
}
db.shop.checked = new Date().toISOString().slice(0, 10);
if (!process.argv.includes('--dry')) await writeFile(file, `${JSON.stringify(db, null, 2)}\n`);
console.log(`Checked ${db.darts.length} darts.`);
