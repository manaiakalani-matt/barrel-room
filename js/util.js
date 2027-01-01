export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const num = (v, dp = 2) => (v == null || Number.isNaN(v) ? '–' : String(+(+v).toFixed(dp)));
export const mm = (v, dp = 2) => (v == null ? '–' : `${num(v, dp)} mm`);
export const safeUrl = (u) => (/^https:\/\//.test(u || '') ? u : null);
const HEX = /^#[0-9a-f]{6}$/i;
export const hex = (c, fallback) => (HEX.test(c || '') ? c : fallback);
export const field = (d) =>
  `--field:${hex(d.colour?.field, '#5b6470')};--on:${hex(d.colour?.ink, '#ffffff')}`;
/** A label as it reads in the middle of a sentence. "V cuts" keeps its capital. */
export const inSentence = (s) => s.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
export const list = (words) => new Intl.ListFormat('en').format(words);
export const shortName = (d) => d.shortName || d.name;
export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
/** A chosen photo as a canvas, the right way up, no bigger than `max` pixels along its longest side. */
export async function picture(file, max) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
// Redraw the current page. Views must use this, not call their own render(), so that app.js always holds
// the resize and picks handlers of the version on screen.
export const redraw = () => document.dispatchEvent(new Event('rerender'));
