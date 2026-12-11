// The stage of a greeting: a short film rendered from real 3D models (studio3d/), and everything that is yours printed on
// it. The film shows blank paper; the live words and the photo are laid on that paper in every frame, with its own position
// and tilt from the 3D scene. A card can have two printed sides. Every guest gets the film, also on a weak phone, a slow line
// or with "reduce motion" (the film is the card, and it starts at their tap); only Simple view gets the finished picture.
import { h, slowLine, startAt } from '../lib/dom.js';
import { slotLines, fitSlot } from './text.js';
import { Ambient } from './ambient.js';
import { quadMatrix, onFace, straight, isStraight, under } from './quad.js';

export class Scene {
  constructor(stage, { template, draft, media, mode = 'guest', lowPower = false, saveData = false, onState, simple = false, gentle = false }) {
    this.stage = stage; this.t = template; this.film = template.scene.film; this.draft = draft; this.media = media || { stock: {}, uploads: {} }; this.mode = mode; this.low = lowPower; this.saveData = saveData; this.simple = simple; this.gentle = gentle; this.onState = onState || (() => {});
    this.state = 'closed'; this.speed = 1; this.run = 0; this.key = this.photoKey = ''; this.aspect = this.lastAspect = null; this.ambient = this.video = this.still = this.faces = this.mask = this.lamps = this.motion = this.photo = null; this.slots = {};
    this.scene = stage.querySelector('.scene') || stage.appendChild(h('div', { class: 'scene' })); this.build();
  }

  build() {
    const t = this.t, sc = this.scene, f = t.scene.focus; this.stage.style.setProperty('--stage-bg', t.art.stageBg);
    for (const [k, a] of [['p', 'portrait'], ['l', 'landscape']]) { sc.style.setProperty('--a-' + k, this.film.aspect[a]); ['x', 'y', 'w', 'h'].forEach((n, i) => sc.style.setProperty(`--f${n}-${k}`, f[a][i])); }
    if (!sc.querySelector('.poster')) { this.ownPoster = h('img', { class: 'poster', alt: '', decoding: 'async' }); sc.prepend(this.ownPoster); this.setPoster(); }
    if (!sc.querySelector('.bleed')) sc.prepend(...['t', 'b', 'l', 'r'].map((s) => h('i', { class: 'bleed ' + s, 'aria-hidden': 'true' })));
    this.ink = sc.querySelector('.prints') || sc.appendChild(h('div', { class: 'prints', 'aria-hidden': 'true' })); for (const key of Object.keys(t.scene.slots || {})) this.slots[key] = this.ink.querySelector(`.slot[data-slot="${key}"]`) || this.ink.appendChild(h('div', { class: 'slot', 'data-slot': key }));
    this.lastAspect = this.currentAspect(); this.renderText(); this.applyStaticPose('closed', true); this.updateBleed();
    this.ro = new ResizeObserver(() => this.onResize()); this.ro.observe(this.stage); if (document.fonts) document.fonts.ready.then(() => this.fit());
  }

  /* ── pictures ── */
  currentAspect() { return this.stage.clientWidth > this.stage.clientHeight ? 'landscape' : 'portrait'; }
  /** '' for the standard look, '-ruby' and so on for a look the creator chose. */
  suffix() { for (const v of this.t.variants || []) { const id = (this.draft.decor || {})[v.id] || v.default, o = v.options.find((x) => x.id === id); if (o && o.suffix) return o.suffix; } return ''; }
  file(role, aspect, w, ext = 'webp') { return `${this.t.art.base}${role}${this.suffix()}--${aspect}--${w}.${ext}`; }
  srcset(role, aspect) { return this.t.scene[aspect].widths.map((w) => `${this.file(role, aspect, w)} ${w}w`).join(', '); }
  setPoster() { if (!this.ownPoster) return; const a = this.currentAspect(), w = this.t.scene[a].widths; this.ownPoster.sizes = '(min-width: 900px) 50vw, 100vw'; this.ownPoster.srcset = this.srcset('poster', a); this.ownPoster.src = this.file('poster', a, w[Math.min(1, w.length - 1)]); }
  /** The picture continues past its own edges only where the stage is larger than the scene; it is fetched only then. */
  updateBleed() {
    const st = this.stage.getBoundingClientRect(), sc = this.scene.getBoundingClientRect(); if (!sc.width || (sc.left <= st.left + 1 && sc.top <= st.top + 1 && sc.right >= st.right - 1 && sc.bottom >= st.bottom - 1)) return;
    const role = this.state === 'closed' ? 'poster' : 'still'; this.scene.style.setProperty('--plate-p', `url("${this.file(role, 'portrait', 720)}")`); this.scene.style.setProperty('--plate-l', `url("${this.file(role, 'landscape', 960)}")`);
  }
  onResize() {
    const a = this.currentAspect(); this.updateBleed();
    if (this.lastAspect !== a) { // the phone was turned: another picture, another film
      this.lastAspect = a; this.setPoster(); this.renderText(); if (this.aspect) { const pose = this.state === 'closed' ? 'closed' : 'settled'; if (this.state === 'opening') this.commit(); this.prepare(false).then(() => this.applyStaticPose(pose)); }
    }
    this.lay(this.state === 'closed' ? 'closed' : 'settled'); this.fit();
  }

  /* ── words and photo ── */
  has(m) { const r = this.draft.fields[m.field], on = !m.section || !this.draft.sections || this.draft.sections[m.section] !== false; return !!(r && r.source && r.source !== 'none' && on); }
  rectOf(spec) { return spec.rectWithMedia && this.has(spec.rectWithMedia) ? spec.rectWithMedia : spec.rect; }
  box(el, r) { for (const [k, a] of [['p', 'portrait'], ['l', 'landscape']]) ['x', 'y', 'w', 'h'].forEach((n, i) => el.style.setProperty(`--s${n}-${k}`, r[a][i])); }
  /** In the editor an empty name shows as a faint sample (this.sample), so people see where theirs will go. */
  renderText() {
    const L = this.draft.layout || {}, n = L.nudge || [0, 0], extra = Object.fromEntries(Object.entries(this.sample || {}).filter(([k]) => !String(this.draft.fields[k] || '').trim())), faint = (spec, src) => Object.keys(extra).some((k) => spec.lines[src].text.includes(`{${k}}`));
    for (const [key, spec] of Object.entries(this.t.scene.slots || {})) {
      const el = this.slots[key], old = [...el.children], lines = slotLines(this.t, this.draft, spec, extra).map((l) => h('p', { class: 'ln ' + l.style + (faint(spec, l.src) ? ' faint' : ''), text: l.text, 'data-short': l.short, 'data-src': l.src })); this.box(el, this.rectOf(spec));
      if (old.length === lines.length && lines.every((n, i) => n.className === old[i].className && n.textContent === old[i].textContent)) lines.forEach((n, i) => { for (const a of ['data-short', 'data-src']) if (n.hasAttribute(a)) old[i].setAttribute(a, n.getAttribute(a)); }); else el.replaceChildren(...lines); // the words the server printed stay where they are
      if (spec.class) el.classList.add(spec.class); el.classList.toggle('align-left', L.align === 'left'); el.classList.toggle('away', !!spec.only && spec.only !== this.currentAspect()); el.style.setProperty('--name-scale', L.scale || 1); el.style.translate = n[0] || n[1] ? `${n[0] * 100}cqw ${n[1] * 100}cqw` : '';
    }
    this.fit();
  }
  fit() { requestAnimationFrame(() => Object.values(this.slots).forEach((el) => fitSlot(el))); }
  /** The sender's own photo or clip, printed on the paper like the words. */
  mount() {
    const spec = this.film.photo, ref = spec && this.has(spec) ? this.draft.fields[spec.field] : null, item = ref ? (ref.source === 'stock' ? this.media.stock : this.media.uploads)[ref.id] : null, key = item ? `${item.url}|${ref.focal || ''}|${ref.start || 0}` : ''; if (key === this.photoKey) return;
    this.photoKey = key; if (this.photo) { this.photo.remove(); this.photo = null; } if (!item) return; const f = ref.focal || [0.5, 0.5], style = { objectPosition: `${f[0] * 100}% ${f[1] * 100}%` }, clip = item.kind === 'video';
    const el = clip ? h('video', { src: item.url, poster: item.poster || '', playsinline: true, loop: true, preload: 'metadata', style }) : h('img', { src: item.url, srcset: item.srcset || null, sizes: '45vw', alt: '', style }); if (clip) { el.muted = true; startAt(el, ref.start); }
    /* spec.whole: a picture of quite another shape is shown uncut, over a soft copy of itself */
    this.photo = h('div', { class: 'print-photo' + (this.state === 'settled' ? '' : ' hidden') + (spec.shape ? ' ' + spec.shape : '') + (spec.whole ? ' whole' : '') }, spec.whole ? h('img', { class: 'bg', src: item.poster || item.url, alt: '' }) : null, el);
    this.box(this.photo, spec.rect); this.ink.prepend(this.photo); if (this.state === 'settled') { this.lay('settled'); if (clip) el.play().catch(() => {}); }
  }
  /** Everything that is printed, each with the face it is on, the pose it belongs to (closed, settled, or always) and its definition. */
  prints() { const list = Object.entries(this.t.scene.slots || {}).map(([k, s]) => [this.slots[k], s.face || s.pose, s.pose, s]); if (this.photo) list.push([this.photo, this.film.photo.face || 'settled', 'settled', this.film.photo]); return list; }
  rest(face) { const r = this.film.rest && this.film.rest[this.currentAspect()]; return r ? r[face] : null; }
  /** Where a face lies in the first picture of the film. */
  begin(face) { const r = this.film.start && this.film.start[this.currentAspect()]; return (r && r[face]) || this.rest(face); }
  /** Lays one printed thing on its face as it lies at q; its own place on the paper comes from how it rests. */
  press(el, face, q) {
    const W = this.scene.clientWidth, H = this.scene.clientHeight, r = this.rest(face); if (!r || !W) return; const [bx, by, bw, bh] = straight(r, W, H), x = el.offsetLeft, y = el.offsetTop, w = el.offsetWidth, hh = el.offsetHeight, at = onFace(q), u0 = (x - bx) / bw, v0 = (y - by) / bh, u1 = (x + w - bx) / bw, v1 = (y + hh - by) / bh;
    el.style.transformOrigin = '0 0'; el.style.transform = quadMatrix(w, hh, [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)].flatMap(([a, b]) => [a * W - x, b * H - y]));
  }
  /** Frame i of the film: a side that faces away is not printed. */
  print(i) {
    const e = this.mask && this.mask[Math.min(Math.max(i, 0), this.mask.length - 1)]; this.ink.style.clipPath = e ? under(e) : '';
    for (const [el, face, pose, s] of this.prints()) {
      const list = (this.faces && this.faces[face]) || [], n = Math.min(Math.max(i, 0), list.length - 1), q = (s.from && n < s.from) || (s.until && n >= s.until) ? null : list[n]; el.classList.toggle('hidden', !q); if (!q) continue;
      let seen = 0; while (seen < 5 && list[n - seen] && n - seen >= (s.from || 0)) seen++; this.press(el, face, q); el.style.opacity = pose === 'settled' ? String(seen / 5) : '1'; if (el === this.photo && seen === 1) { const v = el.querySelector('video'); if (v) v.play().catch(() => {}); }
    }
  }
  /** At rest only a card that leans needs a transform; everything else is plain, sharp text. */
  lay(pose) { this.ink.style.clipPath = ''; for (const [el, face, p, s] of this.prints()) { const first = pose === 'closed' && s.face && s.pose !== 'settled', r = first ? this.begin(face) : this.rest(face); if ((p === pose || p === 'always') && r && (first || !isStraight(r))) this.press(el, face, r); else { el.style.transform = ''; el.style.transformOrigin = ''; } } }
  applyStaticPose(pose, quiet = false) {
    for (const [el, , p] of this.prints()) { const on = p === pose || p === 'always'; el.style.opacity = on ? '1' : '0'; el.classList.toggle('hidden', !on); } this.lay(pose); if (quiet) return;
    const last = pose === 'settled' && this.still, v = this.video; if (this.still) this.still.classList.toggle('off', !last); if (v) (last ? setTimeout(() => { if (!this.playing) v.classList.add('off'); }, 220) : v.classList.add('off'));
    this.scene.querySelectorAll('.poster').forEach((p) => { p.style.opacity = last && this.still.complete ? '0' : '1'; }); const clip = this.photo && this.photo.querySelector('video'); if (clip) (pose === 'settled' ? clip.play().catch(() => {}) : clip.pause()); this.updateBleed();
  }

  /* ── getting ready ── */
  /** The finished picture always; the film itself only when it may play. */
  prepare(withFilm = !this.simple) {
    const a = this.aspect = this.currentAspect(), key = a + this.suffix(); if (key !== this.key) { this.drop(); this.key = key; }
    if (!this.still) { const w = this.t.scene[a].widths; this.still = h('img', { class: 'still off', alt: '', decoding: 'async', draggable: 'false', sizes: Math.ceil(this.scene.clientWidth) + 'px', srcset: this.srcset('still', a), src: this.file('still', a, w[Math.min(1, w.length - 1)]) }); this.scene.append(this.still); this.stillReady = this.still.decode ? this.still.decode().catch(() => {}) : Promise.resolve(); }
    if (!this.motion && !this.simple) this.motion = fetch(`${this.t.art.base}film--${a}.json`).then((r) => r.json()).then((d) => { if (this.key === key) { this.faces = d.faces; this.mask = d.mask || null; this.lamps = d.lamps || null; if (this.ambient) this.ambient.sync(); } }).catch(() => {});
    this.mount();
    if (withFilm && !this.video) { const v = this.video = h('video', { class: 'film off', playsinline: true, preload: 'auto', 'aria-hidden': 'true', tabindex: '-1', disablepictureinpicture: true, disableremoteplayback: true }); v.muted = true; v.defaultMuted = true; v.src = this.file('film', a, this.film.width[a], 'mp4'); this.scene.append(v); }
    return Promise.all([this.stillReady, this.motion]).then(() => true);
  }
  drop() { this.halt(); [this.video, this.still, this.photo].forEach((el) => el && el.remove()); this.video = this.still = this.faces = this.mask = this.lamps = this.motion = this.photo = null; this.photoKey = ''; if (this.ambient) this.ambient.sync(); }

  /* ── playing ── */
  setState(s) { this.state = s; this.stage.dataset.state = s; if (this.ambient) this.ambient.sync(); this.onState(s); } // sync: a layer drawn in the ambient worker keeps its own copy
  /** Must start inside the guest's tap (phones only play then). Resolves 'ended', 'stopped' or 'failed'. */
  play(onStart) {
    const v = this.video, run = ++this.run, fps = this.film.fps; if (!v) return Promise.resolve('failed'); this.playing = true;
    return new Promise((resolve) => {
      let shown = false, late = setTimeout(() => finish('failed'), slowLine() ? 14000 : 9000); // a slow line gets time: a still picture instead of the film reads as a broken card
      const finish = (how) => { if (this.run !== run && how !== 'stopped') return; clearTimeout(late); this.playing = false; v.onended = v.onerror = v.onwaiting = v.onplaying = null; v.pause(); this.stopFilm = null; resolve(how); }; this.stopFilm = () => finish('stopped');
      const frame = (now, meta) => { if (!this.playing || this.run !== run) return; const t = meta ? meta.mediaTime : v.currentTime; if (!shown && (meta || t > 0)) { shown = true; clearTimeout(late); v.classList.remove('off'); onStart(); } if (shown) this.print(Math.round(t * fps)); next(); };
      const next = v.requestVideoFrameCallback ? () => v.requestVideoFrameCallback(frame) : () => requestAnimationFrame(() => frame());
      v.onended = () => finish('ended'); v.onerror = () => finish('failed'); v.onplaying = () => { if (shown) clearTimeout(late); }; v.onwaiting = () => { if (shown) { clearTimeout(late); late = setTimeout(() => finish('ended'), 5000); } }; /* a stall mid-film: wait a little before the last picture */ // the connection stalled: go to the last picture
      try { v.currentTime = 0; } catch { /* not loaded yet */ } v.playbackRate = this.speed; next(); const p = v.play(); if (p) p.catch(() => finish('failed'));
    });
  }
  halt() { if (this.stopFilm) this.stopFilm(); this.run++; }
  /** Shows the finished scene at once (editor, Simple view, reduced motion, links straight to a section). */
  async settleNow({ animate = false } = {}) { this.cancel(); await this.prepare(false); this.setState('settled'); this.applyStaticPose('settled'); if (animate) this.scene.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }); this.startAmbient(false); }
  /** Closed → open. */
  async open({ speed } = {}) {
    if (this.state === 'opening') return; this.speed = speed || (this.draft.timing && this.draft.timing.speed) || 1; this.setState('opening'); this.cancel();
    const wait = setTimeout(() => { this.stage.dataset.loading = ''; }, 450), ready = () => { clearTimeout(wait); delete this.stage.dataset.loading; };
    this.prepare(true); this.applyStaticPose('closed'); const how = await this.play(() => { ready(); this.startAmbient(true); }); ready();
    if (how === 'stopped' || this.state !== 'opening') return; if (how === 'failed') return this.settleNow({ animate: true }); await this.stillReady; this.commit();
  }
  commit() { this.cancel(false); this.setState('settled'); this.applyStaticPose('settled'); if (this.ambient && this.ambient.running) this.ambient.settle(); else this.startAmbient(false); }
  cancel(stopAmbient = true) { this.halt(); if (stopAmbient && this.ambient) this.ambient.stop(); }
  skip() { if (this.state === 'opening') this.commit(); }
  async replay() { this.cancel(); this.setState('closed'); this.applyStaticPose('closed'); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return this.open({ speed: this.speed }); }
  pause() { if (this.playing) this.video.pause(); if (this.ambient) this.ambient.pause(); }
  resume() { if (this.playing) this.video.play().catch(() => {}); if (this.ambient) this.ambient.resume(); }
  startAmbient(opening) { if (this.simple) return; /* "reduce motion" and weak phones get it lighter (scene.low) */ if (!this.ambient) this.ambient = new Ambient(this); this.ambient.start(opening); }

  /** Live update from the editor. */
  update(draft) {
    const before = this.draft.effects || {}, on = (this.t.effects || []).map((e) => e.id).find((id) => !before[id] && (draft.effects || {})[id]); this.draft = draft; this.renderText();
    if (this.key && this.key !== this.currentAspect() + this.suffix()) { const pose = this.state === 'settled' ? 'settled' : 'closed'; this.setPoster(); this.prepare(false).then(() => this.applyStaticPose(pose)); } else { if (this.key) this.mount(); this.lay(this.state === 'closed' ? 'closed' : 'settled'); }
    if (this.ambient) this.ambient.refresh(on); else if (on && this.state === 'settled') this.startAmbient(false);
  }
  destroy() { this.cancel(); if (this.ambient) this.ambient.destroy(); this.drop(); if (this.ro) this.ro.disconnect(); }
}
