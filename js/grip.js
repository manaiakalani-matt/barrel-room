// "My grip": where this person's fingers sit, drawn on any barrel. One per device, only in localStorage: it is never
// sent or synced, so everyone who uses the site has their own. js/views/grip.js is the screen that sets it up.
import { balancePoint, gripOn, hasSize } from './geometry.js';

const KEY = 'barrel-room:grip';
/** `w` is how wide a fingertip is drawn, in mm. `from` is the side it comes from until it's moved: 1 above, -1 below. */
export const FINGERS = {
  thumb: { label: 'Thumb', w: 14, from: -1 },
  index: { label: 'Index', w: 12, from: 1 },
  middle: { label: 'Middle', w: 12, from: 1 },
  ring: { label: 'Ring', w: 11.5, from: 1 },
  little: { label: 'Little', w: 10, from: 1 },
};

/** { dart, len, on, fingers: { thumb: { at, v, from } } }, or null. See gripOn() in js/geometry.js for what the numbers mean. */
let saved = load();
function load() {
  try {
    const g = JSON.parse(localStorage.getItem(KEY));
    const fingers = Object.fromEntries(Object.entries(g.fingers).filter(([k, f]) => Object.hasOwn(FINGERS, k) && [f.at ?? f.off, f.v, f.from].every(Number.isFinite)));
    return Object.keys(fingers).length ? { dart: String(g.dart), len: +g.len || null, on: g.on === true, fingers } : null;
  } catch { return null; }
}
/** The first version kept `off`, mm behind the balance point of the dart it was marked on. Turns that into `at`. */
export function updateGrip(get) {
  if (!saved || saved.len) return;
  const d = get(saved.dart);
  if (!d || !hasSize(d)) { saved = null; return; }
  const b = balancePoint(d);
  saveGrip({ ...saved, len: d.length, fingers: Object.fromEntries(Object.entries(saved.fingers).map(([k, f]) => [k, { at: f.at ?? b + f.off, v: f.v, from: f.from }])) });
}
export const savedGrip = () => saved;
export const showGrip = () => !!saved?.on;
/** Returns false if the browser wouldn't keep it. */
export function saveGrip(grip) {
  saved = grip;
  try { if (grip) localStorage.setItem(KEY, JSON.stringify(grip)); else localStorage.removeItem(KEY); return true; } catch { return false; }
}

/** One fingertip, as SVG: px across, px down, and which way it points. `far` is where the finger leaves the picture. */
function tip(x, y, w, from, far) {
  const r = w / 2, end = y + from * r * 0.62; // the very tip, a little past the middle of the pad
  const base = end - from * r * 1.15;
  const edge = `M${(x - r).toFixed(1)},${far}V${base.toFixed(1)}C${(x - r).toFixed(1)},${(end - from * r * 0.1).toFixed(1)} ${(x - r * 0.62).toFixed(1)},${end.toFixed(1)} ${x.toFixed(1)},${end.toFixed(1)}S${(x + r).toFixed(1)},${(end - from * r * 0.1).toFixed(1)} ${(x + r).toFixed(1)},${base.toFixed(1)}V${far}`;
  const nail = { w: r * 1.16, h: r * 1.12 }, top = from > 0 ? end - r * 0.2 - nail.h : end + r * 0.2;
  const line = Math.max(1.8, Math.min(3, w / 32));
  return `<path d="${edge}" fill="#101112" fill-opacity=".3" stroke="#101112" stroke-opacity=".55" stroke-width="${(line * 2).toFixed(1)}"/><path d="${edge}" fill="none" stroke="#fff" stroke-width="${line.toFixed(1)}"/>
    <rect x="${(x - nail.w / 2).toFixed(1)}" y="${top.toFixed(1)}" width="${nail.w.toFixed(1)}" height="${nail.h.toFixed(1)}" rx="${(nail.w * 0.42).toFixed(1)}" fill="#fff" fill-opacity=".32"/>`;
}

const place = (d, fingers) => (fingers ? gripOn(d, fingers) : gripOn(d, saved.fingers, saved.len));
const SIDE = 16; // mm of room past each end of the barrel
/**
 * The fingers on `d`, at `s` pixels per mm, to put in a .held box around its barrel. `reach` is how many pixels to show
 * above and below the middle of the barrel. They fade out there. `fingers` is for ones marked on `d` and not saved yet.
 */
export function fingersOn(d, s, reach, fingers) {
  if (!(fingers || saved) || !hasSize(d)) return '';
  const art = place(d, fingers).map((f) => tip((f.at + SIDE) * s, reach - f.y * s, FINGERS[f.key].w * s, f.from, f.from > 0 ? 0 : 2 * reach)).join('');
  return `<svg class="grip" aria-hidden="true" width="${((d.length + SIDE * 2) * s).toFixed(1)}" height="${(2 * reach).toFixed(1)}" style="left:${(-SIDE * s).toFixed(1)}px;margin-top:${(-reach).toFixed(1)}px">${art}</svg>`;
}
/** How many mm the fingers stick out in front of the nose, and how far behind it they end, over all of `darts`. */
export function gripEnds(darts, fingers, shift = () => 0) {
  let front = 0, back = 0;
  darts.forEach((d, i) => place(d, fingers).forEach((f) => {
    const w = FINGERS[f.key].w / 2 + 0.5, at = f.at + shift(d, i);
    front = Math.max(front, w - at); back = Math.max(back, at + w);
  }));
  return { front, back };
}
/**
 * A finger can land on the point, ahead of a short barrel. This makes room for it: given the scale and the pixels there
 * are for `span` mm, it returns { s, lead }, the scale to use and how many pixels to move every barrel to the right.
 * `free` is the margin in front of the barrels. `fixed` keeps the scale, for life size.
 */
export function makeRoom(darts, { s, room, free, span, shift, fixed }) {
  if (!showGrip()) return { s, lead: 0 };
  const { front, back } = gripEnds(darts, null, shift);
  if (!fixed) s = Math.min(s, (room + free) / (Math.max(span, back) + front));
  return { s, lead: Math.max(0, front * s - free) };
}
/** A barrel with my grip on it, if that's switched on. */
export const held = (html, d, s, reach) => (showGrip() ? `<div class="held">${html}${fingersOn(d, s, reach)}</div>` : html);
