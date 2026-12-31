// Encrypts the private copy's photos into locked/, which is safe to commit. Run build:private first.
// The team password goes in private/photo-password.txt (ignored by git). Never write it anywhere else.
// Pictures that haven't changed are left alone. A new password locks everything again, and everyone has to
// type it. Anyone who kept the old files can still open those with the old password.
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { SHOPS } from '../js/shops.js';
import { ITERATIONS, keyFor, seal, tidy, toBytes, unseal } from '../js/locked.js';

const root = new URL('..', import.meta.url);
const site = new URL('private/site/', root), out = new URL('locked/', root);
const password = await readFile(new URL('private/photo-password.txt', root), 'utf8');
if (tidy(password).length < 20) throw new Error('Use at least five random words. Anyone can download the files and guess.');

const names = new Map(); // name in locked/ -> file in private/site/
const list = { barrels: [], photos: {} };
const add = (name, path) => { if (names.has(name)) throw new Error(`Two pictures are called ${name}`); names.set(name, path); };
for (const file of ['darts', ...Object.keys(SHOPS)]) {
  for (const d of JSON.parse(await readFile(new URL(`data/${file}.json`, site), 'utf8')).darts) {
    if (!d.image) continue;
    add(d.id, d.image);
    list.barrels.push(d.id);
    if (d.photos) list.photos[d.id] = d.photos.map(({ src, ...rest }, i) => { add(`${d.id}-photo-${i + 1}`, src); return { ...rest, name: `${d.id}-photo-${i + 1}` }; });
  }
}

await mkdir(out, { recursive: true });
const b64 = (a) => Buffer.from(a).toString('base64');
const before = JSON.parse(await readFile(new URL('index.json', out), 'utf8').catch(() => 'null'));
let salt = before ? toBytes(before.salt) : null;
let key = before && before.iterations === ITERATIONS ? await keyFor(password, salt, ITERATIONS) : null;
let index = key && await unseal(key, 'index', toBytes(before.index)).then((x) => Buffer.from(x).toString(), () => null);
if (!index) {
  salt = crypto.getRandomValues(new Uint8Array(16));
  key = await keyFor(password, salt, ITERATIONS);
}
let changed = 0;
for (const [name, path] of names) {
  const plain = await readFile(new URL(path, site));
  const file = new URL(`${name}.bin`, out);
  const old = index && await readFile(file).then((x) => unseal(key, name, new Uint8Array(x))).catch(() => null);
  if (old && plain.equals(Buffer.from(old))) continue;
  await writeFile(file, await seal(key, name, plain));
  changed++;
}
if (index !== JSON.stringify(list)) {
  const sealed = await seal(key, 'index', new TextEncoder().encode(JSON.stringify(list)));
  await writeFile(new URL('index.json', out), `${JSON.stringify({ iterations: ITERATIONS, salt: b64(salt), index: b64(sealed) })}\n`);
}
for (const f of await readdir(out)) if (f.endsWith('.bin') && !names.has(f.slice(0, -4))) await rm(new URL(f, out));
console.log(`${names.size} pictures in locked/, ${changed} new or changed`);
