// Writes private/site/: only the files that differ in the owner's private copy, which shows photos.
// private/ is ignored by git, so photos never reach this public repo. It needs:
//   private/barrels/*.webp   every cut-out, written by tools/cutout.py
//   private/photos/*.webp and private/photos.json   product photos of the owner's darts, and their credits
import { copyFile, cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { SHOPS } from '../js/shops.js';

const root = new URL('..', import.meta.url);
const out = new URL('private/site/', root);
const read = async (p) => JSON.parse(await readFile(new URL(p, root), 'utf8'));
await mkdir(new URL('data/', out), { recursive: true });

async function shelf(file, folder, extra = () => {}) {
  await mkdir(new URL(`assets/${folder}/`, out), { recursive: true });
  const db = await read(`data/${file}.json`);
  for (const d of db.darts) {
    if (d.same) continue; // it uses the original's picture
    await copyFile(new URL(`private/barrels/${d.id}.webp`, root), new URL(`assets/${folder}/${d.id}.webp`, out));
    d.image = `assets/${folder}/${d.id}.webp`;
    extra(d);
  }
  await writeFile(new URL(`data/${file}.json`, out), JSON.stringify(db, null, 2));
  console.log(`${db.darts.filter((d) => d.image).length} cut-outs in assets/${folder}`);
}
const photos = await read('private/photos.json');
await shelf('darts', 'barrels', (d) => { if (photos[d.id]) d.photos = photos[d.id]; });
await cp(new URL('private/photos/', root), new URL('assets/photos/', out), { recursive: true });
for (const key of Object.keys(SHOPS)) await shelf(key, key);
console.log('private/site/ is ready. Copy it over the public files, in a private place only.');
