// The pages under the opening film. Each one opens in its own way as the guest scrolls to it (the ways most designs share are
// here, those that belong to one design in openings.js). The picture or video plays inside a real 3D scene, and every design
// has its own: a storybook, an instant camera, an old television, a capiz window, a pocket watch, a theatre, a hot-air balloon.
// Everything that moves here is moved by the graphics card (transform and opacity only); what a page needs is
// built shortly before it comes into view and taken away once it is open.
// The sections say what they are: data-page, data-open, data-air, data-burst (blocks.php, content.js).
import { h } from '../lib/dom.js';
import { Scene } from './scene.js';
import { Air, Burst, preload } from './flock.js';
import { fill, value } from './text.js';
import { straight } from './quad.js';
import { films } from './films.js';
import { sound, fetchSounds } from './sounds.js';
import { openings, HEARD, ALSO, WHEN } from './openings.js';

const SWING = 'cubic-bezier(.55,.06,.20,1)', OUT = 'cubic-bezier(.16,1,.3,1)', DROP = 'cubic-bezier(.22,1.18,.36,1)';
const EMBLEM = { message: 'heart', countdown: 'clock', details: 'pin', gallery: 'frame', rsvp: 'quill', signature: 'heart' }, FIRST = { wedding: 'rings', christening: 'cross' };
/** What the pages are made of also decides what lies in their corners and the colours of what flies. */
const PAPERS = {
  ivory: { deco: 'flowers', wings: ['250,214,120', '196,222,250', '252,206,216'], lights: ['255,214,150', '255,232,196', '226,196,140'], balloons: [[244, 226, 190], [222, 190, 130], [250, 244, 232]] },
  cloud: { deco: 'clouds', top: 'bow-blue', wings: ['255,236,190', '176,208,255', '255,206,214'], lights: ['255,226,176', '190,216,255', '255,206,196'], balloons: [[140, 184, 255], [255, 205, 200], [255, 246, 226]] },
  pearl: { deco: 'hearts', wings: ['186,150,250', '150,206,255', '255,176,226'], lights: ['206,180,255', '178,224,255', '255,202,240'], balloons: [[176, 138, 246], [255, 160, 214], [140, 200, 255], [255, 214, 120]] },
  party: { deco: 'party', wings: ['255,140,110', '255,200,90', '120,206,200'], lights: ['255,190,150', '255,224,150', '255,170,180'], balloons: [[255, 107, 94], [255, 190, 92], [254, 94, 180], [126, 203, 172], [143, 184, 255]] },
  kraft: { deco: 'pine', wings: ['226,60,60', '244,206,110', '90,160,110'], lights: ['255,206,130', '255,170,130', '250,230,180'], balloons: [[206, 34, 46], [226, 180, 80], [44, 120, 78]] },
  night: { deco: 'stars', wings: ['120,150,255', '244,214,130', '190,150,255'], lights: ['255,216,150', '170,190,255', '220,180,255'], balloons: [[70, 90, 190], [226, 190, 100], [180, 150, 240]] },
  velvet: { deco: 'pearls', wings: ['236,208,142', '206,216,255', '255,236,206'], lights: ['255,214,150', '232,212,176', '206,196,255'], balloons: [[28, 36, 92], [226, 192, 122], [246, 240, 228]] },
  blush: { deco: 'blush', wings: ['250,226,222', '232,180,170', '255,240,226'], lights: ['255,214,200', '246,196,186', '255,236,214'], balloons: [[240, 190, 186], [201, 143, 120], [253, 243, 241]] },
  playbill: { deco: 'roses', wings: ['214,40,56', '244,206,110', '255,170,150'], lights: ['255,206,130', '255,160,120', '250,226,170'], balloons: [[190, 20, 40], [226, 180, 80], [120, 8, 26]] },
};
const FLOWN = { birds: 'wings', butterflies: 'wings', feathers: 'wings', photos: 'camera', sparkle: 'shine', stars: 'shine', lanterns: 'shine', fireworks: 'shine', hearts: 'shine' }; // what a guest hears when a page opens and when something flies out
const PARTY = ['232,72,60', '255,190,70', '255,120,170', '110,190,255', '126,204,150', '160,120,240'];

export class Story {
  /**
   * host: .g-sections, col: the pages in it. story: { look, paper, pages }, book: the scene of the video page (Story::scene()). root: what scrolls
   * (null: the window). onOpen: called with a page once it has opened by itself.
   */
  constructor(host, { template, draft, media, story, book, root = null, low = false, saveData = false, simple = false, gentle = false, canSound = () => false, only = null, onOpen = null }) {
    Object.assign(this, { host, t: template, draft, media, story, root, low, saveData, simple, gentle, canSound, only, onOpen }); this.bookDef = book; this.col = host.querySelector('.g-col') || host; this.base = template.art.base.replace(/[^/]+\/$/, 'story/'); this.leaves = []; this.ios = []; this.gone = false;
    const paper = PAPERS[story.paper] ? story.paper : 'ivory', bg = getComputedStyle(host).getPropertyValue('--bg').trim(); this.look = { base: this.base, dark: luminance(bg) < 0.35, deco: PAPERS[paper].deco, top: PAPERS[paper].top, colors: { ...PAPERS[paper], party: PARTY } }; host.style.setProperty('--story', `url("${this.base}")`);
  }

  mount() {
    const pages = [...this.col.querySelectorAll('[data-page]')]; this.stopFilms = films(this.host, { root: this.root, canSound: this.canSound, auto: !this.simple });
    if (this.simple || !('IntersectionObserver' in window)) { this.host.classList.add('still'); pages.forEach((el) => { if (el.classList.contains('g-book')) this.flatBook(el); }); return this; }
    this.host.classList.add('told'); this.sky = h('div.g-air', { 'aria-hidden': 'true' }); this.host.prepend(this.sky); this.air = new Air(this.sky, this.look, this.low);
    // "Reduce motion": every page still opens as the guest reaches it, softly (it fades and rises), and nothing flies out; the scene with the video keeps its own film.
    pages.forEach((el, i) => { const leaf = h('div.leaf', {}), p = { el, leaf, i, open: this.gentle && el.dataset.open !== 'book' ? 'soft' : el.dataset.open, air: el.dataset.air, burst: this.gentle ? 'none' : el.dataset.burst, state: 'far' }; el.before(leaf); leaf.append(el); leaf._page = p; this.leaves.push(p); if (p.open === 'book') this.scenePage(p); el.addEventListener('focusin', () => this.instant(p)); });
    const see = (margin, fn, threshold = 0) => { const io = new IntersectionObserver((es) => es.forEach((e) => fn(e.target._page, e, io)), { root: this.root, rootMargin: margin, threshold }); this.ios.push(io); return io; };
    const near = see('85% 0px 85% 0px', (p, e, io) => { if (!e.isIntersecting) return; io.unobserve(e.target); if (p.state === 'far') this.ready(p); }), turn = see('0px 0px -30% 0px', (p, e, io) => { if (e.isIntersecting) this.play(p); else if (e.boundingClientRect.bottom < 0) this.instant(p); else return; io.unobserve(e.target); }), mid = see('-48% 0px -48% 0px', (p, e) => { if (e.isIntersecting) this.air.set(p.air); });
    for (const p of this.leaves) { if (this.only && p.el.dataset.page !== this.only) { this.instant(p); continue; } near.observe(p.leaf); mid.observe(p.leaf); if (p.open !== 'book') turn.observe(p.leaf); }
    const open = see('0px', (p, e) => { if (e.intersectionRatio > 0.62) this.play(p); else if (!e.isIntersecting && p.scene && p.state === 'open') this.restBook(p, false); else if (e.isIntersecting && p.state === 'open') this.restBook(p, true); }, [0, 0.2, 0.63, 0.8]); this.leaves.filter((p) => p.open === 'book').forEach((p) => { p.stage._page = p; open.observe(p.stage); });
    return this;
  }

  img(name, cls = '') { return h('img' + (cls ? '.' + cls : ''), { src: this.base + name + '.webp', alt: '', decoding: 'async', draggable: 'false' }); }
  emblem(p) { const t = p.el.dataset.kind; return 'em-' + (t === 'names' ? FIRST[this.t.occasion] || 'star' : EMBLEM[t] || 'heart'); }

  /* ── shortly before a page comes into view ── */
  ready(p) {
    p.state = 'shut'; fetchSounds([p.play ? p.play.sound : HEARD[p.open], ALSO[p.open], FLOWN[p.burst]].filter(Boolean)); if (p.burst === 'birds') preload(this.base, ['doves']); if (p.burst === 'hearts') preload(this.base, ['puff']); if (p.burst === 'lanterns') preload(this.base, ['lantern']);
    if (p.open === 'book') { p.scene.prepare(); return; }
    const make = this['shut_' + p.open]; if (make) { p.leaf.classList.add('shut'); make.call(this, p); }
  }
  /* ── it opens ── */
  async play(p) {
    if (p.state === 'open' || p.state === 'opening' || this.gone) return; if (p.state === 'far') this.ready(p); p.state = 'opening';
    if (p.play) sound(p.play.sound, 0.42, (p.play.soundAt || 0) / 1000); else sound(HEARD[p.open]); if (p.open === 'book') return this.openScene(p); // a scene's sound comes with what happens in its film
    const anims = (this['open_' + p.open] || this.open_rise).call(this, p) || []; if (p.burst !== 'none') setTimeout(() => { if (this.gone) return; this.fly(p); }, (WHEN[p.open] || [150])[0]);
    setTimeout(() => this.gone || this.decorate(p), (WHEN[p.open] || [0, 300])[1]); await Promise.allSettled(anims.map((a) => a.finished)); this.done(p); if (this.onOpen && !this.gone) this.onOpen(p);
  }
  /** Something flies out of the part of the page that can be seen at this moment. */
  fly(p) { const r = (p.stage || p.leaf).getBoundingClientRect(), v = this.root ? this.root.getBoundingClientRect() : { top: 0, height: innerHeight }, top = Math.max(r.top, v.top), low = Math.min(r.bottom, v.top + v.height); if (low - top < 60) return; sound(FLOWN[p.burst], 0.34); const look = p.burst === 'photos' ? { ...this.look, shot: (p.scene && p.scene.photo ? p.scene.photo : p.el).querySelector('video, img:not(.bg)') } : this.look, q = p.scene && p.scene.photo && p.scene.photo.getBoundingClientRect(), f = p.play && p.play.from; Burst.play(p.burst, q && q.width > 40 ? { left: q.left + q.width * 0.22, width: q.width * 0.56, top: q.top + q.height * 0.28, height: q.height * 0.40 } : f ? { left: r.left + r.width * f[0], width: r.width * f[2], top: r.top + r.height * f[1], height: r.height * f[3] } : { left: r.left, width: r.width, top, height: low - top }, look, this.low); }
  /** Already passed, or something inside it has the keyboard: show it as it is when it is open. */
  instant(p) { if (p.state === 'open' || p.open === 'book') return; if (p.state === 'opening') return; p.state = 'opening'; this.done(p); this.decorate(p, true); }
  done(p) { p.state = 'open'; p.leaf.classList.remove('shut'); p.leaf.classList.add('open'); for (const el of p.extra || []) el.remove(); p.extra = null; if (p.undo) p.undo(); p.undo = null; p.el.getAnimations().forEach((a) => { if (a instanceof CSSAnimation === false) a.cancel(); }); }
  add(p, ...els) { (p.extra = p.extra || []).push(...els); p.leaf.append(...els); return els[0]; }

  /* ── two gilded doors ── */
  shut_doors(p) { const half = (s) => h('div.door.' + s, {}, h('div.plate', {}, this.img(this.emblem(p), 'em')), h('i.shade')); p.box = this.add(p, h('div.op.op-doors', { 'aria-hidden': 'true' }, half('l'), half('r'))); p.glow = this.add(p, h('i.op-glow', { 'aria-hidden': 'true' })); }
  open_doors(p) {
    const [l, r] = p.box.children, opt = { duration: 1650, easing: SWING, fill: 'forwards' }, side = (d, s) => [d.animate([{ transform: 'none' }, { transform: `rotateY(${s * 5}deg)`, offset: 0.12 }, { transform: `rotateY(${s * 106}deg)` }], opt), d.querySelector('.shade').animate([{ opacity: 0 }, { opacity: 0.75 }], opt)];
    return [...side(l, -1), ...side(r, 1), p.glow.animate([{ opacity: 0, transform: 'scale(.4,1)' }, { opacity: 1, transform: 'scale(1)', offset: 0.35 }, { opacity: 0, transform: 'scale(1.5,1.1)' }], { duration: 1500, easing: 'ease-out', fill: 'both' }), p.box.animate([{ opacity: 1 }, { opacity: 1, offset: 0.82 }, { opacity: 0 }], { duration: 1650, fill: 'forwards' }), p.el.animate([{ transform: 'scale(.94)' }, { transform: 'none' }], { duration: 1500, easing: OUT })];
  }

  /* ── a page of the book turns over, two blank leaves follow it ── */
  shut_turn(p) { const leaf = (k) => h('div.page.k' + k, {}, h('div.front', {}, k ? null : h('div.plate', {}, this.img(this.emblem(p), 'em')), h('i.shade')), h('div.back', {}, h('i.shade'))); p.box = this.add(p, h('div.op.op-turn', { 'aria-hidden': 'true' }, leaf(2), leaf(1), leaf(0))); }
  open_turn(p) { return [...p.box.children].reverse().flatMap((d, k) => { const opt = { duration: 1380, delay: k * 190, easing: 'cubic-bezier(.45,.04,.24,1)', fill: 'both' }; return [d.animate([{ transform: 'rotateY(0) skewY(0)' }, { transform: 'rotateY(-62deg) skewY(-3.2deg)', offset: 0.38 }, { transform: 'rotateY(-128deg) skewY(2deg)', offset: 0.7 }, { transform: 'rotateY(-178deg) skewY(0)' }], opt), ...[...d.querySelectorAll('.shade')].map((s) => s.animate([{ opacity: 0 }, { opacity: 1, offset: 0.42 }, { opacity: 0.2 }], opt)), d.animate([{ opacity: 1 }, { opacity: 1, offset: 0.86 }, { opacity: 0 }], opt)]; }); }

  /* ── it stands up from the paper ── */
  shut_popup(p) { p.floor = this.add(p, h('i.op-floor', { 'aria-hidden': 'true' })); p.el.style.visibility = 'hidden'; p.undo = () => { p.el.style.visibility = ''; }; }
  open_popup(p) { p.el.style.visibility = ''; const o = p.el.animate([{ transform: 'perspective(1300px) rotateX(-88deg)', transformOrigin: '50% 100%', opacity: 0.6 }, { transform: 'perspective(1300px) rotateX(13deg)', transformOrigin: '50% 100%', opacity: 1, offset: 0.62 }, { transform: 'perspective(1300px) rotateX(-5deg)', transformOrigin: '50% 100%', offset: 0.82 }, { transform: 'perspective(1300px) rotateX(0)', transformOrigin: '50% 100%' }], { duration: 1250, easing: 'cubic-bezier(.3,.7,.3,1)' }); return [o, p.floor.animate([{ opacity: 0, transform: 'scaleX(.5)' }, { opacity: 1, transform: 'none', offset: 0.5 }, { opacity: 0.0 }], { duration: 1250, fill: 'both' }), ...[...p.el.querySelectorAll('.tile')].map((t, i) => t.animate([{ transform: 'translateY(60px) scale(.5) rotateX(70deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 760, delay: 520 + i * 110, easing: DROP, fill: 'backwards' }))]; }

  /** Shows only the first h0 px of a page. Both boxes move against each other, so nothing is repainted. Returns their animations to its full height. */
  window(p, h0, opt) { const D = Math.max(0, p.leaf.offsetHeight - h0); return [p.win.animate([{ transform: `translateY(${-D}px)` }, { transform: 'none' }], opt), p.move.animate([{ transform: `translateY(${D}px)` }, { transform: 'none' }], opt)]; }
  wrap(p) { p.move = h('div.mv', {}); p.win = h('div.win', {}, p.move); p.el.before(p.win); p.move.append(p.el); p.undo = () => { p.win.replaceWith(p.el); }; }

  /* ── a scroll between two rods ── */
  shut_scroll(p) { this.wrap(p); p.rods = [this.img('rod', 'rod'), this.img('rod', 'rod')]; this.add(p, ...p.rods); p.held = this.window(p, 46, { duration: 1, fill: 'both' }); p.held.forEach((a) => a.pause()); p.rods[1].style.transform = 'translateY(46px)'; }
  open_scroll(p) { const H = p.leaf.offsetHeight, opt = { duration: Math.min(2300, 1250 + H * 0.7), easing: 'cubic-bezier(.5,.05,.2,1)', fill: 'both' }; p.held.forEach((a) => a.cancel()); const low = p.rods[1], roll = low.animate([{ transform: 'translateY(46px)' }, { transform: `translateY(${H}px)` }], opt); p.extra = null; roll.finished.then(() => { low.style.transform = ''; low.classList.add('end'); roll.cancel(); }, () => {}); return [...this.window(p, 46, opt), roll]; }

  /* ── a sealed letter ── */
  shut_letter(p) {
    this.wrap(p); const wide = p.leaf.offsetWidth, W = Math.min(wide, 640, Math.max(300, innerHeight * 0.8)), E = W * 0.7, y = Math.max(26, Math.min((p.leaf.offsetHeight - E) / 2, innerHeight * 0.2)), s = Math.min(0.88, (W * 0.94) / wide); p.env = { W, E, y, s }; const at = { width: W + 'px', height: E + 'px', top: y + 'px', left: (p.leaf.offsetWidth - W) / 2 + 'px' };
    const part = (name, cls, ...kids) => h('div.env.' + cls, { 'aria-hidden': 'true', style: at }, this.img(name), ...kids); p.back = part('env-back', 'b'); p.front = part('env-front', 'f'); p.flap = h('div.env.flap', { 'aria-hidden': 'true', style: at }, h('div.hinge', {}, this.img('env-flap', 'out'), this.img('env-lining', 'in'), this.img('seal', 'seal'))); p.leaf.prepend(p.back); (p.extra = p.extra || []).push(p.back); this.add(p, p.front, p.flap);
    p.held = [...this.window(p, y + E - 10, { duration: 1, fill: 'both' }), p.el.animate([{ transform: `translateY(${y + E * 0.10}px) scale(${s})`, transformOrigin: '50% 0' }, { transform: 'none', transformOrigin: '50% 0' }], { duration: 1, fill: 'both' })]; p.held.forEach((a) => a.pause());
  }
  open_letter(p) {
    const { E, y, s } = p.env, T = 2450; p.held.forEach((a) => a.cancel()); const seal = p.flap.querySelector('.seal'), wait = 1720, out = { duration: T - wait, delay: wait, easing: 'cubic-bezier(.4,.02,.2,1)', fill: 'both' };
    const flap = p.flap.firstChild.animate([{ transform: 'rotateX(0)' }, { transform: 'rotateX(-7deg)', offset: 0.12 }, { transform: 'rotateX(180deg)' }], { duration: 900, delay: 160, easing: 'cubic-bezier(.5,.02,.3,1)', fill: 'both' }); setTimeout(() => p.flap.classList.add('up'), 560);
    const gone = (el, dy) => el.animate([{ opacity: 1, translate: '0 0' }, { opacity: 1, offset: 0.35 }, { opacity: 0, translate: `0 ${dy}px` }], { duration: 760, delay: 1280, easing: 'ease-in', fill: 'both' }); // the envelope is gone before the letter grows to its full length
    return [flap, seal.animate([{ scale: '1' }, { scale: '1.14', offset: 0.5 }, { scale: '1' }], { duration: 420, easing: 'ease-out' }), ...this.window(p, y + E - 10, out),
      p.el.animate([{ transform: `translateY(${y + E * 0.10}px) scale(${s})`, transformOrigin: '50% 0', easing: 'linear' }, { transform: `translateY(${y + E * 0.10}px) scale(${s})`, transformOrigin: '50% 0', offset: 0.30, easing: 'cubic-bezier(.3,.7,.3,1)' }, { transform: `translateY(${y - E * 0.46}px) scale(${s + 0.02})`, transformOrigin: '50% 0', offset: 0.60, easing: 'cubic-bezier(.45,0,.2,1)' }, { transform: 'translateY(0) scale(1)', transformOrigin: '50% 0' }], { duration: T, fill: 'both' }), gone(p.back, 60), gone(p.front, 110), gone(p.flap, 60)];
  }

  /* ── photos drop onto the page ── */
  shut_prints(p) { p.el.querySelectorAll('.g-figure').forEach((f) => { f.style.opacity = '0'; }); p.undo = () => p.el.querySelectorAll('.g-figure').forEach((f) => { f.style.opacity = ''; }); }
  open_prints(p) { return [...this.open_rise(p), ...[...p.el.querySelectorAll('.g-figure')].map((f, i) => { f.style.opacity = ''; const s = i % 2 ? 1 : -1; sound('drop', 0.34, 0.62 + i * 0.19); return f.animate([{ opacity: 0, transform: `translate(${s * 46}px,-130px) rotate(${s * 26}deg) scale(1.34)` }, { opacity: 1, offset: 0.4 }, {}], { duration: 860, delay: 260 + i * 190, easing: DROP, fill: 'backwards' }); })]; }
  shut_rise(p) { p.el.style.opacity = '0'; p.undo = () => { p.el.style.opacity = ''; }; }
  /* ── reduce motion: the page fades in and rises a little ── */
  shut_soft(p) { p.el.style.opacity = '0'; p.undo = () => { p.el.style.opacity = ''; }; }
  open_soft(p) { p.el.style.opacity = ''; return [p.el.animate([{ opacity: 0, transform: 'translateY(22px)' }, { opacity: 1, transform: 'none' }], { duration: 760, easing: OUT })]; }
  open_rise(p) { p.el.style.opacity = ''; return [p.el.animate([{ opacity: 0, transform: 'translateY(64px) rotate(1deg)' }, { opacity: 1, transform: 'none' }], { duration: 900, easing: OUT })]; }

  /** Flowers, hearts, roses, balloons … grow out of two corners of the open page; some papers have a bow on top. */
  decorate(p, quick = false) { if (p.deco || p.el.matches('.g-tabs')) return; const a = p.i % 2 ? 'b' : 'a', list = [['deco d1 ' + a, 0], ['deco d2 ' + a, 160], this.look.top && ['deco top', 260, this.look.top]].filter(Boolean); p.deco = list.map(([cls, wait, name]) => { const im = h('img', { class: cls + (['party', 'clouds'].includes(this.look.deco) ? ' up' : ''), src: `${this.base}${name || 'deco-' + this.look.deco}.webp`, alt: '', 'aria-hidden': 'true', decoding: 'async', draggable: 'false' }); p.leaf.append(im); if (!quick) im.animate([{ scale: '.2', rotate: '-34deg', opacity: 0 }, { opacity: 1, offset: 0.4 }, { scale: '1', rotate: '0deg' }], { duration: 1150, delay: wait, easing: DROP, fill: 'backwards' }); return im; }); }

  /* ── the 3D scene the photo or video plays in ── */
  /** In the storybook the picture keeps its own shape on the page: a tall video fills it, a wide one leaves room for words. The other scenes have a window of their own. */
  layout(def, item, words) {
    const m = item ? (item.width && item.height ? item.width / item.height : 0.8) : 0, photo = { ...def.scene.film.photo, rect: { ...def.scene.film.photo.rect } }, slots = structuredClone(def.scene.slots), book = def.id === 'storybook';
    for (const a of ['portrait', 'landscape']) {
      for (const s of Object.values(slots)) if (!(s.rect = s.rect || {})[a]) s.rect[a] = [0, 0, 0.1, 0.1]; const shape = def.scene.film.aspect[a];
      if (!book) { const r = photo.rect[a]; if (!r) continue; const k = r[2] * shape / r[3]; if (m && Math.max(m / k, k / m) > 1.55) photo.whole = true; if (!m) slots.caption.rect[a] = [r[0] + r[2] * 0.09, r[1] + r[3] * 0.10, r[2] * 0.82, r[3] * 0.80]; continue; }
      const [x, y, w, hh] = straight(def.scene.film.rest[a].settled, shape, 1), cap = words && (m > 0.68 || !m) ? 0.17 : 0, room = 1 - cap, put = ([l, t, ww, h2]) => [(x + w * l) / shape, y + hh * t, (w * ww) / shape, hh * h2].map((v) => +v.toFixed(4)); let W = 1, H = m ? w / m / hh : 0; if (H > room) { H = room; W = hh * H * m / w; }
      const top = m ? Math.max(0, (room - H) * 0.42) : 0; photo.rect[a] = put([(1 - W) / 2, top, W, H]); slots.caption.rect[a] = put(m ? [0.04, top + H + 0.012, 0.92, Math.max(0.13, Math.min(0.30, 1 - top - H - 0.02))] : [0.06, 0.10, 0.88, 0.80]);
    }
    if (!m) for (const s of Object.values(slots)) if (s.until) { delete s.until; s.pose = 'always'; }
    if (!m) slots.caption = { ...slots.caption, pose: 'settled', face: book ? undefined : 'settled', class: 'alone', from: 0, lines: [{ text: '{lead}', style: 'title' }, { text: '{words}', style: 'body' }] }; else if (!words) slots.caption.lines = []; return { ...def, scene: { ...def.scene, slots, film: { ...def.scene.film, photo } } };
  }
  /** What the block says: the picture, the cover, the words. */
  content(el) { const b = this.blockOf(el.dataset.page) || {}, has = (f) => { const r = f && this.draft.fields[f]; return r && r.source && r.source !== 'none' ? r : null; }, ref = has(b.field) || has(b.or), item = ref && (ref.source === 'stock' ? this.media.stock : this.media.uploads)[ref.id], say = (s) => (s ? fill(this.t, this.draft, s, {}, true) : ''), first = (list) => [].concat(list || []).map(say).find(Boolean) || ''; const names = first(b.names), over = first(b.over); return { ref: item ? ref : null, item, title: first(b.cover), caption: first(b.caption), names, over: over === names ? '' : over, lead: first(b.lead), words: b.words ? value(this.t, this.draft, b.words) : '' }; }
  blockOf(id) { for (const b of this.t.blocks || []) { if (b.id === id) return b; for (const tab of b.tabs || []) { const c = tab.blocks.find((x) => x.id === id); if (c) return c; } } return null; }
  scenePage(p) {
    const set = this.bookDef, id = set.id.replace('scene-', ''), c = p.said = this.content(p.el); p.play = set.play || { from: [0.3, 0.32, 0.45, 0.2], after: 720, sound: 'book' }; if (id === 'tv' && !c.caption) c.caption = c.title;
    const def = this.layout(set, c.item, !!c.caption), tone = set.tones[this.story.look] || Object.values(set.tones)[0] || {}, table = tone.table || set.art.stageBg; p.stage = h(`section.stage.book.set-${id}`, { 'data-state': 'closed', 'aria-label': set.art.alt }); for (const [k, v] of Object.entries({ cover: tone.cover || '#a87a2a', caption: tone.caption || '#6d4c1c', left: tone.left || '#3b2c1c', table })) p.stage.style.setProperty(k === 'table' ? '--table' : `--${k}-ink`, v); p.stage.style.setProperty('--em', `url("${this.base}em-${FIRST[this.t.occasion] || 'star'}.webp")`); p.el.replaceChildren(h('div.pin', {}, p.stage)); p.el.classList.add('live');
    const draft = { fields: { title: c.title, caption: c.caption, over: c.over, names: c.names, lead: c.lead, words: c.words, media: c.ref || { source: 'none' } }, decor: { look: this.story.look }, layout: { align: 'center', scale: 1, nudge: [0, 0] }, sections: {}, effects: {}, timing: { speed: 1 } };
    p.scene = new Scene(p.stage, { template: { ...def, art: { ...def.art, stageBg: table }, effects: [] }, draft, media: this.media, mode: 'guest', lowPower: this.low, saveData: this.saveData, simple: false });
    if (id === 'storybook') { p.light = h('div.page-light', { 'aria-hidden': 'true' }); p.light.style.setProperty('--light-p', `url("${def.art.base}light--portrait.webp")`); p.light.style.setProperty('--light-l', `url("${def.art.base}light--landscape.webp")`); p.scene.scene.append(p.light); } // the room's light on the blank page, laid over the picture
  }
  async openScene(p) {
    const { after, flash } = p.play; if (p.burst !== 'none') setTimeout(() => this.gone || this.fly(p), after);
    if (flash) setTimeout(() => { if (this.gone) return; const f = h('i.flash', { 'aria-hidden': 'true' }); p.stage.append(f); f.animate([{ opacity: 0 }, { opacity: 0.94, offset: 0.12 }, { opacity: 0 }], { duration: 620, easing: 'ease-out' }).finished.finally(() => f.remove()); }, flash);
    await p.scene.open(); p.state = 'open'; p.leaf.classList.add('open'); this.restBook(p, true); if (this.onOpen && !this.gone) this.onOpen(p);
  }
  /** Its video runs (and may be heard) only while the book is in view. */
  restBook(p, on) { const v = p.scene.photo && p.scene.photo.querySelector('video'); if (!v) return; if (on) v.dispatchEvent(new CustomEvent('lc-in', { bubbles: true })); else v.dispatchEvent(new CustomEvent('lc-out', { bubbles: true })); }
  /** Simple view and reduced motion: the picture on a plain page. */
  flatBook(el) { el.classList.add('flat'); }

  /** Brings a page into the middle of what scrolls (the editor shows one page after a change). */
  goTo(id) { const p = this.leaves.find((x) => x.el.dataset.page === id); if (!p) return; const box = (p.stage || p.leaf).getBoundingClientRect(), view = this.root || document.scrollingElement, top = this.root ? this.root.getBoundingClientRect().top : 0, high = this.root ? this.root.clientHeight : innerHeight, k = (this.root && this.root.getBoundingClientRect().height / this.root.offsetHeight) || 1; view.scrollTo({ top: view.scrollTop + (box.top - top) / k - (p.stage ? 0 : Math.max(30, (high - Math.min(box.height / k, high)) / 2)), behavior: 'instant' }); if (p.open !== 'book') this.ready(p); }

  destroy() { this.gone = true; this.ios.forEach((io) => io.disconnect()); if (this.stopFilms) this.stopFilms(); if (this.air) this.air.destroy(); this.leaves.forEach((p) => p.scene && p.scene.destroy()); document.querySelectorAll('.g-burst').forEach((b) => b.remove()); }
}

Object.assign(Story.prototype, openings);

function luminance(css) { const m = String(css).match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i); if (!m) return 1; const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
