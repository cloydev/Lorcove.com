// Sponsor cards: a view counts only when half the card stayed on screen for a second, once per page.
import { $$ } from './dom.js';
import { track } from './api.js';

export function wireSponsors(root = document) {
  const links = $$('[data-sponsor]', root);
  links.forEach((a) => a.addEventListener('click', () => track('sponsor_click', a.dataset.placement || '')));
  if (!links.length || !('IntersectionObserver' in window)) return;
  const timers = new Map();
  const seen = new Set();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const link = e.target.matches('[data-sponsor]') ? e.target : e.target.querySelector('[data-sponsor]');
      const place = link.dataset.placement || '';
      if (e.isIntersecting && !seen.has(place)) {
        timers.set(e.target, setTimeout(() => { seen.add(place); io.unobserve(e.target); track('sponsor_view', place); }, 1000));
      } else { clearTimeout(timers.get(e.target)); timers.delete(e.target); }
    }
  }, { threshold: 0.5 });
  links.forEach((a) => io.observe(a.closest('aside') || a));
}
