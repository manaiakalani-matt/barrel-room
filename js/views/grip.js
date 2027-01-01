// "My grip": the switch that shows it, and the dialog that sets it up by tapping a drawing or a photo.
import * as store from '../store.js';
import { SHOPS } from '../shops.js';
import { FINGERS, fingersOn, gripEnds, savedGrip, saveGrip, showGrip } from '../grip.js';
import { balancePoint, fingerAt, gripOn, hasSize } from '../geometry.js';
import { barrel, outlinePath } from '../barrel.js';
import { esc, field, num, picture, shortName, $, $$ } from '../util.js';
import { openDialog, stay, toast } from '../ui.js';

/** Put gripSwitch() in the page, then call bindGrip(page, id of the dart it's about, if any). */
export const gripSwitch = (kind = 'chip') => `<button class="${kind}" id="myGrip" ${savedGrip() ? `aria-pressed="${showGrip()}"` : ''}>${savedGrip() && kind === 'btn' ? (showGrip() ? 'Hide my grip' : 'Show my grip') : 'My grip'}</button>${showGrip() ? `<button class="${kind}" id="gripEdit">Change grip</button>` : ''}`;
export function bindGrip(el, about) {
  $('#gripEdit', el)?.addEventListener('click', () => openGrip(about));
  $('#myGrip', el)?.addEventListener('click', () => {
    const g = savedGrip();
    if (!g) { openGrip(about); return; }
    saveGrip({ ...g, on: !g.on });
    stay(el, '#myGrip');
  });
}

const FIRST = ['thumb', 'index', 'middle']; // asked for in turn. The others are there to add.
const NAMES = { thumb: 'thumb', index: 'index finger', middle: 'middle finger', ring: 'ring finger', little: 'little finger' };
const SPAN = 64, EDGE = 7; // mm across the picture, and at least this much past each end of the barrel, to hold a finger there

function openGrip(about) {
  const was = savedGrip();
  const sized = (id) => { const d = id && store.get(id); return d && hasSize(d) ? d : null; };
  let d = sized(about) || sized(was?.dart);
  // The saved fingers, or the ones marked so far, moved onto another dart to carry on from there.
  const onto = (x, from, len) => Object.fromEntries(gripOn(x, from, len).map((f) => [f.key, { ...from[f.key], at: f.at }]));
  let fingers = !was ? {} : d ? onto(d, was.fingers, was.len) : structuredClone(was.fingers);
  let len = d?.length || was?.len; // of the dart they're measured on
  let asking = was ? null : FIRST[0]; // the finger that the next tap places
  let photo = null; // a canvas, kept only while this is open
  let ends = [];    // where the barrel's front and back are in the photo, in its own pixels

  const groups = [...Object.entries(SHOPS).map(([k, s]) => [s.label, store.shop(k)]), ['Our darts', store.all()]];
  const dlg = openDialog('My grip', `
    <label>Which dart are you holding?<select id="gDart"><option value="">Choose a dart</option>${groups.map(([l, all]) => `<optgroup label="${esc(l)}">${all.filter(hasSize).map((x) => `<option value="${esc(x.id)}" ${x.id === d?.id ? 'selected' : ''}>${esc(x.brand)} ${esc(shortName(x))} ${num(x.weight)}g</option>`).join('')}</optgroup>`).join('')}</select></label>
    <div id="gBody"></div>
    <label class="tick"><input type="checkbox" id="gOn" ${was?.on ? 'checked' : ''}>Show my grip on other darts</label>
    <p class="soft small">Your grip is saved on this device only. Nobody else can see it.</p>`,
  `${was ? '<button class="btn quiet" id="gDel" style="margin-right:auto">Remove</button>' : ''}<button class="btn solid" id="gSave">Save</button>`);
  const body = $('#gBody', dlg);

  function draw() {
    $('#gSave', dlg).disabled = !d || !Object.keys(fingers).length || (photo && ends.length < 2);
    if (!d) { body.innerHTML = '<p class="soft">Then you can mark your fingers on it.</p>'; return; }
    body.innerHTML = `<div class="tools" style="padding-top:0"><label class="chip" role="button">${photo ? 'Use another photo' : 'Use a photo'}<input type="file" id="gFile" accept="image/*" hidden></label>${photo ? '<button class="chip" id="gEnds">Mark the ends again</button><button class="chip" id="gDraw">Use the drawing</button>' : ''}</div>
      <p id="gSay" role="status" style="font-weight:600;margin-bottom:10px"></p><div class="gstage" id="gStage" style="${field(d)}"></div>
      ${photo && ends.length < 2 ? '' : `<div class="chips" style="margin-top:12px" role="group" aria-label="Fingers">${Object.entries(FINGERS).map(([k, f]) => `<button class="chip" data-finger="${k}" aria-pressed="${!!fingers[k]}">${f.label}</button>`).join('')}</div>`}`;
    $('#gFile', body).onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try { photo = await picture(file, 2400); } catch { toast('That photo couldn’t be opened'); return; }
      ends = []; fingers = {}; asking = FIRST[0];
      draw();
    };
    $('#gEnds', body)?.addEventListener('click', () => { ends = []; draw(); });
    $('#gDraw', body)?.addEventListener('click', () => { photo = null; ends = []; draw(); });
    $$('[data-finger]', body).forEach((b) => {
      b.onclick = (e) => {
        const k = b.dataset.finger;
        if (fingers[k]) { delete fingers[k]; asking = null; } else {
          asking = k;
          if (!e.detail) place(k, balancePoint(d), 0); // pressed from a keyboard, where there is no tapping the picture
        }
        draw();
        $(`[data-finger=${k}]`, body).focus({ preventScroll: true });
      };
    });
    if (photo && ends.length < 2) markEnds(); else markFingers();
    if (photo) $('#gSay', body).scrollIntoView({ block: 'start' });
  }

  function place(k, at, y) {
    fingers[k] = fingerAt(d, at, y, fingers[k]?.from ?? FINGERS[k].from);
  }
  const say = (t) => { $('#gSay', body).textContent = t; };

  /** The whole photo. Two taps say where the barrel starts and stops, which gives its scale and angle. */
  function markEnds() {
    const stage = $('#gStage', body), W = stage.clientWidth;
    const k = Math.min(W / photo.width, Math.max(260, innerHeight * 0.5) / photo.height), w = photo.width * k, h = photo.height * k;
    stage.style.height = `${h}px`;
    stage.innerHTML = '<canvas></canvas><svg class="marks" aria-hidden="true"></svg><div class="loupe" hidden><canvas></canvas></div>';
    const main = $('canvas', stage), loupe = $('.loupe', stage), left = (W - w) / 2;
    paint(main, w, h, (c) => c.drawImage(photo, 0, 0, w, h));
    main.style.marginLeft = `${left}px`;
    const ask = () => say(ends.length ? 'Now tap the back end of the barrel, where the stem goes in.' : 'Tap the front end of the barrel, where the point goes in.');
    ask();
    const dots = (p) => { $('.marks', stage).innerHTML = [...ends, ...(p ? [p] : [])].map(([x, y]) => `<circle cx="${left + x * k}" cy="${y * k}" r="6" fill="#ff4d2e" stroke="#fff" stroke-width="2"/>`).join(''); };
    const at = (e) => { const b = stage.getBoundingClientRect(); return [Math.max(0, Math.min(photo.width, (e.clientX - b.left - left) / k)), Math.max(0, Math.min(photo.height, (e.clientY - b.top) / k))]; };
    const size = 116, zoom = 3 * k; // a magnifier above the finger, which would otherwise hide the spot
    const look = ([x, y]) => {
      loupe.hidden = false;
      const px = left + x * k, py = y * k, up = py > size + 34 ? py - size - 34 : py + 44;
      loupe.style.cssText = `left:${Math.max(0, Math.min(W - size, px - size / 2))}px;top:${up}px`;
      paint($('canvas', loupe), size, size, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, size, size); c.drawImage(photo, size / 2 - x * zoom, size / 2 - y * zoom, photo.width * zoom, photo.height * zoom); });
    };
    let down = false;
    stage.onpointerdown = (e) => { down = true; stage.setPointerCapture(e.pointerId); look(at(e)); dots(at(e)); };
    stage.onpointermove = (e) => { if (down) { look(at(e)); dots(at(e)); } };
    stage.onpointercancel = () => { down = false; loupe.hidden = true; dots(); };
    stage.onpointerup = (e) => {
      if (!down) return;
      down = false;
      loupe.hidden = true;
      const p = at(e);
      if (ends.length && Math.hypot(p[0] - ends[0][0], p[1] - ends[0][1]) * k < 40) { dots(); say('That’s too close to the front end. Tap the back end, where the stem goes in.'); return; }
      ends.push(p);
      if (ends.length > 1) draw(); else { dots(); ask(); }
    };
  }

  /** The barrel level and to scale, nose left: the drawing, or the photo turned and sized to match it. */
  function markFingers() {
    const stage = $('#gStage', body), W = stage.clientWidth;
    const { front, back } = gripEnds([d], fingers), side = Math.max(EDGE, (SPAN - d.length) / 2); // fingers set on another dart can be further out
    const fore = Math.max(side, front), s = W / (fore + Math.max(d.length + side, back)), left = fore * s, H = Math.round((photo ? 46 : 32) * s), mid = H / 2;
    stage.style.height = `${H}px`;
    stage.innerHTML = photo ? `<canvas></canvas><svg class="marks" aria-hidden="true"><path d="${outlinePath(d, s, { x: left, cy: mid, smoothGrooves: true })}" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="3"/><path d="${outlinePath(d, s, { x: left, cy: mid, smoothGrooves: true })}" fill="none" stroke="#fff" stroke-width="1.4" stroke-dasharray="5 4"/></svg><div class="held" id="gHeld"></div>`
      : `<div class="held" id="gHeld">${barrel(d, s)}<div id="gTips"></div></div>`;
    const box = $('#gHeld', stage);
    box.style.cssText = `position:absolute;left:${left}px;top:${mid - (d.diameter * s) / 2}px;width:${d.length * s}px;height:${d.diameter * s}px`;
    if (photo) {
      paint($('canvas', stage), W, H, (c, dpr) => {
        const [a, b] = ends, long = Math.hypot(b[0] - a[0], b[1] - a[1]), k = (d.length * s) / long;
        const ux = (b[0] - a[0]) / long, uy = (b[1] - a[1]) / long;
        const [nx, ny] = ux >= 0 ? [-uy, ux] : [uy, -ux]; // down the photo stays down, so a nose on the right is mirrored
        c.setTransform(k * ux * dpr, k * nx * dpr, k * uy * dpr, k * ny * dpr, (left - k * (ux * a[0] + uy * a[1])) * dpr, (mid - k * (nx * a[0] + ny * a[1])) * dpr);
        c.drawImage(photo, 0, 0);
      });
    }
    const tips = photo ? box : $('#gTips', stage);
    function show() {
      const on = gripOn(d, fingers);
      tips.innerHTML = fingersOn(d, s, mid, fingers) + on.map((f) => `<button class="tag" data-tip="${f.key}" style="left:${f.at * s}px;top:${(d.diameter * s) / 2 - f.from * (mid - 15)}px" aria-label="${FINGERS[f.key].label}, ${f.at.toFixed(1)} mm from the nose. Arrow keys move it.">${FINGERS[f.key].label}</button>`).join('');
      $$('[data-finger]', body).forEach((b) => { b.setAttribute('aria-pressed', !!fingers[b.dataset.finger]); b.classList.toggle('next', b.dataset.finger === asking); });
      $('#gSave', dlg).disabled = !on.length;
      say(asking ? `Tap where your ${NAMES[asking]} goes.` : on.length ? 'Drag a finger to move it, or across the barrel to swap sides.' : 'Pick a finger below to add it.');
      $$('[data-tip]', tips).forEach((b) => {
        b.onkeydown = (e) => {
          const by = { ArrowLeft: -0.5, ArrowRight: 0.5 }[e.key], f = gripOn(d, fingers).find((x) => x.key === b.dataset.tip);
          if (!by) return;
          e.preventDefault();
          place(f.key, f.at + by, f.y);
          show();
          $(`[data-tip=${f.key}]`, tips).focus({ preventScroll: true });
        };
      });
    }
    const where = (e) => { const b = stage.getBoundingClientRect(); return [(e.clientX - b.left - left) / s, (mid - (e.clientY - b.top)) / s]; };
    let drag = null;
    stage.onpointerdown = (e) => {
      const [at, y] = where(e);
      // The finger under the pointer: near enough along the barrel, and on the side that finger comes from.
      const hit = gripOn(d, fingers).filter((f) => Math.abs(f.at - at) < FINGERS[f.key].w / 2 && (y - f.y) * f.from > -FINGERS[f.key].w / 2).sort((a, b) => Math.hypot(a.at - at, a.y - y) - Math.hypot(b.at - at, b.y - y))[0];
      drag = { x: e.clientX, y: e.clientY, hit, by: hit ? [hit.at - at, hit.y - y] : [0, 0], moved: false };
      stage.setPointerCapture(e.pointerId);
    };
    stage.onpointermove = (e) => {
      if (!drag) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.moved = true;
      if (!drag.hit) return;
      const [at, y] = where(e);
      place(drag.hit.key, at + drag.by[0], y + drag.by[1]);
      show();
    };
    stage.onpointerup = (e) => {
      const tap = drag && !(drag.moved && drag.hit);
      drag = null;
      if (!tap || !asking) return;
      place(asking, ...where(e));
      const rest = FIRST.slice(FIRST.indexOf(asking) + 1);
      asking = FIRST.includes(asking) ? rest.find((k) => !fingers[k]) || null : null;
      show();
    };
    stage.onpointercancel = () => { drag = null; };
    show();
  }

  $('#gDart', dlg).onchange = (e) => {
    const next = sized(e.target.value);
    if (next) { if (len) fingers = onto(next, fingers, len); len = next.length; }
    d = next;
    draw();
  };
  $('#gSave', dlg).onclick = () => {
    const on = $('#gOn', dlg).checked;
    const kept = saveGrip({ dart: d.id, len: d.length, on, fingers });
    dlg.close();
    stay($('#view'), '#myGrip');
    toast(!kept ? 'This browser won’t keep it after you leave' : on ? 'Grip saved' : 'Grip saved. Tap My grip to see it');
  };
  $('#gDel', dlg)?.addEventListener('click', (e) => {
    if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'Tap again to remove'; return; }
    saveGrip(null);
    dlg.close();
    stay($('#view'), '#myGrip');
    toast('Grip removed');
  });
  dlg.onclose = () => { photo = null; body.innerHTML = ''; }; // lets go of the photo
  draw();
}

/** Sizes a canvas for this screen and draws on it in CSS pixels. */
function paint(canvas, w, h, how) {
  const dpr = Math.min(3, devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
  const c = canvas.getContext('2d');
  c.scale(dpr, dpr);
  how(c, dpr);
}
