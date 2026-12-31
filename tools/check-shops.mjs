// Lists darts that have joined or left Shot's Turbo Point range, or The Dart Depot's darts with swappable points,
// since the app was updated. It changes nothing.
//   npm run check-shops
// Target has no public product list, so its shelf can't be checked this way. See "Refreshing Target" in docs/DATA.md.
import { readFile } from 'node:fs/promises';

// What belongs on each shelf. Shot's list is the range itself. The Dart Depot's has everything, so look for the point systems.
const SYSTEMS = /swiss points?|switch points?|quick points?|turbo points?|ax points?/i;
const CHECKS = { shot: () => true, depot: (p) => SYSTEMS.test(`${p.title} ${p.body_html}`) };
// Dart Depot darts that mention a point system but have fixed points.
const NOT_SWAPPABLE = /fallon-sherrock|emma-paton/;

for (const [key, belongs] of Object.entries(CHECKS)) {
  const { shop, darts } = JSON.parse(await readFile(new URL(`../data/${key}.json`, import.meta.url), 'utf8'));
  const found = new Map();
  for (let page = 1; page < 10; page++) {
    const r = await fetch(`${shop.url}/collections/${shop.list}/products.json?limit=250&page=${page}`);
    if (!r.ok) throw new Error(`${shop.name} answered ${r.status}. ${r.status === 429 ? 'Too many requests: wait a few minutes.' : ''}`);
    const { products } = await r.json();
    if (!products.length) break;
    products.filter((p) => belongs(p) && !NOT_SWAPPABLE.test(p.handle)).forEach((p) => found.set(p.handle, p.title));
  }
  if (!found.size) throw new Error(`${shop.name} returned no products.`);

  // A dart outside the range, such as the Zen Juji, was never in this list.
  const ours = darts.filter((d) => d.point?.system !== 'Fixed');
  const have = new Set(ours.map((d) => d.shop.handle));
  const added = [...found].filter(([handle]) => !have.has(handle)).map(([, title]) => title);
  const gone = ours.filter((d) => !found.has(d.shop.handle)).map((d) => d.name || d.id);
  added.forEach((x) => console.log(`${shop.name}, not in the app yet: ${x}`));
  gone.forEach((n) => console.log(`${shop.name}, no longer listed: ${n}`));
  console.log(`${shop.name}: checked ${ours.length} darts. ${added.length + gone.length ? '' : 'Nothing has changed.'}`.trim());
}
