// Draws one barrel, nose left, at a given scale. The site shows drawings unless the team's photos are unlocked:
// then `photo` names the cut-out, and js/locked.js swaps it in. The owner's private copy has plain cut-outs, as `image`.
import { presetProfile, hasSize, envelope } from './geometry.js';
import { esc, hex } from './util.js';
import { readyPhoto } from './locked.js';

let uid = 0;

export function outlinePath(d, s, { x = 0, cy = 0, smoothGrooves = false } = {}) {
  const r = smoothGrooves ? envelope(d.profile, 2) : d.profile;
  const px = (i) => (x + (i / (r.length - 1)) * d.length * s).toFixed(2);
  const h = (i) => (r[i] * d.diameter * s) / 2;
  const top = r.map((_, i) => `${px(i)},${(cy - h(i)).toFixed(2)}`);
  const bot = r.map((_, i) => `${px(i)},${(cy + h(i)).toFixed(2)}`).reverse();
  return `M${top.join('L')}L${bot.join('L')}Z`;
}

const PLAIN = { Black: '#34363a', 'Black and silver': '#6c7075' };
const drawings = new WeakMap(); // the drawing doesn't depend on the scale, so each barrel's is made once

/** Flat bands of colour, grooves shaded by depth, and highlights that follow the shape. In a 1000 by 200 box. */
function artwork({ e, at, c }) {
  const W = 1000, mid = 100, last = e.length - 1;
  const x = (i) => +((i / last) * W).toFixed(1), y = (v) => +(mid + v * mid).toFixed(1);
  const both = (idx, top, bottom) => `M${idx.map((i) => `${x(i)},${y(top(i))}`).join('L')}L${[...idx].reverse().map((i) => `${x(i)},${y(bottom(i))}`).join('L')}Z`;
  const outline = both(e.map((_, i) => i), (i) => -e[i], (i) => e[i]);

  const ends = c.map((_, i) => (at[i + 1] ?? 1000) - at[i]);
  const stops = c.map((v, i) => `<stop offset="${at[i] / 1000}" stop-color="${hex(v, '#888888')}"/><stop offset="${(at[i] + ends[i]) / 1000}" stop-color="${hex(v, '#888888')}"/>`).join('');
  const light = c.reduce((t, v, i) => t + ends[i] * (parseInt(v.slice(1, 3), 16) * 0.3 + parseInt(v.slice(3, 5), 16) * 0.6 + parseInt(v.slice(5), 16) * 0.1), 0) / 1000;
  const gloss = light < 95 ? 0.5 : 1; // black coatings shine less

  // Grooves: wherever the outline dips below its ridges. Three depths.
  const reach = Math.max(2, Math.round(last / 40));
  const ridge = envelope(e, reach), step = +(W / last).toFixed(2);
  const cuts = ['', '', ''];
  e.forEach((r, i) => {
    const dip = ridge[i] - r;
    if (dip > 0.018) cuts[dip > 0.09 ? 2 : dip > 0.045 ? 1 : 0] += `M${(x(i) - step / 2).toFixed(1)},0h${step}v200h-${step}z`;
  });

  // Light and shade as strips, each a share of the barrel's own width there, so they bend with the shape.
  const some = Array.from({ length: 37 }, (_, i) => Math.round((i / 36) * last));
  const soft = some.map((i) => { const near = ridge.slice(Math.max(0, i - reach), i + reach + 1); return near.reduce((a, b) => a + b, 0) / near.length; });
  const strip = (a, b, fill, opacity) => `<path d="${both(some, (i) => a * soft[some.indexOf(i)], (i) => b * soft[some.indexOf(i)])}" fill="${fill}" opacity="${+opacity.toFixed(2)}"/>`;
  return `<defs><linearGradient id="ID-c">${stops}</linearGradient>
    <linearGradient id="ID-s" x2="0" y2="1"><stop offset="0" stop-opacity=".38"/><stop offset=".22" stop-opacity="0"/><stop offset=".5" stop-opacity=".02"/><stop offset="1" stop-opacity=".45"/></linearGradient>
    <clipPath id="ID-o"><path d="${outline}"/></clipPath></defs>
    <g clip-path="url(#ID-o)"><path d="M0,0H1000V200H0z" fill="url(#ID-c)"/>${cuts.map((p, i) => (p ? `<path d="${p}" opacity="${[0.1, 0.2, 0.32][i]}"/>` : '')).join('')}
    ${strip(-1.1, 1.1, 'url(#ID-s)', 1)}${strip(-1.2, -0.86, '#000', 0.22)}${strip(-0.64, -0.3, '#fff', 0.42 * gloss)}${strip(-0.55, -0.42, '#fff', 0.45 * gloss)}
    ${strip(0.42, 1.2, '#000', 0.1)}${strip(0.7, 1.2, '#000', 0.17)}${strip(0.88, 1.2, '#000', 0.2)}${strip(0.76, 0.83, '#fff', 0.16 * gloss)}</g>`;
}

function drawn(d, s) {
  const w = d.length * s, h = d.diameter * s;
  // A dart without a traced photo gets the outline for its shape, in one colour.
  const from = d.drawing || { e: d.profile, at: [0], c: [PLAIN[d.finishGroup] || '#b4b7bb'] };
  if (!drawings.has(from)) drawings.set(from, artwork(from));
  const photo = d.photo ? `data-photo="${esc(d.photo)}" data-alt="${esc(d.name)} barrel, to scale" ` : '';
  return `<svg class="barrel" ${photo}width="${w}" height="${h}" viewBox="0 0 1000 200" preserveAspectRatio="none" role="img" aria-label="${esc(d.name)} barrel, drawn to scale">${drawings.get(from).replaceAll('ID-', `b${++uid}-`)}</svg>`;
}

/** Outline-only placeholder for a dart whose size isn't known yet. */
function unknown(d, s) {
  const ghost = { length: 48, diameter: 7, profile: presetProfile(d.shape || 'Straight') };
  const w = 48 * s, h = 7 * s;
  return `<svg class="barrel unknown" width="${w}" height="${h + 2}" viewBox="0 -1 ${w} ${h + 2}" role="img" aria-label="${esc(d.name)}: size not added yet">
    <path d="${outlinePath(ghost, s, { cy: h / 2 })}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="5 4"/>
    <text x="${w / 2}" y="${h / 2 + 5}" text-anchor="middle" fill="currentColor">Add your specs</text></svg>`;
}

/** HTML for a barrel at `s` CSS pixels per mm. */
export function barrel(d, s, { lazy = false } = {}) {
  if (!hasSize(d)) return unknown(d, s);
  const src = d.image || readyPhoto(d.photo);
  if (!src) return drawn(d, s);
  const w = (d.length * s).toFixed(2), h = (d.diameter * s).toFixed(2);
  return `<img class="barrel" src="${esc(src)}" alt="${esc(d.name)} barrel, to scale" style="width:${w}px;height:${h}px" ${lazy ? 'loading="lazy"' : ''} draggable="false">`;
}
