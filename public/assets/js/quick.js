// "Your name" + "Create": a name gives you your own page of a design and its link, at once. Used on the home page (in a
// dialog) and under every greeting and invitation (in the page). No account, no second step.
import { $, $$, on, h, icon, prefersReducedMotion } from './lib/dom.js';
import { api, track } from './lib/api.js';

const phone = () => matchMedia('(hover: none)').matches;
async function copy(text, btn) {
  let ok = true; try { await navigator.clipboard.writeText(text); } catch { ok = false; }
  if (!ok) { const t = h('textarea', { style: { position: 'fixed', opacity: '0' } }); t.value = text; btn.after(t); t.select(); try { ok = document.execCommand('copy'); } catch { /* the link stays selectable */ } t.remove(); }
  const s = $('span', btn), was = btn.dataset.was || (btn.dataset.was = s.textContent); s.textContent = ok ? 'Copied' : 'Select and copy'; btn.classList.toggle('did', ok); clearTimeout(btn._t); btn._t = setTimeout(() => { s.textContent = was; btn.classList.remove('did'); }, 2200); return ok;
}

/** What you get after "Create": the link first, ways to send it, and a private way back in. d is the server's answer. */
export function madeView(d, name) {
  const url = d.url, invite = d.kind === 'invitation', text = invite ? `You are invited: ${name}` : `A little something for you, from ${name}`, short = url.replace(/^https?:\/\//, ''), tail = short.indexOf('/');
  const way = (label, ic, href, only = true) => (only ? h('a.mk-way', { href, target: href.startsWith('http') ? '_blank' : null, rel: 'noopener', onclick: () => track('share_native') }, icon(ic, 22), h('span', { text: label })) : null);
  const copyBtn = h('button.mk-copy', { type: 'button', 'data-copy-link': '' }, icon('copy', 20), h('span', { text: 'Copy link' })); copyBtn.addEventListener('click', () => { copy(url, copyBtn); track('share_copy'); });
  const share = navigator.share ? h('button.mk-way', { type: 'button' }, icon('share', 22), h('span', { text: 'Share' })) : null; if (share) share.addEventListener('click', () => navigator.share({ url, title: text, text }).then(() => track('share_native')).catch(() => {}));
  const keyBtn = d.editUrl ? h('button.mk-copy.soft', { type: 'button' }, icon('copy', 18), h('span', { text: 'Copy private link' })) : null; if (keyBtn) keyBtn.addEventListener('click', () => copy(d.editUrl, keyBtn));
  return h('div.mk-done', {},
    h('p.mk-ok', {}, icon('check', 22), 'Ready to send'),
    h('p.mk-lead', {}, 'Whoever opens this link sees ', h('b', { text: name }), ' on it.'),
    h('div.mk-link.linkbox', { tabindex: '0', 'aria-label': 'Your link' }, h('span', {}, short.slice(0, tail), h('b', { text: short.slice(tail) }))), copyBtn,
    h('div.mk-ways', {}, share, way('Messenger', 'send', `fb-messenger://share/?link=${encodeURIComponent(url)}`, phone()), way('Viber', 'phone', `viber://forward?text=${encodeURIComponent(text + ' ' + url)}`, phone()), way('Facebook', 'people', `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`), way('Open it', 'play', url)),
    invite && !d.complete ? h('p.mk-next', {}, icon('calendar', 22), h('span', {}, 'Your guests still need the date and the place. ', h('a', { href: d.openUrl, text: 'Add them now' }))) : null,
    d.editUrl ? h('details.mk-key', {}, h('summary', { text: 'Change or delete it later' }), h('p', { text: 'Keep this private link. It opens the editor for this page, so do not send it to anyone.' }), h('div.key', {}, h('input', { readonly: true, value: d.editUrl, 'aria-label': 'Private edit link', onfocus: (e) => e.target.select() }), keyBtn)) : d.studioUrl ? h('p.mk-fine', {}, 'It is saved in ', h('a', { href: d.studioUrl, text: 'My studio' }), '.') : null);
}

/** The same under a greeting: the link in the place of the name, a button that copies it, and nothing else in the way. */
export function madeMini(d, name) {
  const url = d.url, short = url.replace(/^https?:\/\//, ''), tail = short.indexOf('/'), b = h('button.g-btn.solid.go', { type: 'button', 'data-copy-link': '' }, h('span', { text: 'Copy link' })); b.addEventListener('click', () => { copy(url, b); track('share_copy'); });
  const say = `From ${name}`, share = navigator.share ? h('button', { type: 'button', text: 'Share' }) : null; if (share) share.addEventListener('click', () => navigator.share({ url, title: say, text: say }).then(() => track('share_native')).catch(() => {}));
  const key = d.editUrl ? h('button', { type: 'button', 'data-edit': d.editUrl, title: 'Keep this private link. It opens the editor for your page.' }, h('span', { text: 'Copy my edit link' })) : null; if (key) key.addEventListener('click', () => copy(d.editUrl, key));
  return h('div.g-make.made', { 'aria-label': 'Your link is live' }, h('div.linkbox', { tabindex: '0', 'aria-label': 'Your link' }, short.slice(0, tail), h('b', { text: short.slice(tail) })), b,
    h('p.more', {}, h('a', { href: url, target: '_blank', rel: 'noopener', text: 'Open it' }), share, d.kind === 'invitation' && !d.complete ? h('a', { href: d.openUrl, text: 'Add the date and place' }) : null, key || (d.studioUrl ? h('a', { href: d.studioUrl, text: 'My studio' }) : null)));
}

/** A handful of small stars flies out of the button. */
function burst(from) {
  if (prefersReducedMotion() || !from.animate) return; const r = from.getBoundingClientRect(), box = h('div', { style: { position: 'fixed', left: r.left + r.width / 2 + 'px', top: r.top + r.height / 2 + 'px', zIndex: 9999, pointerEvents: 'none' }, 'aria-hidden': 'true' }); (from.closest('dialog') || document.body).append(box);
  for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283 + Math.random() * 0.4, d = 70 + Math.random() * 120, s = h('i', { style: { position: 'absolute', width: '14px', height: '14px', margin: '-7px', background: ['#8f5bff', '#59cfff', '#ff8fdc', '#ffd36b'][i % 4], clipPath: 'polygon(50% 0, 60% 40%, 100% 50%, 60% 60%, 50% 100%, 40% 60%, 0 50%, 40% 40%)' } }); box.append(s); s.animate([{ transform: 'scale(0)' }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px) rotate(${Math.random() * 200}deg) scale(${0.7 + Math.random()})`, offset: 0.55, opacity: 1 }, { transform: `translate(${Math.cos(a) * d * 1.15}px, ${Math.sin(a) * d * 1.15 + 60}px) rotate(300deg) scale(0)`, opacity: 0 }], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.15,.8,.3,1)', fill: 'forwards' }); }
  setTimeout(() => box.remove(), 1600);
}

/**
 * Wires every [data-quick] form. data-quick="template-id" goes through /api/quick, an empty one to the form's own address.
 * onType({ field: name }) keeps a card in step with what is typed; done(view, answer, form) shows the result in the page;
 * make(answer, name) draws it.
 */
export function wireQuick(onType, done, make = madeView) {
  $$('[data-quick]').forEach((form) => {
    if (form.dataset.wired) return; form.dataset.wired = '1'; // a Fun page wires the copy at its end again on every replay
    form.noValidate = true; const inputs = $$('input[data-name]:not([type=radio])', form), err = $('.err', form), btn = $('button[type=submit]', form), label = $('span', btn), was = label.textContent, more = $('[data-customize]', form), template = form.dataset.quick;
    const say = (m) => { err.textContent = m; err.hidden = !m; }, names = () => Object.fromEntries([...inputs.map((i) => [i.dataset.name, i.value.trim()]), ...$$('input[type=radio][data-name]:checked', form).map((i) => [i.dataset.name, i.value])]); // a Fun page also asks who is sending
    inputs.forEach((i) => on(i, 'input', () => { say(''); const n = names(); onType && onType(n); if (more) { const u = new URL(more.href); for (const [k, v] of Object.entries(n)) { v ? u.searchParams.set(k, v) : u.searchParams.delete(k); } more.href = u; } }));
    on(form, 'submit', async (e) => {
      e.preventDefault(); if (btn.disabled) return; const n = names(), empty = inputs.find((i) => !i.value.trim()); if (empty) { say(inputs.length > 1 && inputs.some((i) => i.value.trim()) ? 'Type both names first.' : `Type ${inputs.length > 1 ? 'both names' : empty.dataset.name === 'childName' ? 'the name' : 'your name'} first.`); empty.focus(); return; }
      say(''); btn.disabled = true; btn.setAttribute('aria-busy', 'true'); label.textContent = 'Making your link…';
      try {
        const hidden = Object.fromEntries([...new FormData(form).entries()].filter(([k]) => !k.startsWith('names[')));
        const d = template ? await api('/api/quick', { method: 'POST', body: { template, names: n } }) : await api(form.action, { method: 'POST', body: { ...hidden, names: n } });
        burst(btn); const view = make(d, inputs.map((i) => i.value.trim()).join(' & '));
        if (done) done(view, d, form); else { const { openDialog } = await import('./lib/ui.js'); openDialog({ title: 'Your link is live', body: view, initialFocus: '.mk-copy' }); }
      } catch (x) { say(x.status === 0 ? 'You seem to be offline. Nothing was made yet.' : x.message); }
      btn.disabled = false; btn.removeAttribute('aria-busy'); label.textContent = was;
    });
  });
}
