// Pages move from one to the next with a view transition (base.css opts the site and the editor in). A page that has not
// opted in (a guest page, the staff page) is still handed the transition and reports it as an uncaught error, so the
// transition is skipped on the way there. Guest pages always end in /invitation or /greeting.
addEventListener('pageswap', (e) => {
  const vt = e.viewTransition;
  if (!vt) return;
  let path = '';
  try { path = new URL(e.activation.entry.url).pathname; } catch { /* where it goes is unknown */ }
  if (!path || /\/(invitation|greeting)\/?$|\/staff(\/|$)/.test(path)) vt.skipTransition();
});
