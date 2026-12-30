// Loads the library and keeps personal data (ratings, notes, setups, corrected specs, own photos,
// darts added in the app).
//
// Library:  data/darts.json + data/profiles.json, read-only at runtime.
// Shops:    data/<shop>.json + data/<shop>-profiles.json for each shop in js/shops.js. Those darts stay on
//           the shop's shelf until the owner marks one as bought (`owned` in its personal record).
// Personal: one record per dart id, kept in two places:
//   1. localStorage, always, so the app opens instantly and works on any host;
//   2. the Claude artifact database (collection "mine"), when the page runs there. That copy is the
//      lasting one and syncs between devices. See docs/ARCHITECTURE.md.
import { presetProfile } from './geometry.js';
import { view } from './session.js';
import { SHOPS } from './shops.js';

const KEY = 'barrel-room:mine';
const COLLECTION = 'mine';
const listeners = new Set();
let library = [];
let forSale = [];         // every shop's darts, each with `seller`, the shop's key
export const shopInfo = {}; // { [shop]: {name, url, list, currency, checked} }
let profiles = {};
let mine = {};       // { [dartId]: {rating, fav, status, notes, setup, specs, photos, added, dirty} }
let db = null;
let assets = null;
const writing = new Map();

export const state = { sync: 'device' }; // 'device' | 'account' | 'offline'
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach((fn) => fn());

function saveLocal() {
  try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch { /* blocked or full */ }
}

/** Library entry + corrections + personal record = the dart object every view uses. */
function build(base, rec) {
  const d = { ...base, ...(rec?.specs || {}) };
  d.mine = rec || {};
  d.forSale = !!base.shop && !rec?.owned;
  d.shelf = d.forSale ? base.seller : 'mine';
  if (d.forSale) {
    d.price = base.shop.price;
    d.was = base.shop.was;
    d.soldOut = !base.variants.some((x) => x.stock);
    // The weight being looked at. Each weight has its own published size.
    const v = base.variants.find((x) => x.weight === view.weights[base.id] && x.length);
    if (v) Object.assign(d, { weight: v.weight, length: v.length, diameter: v.diameter });
  }
  const p = profiles[base.id];
  d.traced = !!p;
  d.bands = p?.c;
  d.profile = p ? p.r : presetProfile(d.shape);
  return d;
}

/** The owner's darts: the library, anything bought from the shop shelf, and darts added in the app. */
export function all() {
  const added = Object.entries(mine)
    .filter(([, r]) => r.added)
    .map(([id, r], i) => build({ id, listOrder: 1000 + i, custom: true, variants: [], notes: [], sources: [], colour: {}, ...r.added }, r));
  const bought = forSale.filter((b) => mine[b.id]?.owned);
  return [...[...library, ...bought].map((b) => build(b, mine[b.id])), ...added];
}
/** Darts for sale that the owner hasn't bought: one shop's, or every shop's if you don't say which. */
export function shop(key) {
  // The same dart can be in two shops, linked by `sameAs`. Buying it takes it off both shelves.
  const list = forSale.filter((b) => (!key || b.seller === key) && !mine[b.id]?.owned && !mine[b.sameAs]?.owned);
  return (key ? list : once(list, (b) => b.shop.price)).map((b) => build(b, mine[b.id]));
}
/** Leaves out second copies of a dart that two shops sell, keeping the cheaper one. */
export const once = (list, cost = (d) => d.price) => list.filter((d) => {
  const twin = d.sameAs && list.find((x) => x.id === d.sameAs);
  return !twin || cost(d) < cost(twin) || (cost(d) === cost(twin) && d.id < twin.id);
});
const inShops = () => Object.keys(SHOPS).flatMap((k) => shop(k));
export const get = (id) => all().find((d) => d.id === id) || inShops().find((d) => d.id === id);

/** Move a shop dart onto the owner's rack at the weight being viewed, or put it back. */
export function setOwned(id, owned) {
  const { weight, length, diameter } = get(id);
  save(id, { owned, specs: owned ? { weight, length, diameter } : null });
}

export async function init() {
  const keys = Object.keys(SHOPS);
  const [a, b, ...rest] = await Promise.all(['darts', 'profiles', ...keys.flatMap((k) => [k, `${k}-profiles`])].map(async (f) => {
    const u = `data/${f}.json`;
    const r = await fetch(u);
    if (!r.ok) throw new Error(`${u}: ${r.status}`);
    return r.json();
  }));
  library = a.darts;
  profiles = { ...b };
  forSale = [];
  keys.forEach((k, i) => {
    shopInfo[k] = rest[i * 2].shop;
    forSale.push(...rest[i * 2].darts.map((d) => ({ ...d, seller: k })));
    Object.assign(profiles, rest[i * 2 + 1]);
  });
  try { mine = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { mine = {}; }
  connect();
}

async function connect() {
  if (!window.claude?.use) return;
  window.claude.use('assets').then((x) => { assets = x; emit(); }, () => {});
  try { db = await window.claude.use('db'); } catch { db = null; }
  if (!db) return;
  db.collection(COLLECTION).onSnapshot((snap) => {
    const remote = {};
    snap.docs.forEach((doc) => { remote[doc.id] = structuredClone(doc.data()); });
    // Anything changed here that hasn't been confirmed yet wins over what the server sent.
    for (const [id, rec] of Object.entries(mine)) if (rec.dirty) remote[id] = rec;
    if (snap.metadata.fromCache && !snap.docs.length) return;
    const before = JSON.stringify(mine) + state.sync;
    mine = remote;
    saveLocal();
    if (!snap.metadata.fromCache) {
      state.sync = 'account';
      Object.keys(mine).filter((id) => mine[id].dirty).forEach(push);
    }
    if (JSON.stringify(mine) + state.sync !== before) emit();
  }, () => { state.sync = 'offline'; db = null; emit(); });
}

// One write at a time per record; the newest version is what gets written.
async function push(id) {
  if (!db || writing.has(id)) return;
  writing.set(id, true);
  try {
    while (mine[id]?.dirty) {
      const rec = mine[id];
      const { dirty, ...body } = rec;
      if (body.deleted) await db.collection(COLLECTION).doc(id).delete();
      else await db.collection(COLLECTION).doc(id).set(body);
      if (mine[id] === rec) { // unchanged while we were writing
        if (body.deleted) delete mine[id]; else mine[id] = body;
        saveLocal();
      }
    }
    state.sync = 'account';
  } catch { state.sync = 'offline'; } finally { writing.delete(id); }
  emit();
}

export function save(id, patch, { quiet = false } = {}) {
  mine[id] = { ...(mine[id] || {}), ...patch, dirty: true };
  saveLocal();
  push(id);
  if (!quiet) emit();
}

export function addDart(fields) {
  const slug = `${fields.brand} ${fields.name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'dart';
  let id = slug, n = 2;
  while (get(id)) id = `${slug}-${n++}`;
  save(id, { added: fields });
  return id;
}
export function removeAdded(id) {
  if (!mine[id]?.added) return;
  if (db) { mine[id] = { deleted: true, dirty: true }; push(id); } else delete mine[id];
  saveLocal();
  emit();
}

// ---- own photos -------------------------------------------------------------------------------
export const canStorePhotos = () => !!assets;

async function shrink(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.86));
  return { blob, w: c.width, h: c.height };
}
export async function addPhoto(id, file) {
  const { blob, w, h } = await shrink(file);
  const up = await assets.upload(blob);
  save(id, { photos: [{ asset: up.id, w, h }, ...(mine[id]?.photos || [])] });
}
export async function removePhoto(id, asset) {
  save(id, { photos: (mine[id]?.photos || []).filter((p) => p.asset !== asset) });
  try { await assets?.delete(asset); } catch { /* the record is gone, which is what matters */ }
}

/** Everything personal, for backup or for merging into data/darts.json. */
export const exportMine = () => JSON.stringify(
  Object.fromEntries(Object.entries(mine).filter(([, r]) => !r.deleted).map(([k, { dirty, ...r }]) => [k, r])), null, 2);
