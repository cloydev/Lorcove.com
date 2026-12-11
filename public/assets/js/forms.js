// Progressive form helpers: focus the error summary, guard double submits, check file count early.
import { $, $$, on } from './lib/dom.js';

const summary = $('[data-autofocus]');
if (summary) summary.focus();

$$('form[data-inquiry]').forEach((form) => {
  const files = form.querySelector('input[type=file]');
  on(form, 'submit', (e) => {
    if (files && files.files.length > 3) { e.preventDefault(); alert('Attach up to three files.'); return; }
    const btn = form.querySelector('[type=submit]');
    if (form.dataset.sent) { e.preventDefault(); return; } // the submit key also makes a resend harmless
    form.dataset.sent = '1';
    if (btn) { btn.setAttribute('aria-busy', 'true'); btn.textContent = 'Sending…'; }
  });
});
