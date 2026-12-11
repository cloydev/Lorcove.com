// Search and occasion chips, right where the cards are. Without JavaScript the same links and form work through the server.
import { $, $$, on, debounce, prefersReducedMotion } from './lib/dom.js';

const list = $('[data-cards]');
if (list) {
  const cards = $$('.tc', list), none = $('[data-none]'), q = $('[data-search]'), chips = $$('[data-filter]'), keep = list.dataset.url, state = (b) => (b.matches('a') ? 'aria-current' : 'aria-pressed');
  let occ = (chips.find((b) => b.getAttribute(state(b)) === 'true') || { dataset: { filter: '' } }).dataset.filter;
  const fits = (c, w) => { const of = c.dataset.occasion; return (!occ || !of || of === occ || (of === 'holidays' && (occ === 'christmas' || occ === 'newyear'))) && w.every((x) => c.dataset.find.includes(x)); }; // a Christmas and New Year design is found under both
  const show = () => {
    const w = (q ? q.value : '').toLowerCase().trim().split(/\s+/).filter(Boolean); let n = 0; cards.forEach((c) => { const ok = fits(c, w); c.hidden = !ok; if (ok && c.dataset.occasion) n++; }); if (none) none.hidden = n > 0; list.scrollTo({ left: 0 }); dispatchEvent(new Event('resize'));
    if (keep) { const u = new URL(location.href); occ ? u.searchParams.set('occasion', occ) : u.searchParams.delete('occasion'); w.length ? u.searchParams.set('q', w.join(' ')) : u.searchParams.delete('q'); history.replaceState(history.state, '', u); }
  };
  const swap = () => (document.startViewTransition && !prefersReducedMotion() ? document.startViewTransition(show) : show());
  on(document, 'click', '[data-filter]', (e, b) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); occ = b.dataset.filter; chips.forEach((x) => { const is = x === b; if (x.matches('a')) is ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current'); else x.setAttribute('aria-pressed', String(is)); }); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); swap(); });
  if (q) { on(q, 'input', debounce(show, 90)); on(q.form, 'submit', (e) => { if (cards.some((c) => !c.hidden && c.dataset.occasion)) { e.preventDefault(); q.blur(); list.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }); }
}
