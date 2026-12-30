// Draws one barrel, nose left, at a given scale. Uses the photo cut-out when there is one and
// falls back to a shaded drawing made from the profile, so the app still works without photos.
import { presetProfile, hasSize, envelope } from './geometry.js';
import { esc, hex } from './util.js';

let uid = 0;

export function outlinePath(d, s, { x = 0, cy = 0, smoothGrooves = false } = {}) {
  const r = smoothGrooves ? envelope(d.profile, 2) : d.profile;
  const px = (i) => (x + (i / (r.length - 1)) * d.length * s).toFixed(2);
  const h = (i) => (r[i] * d.diameter * s) / 2;
  const top = r.map((_, i) => `${px(i)},${(cy - h(i)).toFixed(2)}`);
  const bot = r.map((_, i) => `${px(i)},${(cy + h(i)).toFixed(2)}`).reverse();
  return `M${top.join('L')}L${bot.join('L')}Z`;
}

function drawn(d, s) {
  const w = d.length * s, h = d.diameter * s, id = `g${++uid}`;
  const dark = d.finishGroup === 'Black';
  const tone = dark
    ? ['#0c0d0f', '#5d6167', '#1b1d20', '#33363b', '#08090a']
    : ['#54575b', '#f4f5f6', '#8a8d91', '#dcdee0', '#3f4245'];
  // Darken wherever the outline dips, which reads as grooves.
  const env = envelope(d.profile, 3);
  const step = w / (d.profile.length - 1);
  const grooves = d.profile.map((r, i) => {
    const dip = env[i] - r;
    const deep = d.bands ? Math.min(0.28, dip * 2.5) : Math.min(0.6, dip * 6);
    return dip > 0.02 ? `<rect x="${(i * step - step / 2).toFixed(2)}" y="0" width="${step.toFixed(2)}" height="${h}" opacity="${deep.toFixed(2)}"/>` : '';
  }).join('');
  const path = outlinePath(d, s, { cy: h / 2 });
  // With colours traced from the photo: those run along the barrel, and light and shade go over the top.
  const n = d.bands?.length;
  const stops = d.bands?.map((c, i) => `<stop offset="${((i + 0.5) / n).toFixed(4)}" stop-color="${hex(c, '#888888')}"/>`).join('');
  const light = [['#000', 0.55], ['#fff', 0.42], ['#000', 0.04], ['#fff', 0.2], ['#000', 0.62]];
  const shade = [0, 0.24, 0.52, 0.72, 1];
  return `<svg class="barrel" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(d.name)} barrel, drawn to scale">
    <defs>${n ? `<linearGradient id="${id}b">${stops}</linearGradient>` : ''}<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${n ? light.map(([c, o], i) => `<stop offset="${shade[i]}" stop-color="${c}" stop-opacity="${o}"/>`).join('') : tone.map((c, i) => `<stop offset="${[0, 0.22, 0.5, 0.72, 1][i]}" stop-color="${c}"/>`).join('')}</linearGradient>
    <clipPath id="${id}c"><path d="${path}"/></clipPath></defs>
    <g clip-path="url(#${id}c)">${n ? `<rect width="${w}" height="${h}" fill="url(#${id}b)"/>` : ''}<rect width="${w}" height="${h}" fill="url(#${id})"/>${grooves}</g></svg>`;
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
  if (!d.image) return drawn(d, s);
  const w = (d.length * s).toFixed(2), h = (d.diameter * s).toFixed(2);
  return `<img class="barrel" src="${esc(d.image)}" alt="${esc(d.name)} barrel, to scale" style="width:${w}px;height:${h}px" ${lazy ? 'loading="lazy"' : ''} draggable="false">`;
}
