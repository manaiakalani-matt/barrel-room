// Millimetres to CSS pixels. The whole app is drawn from published mm, so this is the only
// place that decides how big a millimetre looks.

const KEY = 'barrel-room:pxmm';
export const CARD = { w: 85.6, h: 53.98 }; // ISO ID-1 bank card, mm

function guess() {
  // Every Face ID iPhone with a 3x screen is about 460 pixels per inch: 460 / 3 / 25.4 = 6.04 px per mm.
  if (/iPhone/.test(navigator.userAgent) && devicePixelRatio >= 3) return 6.04;
  if (/iPhone/.test(navigator.userAgent)) return 6.42; // older 2x iPhones: 326 / 2 / 25.4
  if (/iPad/.test(navigator.userAgent)) return 5.2; // 264 / 2 / 25.4
  if (/Android/.test(navigator.userAgent)) return 6.3;
  return 3.78; // CSS reference pixel
}

export function lifeSize() {
  try {
    const v = parseFloat(localStorage.getItem(KEY));
    if (v > 1 && v < 20) return v;
  } catch { /* storage blocked */ }
  return guess();
}
/** True when the default is dependable: iPhones have a known screen. Computers and Android phones don't. */
export const knownScreen = () => /iPhone/.test(navigator.userAgent);
export function isCalibrated() {
  try { return !!localStorage.getItem(KEY); } catch { return false; }
}
export function setLifeSize(v) {
  try { v ? localStorage.setItem(KEY, String(v)) : localStorage.removeItem(KEY); } catch { /* ignore */ }
}
