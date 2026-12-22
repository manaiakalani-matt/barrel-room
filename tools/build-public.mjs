// Makes dist-public/: the same app with every manufacturer photo and photo cut-out removed.
// Barrels are then drawn from data/profiles.json. Use this, never the repo root, for a public site.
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
console.log('dist-public/ is ready: no manufacturer photos inside.');
