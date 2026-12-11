// A published greeting or invitation. At first there is only the cover. "Tap to open" starts the film and the music; when the
// film has ended the pages under it are there, and renderer/story.js opens each one as the guest scrolls to it.
import { $, $$, on, readJson, simpleView, lowPower, saveData, prefersReducedMotion, gentleMotion, uid } from './lib/dom.js';
import { track } from './lib/api.js';
import { shareLink } from './lib/share.js';
import { wireSponsors } from './lib/sponsor.js';
import { Scene } from './renderer/scene.js';
import { music, trackFor } from './renderer/audio.js';
import { wake } from './renderer/sounds.js';
import { startCountdowns, setServerNow } from './renderer/countdown.js';
import { wireQuick, madeMini } from './quick.js';

const data = readJson('lc-guest'), stage = $('#stage'), root = $('.g-root');
if (data && stage) init();

/** The pages' own script and styles are fetched while the guest reads the cover, so they are there when the film ends. */
let pages = null;
function fetchPages() {
  const css = () => new Promise((done) => { const own = $('link[href*="/css/guest.css"]'), l = document.createElement('link'); l.rel = 'stylesheet'; l.href = own.getAttribute('href').replace('guest.css', 'story.css'); l.onload = l.onerror = done; document.head.append(l); });
  return (pages = pages || Promise.all([import('./renderer/story.js'), css()]).then(([m]) => m));
}

function init() {
  setServerNow(data.serverNow);
  // Only Simple view (the guest's own choice) shows the still page. "Reduce motion" (often a battery saver) still opens the card and
  // plays its film; the pages fade and rise instead of swinging, and fewer things drift. A weak phone gets the same design, drawn lighter.
  const simple = simpleView(), gentle = gentleMotion(), low = lowPower() || gentle; document.documentElement.classList.toggle('simple', simple); document.documentElement.classList.toggle('gentle', gentle);
  const scene = new Scene(stage, { template: data.template, draft: data.draft, media: data.media, mode: 'guest', lowPower: low, saveData: saveData(), simple, gentle });
  const openBtn = $('[data-open]', stage), skipBtn = $('[data-skip]', stage), tune = $('[data-sound]'), content = $('#content'), audio = trackFor(data.template, data.draft, data.media);
  const to = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null, straight = to && content.contains(to) ? to : null; // a link straight to a section, such as …/invitation#rsvp
  if (audio) music.set(audio.url, audio.volume);
  music.on(() => { const p = music.want; tune.setAttribute('aria-pressed', String(p)); tune.setAttribute('aria-label', p ? 'Turn the music off' : 'Turn the music on'); });
  on(tune, 'click', () => (music.want ? music.pause() : music.play()));

  let told = false;
  /** Everything under the cover. Only once, and only after it has been opened. */
  const tell = async () => {
    if (told) return; told = true; root.classList.add('opened'); if (audio) tune.hidden = false; startCountdowns(document);
    const { Story } = await fetchPages(), canSound = () => music.want || (!audio && !music.muted);
    new Story(content, { template: data.template, draft: data.draft, media: data.media, story: data.story, book: data.book, low, saveData: saveData(), simple, gentle, canSound }).mount(); if (straight) straight.scrollIntoView();
  };
  scene.onState = (s) => { skipBtn.hidden = s !== 'opening'; if (s === 'settled') tell(); };
  // The film and the pages load while the guest reads the cover, but only after the page itself is there.
  const warm = () => (window.requestIdleCallback || ((fn) => setTimeout(fn, 600)))(() => { scene.prepare().then(fetchPages); });
  if (!simple) { if (document.readyState === 'complete') warm(); else addEventListener('load', warm, { once: true }); } // the film is the card itself: it loads behind the cover, also on Data Saver

  on(openBtn, 'click', (e) => { e.preventDefault(); wake(); if (audio && !music.muted) music.play(); track('guest_open', data.template.id); scene.open(); stage.focus({ preventScroll: true }); fetchPages(); }); // music inside the tap: phones allow it only then
  on(skipBtn, 'click', () => { scene.skip(); track('guest_skip', data.template.id); stage.focus({ preventScroll: true }); });
  $$('[data-replay-end]').forEach((b) => on(b, 'click', () => { stage.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' }); scene.replay(); track('guest_replay', data.template.id); }));
  $$('[data-simple]').forEach((b) => { b.setAttribute('aria-pressed', String(simpleView())); on(b, 'click', () => { simpleView(!simpleView()); location.reload(); }); });
  stage.tabIndex = -1; if (simple || straight) scene.settleNow();
  new IntersectionObserver((es) => { const away = es[es.length - 1].intersectionRatio < 0.12; stage.classList.toggle('past', away); root.classList.toggle('past', away); }, { threshold: [0, 0.12] }).observe(stage); // the cue rests when nobody can see it, and the music mark turns dark over the paper

  $$('[data-share]').forEach((b) => on(b, 'click', () => shareLink({ url: b.dataset.url, title: document.title })));
  wireQuick(null, (view, d, form) => { form.replaceWith(view); view.tabIndex = -1; view.focus({ preventScroll: true }); }, madeMini);
  wireRsvp(); wireReport(); wireTabs(); wireSponsors();
}

function wireTabs() {
  $$('[data-tabs]').forEach((root) => {
    const tabs = $$('[role="tab"]', root), select = (t) => { tabs.forEach((x) => { const is = x === t; x.setAttribute('aria-selected', String(is)); x.tabIndex = is ? 0 : -1; $('#' + x.getAttribute('aria-controls')).hidden = !is; }); t.focus(); };
    tabs.forEach((t, i) => { on(t, 'click', () => select(t)); on(t, 'keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); select(tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]); } }); });
  });
}

const post = async (url, body) => { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) }), d = await r.json().catch(() => ({})); return { ok: r.ok && d.ok, d }; };

function wireRsvp() {
  const form = $('[data-rsvp]'); if (!form) return; const done = $('[data-rsvp-done]'), err = $('.err', form), party = $('[data-party]', form), key = 'lc-rsvp:' + location.pathname; let submitKey = uid(20), confirmDup = false;
  let saved = (() => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } })(); // the guest's own reply, so they can correct it
  const el = (tag, props) => Object.assign(document.createElement(tag), props), say = (m) => { err.textContent = m; err.hidden = !m; };
  const showDone = (r) => {
    const b = el('button', { type: 'button', className: 'g-btn', textContent: 'Change my reply' }); on(b, 'click', () => { form.hidden = false; done.hidden = true; form.elements.name.value = r.name || ''; $(`[name="attending"][value="${r.attending}"]`, form).checked = true; syncParty(); form.elements.name.focus(); });
    done.replaceChildren(el('strong', { textContent: r.message || 'Thank you!' }), el('p', { textContent: r.attending === 'yes' ? `You are coming, ${r.partySize} ${r.partySize === 1 ? 'guest' : 'guests'}.` : 'You replied that you cannot come.' }), b); done.hidden = false; form.hidden = true;
  };
  const syncParty = () => { party.hidden = form.elements.attending.value === 'no'; }; on(form, 'change', syncParty); syncParty(); if (saved) showDone(saved);
  on(form, 'submit', async (e) => {
    e.preventDefault(); say(''); const body = Object.fromEntries(new FormData(form).entries());
    if (!body.name || body.name.trim().length < 2) { say('Please enter your name.'); form.elements.name.focus(); return; } if (!body.attending) { say('Let the hosts know if you can come.'); return; }
    body.submitKey = submitKey; if (confirmDup) body.confirmDuplicate = 1; if (saved && saved.responseId) { body.responseId = saved.responseId; body.editToken = saved.editToken; } const btn = $('[type="submit"]', form); btn.disabled = true;
    try {
      const { ok, d } = await post(location.pathname.replace(/\/[^/]+$/, '/rsvp'), body);
      if (!ok) { const x = d.error || {}; if (x.code === 'possible_duplicate') confirmDup = true; say((x.message || 'Your reply could not be sent. Please try again.') + (confirmDup ? ' Send again to confirm.' : '')); return; }
      saved = { responseId: d.responseId, editToken: d.editToken || (saved && saved.editToken), attending: d.attending, partySize: d.partySize, name: d.name, message: d.message }; try { localStorage.setItem(key, JSON.stringify(saved)); } catch { /* private window: it still went through */ }
      submitKey = uid(20); confirmDup = false; showDone(saved); done.tabIndex = -1; done.focus();
    } catch { say('You seem to be offline. Your reply was not sent yet.'); } finally { btn.disabled = false; }
  });
}

function wireReport() {
  const dlg = $('#report-dialog'), form = $('[data-report-form]'); if (!form) return; $$('[data-report]').forEach((b) => on(b, 'click', () => dlg.showModal())); on(dlg, 'click', (e) => { if (e.target === dlg) dlg.close(); });
  on(form, 'submit', async (e) => {
    if (e.submitter && e.submitter.value === 'cancel') return; e.preventDefault(); const err = $('.err', form);
    try {
      const { ok, d } = await post(form.dataset.url, { ...Object.fromEntries(new FormData(form).entries()), token: form.dataset.token }); if (!ok) throw new Error(d.error && d.error.message);
      form.replaceChildren(Object.assign(document.createElement('h2'), { textContent: 'Thank you' }), Object.assign(document.createElement('p'), { textContent: d.message })); setTimeout(() => dlg.close(), 2200);
    } catch (x) { err.textContent = x.message || 'The report could not be sent.'; err.hidden = false; }
  });
}
