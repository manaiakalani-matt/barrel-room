// The "Unlock photos" button at the top, and its password box. See js/locked.js.
import { $ } from '../util.js';
import { openDialog, toast } from '../ui.js';
import * as locked from '../locked.js';

/** Call once at the start. `changed` redraws the page. */
export async function setUpPhotos(changed) {
  if (!await locked.findLock()) return;
  const button = $('#pics');
  const label = () => { button.querySelector('span').textContent = locked.isOpen() ? 'Photos on' : 'Unlock photos'; };
  button.hidden = false;
  button.onclick = () => (locked.isOpen() ? askLock(done) : askPassword(done));
  const done = () => { label(); changed(); };
  if (locked.isOpen()) done(); else label();
}

function askPassword(done) {
  const dlg = openDialog('Unlock photos', `<form id="pw">
    <p>The photos belong to the makers, so they’re only for our darts team. Everyone else gets the drawings.</p>
    <label>Team password<input type="password" id="pwd" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" required></label>
    <label class="tick"><input type="checkbox" id="see">Show password</label>
    <p class="err" id="pwerr" role="alert"></p></form>`, '<button class="btn solid" form="pw" id="pwgo">Unlock</button>');
  const box = $('#pwd', dlg), go = $('#pwgo', dlg), err = $('#pwerr', dlg);
  box.focus();
  $('#see', dlg).onchange = (e) => { box.type = e.target.checked ? 'text' : 'password'; };
  $('#pw', dlg).onsubmit = async (e) => {
    e.preventDefault();
    err.textContent = '';
    go.disabled = true;
    go.textContent = 'Unlocking…';
    const ok = await locked.unlock(box.value);
    if (ok) { dlg.close(); done(); toast('Photos unlocked on this device'); return; }
    go.disabled = false;
    go.textContent = 'Unlock';
    err.textContent = 'That’s not the password. Check each word and try again.';
    box.focus();
  };
}

function askLock(done) {
  const dlg = openDialog('Photos are on', '<p>This device remembers the password. Lock the photos if you’re lending it to someone or it isn’t yours.</p>', '<button class="btn" id="relock">Lock photos on this device</button>');
  $('#relock', dlg).onclick = async () => { await locked.relock(); dlg.close(); done(); toast('Photos locked'); };
}
