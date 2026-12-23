// Makes dist-public/: the same app with every photo and photo cut-out removed.
// Barrels are then drawn from data/profiles.json. The live site is served from the repo root and does
// include photos. This copy is the fallback if they ever have to come down.
import { cp, rm, mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('..', import.meta.url);
const out = new URL('dist-public/', root);
await rm(out, { recursive: true, force: true });
await mkdir(new URL('assets/', out), { recursive: true });
for (const p of ['index.html', 'css', 'js', 'data', 'assets/fonts']) await cp(new URL(p, root), new URL(p, out), { recursive: true });

const file = new URL('data/darts.json', out);
const db = JSON.parse(await readFile(file, 'utf8'));
for (const d of db.darts) { delete d.image; delete d.photos; }
await writeFile(file, JSON.stringify(db, null, 2));
console.log('dist-public/ is ready: no photos inside.');
