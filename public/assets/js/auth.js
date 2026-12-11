// Sign-in pages (views/pages/auth/*): the official Google Identity Services button (when configured), error focus, the eye
// that shows the password, how strong a new password is, a busy button while the form goes, and the fan of designs beside
// the form tilting a little with the mouse. Moving the fan writes one transform on one element, only while the mouse moves.
import { $, $$, readJson, at, prefersReducedMotion, lowPower } from './lib/dom.js';
import { api } from './lib/api.js';

const summary = $('[data-autofocus]');
if (summary) summary.focus();

const cfg = readJson('lc-google');
const host = $('#g-signin');
if (cfg && host) {
  const err = $('[data-google-error]');
  const start = () => {
    if (!window.google || !google.accounts || !google.accounts.id) return setTimeout(start, 150);
    google.accounts.id.initialize({
      client_id: cfg.clientId,
      ux_mode: 'popup',
      callback: async (resp) => {
        try {
          const r = await api('/auth/google', { method: 'POST', body: { credential: resp.credential, next: host.dataset.next } });
          location.href = r.next || at('/studio');
        } catch (e) { err.textContent = e.message; err.hidden = false; }
      },
    });
    google.accounts.id.renderButton(host, { type: 'standard', theme: 'outline', size: 'large', text: host.dataset.text || 'signin_with', shape: 'pill', logo_alignment: 'left',
      width: Math.min(400, host.clientWidth || 320), locale: document.documentElement.lang || 'en' }); // same language as the page around it
  };
  start();
}

/* the eye: shows the password while pressed on */
$$('[data-eye]').forEach((b) => {
  const input = document.getElementById(b.getAttribute('aria-controls'));
  if (!input) return;
  b.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    if (show) input.dataset.shown = ''; else delete input.dataset.shown;
    b.setAttribute('aria-pressed', String(show)); b.setAttribute('aria-label', show ? 'Hide the password' : 'Show the password');
    const use = b.querySelector('use'); if (use) use.setAttribute('href', use.getAttribute('href').replace(/#(visible|hidden)$/, show ? '#hidden' : '#visible'));
    input.focus({ preventScroll: true }); const n = input.value.length; try { input.setSelectionRange(n, n); } catch { /* email-like inputs */ }
  });
});

/* how strong a new password is: length first, then variety; words, not only colour */
const meter = $('[data-meter]');
if (meter) {
  const input = $('#password'), bars = $$('i > b', meter), say = $('span', meter);
  const LOOK = [['At least 10 characters', '#c6c0e6'], ['Too short', '#bd2146'], ['Okay', '#d68a00'], ['Good', '#3a9d6a'], ['Strong', '#0c7a54']];
  const score = (v) => {
    if (!v) return 0;
    if (v.length < 10) return 1;
    const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(v)).length;
    return Math.min(4, 2 + (kinds >= 3 ? 1 : 0) + (v.length >= 14 && kinds >= 2 ? 1 : 0));
  };
  const show = () => {
    const s = score(input.value), [text, c] = LOOK[s];
    bars.forEach((b, i) => { b.style.transform = `scaleX(${i < s ? 1 : 0})`; b.style.background = c; });
    if (say.textContent !== text) say.textContent = text;
  };
  input.addEventListener('input', show); show();
}

/* the button says it is working, and a second tap does not send the form twice */
$$('[data-au-form]').forEach((form) => form.addEventListener('submit', () => {
  const b = $('.au-go', form); if (!b) return;
  setTimeout(() => b.setAttribute('aria-busy', 'true'), 0); // after the browser's own checks let it go
}));
addEventListener('pageshow', (e) => { if (e.persisted) $$('.au-go[aria-busy]').forEach((b) => b.removeAttribute('aria-busy')); }); // back from the next page

/* the fan of designs leans toward the mouse */
const show = $('.au-show'), stage = $('[data-au-stage]');
if (show && stage && matchMedia('(hover: hover) and (pointer: fine)').matches && !prefersReducedMotion() && !lowPower()) {
  let x = 0, y = 0, raf = 0;
  const apply = () => { raf = 0; stage.style.transform = `rotateY(${(x * 7).toFixed(2)}deg) rotateX(${(-y * 5).toFixed(2)}deg)`; };
  show.addEventListener('pointermove', (e) => {
    const r = show.getBoundingClientRect(); x = (e.clientX - r.left) / r.width - 0.5; y = (e.clientY - r.top) / r.height - 0.5;
    if (!raf) raf = requestAnimationFrame(apply);
  }, { passive: true });
  show.addEventListener('pointerleave', () => { x = 0; y = 0; if (!raf) raf = requestAnimationFrame(apply); });
}
