export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const num = (v, dp = 2) => (v == null || Number.isNaN(v) ? '–' : String(+(+v).toFixed(dp)));
export const mm = (v, dp = 2) => (v == null ? '–' : `${num(v, dp)} mm`);
// Prices are in the shop's own currency. New Zealand dollars are the default, so only others are spelt out.
const cents = (v) => (Number.isInteger(+v) ? String(v) : (+v).toFixed(2));
export const price = (v, currency) => (v == null ? '–' : `${currency === 'USD' ? 'US' : ''}$${cents(v)}`);
/** What a dart for sale costs, with a rough New Zealand figure when the shop charges in something else. */
export const cost = (d) => `${price(d.price, d.currency)}${d.nzd ? ` (about NZ$${d.nzd})` : ''}`;
export const safeUrl = (u) => (/^https:\/\//.test(u || '') ? u : null);
const HEX = /^#[0-9a-f]{6}$/i;
export const hex = (c, fallback) => (HEX.test(c || '') ? c : fallback);
export const field = (d) =>
  `--field:${hex(d.colour?.field, '#5b6470')};--on:${hex(d.colour?.ink, '#ffffff')};--pop:${hex(d.colour?.accent, '#ffffff')}`;
export const shortName = (d) => d.shortName || d.name;
export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
// Redraw the current page. Views must use this, not call their own render(), so that app.js always holds
// the resize and picks handlers of the version on screen.
export const redraw = () => document.dispatchEvent(new Event('rerender'));
