// Any card opens its design full screen, growing out of the card. The address follows, so Back and shared links work.
import { $, on } from './lib/dom.js';
import { track } from './lib/api.js';
import { rest } from './lib/autoplay.js';
import { Preview, fetchPayload, primeSound } from './preview.js';

let now = null, opener = null;
const face = (link) => { const card = link && link.closest('.tc'), img = card && $('[data-shape] img', card); return img ? { rect: $('[data-shape]', card).getBoundingClientRect(), src: img.currentSrc || img.src } : null; };

async function open(id, link, push = true) {
  if (now) return; opener = link; primeSound(link.dataset.music); track('template_select', id); rest(true); const name = link.closest('.tc') ? $('.tc-meta a', link.closest('.tc')).textContent : 'Preview';
  now = new Preview({ id, from: face(link), title: name, onClose: () => (history.state && history.state.lcPreview ? history.back() : shut()) }); if (push) history.pushState({ lcPreview: id }, '', link.getAttribute('href')); await now.mount();
}
async function shut() { if (!now) return; const p = now; now = null; const f = face(opener); await p.close({ to: f && f.rect.bottom > 0 && f.rect.top < innerHeight ? f.rect : null }); rest(false); if (opener && document.contains(opener)) (opener.tabIndex < 0 ? $('.tc-meta a', opener.closest('.tc')) : opener).focus({ preventScroll: true }); }

on(document, 'click', '[data-preview]', (e, link) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return; e.preventDefault(); open(link.dataset.preview, link); }); // a new tab still works
on(document, 'pointerover', '[data-preview]', (e, link) => { if (e.pointerType === 'mouse') fetchPayload(link.dataset.preview).catch(() => {}); });
on(document, 'focusin', '[data-preview]', (e, link) => fetchPayload(link.dataset.preview).catch(() => {}));
addEventListener('popstate', (e) => { const id = e.state && e.state.lcPreview; if (now && !id) shut(); else if (!now && id) { const l = $(`[data-preview="${CSS.escape(id)}"]`); if (l) open(id, l, false); } });
