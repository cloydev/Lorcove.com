// What lives in the air around the pages: Air drifts behind the page that is being read, Burst flies out of a page when it
// opens (doves, butterflies, petals …). Both use the same engine as the opening scene (ambient.js), so they are as light:
// every thing is a small picture that is only moved, turned and faded, and a phone that falls behind gets fewer frames.
import { h } from '../lib/dom.js';
import { Ambient, rnd, pickOf, paint } from './ambient.js';

const TAU = 6.2832, GLOW = [[0, null, 1], [0.35, null, 0.45], [1, null, 0]];
const MORE = { hearts: 13, butterflies: 22, snow: 11, fireflies: 12, confetti: 8, lanterns: 26, dust: 7, feathers: 24, bubbles: 18, roses: 13 }; // seconds to replace a full set
/** How many of each at a phone's width, and what they are. */
const AIR = { petals: { kind: 'petals', count: 13 }, lights: { kind: 'bokeh', count: 13 }, sparkle: { kind: 'dust', count: 30 }, hearts: { kind: 'hearts', count: 12 }, butterflies: { kind: 'butterflies', count: 6 }, snow: { kind: 'snow', count: 46 }, fireflies: { kind: 'fireflies', count: 20 }, confetti: { kind: 'confetti', count: 20 }, balloons: { kind: 'balloons', count: 6, lanes: [[0.02, 0.22], [0.78, 0.98], [0.3, 0.7]] }, lanterns: { kind: 'lanterns', count: 8 }, feathers: { kind: 'feathers', count: 9 }, bubbles: { kind: 'bubbles', count: 13 }, roses: { kind: 'roses', count: 13 } };
const PARTY = ['232,72,60', '255,190,70', '255,120,170', '110,190,255', '126,204,150', '160,120,240'], GOLD = ['214,164,66', '240,206,120', '190,138,48'];

const pictures = new Map();
/** A picture from assets/art/story; drawing waits until it is there. (In the ambient worker: a bitmap that answers like an image.) */
function picture(base, name) {
  let p = pictures.get(name);
  if (!p && typeof Image === 'undefined') {
    p = { complete: false, naturalWidth: 0 }; pictures.set(name, p);
    fetch(base + name + '.webp').then((r) => r.blob()).then((b) => createImageBitmap(b)).then((im) => pictures.set(name, Object.assign(im, { complete: true, naturalWidth: im.width, naturalHeight: im.height }))).catch(() => {});
  } else if (!p) { p = new Image(); p.decoding = 'async'; p.src = base + name + '.webp'; pictures.set(name, p); }
  return p;
}
export const preload = (base, names) => names.forEach((n) => picture(base, n));

class Flock extends Ambient {
  /** host: the element the canvas covers. look: { base, dark, colors } — where the pictures are, whether the page is dark, the design's colours. */
  constructor(host, look, low) {
    super({ stage: host, scene: host, t: { scene: { ambient: {}, anchors: {} } }, draft: {}, aspect: 'portrait', low, state: 'settled', lamps: null });
    this.look = look; this.refill = { ...this.refill, ...MORE }; this.dpr = 1.25;
    this.remoteKind = null; // a Burst is drawn on the page (its prints come from the page's own picture); Air goes to the worker
  }
  measure() {
    const w = this.s.stage.clientWidth, hh = this.s.stage.clientHeight; if (!w || !hh) return;
    const W = Math.min(w, 560); this.geo = { ox: 0, oy: 0, w: W, h: hh, sw: w, sh: hh }; this.bounds = { l: 0, r: w / W, t: 0, b: 1 }; // sizes follow a phone's width; a wide screen only has more room
    this.sendGeo();
  }
  remoteInit() {
    const k = this.look;
    return { look: { base: new URL(k.base, location.href).href, dark: !!k.dark, colors: JSON.parse(JSON.stringify(k.colors || {})) }, low: !!this.s.low, dpr: this.dpr, q: this.q };
  }

  /* ── sprites of this module ── */
  /** One wing, its root on the left edge; the other one is the same, mirrored. */
  wing(c) {
    return this.sprite('w' + c, () => paint(96, 120, (g) => {
      const fill = (path, a, b) => { g.save(); path(); g.clip(); const gr = g.createRadialGradient(6, 58, 4, 30, 56, 88); gr.addColorStop(0, `rgba(255,255,255,.92)`); gr.addColorStop(0.28, `rgb(${a})`); gr.addColorStop(0.78, `rgb(${a})`); gr.addColorStop(1, `rgb(${b})`); g.fillStyle = gr; g.fillRect(0, 0, 96, 120); g.strokeStyle = `rgba(${b},.55)`; g.lineWidth = 1.1; for (let i = -5; i <= 6; i++) { g.beginPath(); g.moveTo(4, 58); g.quadraticCurveTo(40, 58 + i * 7, 92, 58 + i * 17); g.stroke(); } g.restore(); g.strokeStyle = `rgb(${b})`; g.lineWidth = 3.4; path(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.85)'; };
      const deep = c.split(',').map((v) => Math.round(v * 0.36)).join(',');
      fill(() => { g.beginPath(); g.moveTo(3, 58); g.bezierCurveTo(14, 18, 58, -2, 86, 8); g.bezierCurveTo(98, 26, 78, 58, 44, 64); g.bezierCurveTo(26, 66, 12, 64, 3, 58); }, c, deep);
      fill(() => { g.beginPath(); g.moveTo(3, 60); g.bezierCurveTo(22, 62, 62, 60, 70, 82); g.bezierCurveTo(72, 104, 46, 116, 32, 108); g.bezierCurveTo(18, 98, 8, 78, 3, 60); }, c, deep);
      for (const [x, y, q] of [[80, 14, 2.4], [84, 24, 2], [81, 34, 1.7], [62, 96, 2], [52, 106, 1.8]]) { g.beginPath(); g.arc(x, y, q, 0, TAU); g.fill(); }
    }));
  }
  /** A four-pointed glint. */
  glint(c) { return this.sprite('s' + c, () => paint(64, 64, (g) => { g.translate(32, 32); const gr = g.createRadialGradient(0, 0, 0, 0, 0, 30); gr.addColorStop(0, `rgba(${c},.9)`); gr.addColorStop(0.2, `rgba(${c},.30)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(-32, -32, 64, 64); g.fillStyle = `rgb(${c})`; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = i % 2 ? 3.2 : i % 4 ? 22 : 30; g.lineTo(Math.sin(a) * d, Math.cos(a) * d); } g.fill(); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(0, 0, 3.4, 0, TAU); g.fill(); })); }

  /** A down feather: a bent quill with soft barbs. Its shade is painted too, so it can be seen on white paper. */
  feather() {
    return this.sprite('feather', () => paint(84, 176, (g) => {
      g.lineCap = 'round'; const at = (t) => [40 - 9 * Math.sin(t * 2.6) + 4 * t, 168 - 158 * t], barb = (t, s, dx, dy, col, w) => { const [x, y] = at(t), l = 31 * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.95)) ** 0.62 * (1 - 0.25 * t); g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x + dx, y + dy); g.quadraticCurveTo(x + dx + s * l * 0.62, y + dy - l * 0.10, x + dx + s * l, y + dy - l * 0.62); g.stroke(); };
      for (const [dx, dy, col, w] of [[2.5, 4, 'rgba(60,80,130,.13)', 4], [0, 0, 'rgba(255,255,255,.80)', 3]]) for (let i = 4; i <= 62; i++) for (const s of [-1, 1]) barb(i / 62, s, dx, dy, col, w);
      for (let i = 3; i <= 62; i += 3) for (const s of [-1, 1]) barb(i / 62, s, 0, 0, 'rgba(168,186,222,.34)', 1); g.strokeStyle = 'rgba(176,190,218,.95)'; g.lineWidth = 1.8; g.beginPath(); for (let i = 0; i <= 30; i++) g.lineTo(...at(i / 30 * 0.94)); g.stroke();
    }));
  }
  bubble() {
    return this.sprite('bubble', () => paint(112, 112, (g) => {
      const b = g.createRadialGradient(50, 46, 8, 56, 56, 54); for (const [q, c] of [[0, 'rgba(255,255,255,.04)'], [0.66, 'rgba(200,226,255,.08)'], [0.82, 'rgba(150,206,255,.30)'], [0.90, 'rgba(226,170,255,.46)'], [0.95, 'rgba(255,196,226,.62)'], [0.985, 'rgba(255,255,255,.85)'], [1, 'rgba(255,255,255,0)']]) b.addColorStop(q, c); g.fillStyle = b; g.beginPath(); g.arc(56, 56, 54, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(96,120,190,.30)'; g.lineWidth = 1.2; g.beginPath(); g.arc(56, 56, 53, 0, TAU); g.stroke(); g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 6; g.beginPath(); g.arc(56, 56, 41, -2.62, -1.94); g.stroke(); g.lineWidth = 3.4; g.beginPath(); g.arc(56, 56, 42, 0.5, 0.86); g.stroke(); g.beginPath(); g.arc(34, 27, 2.6, 0, TAU); g.fillStyle = '#fff'; g.fill();
    }));
  }
  rose() {
    return this.sprite('rose', () => paint(92, 96, (g) => {
      const path = () => { g.beginPath(); g.moveTo(46, 90); g.bezierCurveTo(10, 78, 0, 34, 20, 12); g.bezierCurveTo(32, 2, 40, 10, 47, 13); g.bezierCurveTo(56, 6, 68, 2, 76, 16); g.bezierCurveTo(92, 42, 78, 80, 46, 90); }; g.save(); g.translate(2.5, 3.5); g.fillStyle = 'rgba(40,0,6,.24)'; path(); g.fill(); g.restore();
      const b = g.createRadialGradient(44, 82, 4, 48, 40, 60); b.addColorStop(0, '#6d0414'); b.addColorStop(0.45, '#a80d22'); b.addColorStop(0.82, '#d22338'); b.addColorStop(1, '#ee5a64'); g.fillStyle = b; path(); g.fill(); g.save(); path(); g.clip(); g.strokeStyle = 'rgba(60,0,10,.16)'; g.lineWidth = 1.1; for (let i = -5; i <= 5; i++) { g.beginPath(); g.moveTo(46, 90); g.quadraticCurveTo(46 + i * 6, 50, 46 + i * 10, 4); g.stroke(); } g.strokeStyle = 'rgba(255,190,186,.55)'; g.lineWidth = 5; path(); g.stroke(); g.restore();
    }));
  }
  /** A curled paper streamer, seen from the side. */
  coil(c) {
    return this.sprite('c' + c, () => paint(52, 196, (g) => {
      const deep = c.split(',').map((v) => Math.round(v * 0.62)).join(','), band = (y0, y1, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(4, y0); g.quadraticCurveTo(26, (y0 + y1) / 2 + (y1 > y0 ? -5 : 5), 48, y1); g.lineTo(48, y1 + 13); g.quadraticCurveTo(26, (y0 + y1) / 2 + 13 + (y1 > y0 ? -5 : 5), 4, y0 + 13); g.fill(); }; for (let i = 0; i < 8; i++) band(8 + i * 22 + 20, 8 + i * 22, `rgb(${deep})`); for (let i = 0; i < 8; i++) { band(8 + i * 22, 8 + i * 22 + 2, `rgb(${c})`); g.fillStyle = 'rgba(255,255,255,.30)'; g.fillRect(12, 10 + i * 22, 7, 11); }
    }));
  }
  /**
   * A small instant print of the picture on the page (look.shot). A video that has not started yet has no picture to give, so
   * until it plays the prints are still developing (a soft gradient), then all of them show it.
   */
  print() {
    const done = this.sprites.get('print'); if (done) return done;
    const im = this.look.shot, can = !!(im && (im.videoWidth || im.naturalWidth) && (im.tagName !== 'VIDEO' || (!im.paused && im.readyState >= 2 && im.currentTime > 0)) && !(im.closest && im.closest('.hidden')));
    const real = can && this.printOf(im); if (real) { this.sprites.set('print', real); return real; } // only a print that really shows the picture is kept
    return this.sprite('print-soon', () => this.printOf(null));
  }
  /** One print: the picture im on it, or the soft colours of one that is still developing. Null if the picture gave no pixels. */
  printOf(im) {
    let ok = !im; const c = paint(116, 136, (g) => {
      g.fillStyle = 'rgba(50,24,90,.22)'; g.fillRect(7, 8, 106, 126); g.fillStyle = '#fffdfa'; g.fillRect(3, 2, 106, 126);
      if (im) try { const w = im.videoWidth || im.naturalWidth, hh = im.videoHeight || im.naturalHeight, q = Math.min(w, hh); g.drawImage(im, (w - q) / 2, (hh - q) * 0.4, q, q, 11, 10, 90, 92); ok = g.getImageData(56, 52, 1, 1).data[3] > 0; } catch { ok = false; }
      if (!im) { const b = g.createLinearGradient(0, 10, 0, 102); b.addColorStop(0, '#b79bff'); b.addColorStop(0.6, '#ffc3ee'); b.addColorStop(1, '#ffe7c2'); g.fillStyle = b; g.fillRect(11, 10, 90, 92); }
      g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(11, 10); g.lineTo(70, 10); g.lineTo(11, 80); g.fill();
    });
    return ok ? c : null;
  }
  /** A five-pointed star of gold, every side with its own light. */
  gold() { return this.sprite('gold', () => paint(80, 80, (g) => { g.translate(40, 42); const P = (i) => { const a = i * Math.PI / 5, d = i % 2 ? 15.5 : 37; return [Math.sin(a) * d, -Math.cos(a) * d]; }, tone = ['#fff0b8', '#b9812b', '#f6d784', '#9c6a1f', '#ffe9a6', '#c9932f', '#dcae4a', '#a5721f', '#fff4cc', '#d8a63f']; for (let i = 0; i < 10; i++) { g.fillStyle = tone[i]; g.beginPath(); g.moveTo(0, 0); g.lineTo(...P(i)); g.lineTo(...P(i + 1)); g.fill(); } g.strokeStyle = 'rgba(120,78,16,.55)'; g.lineWidth = 1; g.beginPath(); for (let i = 0; i <= 10; i++) g.lineTo(...P(i)); g.stroke(); })); }

  spawn(sys, initial = false) {
    const k = sys.cfg.kind, B = this.bounds, vw = B.r, col = this.look.colors; if (!MORE[k]) return super.spawn(sys, initial);
    const base = { sys, x: rnd(0, 1) * vw, y: initial ? rnd(0, 1) : 1.08, vx: 0, vy: 0, r: 0.03, rot: rnd(0, TAU), life: 60, age: 0, ph: rnd(0, TAU) };
    if (k === 'hearts') return { ...base, vy: -rnd(0.030, 0.062), r: rnd(0.016, 0.042), tilt: rnd(-0.3, 0.3) };
    if (k === 'butterflies') return { ...base, x: initial ? rnd(0, 1) * vw : (Math.random() < 0.5 ? -0.1 : vw + 0.1), y: rnd(0.1, 0.9), vx: rnd(0.05, 0.10) * (Math.random() < 0.5 ? -1 : 1), r: rnd(0.030, 0.052), c: pickOf(col.wings), beat: rnd(7, 10) };
    if (k === 'snow') return { ...base, y: initial ? rnd(0, 1) : -0.05, vy: rnd(0.035, 0.11), r: rnd(0.0045, 0.013) };
    if (k === 'fireflies') return { ...base, y: rnd(0.04, 0.98), r: rnd(0.008, 0.017), life: rnd(6, 12), age: initial ? rnd(0, 5) : 0 };
    if (k === 'confetti') return { ...base, y: initial ? rnd(0, 1) : -0.06, vx: rnd(-0.02, 0.02), vy: rnd(0.05, 0.11), r: rnd(0.0075, 0.0125), vr: rnd(-2, 2), fill: `rgb(${pickOf(col.party)})` };
    if (k === 'feathers') return { ...base, y: initial ? rnd(0, 1) : -0.10, vy: rnd(0.020, 0.040), r: rnd(0.030, 0.058), tilt: rnd(-0.5, 0.5) };
    if (k === 'bubbles') return { ...base, vy: -rnd(0.028, 0.060), r: rnd(0.014, 0.040) };
    if (k === 'roses') return { ...base, y: initial ? rnd(0, 1) : -0.07, vy: rnd(0.045, 0.085), r: rnd(0.015, 0.027), vr: rnd(-0.9, 0.9) };
    if (k === 'lanterns') { const z = rnd(0, 1) ** 1.5; return { ...base, y: initial ? rnd(0.05, 1) : 1.16, vy: -rnd(0.018, 0.03) * (0.5 + z), r: 0.030 + 0.052 * z, a: 0.55 + 0.45 * z }; }
    return { ...base, y: rnd(0, 1), vy: -rnd(0.008, 0.026), r: rnd(0.0030, 0.0100), life: rnd(3, 7), age: initial ? rnd(0, 4) : 0, star: Math.random() < 0.36, c: pickOf(GOLD) }; // dust
  }

  /* ── how each thing looks; x, y and r are canvas pixels ── */
  lightMode(ctx) { ctx.globalCompositeOperation = this.look.dark ? 'lighter' : 'source-over'; }
  skin_heart(ctx, p, x, y, r, a) { const im = picture(this.look.base, 'puff'); if (!im.complete || !im.naturalWidth) return; const c = Math.cos(p.tilt || 0), s = Math.sin(p.tilt || 0), turn = 0.72 + 0.28 * Math.abs(Math.cos(p.age * 0.9 + p.ph)); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a; ctx.setTransform(c * turn, s * turn, -s, c, this.ox + x, this.oy + y); ctx.drawImage(im, -r, -r, r * 2, r * 2); }
  skin_butterfly(ctx, p, x, y, r, a) {
    const w = this.wing(p.c), beat = 0.16 + 0.84 * Math.abs(Math.sin(p.age * (p.beat || 8) + p.ph)), ang = Math.atan2(p.hy || -0.6, p.hx || 0.3) + Math.PI / 2, c = Math.cos(ang), s = Math.sin(ang), k = r / 92; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a;
    for (const m of [1, -1]) { ctx.setTransform(c * k * beat * m, s * k * beat * m, -s * k, c * k, this.ox + x, this.oy + y); ctx.drawImage(w, 0, -60); }
    ctx.setTransform(c, s, -s, c, this.ox + x, this.oy + y); ctx.fillStyle = 'rgba(52,34,30,.92)'; ctx.beginPath(); ctx.ellipse(0, r * 0.02, r * 0.042, r * 0.30, 0, 0, TAU); ctx.fill();
  }
  skin_confetti(ctx, p, x, y, r, a) { const turn = Math.cos(p.age * 5.2 + p.ph), c = Math.cos(p.rot), s = Math.sin(p.rot); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a * (0.72 + 0.28 * Math.abs(turn)); ctx.setTransform(c * turn, s * turn, -s, c, this.ox + x, this.oy + y); ctx.fillStyle = p.fill; ctx.fillRect(-r * 0.62, -r, r * 1.24, r * 2); }
  skin_petal(ctx, p, x, y, r, a, W) { const t = Math.sin(p.age * 2.1 + p.ph), s = this.petal(W, t > 0), sx = 0.42 + 0.58 * Math.abs(t), k = r / s.R, c = Math.cos(p.rot), n = Math.sin(p.rot); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a; ctx.setTransform(c * sx * k, n * sx * k, -n * k, c * k, this.ox + x, this.oy + y + r * 0.4); ctx.drawImage(s.shadow, -s.sx, -s.sy); ctx.setTransform(c * sx * k, n * sx * k, -n * k, c * k, this.ox + x, this.oy + y); ctx.drawImage(s.img, -s.ix, -s.iy); }
  skin_lantern(ctx, p, x, y, r, a, W) { const im = picture(this.look.base, 'lantern'); if (!im.complete || !im.naturalWidth) return; const sway = Math.sin(p.age * 0.7 + p.ph) * 0.07, c = Math.cos(sway), s = Math.sin(sway), g = r * 2.5; this.lightMode(ctx); ctx.globalAlpha = a * (this.look.dark ? 0.34 : 0.22) * (0.9 + 0.1 * Math.sin(p.age * 6 + p.ph)); ctx.setTransform(1, 0, 0, 1, this.ox + x, this.oy + y); ctx.drawImage(this.glow('255,176,84', GLOW, 0.2 * W), -g, -g, g * 2, g * 2); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a; ctx.setTransform(c, s, -s, c, this.ox + x, this.oy + y); ctx.drawImage(im, -r, -r * 1.2, r * 2, r * 2.4); }
  skin_star(ctx, p, x, y, r, a) { this.lightMode(ctx); ctx.globalAlpha = a; ctx.setTransform(1, 0, 0, 1, this.ox + x, this.oy + y); ctx.drawImage(this.glint(p.c), -r, -r, r * 2, r * 2); }
  skin_spot(ctx, p, x, y, r, a, W) { this.lightMode(ctx); ctx.globalAlpha = a; ctx.setTransform(1, 0, 0, 1, this.ox, this.oy); ctx.drawImage(this.glow(p.c, GLOW, 0.05 * W), x - r, y - r, r * 2, r * 2); }

  /** One of the pictures above, turned and laid somewhere; sx makes it turn about its own axis. */
  lay(ctx, im, x, y, r, a, rot, sx = 1) { const k = (r * 2) / im.height, c = Math.cos(rot), s = Math.sin(rot); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a; ctx.setTransform(c * k * sx, s * k * sx, -s * k, c * k, this.ox + x, this.oy + y); ctx.drawImage(im, -im.width / 2, -im.height / 2); }
  skin_feather(ctx, p, x, y, r, a) { this.lay(ctx, this.feather(), x, y, r, a, (p.tilt || 0) + 1.1 * Math.sin(p.age * 1.1 + p.ph + 0.6), 0.75 + 0.25 * Math.cos(p.age * 0.8 + p.ph)); }
  skin_bubble(ctx, p, x, y, r, a) { const w = 0.03 * Math.sin(p.age * 3.4 + p.ph); this.lay(ctx, this.bubble(), x, y, r * (1 + w), a, 0.2 * Math.sin(p.ph), 1 - 2 * w); }
  skin_rose(ctx, p, x, y, r, a) { this.lay(ctx, this.rose(), x, y, r, a, p.rot, 0.30 + 0.70 * Math.abs(Math.sin(p.age * 1.7 + p.ph))); }
  skin_coil(ctx, p, x, y, r, a) { this.lay(ctx, this.coil(p.c), x, y, r * (0.86 + 0.14 * Math.sin(p.age * 5 + p.ph)), a, p.rot, 1); }
  skin_print(ctx, p, x, y, r, a) { this.lay(ctx, this.print(), x, y, r, a, p.rot * 0.35, 0.30 + 0.70 * Math.abs(Math.cos(p.age * 1.5 + p.ph))); }
  skin_gold(ctx, p, x, y, r, a) { this.lay(ctx, this.gold(), x, y, r, a, p.rot, 0.35 + 0.65 * Math.abs(Math.cos(p.age * 2.6 + p.ph))); }

  /* ── how each thing moves behind a page ── */
  draw_feathers(ctx, p, dt, W, H) { p.x += Math.sin(p.age * 1.1 + p.ph) * 0.075 * dt; p.y += p.vy * (1 + 0.5 * Math.cos(p.age * 2.2 + p.ph * 2)) * dt; this.skin_feather(ctx, p, p.x * W, p.y * H, p.r * W, 0.95); this.home(ctx); }
  draw_bubbles(ctx, p, dt, W, H) { p.x += Math.sin(p.age * 0.8 + p.ph) * 0.024 * dt; p.y += p.vy * dt; this.skin_bubble(ctx, p, p.x * W, p.y * H, p.r * W, Math.min(1, p.age * 1.4 + 0.2) * 0.95); this.home(ctx); }
  draw_roses(ctx, p, dt, W, H) { p.x += Math.sin(p.age * 1.0 + p.ph) * 0.05 * dt; p.y += p.vy * dt; p.rot += p.vr * dt; this.skin_rose(ctx, p, p.x * W, p.y * H, p.r * W, 0.95); this.home(ctx); }
  draw_hearts(ctx, p, dt, W, H) { p.x += Math.sin(p.age * 0.9 + p.ph) * 0.022 * dt; p.y += p.vy * dt; this.skin_heart(ctx, p, p.x * W, p.y * H, p.r * W, Math.min(1, p.age * 1.2 + 0.2) * 0.92); this.home(ctx); }
  draw_butterflies(ctx, p, dt, W, H) { const a = p.age, wx = Math.sin(a * 1.3 + p.ph) * 0.09 + Math.sin(a * 2.9 + p.ph * 2) * 0.05, wy = Math.cos(a * 1.1 + p.ph * 1.7) * 0.06 + Math.sin(a * 3.4 + p.ph) * 0.045; p.hx = p.vx + wx * 0.6; p.hy = (wy - 0.012) * W / H * 1.4; p.x += p.hx * dt; p.y += p.hy * dt * H / W * 0.5; this.skin_butterfly(ctx, p, p.x * W, p.y * H, p.r * W, 0.96); this.home(ctx); }
  draw_snow(ctx, p, dt, W, H) { p.x += Math.sin(p.age * 0.8 + p.ph) * 0.020 * dt; p.y += p.vy * dt; const r = p.r * W * 1.5; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.9; ctx.drawImage(this.look.dark ? this.glow('255,255,255', GLOW, 0.02 * W) : this.flake(), p.x * W - r, p.y * H - r, r * 2, r * 2); }
  flake() { return this.sprite('flake', () => paint(32, 32, (g) => { const a = g.createRadialGradient(16, 18, 0, 16, 18, 15); a.addColorStop(0, 'rgba(120,130,160,.35)'); a.addColorStop(1, 'rgba(120,130,160,0)'); g.fillStyle = a; g.fillRect(0, 0, 32, 32); const b = g.createRadialGradient(16, 15, 0, 16, 15, 10); b.addColorStop(0, '#fff'); b.addColorStop(0.6, 'rgba(255,255,255,.95)'); b.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = b; g.fillRect(0, 0, 32, 32); })); } // on a light page a flake needs its own shade
  draw_fireflies(ctx, p, dt, W, H) { p.x += Math.sin(p.age * 0.7 + p.ph) * 0.035 * dt; p.y += Math.cos(p.age * 0.53 + p.ph * 2) * 0.022 * dt; const a = Math.sin(Math.PI * Math.min(1, p.age / p.life)) * (0.35 + 0.65 * Math.max(0, Math.sin(p.age * 2.2 + p.ph)) ** 2); p.c = this.look.dark ? '255,226,130' : '224,158,40'; this.skin_spot(ctx, p, p.x * W, p.y * H, p.r * W * 2.4, a, W); this.home(ctx); }
  draw_confetti(ctx, p, dt, W, H) { p.x += (p.vx + Math.sin(p.age * 1.6 + p.ph) * 0.03) * dt; p.y += p.vy * dt; p.rot += p.vr * dt; this.skin_confetti(ctx, p, p.x * W, p.y * H, p.r * W, 0.95); this.home(ctx); }
  draw_lanterns(ctx, p, dt, W, H) { p.x += Math.sin(p.age * 0.35 + p.ph) * 0.012 * dt; p.y += p.vy * dt; this.skin_lantern(ctx, p, p.x * W, p.y * H, p.r * W, p.a, W); this.home(ctx); }
  draw_dust(ctx, p, dt, W, H) { p.x += Math.sin(p.age * 0.8 + p.ph) * 0.010 * dt; p.y += p.vy * dt; const a = Math.sin(Math.PI * Math.min(1, p.age / p.life)) * (0.45 + 0.55 * Math.sin(p.age * 3.1 + p.ph) ** 2); if (a < 0.02) return; if (p.star) this.skin_star(ctx, p, p.x * W, p.y * H, p.r * W * 2.1, a); else this.skin_spot(ctx, p, p.x * W, p.y * H, p.r * W * 1.8, a * 0.9, W); this.home(ctx); }
  home(ctx) { ctx.setTransform(1, 0, 0, 1, this.ox, this.oy); }
}

/** Behind the pages: one kind at a time, fading over to the next page's. */
export class Air extends Flock {
  constructor(host, look, low) { super(host, look, low); this.kind = 'none'; this.remoteKind = 'air'; }
  set(kind) {
    if (kind === this.kind) return; this.kind = kind; clearTimeout(this.wait); const cv = this.canvas; if (cv) cv.style.opacity = '0';
    this.wait = setTimeout(() => { this.stopEffects(); this.running = false; const a = AIR[kind]; if (!a) return; const wide = Math.min(2.2, Math.max(1, this.s.stage.clientWidth / 560)); this.running = true; this.paused = false; this.startCanvas([{ ...a, count: Math.round(a.count * wide), colors: a.kind === 'bokeh' ? this.look.colors.lights : a.kind === 'balloons' ? this.look.colors.balloons : undefined, blend: this.look.dark ? 'screen' : 'source-over' }], false); this.canvas.style.opacity = '1'; if (!this.inView || document.hidden) this.pause(); }, cv && cv.style.opacity !== '' ? 420 : 0);
  }
  destroy() { clearTimeout(this.wait); super.destroy(); }
}

/** Out of a page, over everything, and gone again after a few seconds. */
export class Burst extends Flock {
  /** from: the rectangle (in the window) they come out of. Resolves when the last one has left. */
  static play(kind, from, look, low) {
    if (kind === 'none' || !from || !from.width) return Promise.resolve(); const host = h('div.g-burst', { 'aria-hidden': 'true' }); (document.querySelector('.pv') || document.body).append(host); const b = new Burst(host, look, low); b.running = true; b.measure();
    b.systems = [{ cfg: { kind }, t: 0, alive: 0 }]; b.canvas = h('canvas.fx-canvas'); host.append(b.canvas); b.ctx = b.canvas.getContext('2d'); b.always = false; b.blank = false; b.ema = 16.7; b.seen = 0; b.io.disconnect(); b.from = from; b.make(kind, low ? 0.55 : 1); b.loop();
    return new Promise((done) => { b.over = () => { b.destroy(); host.remove(); done(); }; b.limit = setTimeout(b.over, 12000); });
  }
  tick(dt) { super.tick(dt); if (!this.parts.length) { clearTimeout(this.limit); this.over(); } }
  advance() { /* everything is made at once, with its own delay */ }
  put(p) { const { geo: g, from: f } = this; this.add({ sys: this.systems[0], kind: 'fly', age: 0, ph: rnd(0, TAU), rot: rnd(0, TAU), vr: rnd(-2.5, 2.5), drag: 0.9, g: 0, wait: 0, life: 6, x: (f.left + f.width * rnd(0.3, 0.7)) / g.w, y: (f.top + f.height * rnd(0.3, 0.7)) / g.h, ...p }); }
  make(kind, k) {
    const col = this.look.colors, n = (c) => Math.max(3, Math.round(c * k * Math.min(1.5, Math.max(1, this.geo.sw / 560)))), up = (spread = 1) => -Math.PI / 2 + rnd(-1, 1) * spread, S = this.geo.w / this.geo.h;
    const shoot = (a, v) => ({ vx: Math.cos(a) * v, vy: Math.sin(a) * v * S });
    if (kind === 'birds') { const c = n(13); for (let i = 0; i < c; i++) this.dove(i, c); for (let i = 0; i < n(9); i++) this.put({ skin: 'petal', ...shoot(up(1.3), rnd(0.2, 0.6)), r: rnd(0.010, 0.016), drag: 1.9, g: 0.055, wait: rnd(0.1, 1), life: rnd(3, 5) }); }
    else if (kind === 'butterflies') for (let i = 0; i < n(15); i++) { const a = up(1.5); this.put({ skin: 'butterfly', ...shoot(a, rnd(0.30, 0.62)), r: rnd(0.034, 0.066), c: pickOf(col.wings), beat: rnd(9, 13), drag: 0.22, sway: 0.16, wait: i * 0.07, life: 6, grow: 0.5 }); }
    else if (kind === 'petals') for (let i = 0; i < n(44); i++) this.put({ skin: 'petal', ...shoot(up(1.2), rnd(0.5, 1.5)), r: rnd(0.013, 0.023), drag: 1.8, g: 0.16, sway: 0.05, wait: rnd(0, 0.35), life: rnd(3.5, 5.5) });
    else if (kind === 'hearts') for (let i = 0; i < n(26); i++) this.put({ skin: 'heart', ...shoot(up(0.9), rnd(0.35, 1.05)), r: rnd(0.020, 0.058), drag: 1.1, g: -0.10, sway: 0.06, tilt: rnd(-0.35, 0.35), wait: rnd(0, 0.7), life: rnd(3, 4.6), grow: 0.35 });
    else if (kind === 'confetti') for (let i = 0; i < n(80); i++) this.put({ skin: 'confetti', ...shoot(up(1.1), rnd(0.7, 2.1)), r: rnd(0.0075, 0.0135), drag: 2.0, g: 0.30, sway: 0.05, vr: rnd(-6, 6), fill: `rgb(${pickOf(col.party)})`, wait: rnd(0, 0.16), life: rnd(3.2, 5) });
    else if (kind === 'sparkle') for (let i = 0; i < n(58); i++) this.put({ skin: i % 3 ? 'spot' : 'star', ...shoot(rnd(0, TAU), rnd(0.15, 1.15)), r: i % 3 ? rnd(0.008, 0.017) : rnd(0.014, 0.034), c: pickOf(GOLD), drag: 2.1, g: 0.04, wait: rnd(0, 0.3), life: rnd(1.4, 3), blink: true });
    else if (kind === 'feathers') for (let i = 0; i < n(22); i++) this.put({ skin: 'feather', ...shoot(up(1.3), rnd(0.4, 1.25)), r: rnd(0.030, 0.062), drag: 1.9, g: 0.075, sway: 0.09, tilt: rnd(-1.2, 1.2), wait: rnd(0, 0.45), life: rnd(4.2, 6.2) });
    else if (kind === 'bubbles') for (let i = 0; i < n(28); i++) this.put({ skin: 'bubble', ...shoot(up(1.1), rnd(0.25, 0.85)), r: rnd(0.014, 0.050), drag: 1.3, g: -0.09, sway: 0.05, wait: rnd(0, 0.8), life: rnd(3, 4.8), grow: 0.4 });
    else if (kind === 'roses') for (let i = 0; i < n(44); i++) this.put({ skin: 'rose', ...shoot(up(1.25), rnd(0.5, 1.6)), r: rnd(0.014, 0.027), drag: 1.8, g: 0.16, sway: 0.05, wait: rnd(0, 0.35), life: rnd(3.5, 5.5) });
    else if (kind === 'streamers') { for (let i = 0; i < n(17); i++) this.put({ skin: 'coil', ...shoot(up(1.0), rnd(0.9, 2.1)), r: rnd(0.050, 0.092), c: pickOf(col.party), drag: 1.9, g: 0.26, sway: 0.04, vr: rnd(-1.4, 1.4), wait: rnd(0, 0.25), life: rnd(3.4, 4.8) }); for (let i = 0; i < n(44); i++) this.put({ skin: 'confetti', ...shoot(up(1.1), rnd(0.7, 2.0)), r: rnd(0.0075, 0.0125), drag: 2.0, g: 0.30, sway: 0.05, vr: rnd(-6, 6), fill: `rgb(${pickOf(col.party)})`, wait: rnd(0, 0.16), life: rnd(3.2, 5) }); }
    else if (kind === 'photos') { for (let i = 0; i < n(12); i++) this.put({ skin: 'print', ...shoot(up(1.15), rnd(0.55, 1.35)), r: rnd(0.050, 0.086), drag: 1.5, g: 0.13, sway: 0.05, vr: rnd(-1.6, 1.6), wait: i * 0.07, life: rnd(4, 5.4), grow: 0.35 }); for (let i = 0; i < n(26); i++) this.put({ skin: 'star', ...shoot(rnd(0, TAU), rnd(0.2, 1.1)), r: rnd(0.012, 0.028), c: pickOf(GOLD), drag: 2.1, g: 0.04, wait: rnd(0, 0.4), life: rnd(1.4, 2.8), blink: true }); }
    else if (kind === 'stars') { for (let i = 0; i < n(30); i++) this.put({ skin: 'gold', ...shoot(up(1.5), rnd(0.35, 1.5)), r: rnd(0.013, 0.036), drag: 1.8, g: 0.16, sway: 0.03, vr: rnd(-3, 3), wait: rnd(0, 0.3), life: rnd(2.6, 4.2) }); for (let i = 0; i < n(24); i++) this.put({ skin: 'spot', ...shoot(rnd(0, TAU), rnd(0.15, 1.0)), r: rnd(0.008, 0.016), c: pickOf(GOLD), drag: 2.1, g: 0.04, wait: rnd(0, 0.3), life: rnd(1.3, 2.6), blink: true }); }
    else if (kind === 'balloons') for (let i = 0; i < n(10); i++) this.put({ skin: 'balloon', x: (this.from.left + this.from.width * (i + 0.5) / n(10)) / this.geo.w + rnd(-0.04, 0.04), vx: rnd(-0.03, 0.03), vy: -rnd(0.14, 0.26), r: rnd(0.05, 0.085), c: pickOf(col.balloons), drag: 0, g: -0.02, sway: 0.03, wait: i * 0.1, life: 9, grow: 0.4 });
    else if (kind === 'lanterns') for (let i = 0; i < n(9); i++) this.put({ skin: 'lantern', x: (this.from.left + this.from.width * (i + 0.5) / n(9)) / this.geo.w + rnd(-0.05, 0.05), vx: rnd(-0.015, 0.015), vy: -rnd(0.08, 0.16), r: rnd(0.045, 0.085), drag: 0, g: -0.004, sway: 0.014, wait: rnd(0, 1.2), life: 11, grow: 0.8 });
    else if (kind === 'fireworks') for (let i = 0; i < 5; i++) { const x = this.bounds.r * rnd(0.16, 0.84), y = rnd(0.14, 0.46), c = pickOf(this.look.dark ? ['255,216,160', '255,170,206', '180,164,255', '160,226,255'] : ['226,120,40', '214,60,110', '120,90,220', '40,150,200']); this.put({ skin: 'shell', kind: 'shell', x, y, x0: x, y0: 1.02, x1: x, y1: y, wait: i * 0.55, life: 0.8, done: () => { for (let j = 0; j < n(54); j++) { const a = j / n(54) * TAU * 3, v = 0.34 * Math.sqrt(rnd(0.1, 1)); this.put({ skin: j % 4 ? 'spot' : 'star', x, y, ...shoot(a, v * 1.4), r: j % 4 ? rnd(0.006, 0.012) : rnd(0.012, 0.022), c, drag: 1.5, g: 0.10, life: rnd(1.5, 2.5), blink: true }); } } }); }
  }
  /** One dove: out of the fold, towards you and away over the edge of the screen, every one with its own line. */
  dove(i, n) {
    const side = i % 2 ? 1 : -1, f = (i + 0.5) / n, a = -Math.PI / 2 + side * (0.12 + 1.28 * f ** 0.8) + rnd(-0.12, 0.12), near = rnd(0, 1) ** 1.4, g = this.geo, fr = this.from;
    this.put({ skin: 'dove', x: (fr.left + fr.width * rnd(0.36, 0.64)) / g.w, y: (fr.top + fr.height * rnd(0.32, 0.66)) / g.h, a, v: rnd(0.46, 0.74) * (0.8 + 0.5 * near), bend: side * rnd(0.10, 0.42), near, beat: rnd(2.7, 3.5), wait: 0.05 + i * 0.085 + rnd(0, 0.05), life: 4.6, edge: 0.4 });
  }
  draw_shell(ctx, p, dt, W, H) { if (p.wait > 0) { p.wait -= dt; p.age = 0; return; } super.draw_shell(ctx, p, dt, W, H); }
  draw_fly(ctx, p, dt, W, H) {
    if (p.wait > 0) { p.wait -= dt; p.age = 0; return; }
    if (p.skin === 'dove') return this.flyDove(ctx, p, dt, W, H);
    const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy = p.vy * d + p.g * dt; p.hx = p.vx + (p.sway || 0) * Math.sin(p.age * 2.3 + p.ph); p.hy = p.vy; p.x += p.hx * dt; p.y += p.vy * dt; p.rot += p.vr * dt * Math.max(0.3, 1 - p.age / p.life);
    const left = p.life - p.age; let a = Math.min(1, p.age * 6 + 0.2) * Math.min(1, left / 0.8); if (p.blink) a *= 0.55 + 0.45 * Math.sin(p.age * 9 + p.ph); const r = p.r * W * (p.grow ? Math.min(1, 0.12 + p.age / p.grow) : 1); if (a <= 0.01) return;
    if (p.skin === 'balloon') { ctx.globalAlpha = 1; const keep = [p.vy, p.age]; p.r0 = p.r0 || p.r; p.r = r / W; p.vy = 0; super.draw_balloons(ctx, p, 0, W, H); p.r = p.r0; [p.vy, p.age] = keep; return; }
    this['skin_' + p.skin](ctx, p, p.x * W, p.y * H, r, a, W); this.home(ctx);
  }
  flyDove(ctx, p, dt, W, H) {
    const im = picture(this.look.base, 'doves'); if (!im.complete || !im.naturalWidth) { p.age = 0; return; } const F = im.naturalHeight / 3, N = Math.round(im.naturalWidth / F);
    const t = p.age, way = p.a + p.bend * t, v = p.v * (0.35 + 1.0 * t) * (t < 0.25 ? 0.6 + t * 1.6 : 1); p.x += Math.cos(way) * v * dt; p.y += Math.sin(way) * v * dt * W / H * 1.05;
    const size = W * (0.055 + (0.17 + 0.30 * p.near) * Math.min(1, t / 1.5) ** 1.25), low = Math.sin(way), view = Math.abs(low) < 0.5 ? 2 : p.near > 0.78 && t > 0.35 ? 1 : 0, beat = Math.floor((t * p.beat * (t > 1.6 ? 0.8 : 1) + p.ph) * N) % N, x = this.ox + p.x * W, y = this.oy + p.y * H, a = Math.min(1, t * 7);
    if (t < 1.3) { const s = size * 0.62, q = t * W * 0.10; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.26 * (1 - t / 1.3); ctx.setTransform(1, 0, 0, 0.8, x + q * 0.5, y + q); ctx.drawImage(this.glow('60,44,24', GLOW, 0.1 * W), -s, -s, s * 2, s * 2); } // its shadow on the page, further off as it climbs
    const turn = view === 0 ? way + Math.PI / 2 : view === 2 ? (Math.cos(way) < 0 ? way + Math.PI : way) * 0.8 : Math.sin(t * 2 + p.ph) * 0.12, flip = view === 2 && Math.cos(way) < 0 ? -1 : 1, c = Math.cos(turn), s = Math.sin(turn), k = size * 2 / F; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a; ctx.setTransform(c * k * flip, s * k * flip, -s * k, c * k, x, y); ctx.drawImage(im, beat * F, view * F, F, F, -F / 2, -F / 2, F, F); this.home(ctx);
  }
}
