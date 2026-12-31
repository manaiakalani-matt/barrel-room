// Shared interface pieces: toast, dialog, tray, ruler.
import { $, esc, redraw } from './util.js';
import { view, togglePick, toggleMine, MAX_PICKS } from './session.js';
import * as store from './store.js';

let timer;
export function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.remove('on'), 2600);
}

/** Opens the one shared dialog. Returns the element so the caller can bind to its contents. */
export function openDialog(title, body, foot = '') {
  const d = $('#dlg');
  d.innerHTML = `<div class="dh"><h2>${esc(title)}</h2><button class="x" data-close aria-label="Close">×</button></div>
    <div class="db">${body}</div>${foot ? `<div class="df">${foot}</div>` : ''}`;
  d.onclick = (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(); };
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  return d;
}

export function drawTray() {
  const known = view.picks.filter((id) => store.get(id));
  const n = known.length;
  const badge = $('#pickCount');
  badge.hidden = !n;
  badge.textContent = n;
  const tray = $('#tray');
  tray.hidden = !n || document.body.dataset.tab === 'compare';
  tray.innerHTML = `<span><b>${n}</b> picked</span><button class="btn" id="trayClear">Clear</button><a class="btn solid" href="#compare">${n === 1 ? 'See similar' : 'Compare'}</a>`;
  $('#trayClear').onclick = () => { known.forEach(togglePick); drawTray(); document.dispatchEvent(new Event('picks')); };
}
/** The "Compare with my darts" switch. Put mineSwitch() in the page, then call bindMine(page). */
export const mineSwitch = () => `<button class="chip" id="withMine" aria-pressed="${view.withMine}">Compare with my darts</button>`;
export function bindMine(el) {
  $('#withMine', el)?.addEventListener('click', () => {
    const y = scrollY, x = $('.quick', el)?.scrollLeft;
    toggleMine();
    redraw();
    scrollTo(0, y);
    if (x) $('.quick', el).scrollLeft = x;
    $('#withMine', el)?.focus({ preventScroll: true });
  });
}
export function pick(id) {
  if (!togglePick(id)) toast(`You can compare up to ${MAX_PICKS} at once`);
  drawTray();
}

/** Millimetre ruler as an SVG string. x0 = where zero sits. */
export function ruler(s, x0, max = 55, h = 34) {
  let out = '';
  for (let i = 0; i <= max; i++) {
    const x = x0 + i * s;
    const len = i % 10 === 0 ? 14 : i % 5 === 0 ? 10 : 6;
    if (i % 5 && s < 3) continue;
    out += `<line x1="${x}" x2="${x}" y1="${h}" y2="${h - len}" stroke-width="${i % 10 ? 1 : 1.5}"/>`;
    if (i % 10 === 0) out += `<text x="${x}" y="14" text-anchor="${i ? 'middle' : 'start'}">${i || '0 mm'}</text>`;
  }
  return `<svg width="${x0 + max * s + 20}" height="${h}" aria-hidden="true">${out}</svg>`;
}
