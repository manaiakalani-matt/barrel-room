// The photos in locked/ must be unreadable without the team password, and the password must never be here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { ITERATIONS, keyFor, photosOf, seal, tidy, toBytes, unseal } from '../js/locked.js';
import { SHOPS } from '../js/shops.js';

const root = new URL('..', import.meta.url);
const file = (p) => readFileSync(new URL(p, root));
const bins = readdirSync(new URL('locked', root)).filter((f) => f !== 'index.json');
const index = JSON.parse(file('locked/index.json'));
const salt = new Uint8Array(16);

test('a picture opens with its password and name, and nothing else', async () => {
  const key = await keyFor('one two three', salt, 1000), data = new Uint8Array([1, 2, 3]);
  const box = await seal(key, 'a', data);
  assert.deepEqual(new Uint8Array(await unseal(key, 'a', box)), data);
  await assert.rejects(unseal(key, 'b', box));
  await assert.rejects(keyFor('one two four', salt, 1000).then((k) => unseal(k, 'a', box)));
  assert.notDeepEqual(await seal(key, 'a', data), box, 'never the same twice');
});
test('capitals, spaces and hyphens in the password don’t matter', () => assert.equal(tidy(' One-two  THREE\n'), 'onetwothree'));
test('nothing is offered while locked', () => assert.deepEqual(photosOf('kestrel'), {}));

test('locked files show nothing about the pictures', () => {
  assert.deepEqual(Object.keys(index).sort(), ['index', 'iterations', 'salt']);
  assert.ok(index.iterations >= ITERATIONS && ITERATIONS >= 600_000);
  assert.equal(toBytes(index.salt).length, 16);
  assert.ok(toBytes(index.salt).some(Boolean));
  const starts = new Set();
  bins.forEach((f) => {
    assert.match(f, /^[a-z0-9-]+\.bin$/);
    const b = file(`locked/${f}`);
    assert.ok(!b.subarray(0, 64).includes('RIFF') && !b.subarray(0, 64).includes('WEBP'), `${f} is not locked`);
    starts.add(b.subarray(0, 12).toString('hex'));
  });
  assert.equal(starts.size, bins.length, 'each file needs its own starting value');
});
test('every full dart has a locked cut-out', () => ['darts', ...Object.keys(SHOPS)]
  .flatMap((f) => JSON.parse(file(`data/${f}.json`)).darts).filter((d) => !d.same)
  .forEach((d) => assert.ok(bins.includes(`${d.id}.bin`), d.id)));

// Only on a machine that has the password.
const secret = new URL('private/photo-password.txt', root);
test('the password opens the photos and is in no tracked or new file', { skip: !existsSync(secret) }, async () => {
  const password = readFileSync(secret, 'utf8');
  const key = await keyFor(password, toBytes(index.salt), index.iterations);
  const list = JSON.parse(new TextDecoder().decode(await unseal(key, 'index', toBytes(index.index))));
  const all = [...list.barrels, ...Object.values(list.photos).flat().map((p) => p.name)];
  assert.deepEqual(all.map((n) => `${n}.bin`).sort(), bins.sort());
  for (const n of all) assert.equal(Buffer.from(await unseal(key, n, new Uint8Array(file(`locked/${n}.bin`)))).toString('latin1', 0, 4), 'RIFF', n);
  execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).trim().split('\n').filter((f) => !f.endsWith('.bin') && existsSync(new URL(f, root)))
    .forEach((f) => assert.ok(!tidy(file(f).toString()).includes(tidy(password)), `${f} contains the password`));
});
