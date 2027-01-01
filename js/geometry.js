// Pure maths about barrels. No DOM, no storage: everything here is unit tested.
//
// A "profile" is 121 radius samples from nose (index 0) to rear (index 120), where 1.0 is
// the widest point of the barrel. Real millimetres come from the published length and
// maximum diameter, so profile + length + diameter fully describe the outline.

export const SAMPLES = 121;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Generic outlines for darts that have no traced photo. Points are [position 0..1, radius 0..1].
const PRESETS = {
  Straight: [[0, 0.5], [0.05, 0.78], [0.12, 1], [0.86, 1], [1, 0.88]],
  Torpedo: [[0, 0.45], [0.12, 0.85], [0.24, 1], [0.42, 1], [1, 0.72]],
  Bomb: [[0, 0.44], [0.2, 0.85], [0.38, 1], [0.55, 1], [0.72, 0.78], [1, 0.72]],
  Tapered: [[0, 0.46], [0.12, 0.88], [0.28, 1], [0.5, 0.96], [1, 0.78]],
  Missile: [[0, 0.46], [0.2, 0.84], [0.42, 1], [0.62, 1], [1, 0.74]],
  Scallop: [[0, 0.46], [0.12, 0.86], [0.24, 1], [0.42, 1], [0.64, 0.86], [0.86, 0.96], [1, 0.8]],
  'Front-loaded': [[0, 0.52], [0.1, 0.85], [0.22, 1], [0.38, 0.95], [0.6, 0.8], [1, 0.75]],
};
export const SHAPES = Object.keys(PRESETS);

export function presetProfile(shape) {
  const pts = PRESETS[shape] || PRESETS.Straight;
  const line = Array.from({ length: SAMPLES }, (_, i) => {
    const x = i / (SAMPLES - 1);
    const k = Math.max(1, pts.findIndex((p) => p[0] >= x));
    const [x0, y0] = pts[k - 1];
    const [x1, y1] = pts[k];
    return y0 + (y1 - y0) * clamp((x - x0) / (x1 - x0), 0, 1);
  });
  // Round the corners with a short moving average, then put the widest point back to exactly 1.
  const soft = line.map((_, i) => {
    const reach = Math.min(5, i, SAMPLES - 1 - i);
    const part = line.slice(i - reach, i + reach + 1);
    return part.reduce((s, v) => s + v, 0) / part.length;
  });
  const top = Math.max(...soft);
  return soft.map((v) => v / top);
}

export const hasSize = (d) => d.length > 0 && d.diameter > 0;

/** Diameter in mm at `mm` from the nose. Null when off the barrel or unsized. */
export function diameterAt(d, mm) {
  if (!hasSize(d) || mm < 0 || mm > d.length) return null;
  const r = d.profile;
  const f = (mm / d.length) * (r.length - 1);
  const i = Math.min(r.length - 2, Math.floor(f));
  return d.diameter * (r[i] + (r[i + 1] - r[i]) * (f - i));
}

/** The outline without its grooves: the local maximum either side of each point. */
export function envelope(profile, reach = 3) {
  // Remembered per profile, because matching a shelf against the rack asks for the same few thousands of times.
  // Treat the result as read-only.
  if (!envelopes.has(profile)) envelopes.set(profile, {});
  return (envelopes.get(profile)[reach] ||= profile.map((_, i) => Math.max(...profile.slice(Math.max(0, i - reach), i + reach + 1))));
}
const envelopes = new WeakMap();

/** Middle of the section within 1% of full width, in mm from the nose. */
export function widestAt(d) {
  if (!hasSize(d)) return null;
  const env = envelope(d.profile);
  const idx = env.flatMap((r, i) => (r >= 0.99 ? [i] : []));
  return ((idx[0] + idx.at(-1)) / 2 / (env.length - 1)) * d.length;
}

/** Volume in cubic mm of the outline as a solid of revolution. Ignores the drilled ends. */
export function volume(d) {
  const step = d.length / (d.profile.length - 1);
  return d.profile.reduce((v, r, i, a) => {
    const w = i === 0 || i === a.length - 1 ? 0.5 : 1;
    return v + w * Math.PI * ((r * d.diameter) / 2) ** 2 * step;
  }, 0);
}

/** Estimated balance point of the bare barrel, mm from the nose. An estimate: see docs/DATA.md. */
export function balancePoint(d) {
  if (!hasSize(d)) return null;
  let m = 0, mx = 0;
  d.profile.forEach((r, i) => { m += r * r; mx += r * r * i; });
  return (mx / m / (d.profile.length - 1)) * d.length;
}

/**
 * My grip. A finger is kept as `at`, mm from the nose of the dart it was marked on, `v`, how far up or down the barrel its
 * tip is (1 is the top edge, -1 the bottom), and `from`, the side it comes from (1 above, -1 below).
 */
export function fingerAt(d, at, y, from) {
  const r = d.diameter / 2;
  return { at: clamp(at, -6, d.length + 6), v: clamp(y / r, -1, 1), from: y > r * 1.3 ? 1 : y < -r * 1.3 ? -1 : from };
}
/**
 * Where those fingers go on `d`: [{ key, at, y, from }], with `y` in mm above the middle. `len` is the length of the barrel
 * they were marked on. They keep their distance from the front of the barrel. If that leaves one of them off the back of a
 * shorter barrel, the whole hand moves forward to keep it on, but never so far that the front finger comes off the nose.
 */
export function gripOn(d, fingers, len = d.length) {
  const all = Object.entries(fingers), on = all.map(([, f]) => f.at).filter((at) => at >= 0 && at <= len);
  const edge = Math.min(6, len - Math.max(...on)); // as near the back as it was, or half a fingertip in
  const over = on.length ? Math.max(0, Math.max(...on) + edge - d.length) : 0;
  const move = Math.min(over, on.length ? Math.max(0, Math.min(...on) - 6) : 0);
  return all.map(([key, f]) => ({ key, at: f.at - move, y: (f.v * d.diameter) / 2, from: f.from }));
}

/** Length divided by diameter. Higher means slimmer. */
export const slimness = (d) => (hasSize(d) ? d.length / d.diameter : null);

/** Root-mean-square gap in mm between two outlines laid nose to nose (grooves ignored). */
export function outlineGap(a, b) {
  const ea = { ...a, profile: envelope(a.profile) };
  const eb = { ...b, profile: envelope(b.profile) };
  const end = Math.max(a.length, b.length);
  let sum = 0, n = 0;
  for (let mm = 0; mm <= end; mm += 0.5, n++) {
    // Past the end of the shorter barrel, compare against its rear diameter: length has its own term.
    const da = diameterAt(ea, Math.min(mm, a.length));
    const db = diameterAt(eb, Math.min(mm, b.length));
    sum += (da - db) ** 2;
  }
  return Math.sqrt(sum / n);
}

// How big a difference has to be before it feels like a different dart.
export const FEEL = { length: 5, diameter: 0.6, weight: 2, outline: 0.7 };

/** 0..100. 100 is the same barrel. Null if either dart has no published size. */
export function similarity(a, b) {
  const c = closeness(a, b);
  return c === null ? null : Math.round(c);
}
function closeness(a, b) {
  if (!hasSize(a) || !hasSize(b)) return null;
  const terms = [
    (a.length - b.length) / FEEL.length,
    (a.diameter - b.diameter) / FEEL.diameter,
    (a.weight - b.weight) / FEEL.weight,
    outlineGap(a, b) / FEEL.outline,
  ];
  const dist = Math.sqrt(terms.reduce((s, t) => s + t * t, 0) / terms.length);
  return 100 * Math.exp(-0.7 * dist * dist);
}

/** `anyWeight` tries every weight a shop dart comes in and returns it in the closest one. */
export function mostSimilar(d, all, n = 3, { anyWeight = false } = {}) {
  const each = (o) => (anyWeight && o.forSale ? [o, ...(o.variants || []).filter((v) => v.weight !== o.weight && hasSize(v)).map(({ weight, length, diameter }) => ({ ...o, weight, length, diameter }))] : [o]);
  return all
    // A shop's copy of the same dart isn't "like" it. Our own one is worth showing.
    .filter((o) => o.id !== d.id && hasSize(o) && !(o.forSale && (o.same || o.id) === (d.same || d.id)))
    .map((o) => each(o).map((dart) => ({ dart, close: closeness(d, dart) })).reduce((x, y) => (y.close > x.close ? y : x)))
    .filter((x) => x.close !== null)
    .sort((x, y) => y.close - x.close)
    .slice(0, n)
    .map(({ dart, close }) => ({ dart, score: Math.round(close) }));
}

/** Plain-English difference between two darts, from b's point of view. */
export function describeDifference(a, b) {
  if (!hasSize(a) || !hasSize(b)) return null;
  const out = [];
  const say = (v, unit, more, less, dp) => {
    const r = +Math.abs(v).toFixed(dp);
    if (r) out.push(`${r}${unit} ${v > 0 ? more : less}`);
  };
  say(b.length - a.length, ' mm', 'longer', 'shorter', 1);
  say(b.diameter - a.diameter, ' mm', 'fatter', 'slimmer', 2);
  say(b.weight - a.weight, ' g', 'heavier', 'lighter', 1);
  if (!out.length) return 'the same length, width and weight';
  return out.length === 1 ? out[0] : `${out.slice(0, -1).join(', ')} and ${out.at(-1)}`;
}
