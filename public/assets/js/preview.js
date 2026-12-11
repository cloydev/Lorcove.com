// A design, full screen and exactly as guests get it: the film plays by itself, then the page scrolls slowly. Touching it
// stops the scrolling. The gallery opens it out of a card; /templates/{slug} is the same thing as a page.
import { h, icon, prefersReducedMotion, simpleView, gentleMotion, lowPower, saveData, ASSET_BASE, at } from './lib/dom.js';
import { track } from './lib/api.js';
import { Scene } from './renderer/scene.js';
import { renderBlocks, applyTheme, storyOf } from './renderer/content.js';
import { Story } from './renderer/story.js';
import { startCountdowns } from './renderer/countdown.js';
import { music, trackFor } from './renderer/audio.js';
import { wake } from './renderer/sounds.js';

const cache = new Map();
export function fetchPayload(id) {
  if (!cache.has(id)) cache.set(id, fetch(at('/api/templates/' + id), { headers: { Accept: 'application/json' } }).then((r) => (r.ok ? r.json() : Promise.reject(r))).catch((e) => { cache.delete(id); throw e; }));
  return cache.get(id);
}
/** Starts the music inside the tap (before any await), which is the only moment a phone allows it. */
export function primeSound(url) { wake(); if (url && !music.muted) { music.set(url, 0.6); music.play(); } }

const sheet = (name) => (document.querySelector(`link[href*="/css/${name}.css"]`) ? null : new Promise((done) => { const l = h('link', { rel: 'stylesheet', href: ASSET_BASE + `css/${name}.css` }); l.onload = l.onerror = () => done(); document.head.append(l); }));
const stageCss = () => Promise.all([sheet('guest'), sheet('story')]);
const polygon = (l, t, r, b, lean) => `polygon(${l}px ${t + lean}px, ${r}px ${t}px, ${r}px ${b - lean}px, ${l}px ${b}px)`;

/** The last thing in a preview: what is yours on Free and what Premium adds, in plain words. */
function youGet(d) {
  const free = d.card.access === 'free', invite = d.occasion.kind === 'invitation', row = (list, ic) => h('ul', {}, ...list.map((t) => h('li', {}, icon(ic, 18), h('span', { text: t }))));
  return h('section.pv-get', { 'aria-label': 'What you get' },
    free ? h('div', {}, h('h2', { text: 'Yours on Free' }), row(['This whole design, with every page', invite ? (d.template.occasion === 'wedding' ? 'Your names, the date and the places' : 'The name, the date and the places') : 'Your name on it', 'Your own photos and videos, no account needed', 'Your own link to send'], 'check')) : null,
    h('div', {}, h('h2', { text: 'More with Premium' }), row(['Your own words and music', 'Another 3D scene, other paper, pages and effects', invite ? 'Replies from your guests' : 'Write “To” with their name', 'A link you choose yourself'], 'spark')));
}

export class Preview {
  /** from: { rect, src } of the card it grows out of. */
  constructor({ id, page = false, from = null, title = '', onClose = null }) {
    this.id = id; this.page = page; this.from = from && !prefersReducedMotion() ? from : null; this.onClose = onClose; this.closed = this.touring = this.mine = false; // mine: the visitor scrolls by hand now
    const tool = (label, ic, fn, extra = {}) => h('button.tool', { type: 'button', 'aria-label': label, onclick: fn, ...extra }, icon(ic, 22));
    this.stage = h('section.stage', { 'data-state': 'closed' }); this.blocks = h('div.g-col'); this.root = h('div.g-root.g-flow', {}, this.stage, h('div.g-sections', {}, this.blocks)); this.scroll = h('div.pv-scroll', {}, this.root); this.title = h('h1.pv-title', { id: 'pv-title' }, title || 'Preview'); this.line = h('i.pv-line', { 'aria-hidden': 'true' });
    this.closeBtn = tool(page ? 'Back to the templates' : 'Close the preview', page ? 'back' : 'close', () => this.requestClose()); this.againBtn = tool('Play it again', 'replay', () => this.again()); this.soundBtn = tool('Turn sound on', 'mute', () => music.toggle(), { hidden: true }); this.tourBtn = h('button.pv-tour', { type: 'button', 'aria-label': 'Scroll by itself', onclick: () => (this.touring ? this.halt(true) : this.tour(true)) }, icon('play', 20)); this.use = h('a.btn', { href: at('/create/' + id) }, 'Use this design');
    this.el = h(page ? 'div.pv' : 'dialog.pv', { role: page ? 'region' : null, 'aria-labelledby': 'pv-title' }, this.scroll, h('div.pv-bar', {}, this.closeBtn, this.title, this.againBtn, this.soundBtn), h('div.pv-cta', {}, this.tourBtn, h('span.sample', { text: 'Shown with everything on it' }), this.use), this.line);
    this.offMusic = music.on(() => this.sound()); for (const ev of ['wheel', 'touchstart', 'pointerdown']) this.scroll.addEventListener(ev, () => this.halt(true), { passive: true });
    this.scroll.addEventListener('scroll', () => this.line.style.setProperty('--p', (this.scroll.scrollTop / Math.max(1, this.scroll.scrollHeight - this.scroll.clientHeight)).toFixed(4)), { passive: true });
    this.el.addEventListener('cancel', (e) => { e.preventDefault(); this.requestClose(); }); this.el.addEventListener('keydown', (e) => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(e.key)) this.halt(true); });
    this.onHide = () => { if (document.hidden) { this.halt(false); if (this.scene) this.scene.pause(); } else if (this.scene) this.scene.resume(); }; document.addEventListener('visibilitychange', this.onHide);
  }

  async mount(into = document.body) {
    const css = stageCss(); into.append(this.el); if (!this.page) { document.body.classList.add('pv-open'); this.el.showModal(); } const grown = this.grow(); this.closeBtn.focus({ preventScroll: true });
    let d; try { [d] = await Promise.all([fetchPayload(this.id), css]); } catch { await grown; this.dropGhost(); this.blocks.replaceChildren(h('p.g-body', { text: 'This preview could not load. Check your connection and try again.' })); this.stage.remove(); return; }
    if (this.closed) return; const media = { stock: Object.fromEntries(d.stock.map((s) => [s.id, s])), uploads: {} }, simple = simpleView(), gentle = gentleMotion(), audio = trackFor(d.template, d.draft, media); /* "reduce motion": the preview still plays, gently (guest.js) */
    this.title.replaceChildren(d.template.name, h('small', { text: `${d.occasion.label}, ${{ free: 'free', premium: 'Premium', studio: 'Studio' }[d.card.access]}` })); this.use.href = d.createUrl; applyTheme(this.root, d.template, d.draft);
    this.scene = new Scene(this.stage, { template: d.template, draft: d.draft, media, mode: 'preview', lowPower: lowPower() || gentle, saveData: saveData(), simple, gentle, onState: (s) => { if (s === 'settled') this.soon(); } });
    this.tell = () => { if (this.story) this.story.destroy(); if (this.stopCount) this.stopCount(); this.blocks.parentElement.querySelectorAll('.g-air').forEach((x) => x.remove()); this.blocks.replaceChildren(...renderBlocks(d.template, d.draft, media, { interactive: false }), youGet(d)); const rsvp = this.blocks.querySelector('[data-kind="rsvp"]'); if (rsvp) rsvp.append(h('span.pv-chip', { text: 'Premium' })); this.stopCount = startCountdowns(this.blocks); this.story = new Story(this.blocks.parentElement, { template: d.template, draft: d.draft, media, story: storyOf(d.template, d.draft), book: d.book, root: this.scroll, low: lowPower() || gentle, saveData: saveData(), simple, gentle, canSound: () => music.want }).mount(); }; this.tell(); if (audio) { if (music.src !== audio.url) music.set(audio.url, 0.6); this.soundBtn.hidden = false; this.sound(); }
    const ready = simple ? this.scene.settleNow() : this.scene.prepare(); await Promise.all([grown, Promise.race([ready, new Promise((r) => setTimeout(r, 1800))])]); this.dropGhost(); if (this.closed) return; track('preview_open', this.id); if (!simple) this.scene.open();
  }

  /* ── out of the card and back into it ── */
  ghostOf(r) { const g = h('div.pv-ghost', { 'aria-hidden': 'true' }, h('img', { src: this.from.src, alt: '', style: { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' } })); document.body.append(g); if (!this.page && this.el.open) this.el.append(g); return g; }
  async grow() {
    if (!this.from) { this.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: prefersReducedMotion() ? 1 : 260 }); return; }
    const r = this.from.rect, W = innerWidth, H = innerHeight, lean = r.width * 0.08, s = Math.max(W / r.width, H / r.height), opt = { duration: 640, easing: 'cubic-bezier(.7,0,.16,1)', fill: 'both' }, g = this.ghost = this.ghostOf(r); this.el.classList.add('opening');
    g.firstChild.animate([{ transform: 'none' }, { transform: `translate(${W / 2 - (r.left + r.width / 2)}px, ${H / 2 - (r.top + r.height / 2)}px) scale(${s})` }], opt);
    await g.animate([{ clipPath: polygon(r.left, r.top, r.right, r.bottom, lean) }, { clipPath: polygon(r.left * 0.42, r.top * 0.42, W - (W - r.right) * 0.42, H - (H - r.bottom) * 0.42, lean * 2.6), offset: 0.5 }, { clipPath: polygon(0, 0, W, H, 0) }], opt).finished.catch(() => {}); this.el.classList.remove('opening');
  }
  dropGhost() { const g = this.ghost; this.ghost = null; if (g) g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: 'ease-out', fill: 'forwards' }).finished.then(() => g.remove(), () => g.remove()); }

  /* ── the slow walk down the page ── */
  soon() { clearTimeout(this.wait); if (!this.mine && !prefersReducedMotion()) this.wait = setTimeout(() => this.tour(false), 1700); }
  tour(byHand) {
    if (byHand) this.mine = false; if (this.touring || this.closed) return; this.touring = true; this.button(); let last = performance.now(), pos = this.scroll.scrollTop, v = 0; if (pos >= this.scroll.scrollHeight - this.scroll.clientHeight - 2) pos = 0;
    const step = (now) => { if (!this.touring) return; const dt = Math.min(0.05, (now - last) / 1000), max = this.scroll.scrollHeight - this.scroll.clientHeight; last = now; v += (Math.min(1, (max - pos) / 160 + 0.15) * this.scroll.clientHeight * 0.105 - v) * Math.min(1, dt * 1.6); pos += v * dt; this.scroll.scrollTop = pos; if (pos >= max - 1) { this.halt(false); return; } this.raf = requestAnimationFrame(step); }; this.raf = requestAnimationFrame(step);
  }
  halt(byHand) { if (byHand) this.mine = true; clearTimeout(this.wait); cancelAnimationFrame(this.raf); this.touring = false; this.button(); }
  button() { this.tourBtn.replaceChildren(icon(this.touring ? 'pause' : 'play', 20)); this.tourBtn.setAttribute('aria-label', this.touring ? 'Stop scrolling' : 'Scroll by itself'); }
  again() { this.halt(false); this.mine = false; this.scroll.scrollTo({ top: 0, behavior: 'instant' }); if (this.scene) { this.tell(); this.scene.replay(); } }
  sound() { const p = music.playing; this.soundBtn.setAttribute('aria-pressed', String(p)); this.soundBtn.setAttribute('aria-label', p ? 'Turn sound off' : 'Turn sound on'); this.soundBtn.replaceChildren(icon(p ? 'sound' : 'mute', 22)); }

  requestClose() { if (this.onClose) this.onClose(); else this.close(); }
  /** to: where the card is now, so the page folds back into it. */
  async close({ to = null } = {}) {
    if (this.closed) return; this.closed = true; this.halt(false); music.pause({ remember: false }); this.offMusic(); if (this.stopCount) this.stopCount(); if (this.story) this.story.destroy(); document.removeEventListener('visibilitychange', this.onHide);
    if (to && this.from && to.width) {
      const W = innerWidth, H = innerHeight, lean = to.width * 0.08, opt = { duration: 420, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' }, g = this.ghostOf(to), s = Math.max(W / to.width, H / to.height); this.el.classList.add('closing');
      g.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, fill: 'both' }); g.firstChild.animate([{ transform: `translate(${W / 2 - (to.left + to.width / 2)}px, ${H / 2 - (to.top + to.height / 2)}px) scale(${s})` }, { transform: 'none' }], opt); await g.animate([{ clipPath: polygon(0, 0, W, H, 0) }, { clipPath: polygon(to.left, to.top, to.right, to.bottom, lean) }], opt).finished.catch(() => {});
    } else if (!prefersReducedMotion()) await this.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }).finished.catch(() => {});
    if (this.scene) this.scene.destroy(); if (this.el.open) this.el.close(); this.el.remove(); document.body.classList.remove('pv-open');
  }
}
