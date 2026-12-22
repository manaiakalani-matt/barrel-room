// Life size: match an on-screen card to a real bank card so a millimetre really is a millimetre.
import { CARD, lifeSize, setLifeSize } from '../scale.js';
import { $ } from '../util.js';
import { openDialog, toast } from '../ui.js';

export function openCalibrate(done) {
  let v = lifeSize();
  const dlg = openDialog('Check life size', `
    <p>Hold any bank card upright against the box, then move the slider until its <b>width</b> matches. Your barrels will then be life size on this device.</p>
    <div class="card54" id="card">Card width<br>54 mm</div>
    <label>Fine tune<input class="cal" id="cs" type="range" min="2.500" max="9" step="0.01" value="${v}" style="width:100%"></label>
    <div class="bar"><button class="btn quiet" data-n="-0.02">A bit smaller</button><button class="btn quiet" data-n="0.02">A bit bigger</button></div>`,
  '<button class="btn quiet" id="reset">Use the default</button><button class="btn solid" id="ok">Save</button>');
  const draw = () => { $('#card', dlg).style.cssText = `width:${CARD.h * v}px;height:${Math.min(CARD.w * v, 230)}px;max-width:none`; };
  $('#cs', dlg).oninput = (e) => { v = +e.target.value; draw(); };
  dlg.querySelectorAll('[data-n]').forEach((b) => { b.onclick = () => { v = +(v + +b.dataset.n).toFixed(2); $('#cs', dlg).value = v; draw(); }; });
  $('#ok', dlg).onclick = () => { setLifeSize(v); dlg.close(); toast('Life size saved on this device'); done?.(); };
  $('#reset', dlg).onclick = () => { setLifeSize(null); dlg.close(); done?.(); };
  dlg.onclose = null;
  draw();
}
