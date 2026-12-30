// Writes private/site/: only the files that differ in the private copy, which shows photo cut-outs on the
// Dart Depot shelf. private/ is ignored by git, so shop photos never reach this public repo.
// Needs private/barrels/*.webp, which tools/cutout.py writes.
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('..', import.meta.url);
const out = new URL('private/site/', root);
await mkdir(new URL('data/', out), { recursive: true });
await mkdir(new URL('assets/depot/', out), { recursive: true });
const db = JSON.parse(await readFile(new URL('data/depot.json', root), 'utf8'));
for (const d of db.darts) {
  await copyFile(new URL(`private/barrels/${d.id}.webp`, root), new URL(`assets/depot/${d.id}.webp`, out));
  d.image = `assets/depot/${d.id}.webp`;
}
await writeFile(new URL('data/depot.json', out), JSON.stringify(db, null, 2));
console.log(`private/site/ is ready with ${db.darts.length} cut-outs. Copy it over the public files, in a private place only.`);
