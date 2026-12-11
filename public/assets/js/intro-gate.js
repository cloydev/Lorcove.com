// Lorcove's logo intro (views/partials/intro.php) plays on the first site page of a visit, never with reduced motion. This
// runs in <head>, before the first paint, so the page is never shown first and covered after; site.js ends the intro.
(function (d) {
  try {
    if (!sessionStorage.getItem('lc-intro') && !matchMedia('(prefers-reduced-motion: reduce)').matches) { d.classList.add('lc-intro-on'); window.__lcIntroAt = performance.now(); }
  } catch (e) { /* no storage: no intro */ }
})(document.documentElement);
