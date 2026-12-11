// My studio actions: copy/share, duplicate, unpublish, delete, answers, claiming device greetings.
import { $, $$, on, at } from './lib/dom.js';
import { api } from './lib/api.js';
import { toast, confirmDialog, copyText, busy } from './lib/ui.js';
import { shareLink } from './lib/share.js';

on(document, 'click', '[data-copy]', async (e, b) => { const ok = await copyText(b.dataset.copy, $('[data-url-input]')); toast(ok ? 'Link copied' : 'Select the link to copy it', { kind: ok ? 'ok' : 'err' }); });
on(document, 'click', '[data-share]', (e, b) => shareLink({ url: b.dataset.share, title: document.title, input: $('[data-url-input]') }));

on(document, 'click', '[data-duplicate]', async (e, b) => {
  busy(b, true, 'Copying…');
  try { const r = await api(`/api/projects/${b.dataset.duplicate}/duplicate`, { method: 'POST', body: {} }); location.href = at('/edit/' + r.project.id); }
  catch (x) { busy(b, false); toast(x.message, { kind: 'err' }); }
});

on(document, 'click', '[data-unpublish]', async (e, b) => {
  if (!(await confirmDialog({ title: 'Unpublish this page?', message: 'Guests will see a polite “not available” page until you publish again. Your link and draft stay yours.', confirmLabel: 'Unpublish' }))) return;
  try { await api(`/api/projects/${b.dataset.unpublish}/unpublish`, { method: 'POST', body: {} }); toast('Unpublished'); setTimeout(() => location.reload(), 600); }
  catch (x) { toast(x.message, { kind: 'err' }); }
});

on(document, 'click', '[data-delete]', async (e, b) => {
  if (!(await confirmDialog({ title: 'Delete this project?', message: 'This removes the draft and takes the page offline for guests. It cannot be undone.', confirmLabel: 'Delete', danger: true }))) return;
  try { await api(`/api/projects/${b.dataset.delete}/delete`, { method: 'POST', body: { confirm: 'delete' } }); location.href = at('/studio'); }
  catch (x) { toast(x.message, { kind: 'err' }); }
});

on(document, 'click', '[data-del-rsvp]', async (e, b) => {
  if (!(await confirmDialog({ title: 'Delete this reply?', message: 'The guest can send a new reply from the invitation.', confirmLabel: 'Delete', danger: true }))) return;
  try { await api(`/api/projects/${b.dataset.project}/rsvps/${b.dataset.delRsvp}/delete`, { method: 'POST', body: {} }); b.closest('tr').remove(); toast('Reply deleted'); }
  catch (x) { toast(x.message, { kind: 'err' }); }
});

on(document, 'click', '[data-del-answer]', async (e, b) => {
  if (!(await confirmDialog({ title: 'Delete this answer?', message: 'It leaves this list for good.', confirmLabel: 'Delete', danger: true }))) return;
  try { await api(`/api/projects/${b.dataset.project}/answers/${b.dataset.delAnswer}/delete`, { method: 'POST', body: {} }); b.closest('li').remove(); toast('Answer deleted'); }
  catch (x) { toast(x.message, { kind: 'err' }); }
});

on(document, 'click', '[data-del-media]', async (e, b) => {
  if (!(await confirmDialog({ title: 'Delete this upload?', message: 'It will be removed from your library.', confirmLabel: 'Delete', danger: true }))) return;
  try { await api(`/api/media/${b.dataset.delMedia}/delete`, { method: 'POST', body: {} }); b.closest('[data-media]').remove(); toast('Upload deleted'); }
  catch (x) { toast(x.message, { kind: 'err' }); }
});


on(document, 'click', '[data-resend]', async (e, b) => {
  busy(b, true, 'Sending…');
  try { await api('/verify/resend', { method: 'POST', body: {} }); busy(b, false); b.textContent = 'Email sent'; b.disabled = true; }
  catch (x) { busy(b, false); toast(x.message, { kind: 'err' }); }
});

// Greetings made on this device without an account can be moved into the account (owner key proves it).
const keys = [];
try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('lc-owner:')) keys.push([k.slice(9), localStorage.getItem(k)]); } } catch {}
const claimBox = $('[data-claim]');
if (claimBox && keys.length) {
  claimBox.hidden = false;
  $('[data-claim-text]').textContent = `${keys.length} greeting${keys.length === 1 ? '' : 's'} made on this device ${keys.length === 1 ? 'is' : 'are'} not in your Studio yet.`;
  on($('[data-claim-go]'), 'click', async (e) => {
    busy(e.currentTarget, true, 'Moving…');
    let moved = 0;
    for (const [id, key] of keys) {
      try { await api(`/api/projects/${id}/claim`, { method: 'POST', ownerKey: key, body: {} }); moved++; } catch { /* already claimed or deleted */ }
      try { localStorage.removeItem('lc-owner:' + id); } catch {}
    }
    toast(`${moved} moved to your Studio`);
    setTimeout(() => location.reload(), 700);
  });
}
