// A Fun page (fun.lorcove.com/…/surprise): the cover is already there; the game lives in js/play/.
import { $, $$, on, readJson, simpleView } from './lib/dom.js';
import { track } from './lib/api.js';
import { wireSponsors } from './lib/sponsor.js';
import { start } from './play/mount.js';

const data = readJson('lc-guest'), root = $('#play');
if (data && root) {
  document.documentElement.classList.toggle('simple', simpleView());
  const page = start(root, data, { mode: 'guest', onFinale: (panel) => wireSponsors(panel) });
  on($('.pl-cover', root), 'click', () => track('guest_open', data.template.id));
  window.lcPlay = page; // the walkthrough tests drive it
  wireReport();
}

function wireReport() {
  const dlg = $('#report-dialog'), form = $('[data-report-form]'); if (!dlg || !form) return;
  on(dlg, 'click', (e) => { if (e.target === dlg) dlg.close(); });
  on(form, 'submit', async (e) => {
    if (e.submitter && e.submitter.value === 'cancel') return; e.preventDefault(); const err = $('.err', form);
    try {
      const r = await fetch(form.dataset.url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ ...Object.fromEntries(new FormData(form).entries()), token: form.dataset.token }) });
      const d = await r.json().catch(() => ({})); if (!r.ok || !d.ok) throw new Error(d.error && d.error.message);
      form.replaceChildren(Object.assign(document.createElement('h2'), { textContent: 'Thank you' }), Object.assign(document.createElement('p'), { textContent: d.message })); setTimeout(() => dlg.close(), 2200);
    } catch (x) { err.textContent = x.message || 'The report could not be sent.'; err.hidden = false; }
  });
  $$('[data-report]').forEach((b) => on(b, 'click', () => dlg.showModal()));
}
