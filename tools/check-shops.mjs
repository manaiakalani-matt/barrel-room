// Lists darts that have joined or left Shot's Turbo Point range since the app was updated. It changes nothing.
//   npm run check-shops
// Target has no public product list, so its shelf can't be checked this way. See "Refreshing Target" in docs/DATA.md.
import { readFile } from 'node:fs/promises';

const { shop, darts } = JSON.parse(await readFile(new URL('../data/shot.json', import.meta.url), 'utf8'));
const found = new Map();
for (let page = 1; page < 10; page++) {
  const r = await fetch(`${shop.url}/collections/${shop.list}/products.json?limit=250&page=${page}`);
  if (!r.ok) throw new Error(`${shop.name} answered ${r.status}. ${r.status === 429 ? 'Too many requests: wait a few minutes.' : ''}`);
  const { products } = await r.json();
  if (!products.length) break;
  products.forEach((p) => found.set(p.handle, p.title));
}
if (!found.size) throw new Error(`${shop.name} returned no products.`);

// A dart outside the range, such as the Zen Juji, was never in this list.
const ours = darts.filter((d) => d.point.system === 'Turbo Point');
const have = new Set(ours.map((d) => d.shop.handle));
const added = [...found].filter(([handle]) => !have.has(handle)).map(([, title]) => title);
const gone = ours.filter((d) => !found.has(d.shop.handle)).map((d) => d.name);
added.forEach((t) => console.log(`New in the range, not in the app yet: ${t}`));
gone.forEach((n) => console.log(`No longer in the range: ${n}`));
console.log(`Checked ${ours.length} darts. ${added.length + gone.length ? '' : 'Nothing has changed.'}`.trim());
