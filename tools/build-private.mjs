// Writes private/site/: only the files that differ in the private copy, which shows photo cut-outs on the
// shop shelves. private/ is ignored by git, so shop photos never reach this public repo.
// Needs private/barrels/*.webp, which tools/cutout.py writes.
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { SHOPS } from '../js/shops.js';

const root = new URL('..', import.meta.url);
const out = new URL('private/site/', root);
await mkdir(new URL('data/', out), { recursive: true });
for (const key of Object.keys(SHOPS)) {
  await mkdir(new URL(`assets/${key}/`, out), { recursive: true });
  const db = JSON.parse(await readFile(new URL(`data/${key}.json`, root), 'utf8'));
  for (const d of db.darts) {
    await copyFile(new URL(`private/barrels/${d.id}.webp`, root), new URL(`assets/${key}/${d.id}.webp`, out));
    d.image = `assets/${key}/${d.id}.webp`;
  }
  await writeFile(new URL(`data/${key}.json`, out), JSON.stringify(db, null, 2));
  console.log(`${db.darts.length} cut-outs for ${db.shop.name}`);
}
console.log('private/site/ is ready. Copy it over the public files, in a private place only.');
