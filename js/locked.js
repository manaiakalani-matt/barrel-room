// The makers' photos, for the owner's team only. They are in locked/, encrypted, so the files are no use
// without the team password. Without it the site shows drawings.
//
//   locked/index.json   how to turn the password into a key, and an encrypted list of what there is
//   locked/<name>.bin   one encrypted picture
//
// The password is never stored. The key made from it is kept in this browser, in a form that can't be read out.
// tools/lock-photos.mjs makes the files, using the same functions as the page.
export const ITERATIONS = 1_000_000; // slows down anyone guessing passwords against the downloaded files
const crypt = globalThis.crypto?.subtle;
const text = new TextEncoder();

/** Capitals, spaces and hyphens don't matter, so phones can't trip people up. */
export const tidy = (password) => (password.toLowerCase().match(/[a-z0-9]+/g) || []).join('');
export const toBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

export async function keyFor(password, salt, iterations) {
  const raw = await crypt.importKey('raw', text.encode(tidy(password)), 'PBKDF2', false, ['deriveKey']);
  return crypt.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
// The name is sealed in too, so files can't be swapped around.
export async function seal(key, name, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = new Uint8Array(await crypt.encrypt({ name: 'AES-GCM', iv, additionalData: text.encode(name) }, key, data));
  const out = new Uint8Array(12 + body.length);
  out.set(iv);
  out.set(body, 12);
  return out;
}
export const unseal = (key, name, data) =>
  crypt.decrypt({ name: 'AES-GCM', iv: data.slice(0, 12), additionalData: text.encode(name) }, key, data.slice(12));

// ---- in the page ------------------------------------------------------------------------------
let lock = null;   // locked/index.json
let key = null;
let list = null;   // { barrels: [dart id], photos: { [dart id]: [{ name, w, h, credit }] } }
const loading = new Map(); // name -> promise of a blob address
const ready = new Map();   // name -> blob address

export const hasLock = () => !!lock;
export const isOpen = () => !!list;
/** What to add to a dart: the name of its cut-out, and its product photos. */
export const photosOf = (id) => (list ? { photo: list.barrels.includes(id) ? id : null, photos: list.photos[id] || [] } : {});
export const readyPhoto = (name) => ready.get(name);

const keep = (mode, act) => new Promise((ok, no) => {
  const open = indexedDB.open('barrel-room', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('keys');
  open.onerror = () => no(open.error);
  open.onsuccess = () => {
    const r = act(open.result.transaction('keys', mode).objectStore('keys'));
    r.onsuccess = () => { ok(r.result); open.result.close(); };
    r.onerror = () => no(r.error);
  };
});
const forget = () => keep('readwrite', (s) => s.delete('photos')).catch(() => {});

async function openWith(k) {
  list = JSON.parse(new TextDecoder().decode(await unseal(k, 'index', toBytes(lock.index))));
  key = k;
  watch();
}

/** Looks for locked photos, and opens them if this browser has the key. Resolves to whether there are any. */
export async function findLock() {
  if (!crypt) return false; // needs https
  const r = await fetch('locked/index.json').catch(() => null);
  if (!r?.ok) return false;
  lock = await r.json();
  const saved = await keep('readonly', (s) => s.get('photos')).catch(() => null);
  if (saved) await openWith(saved).catch(forget); // the password has been changed since
  return true;
}
/** Resolves to false if the password is wrong. */
export async function unlock(password) {
  const k = await keyFor(password, toBytes(lock.salt), lock.iterations);
  try { await openWith(k); } catch { return false; }
  await keep('readwrite', (s) => s.put(k, 'photos')).catch(() => {}); // blocked: it lasts until the page closes
  return true;
}
export async function relock() {
  key = list = null;
  ready.forEach((u) => URL.revokeObjectURL(u));
  ready.clear();
  loading.clear();
  await forget();
}

function photo(name) {
  if (!loading.has(name)) {
    const k = key;
    const got = (async () => {
      const r = await fetch(`locked/${name}.bin`);
      if (!r.ok) throw new Error(`${name}: ${r.status}`);
      const url = URL.createObjectURL(new Blob([await unseal(k, name, new Uint8Array(await r.arrayBuffer()))], { type: 'image/webp' }));
      if (k !== key) { URL.revokeObjectURL(url); throw new Error('locked again'); }
      ready.set(name, url);
      return url;
    })();
    loading.set(name, got);
    got.catch(() => { if (loading.get(name) === got) loading.delete(name); }); // so it can be tried again
  }
  return loading.get(name);
}

/** Swaps one drawing for its photo, at exactly the same size. If that fails, the drawing stays. */
async function swap(el) {
  try {
    const url = await photo(el.dataset.photo);
    if (el.tagName === 'IMG') { el.src = url; return; }
    const img = new Image();
    img.src = url;
    await img.decode();
    if (!list) return;
    img.className = 'barrel';
    img.alt = el.dataset.alt;
    img.draggable = false;
    img.style.cssText = `width:${el.getAttribute('width')}px;height:${el.getAttribute('height')}px`;
    el.replaceWith(img);
  } catch { /* the drawing is still there */ }
}
let watching = false;
/** Fetches each picture only when it is about to be seen. */
function watch() {
  if (watching) return;
  watching = true;
  const near = new IntersectionObserver((seen) => seen.forEach((x) => {
    if (x.isIntersecting) { near.unobserve(x.target); swap(x.target); }
  }), { rootMargin: '600px' });
  const look = () => document.querySelectorAll('[data-photo]:not([data-seen])').forEach((el) => { el.dataset.seen = 1; near.observe(el); });
  new MutationObserver(look).observe(document.body, { childList: true, subtree: true });
  look();
}
