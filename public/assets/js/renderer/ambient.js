// Ambient life for a settled scene. Each effect can be turned off by the creator (draft.effects).
// Particles use scene coordinates (0–1 across the art) but are drawn over the whole stage, so nothing
// is cut off where the art ends. `bounds` is the part of the art the guest can actually see.
//
// Built to look the same on every phone and stay smooth on weak ones: each soft light, petal, balloon and spark trail is
// painted once into a small sprite and afterwards only stamped, turned and faded (no gradient or shadow blur is built
// per frame); the canvas is left alone while nothing is in the air; the loop stops while the stage is out of sight; and
// a phone that keeps falling behind gets a lighter canvas, then every other frame, before it could ever stutter.
//
// And off the page's own thread where the browser allows it (see remote() below): the cover's layer and the air behind the
// pages are drawn by ambient-worker.js with these very classes, so they look exactly the same while the page stays free.
import { h } from '../lib/dom.js';

const DOC = typeof document !== 'undefined'; // false inside the ambient worker
/** A canvas to paint on: a plain one on the page, an OffscreenCanvas in the worker. */
function canvasOf(w, hh) { if (!DOC) return new OffscreenCanvas(w, hh); const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; }

/*
 * Every picture a canvas on the page gets also costs the page a style check, a paint walk, its IntersectionObservers and a
 * commit — at 60 pictures a second that is what made weak phones lag while a card just lay open. Where the browser can (an
 * OffscreenCanvas and requestAnimationFrame in a worker) the layer's canvas is handed to ambient-worker.js, which runs the
 * same Ambient (or Air) there; this side only measures, pauses and resumes. Anywhere else, and with ?ambient=page, it is
 * drawn here exactly as before. One worker serves every layer of the page.
 */
const hub = { state: DOC ? 'idle' : 'off', worker: null, next: 0, wait: [], live: new Map(), timer: 0 };
function remote() {
  if (hub.state !== 'idle') return hub;
  hub.state = 'off';
  try {
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || !('transferControlToOffscreen' in HTMLCanvasElement.prototype) || /[?&]ambient=page\b/.test(location.search)) return hub;
    const w = new Worker(new URL('./ambient-worker.js', import.meta.url), { type: 'module' });
    const answer = (ok) => {
      if (hub.state !== 'asking') return;
      clearTimeout(hub.timer); hub.state = ok ? 'on' : 'off';
      if (!ok) { hub.worker = null; try { w.terminate(); } catch {} }
      const go = hub.wait; hub.wait = []; go.forEach((f) => f());
    };
    w.onmessage = (e) => { if (e.data && e.data.type === 'hello') answer(!!e.data.ok); };
    w.onerror = () => { if (hub.state === 'asking') answer(false); else if (hub.state === 'on') lose(); };
    hub.worker = w; hub.state = 'asking';
    hub.timer = setTimeout(() => answer(false), 5000);
  } catch { hub.state = 'off'; hub.worker = null; }
  return hub;
}
/** The worker failed after it had started: every layer it drew goes back to the page. */
function lose() {
  const w = hub.worker; hub.state = 'off'; hub.worker = null; try { w && w.terminate(); } catch {}
  const all = [...hub.live.values()]; hub.live.clear(); all.forEach((a) => a.lost());
}

export const rnd = (a, b) => a + Math.random() * (b - a);
export const pickOf = (list) => list[Math.floor(Math.random() * list.length)];
const REFILL = { motes: 5, petals: 9, bokeh: 10, balloons: 17 }; // kinds that keep coming: seconds to replace a full set
const TAU = 6.2832;
// soft round lights: [offset, colour or null for the particle's own, alpha]
const MOTE = [[0, null, 1], [0.35, null, 0.45], [1, null, 0]];
const BOKEH = [[0, null, 0.66], [0.76, null, 0.86], [0.9, null, 1], [1, null, 0]];
const BLOOM = [[0, null, 1], [1, null, 0]];
const LUSIS = [[0, '255,246,214', 0.9], [0.1, '255,208,120', 0.5], [0.45, '255,176,84', 0.14], [1, '255,170,70', 0]];
const TRAIL_L = 160, TRAIL_T = 8, TRAIL_C = TRAIL_T / 2 + 1; // a spark's trail, head at (TRAIL_C, TRAIL_C)

/** A small canvas, painted once. */
export function paint(w, hh, fn) { const c = canvasOf(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(hh))); fn(c.getContext('2d')); return c; }
/** A sampaguita petal around (0, 0), its tip up; r is half its length. */
function petalPath(g, r) {
  g.beginPath(); g.moveTo(0, r);
  g.bezierCurveTo(-r * 0.3, r * 0.62, -r * 0.74, -r * 0.2, -r * 0.4, -r * 0.82);
  g.bezierCurveTo(-r * 0.26, -r * 1.06, -r * 0.08, -r * 1.02, 0, -r * 0.88);
  g.bezierCurveTo(r * 0.08, -r * 1.02, r * 0.26, -r * 1.06, r * 0.4, -r * 0.82);
  g.bezierCurveTo(r * 0.74, -r * 0.2, r * 0.3, r * 0.62, 0, r);
}
/** A rose petal around (0, 0): wide and round at the top, its edge rolled back a little in the middle, narrow at the base. */
function rosePath(g, r) {
  g.beginPath(); g.moveTo(0, r);
  g.bezierCurveTo(-r * 0.5, r * 0.7, -r * 0.98, r * 0.02, -r * 0.86, -r * 0.5);
  g.bezierCurveTo(-r * 0.74, -r * 0.98, -r * 0.24, -r * 1.04, 0, -r * 0.86);
  g.bezierCurveTo(r * 0.24, -r * 1.04, r * 0.74, -r * 0.98, r * 0.86, -r * 0.5);
  g.bezierCurveTo(r * 0.98, r * 0.02, r * 0.5, r * 0.7, 0, r);
}
/** A balloon's body around (0, 0), the knot left out. */
function balloonPath(g, r) {
  g.beginPath(); g.moveTo(0, r * 1.22); g.bezierCurveTo(-r * 0.72, r * 0.9, -r, r * 0.3, -r, -r * 0.14);
  g.bezierCurveTo(-r, -r * 0.78, -r * 0.56, -r * 1.16, 0, -r * 1.16); g.bezierCurveTo(r * 0.56, -r * 1.16, r, -r * 0.78, r, -r * 0.14);
  g.bezierCurveTo(r, r * 0.3, r * 0.72, r * 0.9, 0, r * 1.22);
}
/** The soft shadow of a shape, blurred once: the shape is drawn far off the canvas and only its shadow lands on it. */
function shadowOf(w, hh, ox, oy, color, blur, path) {
  return paint(w, hh, (g) => { g.shadowColor = color; g.shadowBlur = blur; g.shadowOffsetX = 10000; g.translate(ox - 10000, oy); path(g); g.fillStyle = '#000'; g.fill(); });
}
const sizeFor = (need, lo, hi) => Math.min(hi, Math.max(lo, 2 ** Math.ceil(Math.log2(Math.max(1, need)))));

export class Ambient {
  constructor(scene) {
    this.s = scene; this.anims = []; this.nodes = []; this.covers = []; this.parts = []; this.running = false; this.paused = false;
    this.canvas = null; this.ctx = null; this.raf = this.nap = 0; this.last = 0; this.systems = []; this.sprites = new Map(); this.inView = true; this.refill = REFILL; this.dpr = 1.5;
    this.q = scene.low ? 2 : 0; // 0 full · 1 lighter canvas · 2 and every other frame · 3 and fewer particles
    this.bounds = { l: 0, r: 1, t: 0, b: 1 }; this.ox = this.oy = 0; this.blank = true;
    this.remoteKind = 'ambient'; this.remote = 0; this.held = null; this.devPx = 1; // see remote()
    if (!DOC) return; // in the worker the page side does the watching
    this.onVis = () => { if (document.hidden) this.pause(); else if (this.running && this.inView) this.resume(); };
    document.addEventListener('visibilitychange', this.onVis);
    this.io = new IntersectionObserver((es) => { this.inView = es.some((e) => e.isIntersecting); if (!this.inView) this.pause(); else if (this.running && !document.hidden) this.resume(); });
    this.io.observe(scene.stage);
    this.ro = new ResizeObserver(() => this.measure());
    this.ro.observe(scene.stage); this.ro.observe(scene.scene);
    remote(); // ask now: the answer is in long before the first picture is wanted
  }

  get spec() { return this.s.t.scene.ambient || {}; }
  enabled(effect) {
    if (!effect) return true;
    const v = (this.s.draft.effects || {})[effect];
    if (v !== undefined) return v !== false;
    const def = (this.s.t.effects || []).find((e) => e.id === effect); // older drafts keep an effect's own default
    return def ? def.default !== false : true;
  }
  region(v, fallback) { return v ? (v[this.s.aspect] || v) : fallback; }
  pt(v) {
    if (!v) return [0.5, 0.5];
    if (typeof v === 'string') { const a = (this.s.t.scene.anchors || {})[v]; return a ? a[this.s.aspect] : [0.5, 0.5]; }
    if (Array.isArray(v)) return v;
    return v[this.s.aspect] || [0.5, 0.5];
  }

  /** Where the stage sits over the scene. Measured on resize only, never per frame. */
  measure() {
    const st = this.s.stage.getBoundingClientRect(), sc = this.s.scene.getBoundingClientRect();
    if (!sc.width || !st.width) return;
    const ox = sc.left - st.left, oy = sc.top - st.top;
    const pad = st.height * 0.1; // the scene glides a little while opening: overlap the stage edges
    this.geo = { ox, oy: oy + pad, w: sc.width, h: sc.height, sw: st.width, sh: st.height + pad * 2 };
    this.bounds = { l: -ox / sc.width, r: (st.width - ox) / sc.width, t: -oy / sc.height, b: (st.height - oy) / sc.height };
    const box = { left: -ox + 'px', top: -(oy + pad) + 'px', width: st.width + 'px', height: st.height + pad * 2 + 'px' };
    for (const n of [this.canvas, ...this.covers]) if (n) Object.assign(n.style, box);
    this.sendGeo();
  }

  /* ── the worker side of a layer (see remote()) ─────────────── */
  /** What the worker needs to draw this layer: plain data, it is copied over. */
  remoteInit() {
    const s = this.s;
    return { scene: { t: { scene: { ambient: {}, anchors: (s.t.scene && s.t.scene.anchors) || {} }, effects: [] }, draft: {}, aspect: s.aspect, low: !!s.low, state: s.state, lamps: s.lamps || null }, dpr: this.dpr, q: this.q };
  }
  /** Where the stage sits now (the worker cannot measure the page). */
  sendGeo() { if (this.remote && this.geo) this.post({ type: 'geo', geo: this.geo, bounds: this.bounds, aspect: this.s.aspect, devPx: window.devicePixelRatio || 1 }); }
  /** The scene changed state or its lamps arrived (scene.js tells us): the worker keeps its own copy. */
  sync() {
    if (!this.remote || (this.s.state === this.sent.state && this.s.lamps === this.sent.lamps)) return;
    this.sent = { state: this.s.state, lamps: this.s.lamps };
    this.post({ type: 'scene', state: this.s.state, lamps: this.s.lamps || null });
  }
  post(m) { if (hub.worker) hub.worker.postMessage({ ...m, id: this.remote }); }
  /** Starts this layer in the worker. False: it is drawn on the page (no worker here, or this canvas already has a context). */
  goRemote(systems, opening, showing) {
    if (!DOC || !this.remoteKind || this.ctx) return false;
    if (!this.remote) {
      const hb = remote();
      if (hb.state === 'asking') { // the worker has not answered yet: start once it has (nothing is drawn until then)
        this.held = [systems, opening, showing];
        if (!this.holding) { this.holding = true; hb.wait.push(() => this.unhold()); }
        return true;
      }
      if (hb.state !== 'on' || !this.attach()) return false;
    }
    this.started = [systems, opening, showing];
    this.post({ type: 'start', systems, opening, showing });
    return true;
  }
  unhold() {
    this.holding = false; const a = this.held; this.held = null;
    if (!a || !this.running || this.gone) return;
    this.startCanvas(...a);
    if (this.paused) this.pause();
  }
  attach() {
    let off; try { off = this.canvas.transferControlToOffscreen(); } catch { return false; }
    const id = ++hub.next;
    try { hub.worker.postMessage({ type: 'attach', id, kind: this.remoteKind, canvas: off, init: this.remoteInit() }, [off]); }
    catch { this.fresh(); return false; } // the canvas is gone with the transfer: a new one, drawn here
    this.remote = id; hub.live.set(id, this); this.sent = { state: this.s.state, lamps: this.s.lamps };
    this.sendGeo();
    return true;
  }
  /** A new, empty canvas in place of one whose drawing belongs to the worker. */
  fresh() { const old = this.canvas, c = old.cloneNode(false); old.replaceWith(c); this.canvas = c; this.ctx = null; }
  /** The worker is gone: this layer is drawn on the page again, from a fresh start. */
  lost() {
    if (!this.remote) return;
    this.remote = 0; this.fresh();
    const a = this.started; this.started = null;
    if (a && this.running && !this.gone) { this.startCanvas(...a); if (this.paused) this.pause(); }
  }

  start(opening, showing = null) {
    this.stopEffects();
    this.running = true; this.paused = false;
    const sp = this.spec;
    // the room itself: warm light falling off toward the edges (candlelight, golden hour)
    for (const v of [].concat(sp.vignette || [])) {
      if (!this.enabled(v.effect)) continue;
      const c = v.color || '74,38,12', a = v.alpha || 0.55;
      const n = h('div', { class: 'vignette', 'aria-hidden': 'true', style: { position: 'absolute', zIndex: '44', pointerEvents: 'none', mixBlendMode: 'multiply',
        background: `radial-gradient(ellipse 74% 56% at 50% ${v.y || 48}%, rgba(${c},0) 34%, rgba(${c},${a * 0.42}) 72%, rgba(${c},${a}) 108%)` } });
      this.s.scene.append(n); this.nodes.push(n); this.covers.push(n);
      this.anims.push(n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: opening ? 2200 : 500, easing: 'ease-out', fill: 'both' }));
      this.anims.push(n.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.07)', offset: 0.31 }, { filter: 'brightness(.98)', offset: 0.55 }, { filter: 'brightness(1.05)', offset: 0.8 }, { filter: 'brightness(1)' }], { duration: 5200, iterations: Infinity, easing: 'ease-in-out' }));
    }
    this.measure();
    // canvas particles (a weak phone gets them too, lighter: see this.q)
    const systems = [].concat(sp.particles || []).filter((p) => this.enabled(p.effect));
    if (sp.fireworks && this.enabled(sp.fireworks.effect) && !systems.some((s) => s.kind === 'finale')) systems.push({ kind: 'fireworks', ...sp.fireworks });
    if (systems.length) this.startCanvas(systems, opening, showing);
    if (!this.inView || document.hidden) this.pause();
  }

  /** The opening has finished: keep everything that is already in the air, add what needed the settled art. */
  settle() {
    if (!this.running) return this.start(false);
    this.measure();
  }

  startCanvas(systems, opening, showing = null) {
    if (!this.canvas) {
      this.canvas = h('canvas', { class: 'fx-canvas', 'aria-hidden': 'true' });
      this.s.scene.append(this.canvas);
    }
    this.measure();
    if (this.goRemote(systems, opening, showing)) return; // drawn in the worker
    if (!this.ctx) this.ctx = this.canvas.getContext('2d');
    const live = (cfg) => opening || (showing && cfg.effect === showing);
    this.systems = systems.map((cfg) => ({ cfg, t: 0, spawnAcc: 0, shots: 0, alive: 0, next: cfg.kind === 'finale' ? (live(cfg) ? 1.2 : 4) : rnd(2, 5) }));
    this.always = this.systems.some((s) => s.cfg.kind === 'lamps' || s.cfg.kind === 'lusis'); // these draw every frame
    this.parts = [];
    for (const sys of this.systems) if (this.refill[sys.cfg.kind]) {
      const n = Math.round((sys.cfg.count || 20) * (this.s.low ? 0.45 : 1) * 0.6);
      for (let i = 0; i < n; i++) this.add(this.spawn(sys, true));
    }
    this.blank = false; this.ema = 16.7; this.seen = 0;
    this.loop();
  }

  /**
   * The frame loop. It stops while paused, so a hidden tab or a stage scrolled out of sight costs nothing.
   * 60 pictures a second are plenty on a 90 to 144 Hz screen, and 30 on a phone that fell behind: between two of them the browser
   * is asked for nothing at all (a frame that is asked for and not used still costs a style check and a commit).
   */
  loop() {
    cancelAnimationFrame(this.raf); clearTimeout(this.nap); this.last = this.due = performance.now(); let prev = 0, quick = 0;
    const ask = () => { this.raf = requestAnimationFrame(step); };
    const step = (now) => {
      const at = performance.now(), slow = this.q >= 2, draw = now - this.last >= (slow ? 28 : 14); this.pace(at - this.due);
      if (quick < 8) quick = now - prev < 12 ? quick + 1 : 0; prev = now; // eight refreshes in a row under 12 ms: a fast screen
      const rest = !draw ? 0 : slow ? 20 : quick >= 8 ? 7 : 0; this.due = at + rest; if (rest) this.nap = setTimeout(ask, rest); else ask();
      if (draw) { this.tick(Math.min(0.05, (now - this.last) / 1000)); this.last = now; }
    };
    ask();
  }
  /** How late the browser hands over a frame that was asked for; a phone that keeps falling behind gets a lighter canvas, one step at a time. */
  pace(ms) {
    if (ms <= 0 || ms > 250) return; // a hidden tab or a pause, not the canvas
    this.ema = this.ema * 0.94 + ms * 0.06;
    if (++this.seen > 90 && this.ema > 25 && this.q < 3) { this.q++; this.seen = 0; this.ema = 16.7; }
  }

  /** Prepares the canvas for a frame and returns the scene size in canvas pixels. */
  frame() {
    const c = this.canvas, g = this.geo, ctx = this.ctx;
    const dpr = Math.min((DOC ? window.devicePixelRatio : this.devPx) || 1, this.q >= 1 ? 1 : this.dpr);
    const cw = Math.max(1, Math.round(g.sw * dpr)), ch = Math.max(1, Math.round(g.sh * dpr));
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; this.sprites.clear(); } // resizing clears it
    else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cw, ch); }
    this.ox = g.ox * dpr; this.oy = g.oy * dpr;
    ctx.setTransform(1, 0, 0, 1, this.ox, this.oy);
    return [g.w * dpr, g.h * dpr];
  }

  /** Adds a particle and remembers how to draw it. */
  add(p) {
    if (!p) return;
    p.draw = this['draw_' + (p.kind || p.sys.cfg.kind)];
    if (!p.kind && this.refill[p.sys.cfg.kind]) { p.counted = true; p.sys.alive++; }
    this.parts.push(p);
  }

  spawn(sys, initial = false) {
    const k = sys.cfg.kind, B = this.bounds, vw = B.r - B.l, vh = B.b - B.t;
    const o = this.pt(sys.cfg.origin);
    if (k === 'motes') return { sys, x: o[0] + rnd(-0.11, 0.11), y: o[1] + rnd(-0.06, 0.1) + (initial ? rnd(-0.25, 0.05) : 0), vx: rnd(-0.008, 0.008), vy: rnd(-0.03, -0.012), r: rnd(0.0025, 0.007), life: rnd(3.5, 7.5), age: initial ? rnd(0, 4) : 0, ph: rnd(0, 6.28) };
    if (k === 'petals') {
      const p = { sys, x: B.l + rnd(0.02, 0.98) * vw, y: initial ? B.t + rnd(-0.1, 0.95) * vh : B.t - rnd(0.02, 0.1), vx: rnd(-0.01, 0.012), vy: rnd(0.022, 0.05), r: sys.cfg.shape === 'foil' ? rnd(0.008, 0.014) : rnd(0.0105, 0.0185), rot: rnd(0, 6.28), vr: rnd(-1.1, 1.1), life: 60, age: 0, ph: rnd(0, 6.28) };
      if (sys.cfg.shape === 'foil') { const cols = sys.cfg.colors || ['244,208,122', '226,230,240']; p.fill = `rgb(${cols[Math.floor(p.ph * 100) % cols.length]})`; }
      return p;
    }
    if (k === 'bokeh') {
      let x, y; const av = this.region(sys.cfg.avoid, null); // keep the big soft lights off the words
      for (let n = 0; n < 9; n++) { x = B.l + rnd(0, 1) * vw; y = B.t + rnd(0, 1) * vh; if (!av || x < av[0] || x > av[0] + av[2] || y < av[1] || y > av[1] + av[3]) break; }
      return { sys, x, y, vx: rnd(-0.004, 0.004), vy: rnd(-0.007, -0.002), r: rnd(0.02, 0.062), life: rnd(8, 14), age: initial ? rnd(0, 8) : 0, ph: rnd(0, 6.28), c: pickOf(sys.cfg.colors || ['255,214,150']), a: rnd(0.2, 0.52) };
    }
    if (k === 'balloons') {
      const lanes = sys.cfg.lanes || [[0.04, 0.17], [0.83, 0.96]]; // fractions of what is visible, beside the gift
      sys.lane = ((sys.lane || 0) + 1) % lanes.length;
      return { sys, x: B.l + rnd(...lanes[sys.lane]) * vw, y: initial ? B.t + rnd(0.35, 1.15) * vh : B.b + rnd(0.09, 0.16), vx: 0, vy: rnd(-0.075, -0.045), r: rnd(0.032, 0.046), life: 60, age: 0, ph: rnd(0, 6.28), c: pickOf(sys.cfg.colors || [[255, 107, 94], [255, 190, 92], [254, 94, 180], [126, 203, 172], [143, 184, 255]]) };
    }
    return null;
  }

  tick(dt) {
    if (!this.geo) return;
    // nothing in the air and the canvas already empty: only keep time, and do not touch the canvas at all
    const quiet = this.blank && !this.parts.length && !this.always;
    if (quiet) { for (const sys of this.systems) this.advance(sys, dt, 0, 0); if (!this.parts.length) return; }
    const [W, H] = this.frame();
    const ctx = this.ctx, B = this.bounds, parts = this.parts;
    ctx.save();
    if (!quiet) for (const sys of this.systems) this.advance(sys, dt, W, H);
    const len = parts.length; let j = 0;
    for (let i = 0; i < len; i++) {
      const p = parts[i];
      if (!quiet) p.age += dt;
      if (p.age > p.life && p.done) { const d = p.done; p.done = null; d(); }
      const m = p.edge || 0; // how far outside it may be before it is gone
      if (p.age > p.life || p.y > B.b + 0.18 + m || p.y < B.t - 0.3 - m || p.x < B.l - 0.18 - m || p.x > B.r + 0.18 + m) { if (p.counted) p.sys.alive--; continue; }
      parts[j++] = p;
      p.draw.call(this, ctx, p, quiet ? 0 : dt, W, H);
    }
    for (let i = len; i < parts.length; i++) parts[j++] = parts[i]; // born during this frame (a bloom opening)
    parts.length = j;
    ctx.restore();
    this.blank = !j && !this.always;
  }

  /** A point in one of the effect's zones (fractions of what the guest sees), clear of the card. */
  zoneAt(sys) {
    const B = this.bounds, zones = this.region(sys.cfg.zones, null), z = zones && zones[sys.shots % zones.length];
    return z ? [B.l + (z[0] + Math.random() * z[2]) * (B.r - B.l), B.t + (z[1] + Math.random() * z[3]) * (B.b - B.t)] : null;
  }

  /** Spawning and one-off events per effect. */
  advance(sys, dt, W, H) {
    const k = sys.cfg.kind, cfg = sys.cfg;
    sys.t += dt;
    if (this.refill[k]) {
      const cap = Math.round((cfg.count || 20) * (this.s.low ? 0.45 : 1) * (this.q >= 3 ? 0.6 : 1));
      sys.spawnAcc += (dt * cap) / this.refill[k];
      while (sys.spawnAcc > 1 && sys.alive < cap) { this.add(this.spawn(sys)); sys.spawnAcc -= 1; }
      if (sys.spawnAcc > 1) sys.spawnAcc = 1;
    } else if (k === 'fireworks') {
      sys.next -= dt;
      if (sys.next <= 0) { sys.shots++; sys.next = rnd(cfg.every ? cfg.every[0] : 9, cfg.every ? cfg.every[1] : 15); this.firework(sys, { at: this.zoneAt(sys), rise: true, n: 52, speed: [0.035, 0.145], life: [1.6, 2.3] }); }
    } else if (k === 'finale') { // a composed sequence, never faster than one soft bloom every 0.7 s
      sys.next -= dt;
      if (sys.next <= 0) {
        sys.shots++;
        const big = sys.shots % 4 === 0;
        this.firework(sys, { at: this.zoneAt(sys), rise: true, n: big ? 92 : 62, speed: big ? [0.05, 0.24] : [0.04, 0.18], life: big ? [2.3, 3.1] : [1.7, 2.4], willow: big });
        sys.next = sys.shots % 8 === 0 ? rnd(7, 10) : rnd(0.7, 1.5);
      }
    } else if (k === 'lamps') this.lamps(sys, dt, W, H);
    else if (k === 'lusis') this.sparklers(sys, dt, W, H);
  }

  /* ── sprites: painted once, then only stamped ─────────────── */
  sprite(key, make) { let s = this.sprites.get(key); if (!s) { s = make(); this.sprites.set(key, s); } return s; }
  /** A soft round light; `need` is the largest radius it will be drawn at, in canvas pixels. */
  glow(col, stops, need, inner = 0) {
    const n = sizeFor(need * 2, 32, 256);
    return this.sprite(`g${col}|${stops.length}|${stops[0][2]}|${n}`, () => paint(n, n, (g) => {
      const r = n / 2, gr = g.createRadialGradient(r, r, r * inner, r, r, r);
      for (const [o, c, a] of stops) gr.addColorStop(o, `rgba(${c || col},${a})`);
      g.fillStyle = gr; g.fillRect(0, 0, n, n);
    }));
  }
  /** A petal's two sides (the upper face catches more light) and the soft shadow it throws. */
  petal(W, front, rose = false) {
    const R = Math.min(64, Math.max(16, Math.ceil(0.0185 * W))), path = rose ? rosePath : petalPath;
    return this.sprite(`p${front ? 1 : 0}${rose ? 'r' : ''}|${R}`, () => {
      const ix = 0.8 * R, iy = 1.1 * R, turn = front ? 0.64 : -0.64;
      const img = paint(1.6 * R, 2.2 * R, (g) => {
        g.translate(ix, iy);
        const gr = g.createLinearGradient(0, R, 0, -R);
        if (rose) { gr.addColorStop(0, '#e7a0a6'); gr.addColorStop(0.34, '#f6c9cb'); gr.addColorStop(1, front ? '#fde9e6' : '#f1c0c2'); }
        else { gr.addColorStop(0, '#e6ecc9'); gr.addColorStop(0.26, '#fbfaf0'); gr.addColorStop(1, front ? '#ffffff' : '#eeeee4'); }
        g.fillStyle = gr; path(g, R); g.fill();
        g.strokeStyle = rose ? 'rgba(196,112,124,.30)' : 'rgba(176,182,146,.42)'; g.lineWidth = Math.max(0.5, R * 0.05);
        g.beginPath(); g.moveTo(0, R * 0.82); g.quadraticCurveTo(R * 0.06 * turn, 0, 0, -R * 0.6); g.stroke();
      });
      const sh = this.sprite(`ps${rose ? 'r' : ''}|${R}`, () => ({ shadow: shadowOf(3.3 * R, 4.1 * R, 1.65 * R, 2.05 * R, 'rgba(50,40,25,.28)', R * 0.7, (g) => path(g, R)), sx: 1.65 * R, sy: 2.05 * R }));
      return { R, img, ix, iy, ...sh };
    });
  }
  /** The shadow under a piece of foil confetti (the foil itself is a plain rectangle). */
  foil(W) {
    const R = Math.min(64, Math.max(16, Math.ceil(0.014 * W)));
    return this.sprite(`f|${R}`, () => ({ R, sx: 1.8 * R, sy: 1.39 * R, shadow: shadowOf(3.6 * R, 2.78 * R, 1.8 * R, 1.39 * R, 'rgba(50,40,25,.28)', R * 0.7, (g) => { g.beginPath(); g.rect(-R * 0.75, -R * 0.34, R * 1.5, R * 0.68); }) }));
  }
  /** A glossy balloon of one colour (body, knot, window highlight) and its shadow. */
  balloon(c, W) {
    const R = Math.min(128, Math.max(24, Math.ceil(0.046 * W)));
    return this.sprite(`b${c}|${R}`, () => {
      const [cr, cg, cb] = c, mix = (t, to, a) => `rgba(${Math.round(cr + (to - cr) * t)},${Math.round(cg + (to - cg) * t)},${Math.round(cb + (to - cb) * t)},${a})`;
      const bx = 1.05 * R, by = 1.2 * R;
      const body = paint(2.1 * R, 2.6 * R, (g) => {
        g.translate(bx, by);
        const gr = g.createRadialGradient(-R * 0.36, -R * 0.48, R * 0.08, 0, 0, R * 1.3);
        gr.addColorStop(0, mix(0.55, 255, 0.97)); gr.addColorStop(0.42, mix(0.06, 255, 0.95)); gr.addColorStop(1, mix(0.34, 30, 0.95));
        g.fillStyle = gr; balloonPath(g, R); g.fill();
        g.beginPath(); g.moveTo(0, R * 1.18); g.lineTo(-R * 0.13, R * 1.36); g.lineTo(R * 0.13, R * 1.36); g.closePath(); g.fill();
        g.translate(-R * 0.4, -R * 0.5); g.rotate(-0.6);
        const hl = g.createRadialGradient(0, 0, 0, 0, 0, R * 0.34);
        hl.addColorStop(0, 'rgba(255,255,255,.85)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = hl; g.beginPath(); g.ellipse(0, 0, R * 0.2, R * 0.36, 0, 0, TAU); g.fill();
      });
      const sh = this.sprite(`bs|${R}`, () => ({ shadow: shadowOf(3.5 * R, 3.9 * R, 1.75 * R, 1.92 * R, 'rgba(90,30,40,.228)', R * 0.5, (g) => balloonPath(g, R)), sx: 1.75 * R, sy: 1.92 * R }));
      return { R, body, bx, by, ...sh };
    });
  }
  /** A spark's trail, bright at the head and gone at the tail. */
  trail(c) {
    return this.sprite('t' + c, () => paint(TRAIL_L + TRAIL_C * 2, TRAIL_C * 2, (g) => {
      const gr = g.createLinearGradient(TRAIL_C, 0, TRAIL_C + TRAIL_L, 0); gr.addColorStop(0, `rgba(${c},.95)`); gr.addColorStop(1, `rgba(${c},0)`);
      g.strokeStyle = gr; g.lineWidth = TRAIL_T; g.lineCap = 'round'; g.beginPath(); g.moveTo(TRAIL_C, TRAIL_C); g.lineTo(TRAIL_C + TRAIL_L, TRAIL_C); g.stroke();
    }));
  }
  dot() { return this.sprite('dot', () => paint(18, 18, (g) => { g.fillStyle = 'rgb(255,252,240)'; g.beginPath(); g.arc(9, 9, 8, 0, TAU); g.fill(); })); }

  /**
   * The lamps in a 3D picture stay alive after the film: light runs slowly around the lantern's ring and the garden
   * lamps far behind it breathe. Their exact places come from the 3D scene, so every glow sits on its own lamp.
   */
  lamps(sys, dt, W, H) {
    const d = this.s.lamps, ctx = this.ctx;
    if (!d || this.s.state !== 'settled') { sys.up = 0; return; }
    sys.up = Math.min(1, (sys.up || 0) + dt / 1.6);
    if (!sys.glow) { // one soft glow, drawn once and reused
      const n = 64, c = sys.glow = canvasOf(n, n), g = c.getContext('2d'), r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2), col = sys.cfg.color || '255,206,130';
      r.addColorStop(0, 'rgba(255,248,226,1)'); r.addColorStop(0.16, `rgba(${col},.85)`); r.addColorStop(0.42, `rgba(${col},.24)`); r.addColorStop(1, `rgba(${col},0)`); g.fillStyle = r; g.fillRect(0, 0, n, n);
    }
    if (!d.farStyle) d.farStyle = d.far.map(([, , , cr, cg, cb]) => `rgb(${cr},${cg},${cb})`);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    d.bulbs.forEach(([x, y], i) => {
      const run = Math.cos((i / d.bulbs.length * 3 - sys.t * 0.2) * 6.2832), k = run > 0 ? run ** 5 : 0, s = W * (0.026 + 0.034 * k) * (W > H ? 0.46 : 1);
      ctx.globalAlpha = sys.up * (0.10 + 0.80 * k); ctx.drawImage(sys.glow, x * W - s, y * H - s, s * 2, s * 2);
    });
    d.far.forEach(([x, y, r], i) => {
      const a = Math.sin(sys.t * (0.5 + 0.17 * (i % 6)) + i * 2.4); if (a <= 0) return;
      ctx.globalAlpha = sys.up * 0.42 * a * a; ctx.fillStyle = d.farStyle[i]; ctx.beginPath(); ctx.arc(x * W, y * H, r * W, 0, 6.2832); ctx.fill();
    });
    ctx.restore();
  }

  /* ── drawing, one method per particle kind ─────────────── */
  draw_motes(ctx, p, dt, W, H) { this.mote(ctx, p, dt, W, H, 0.85); }
  mote(ctx, p, dt, W, H, strength) {
    p.x += (p.vx + Math.sin(p.age * 1.3 + p.ph) * 0.004) * dt; p.y += p.vy * dt;
    const a = Math.sin(Math.PI * Math.min(1, p.age / p.life)) * strength, r = p.r * W * 3;
    if (a <= 0.002) return;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, a);
    ctx.drawImage(this.glow(p.sys.cfg.color || '255,214,150', MOTE, 0.021 * W), p.x * W - r, p.y * H - r, r * 2, r * 2);
  }

  /** Sampaguita petals (or gold and silver foil) tumbling as they fall. Their shadow always falls straight down. */
  draw_petals(ctx, p, dt, W, H) {
    p.x += (p.vx + Math.sin(p.age * 1.1 + p.ph) * 0.016) * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    const r = p.r * W, turn = Math.sin(p.age * 1.7 + p.ph), sx = 0.42 + 0.58 * Math.abs(turn), cs = Math.cos(p.rot), sn = Math.sin(p.rot), x = this.ox + p.x * W, y = this.oy + p.y * H;
    const foil = p.sys.cfg.shape === 'foil', s = foil ? this.foil(W) : this.petal(W, turn > 0, p.sys.cfg.shape === 'rose'), k = r / s.R, a = cs * sx * k, b = sn * sx * k, c = -sn * k, d = cs * k;
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = foil ? 0.6 + 0.4 * Math.abs(turn) : 1;
    ctx.setTransform(a, b, c, d, x, y + r * 0.35); ctx.drawImage(s.shadow, -s.sx, -s.sy);
    ctx.setTransform(a, b, c, d, x, y);
    if (foil) { ctx.fillStyle = p.fill; ctx.fillRect(-s.R * 0.75, -s.R * 0.34, s.R * 1.5, s.R * 0.68); } else ctx.drawImage(s.img, -s.ix, -s.iy);
    ctx.setTransform(1, 0, 0, 1, this.ox, this.oy);
  }

  draw_bokeh(ctx, p, dt, W, H) {
    p.x += (p.vx + Math.sin(p.age * 0.5 + p.ph) * 0.003) * dt; p.y += p.vy * dt;
    const a = Math.sin(Math.PI * Math.min(1, p.age / p.life)) * p.a * (0.84 + 0.16 * Math.sin(p.age * 1.7 + p.ph)), r = p.r * W;
    if (a <= 0.002) return;
    ctx.globalCompositeOperation = p.sys.cfg.blend || 'screen'; ctx.globalAlpha = a;
    ctx.drawImage(this.glow(p.c, BOKEH, 0.062 * W, 0.1), p.x * W - r, p.y * H - r, r * 2, r * 2);
  }

  /** Glossy balloon on a trailing string that sways with it. */
  draw_balloons(ctx, p, dt, W, H) {
    p.x += Math.sin(p.age * 0.8 + p.ph) * 0.018 * dt; p.y += p.vy * dt;
    const r = p.r * W, sway = Math.sin(p.age * 0.8 + p.ph), cs = Math.cos(sway * 0.07), sn = Math.sin(sway * 0.07), x = this.ox + p.x * W, y = this.oy + p.y * H;
    const s = this.balloon(p.c, W), k = r / s.R;
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.setTransform(cs, sn, -sn, cs, x, y);
    ctx.strokeStyle = 'rgba(120,70,60,.4)'; ctx.lineWidth = Math.max(0.7, W * 0.0009);
    ctx.beginPath(); ctx.moveTo(0, r * 1.32); ctx.bezierCurveTo(r * 0.28 * sway, r * 2, -r * 0.3, r * 2.7, r * 0.12 * sway, r * 3.5); ctx.stroke();
    ctx.setTransform(cs * k, sn * k, -sn * k, cs * k, x, y + r * 0.25); ctx.drawImage(s.shadow, -s.sx, -s.sy);
    ctx.setTransform(cs * k, sn * k, -sn * k, cs * k, x, y); ctx.drawImage(s.body, -s.bx, -s.by);
    ctx.setTransform(1, 0, 0, 1, this.ox, this.oy);
  }

  /** A spark leaves a fading trail; brightness is eased in, so a bloom never flashes. */
  draw_spark(ctx, p, dt, W, H) {
    const drag = Math.exp(-1.15 * dt);
    p.vx *= drag; p.vy = p.vy * drag + 0.03 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    const k = p.age / p.life, a = Math.min(1, p.age / 0.14) * Math.pow(1 - k, 1.35);
    if (a <= 0.002) return;
    const x = p.x * W, y = p.y * H, tail = 0.2 + 0.22 * (1 - k), dx = -p.vx * W * tail, dy = -p.vy * H * tail, len = Math.hypot(dx, dy);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
    if (len > 0.25) {
      const lw = Math.max(0.9, p.r * W * 1.25), cs = dx / len, sn = dy / len, ax = len / TRAIL_L, ay = lw / TRAIL_T;
      ctx.setTransform(cs * ax, sn * ax, -sn * ay, cs * ay, this.ox + x, this.oy + y); ctx.drawImage(this.trail(p.c), -TRAIL_C, -TRAIL_C);
      ctx.setTransform(1, 0, 0, 1, this.ox, this.oy);
    }
    const rad = Math.max(0.5, p.r * W * 0.55);
    ctx.globalAlpha = a * 0.85; ctx.drawImage(this.dot(), x - rad * 1.125, y - rad * 1.125, rad * 2.25, rad * 2.25);
  }

  /** The soft light a bloom throws on the sky around it. */
  draw_bloom(ctx, p, dt, W, H) {
    const k = p.age / p.life, a = Math.min(1, p.age / 0.25) * Math.pow(1 - k, 2) * 0.2, r = p.r * W * (0.6 + 0.6 * k);
    if (a <= 0.002) return;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
    ctx.drawImage(this.glow(p.c, BLOOM, p.r * W * 1.2), p.x * W - r, p.y * H - r, r * 2, r * 2);
  }

  /** The comet that climbs before a bloom opens. */
  draw_shell(ctx, p, dt, W, H) {
    const k = 1 - Math.pow(1 - p.age / p.life, 2), x = (p.x0 + (p.x1 - p.x0) * k) * W, y = (p.y0 + (p.y1 - p.y0) * k) * H;
    const len = (1 - k) * 0.09 * H + 4;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
    const g = ctx.createLinearGradient(x, y, x, y + len);
    g.addColorStop(0, `rgba(255,236,190,${0.75 * (1 - k * 0.5)})`); g.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.strokeStyle = g; ctx.lineWidth = Math.max(1, W * 0.0022); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + len); ctx.stroke();
  }

  draw_ember(ctx, p, dt, W, H) {
    p.vy += 0.16 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    const a = Math.pow(1 - p.age / p.life, 1.2), x = p.x * W, y = p.y * H;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
    ctx.strokeStyle = p.rgb; ctx.lineWidth = Math.max(0.8, W * 0.0013); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - p.vx * W * 0.045, y - p.vy * H * 0.045); ctx.stroke();
  }

  /** Lusis: hand-held sparklers that burn down, rest, and light again. No strobing. */
  sparklers(sys, dt, W, H) {
    const ctx = this.ctx, B = this.bounds, burn = 9, cycle = burn + 6;
    const tips = this.region(sys.cfg.points, [[0.19, 0.8], [0.81, 0.8]]); // fractions of what is visible
    tips.forEach((tip, i) => {
      const t = (sys.t + i * 1.6) % cycle;
      const on = Math.max(0, Math.min(1, t / 0.8)) * Math.max(0, Math.min(1, (burn - t) / 1.2));
      const tx = B.l + tip[0] * (B.r - B.l), ty = B.t + tip[1] * (B.b - B.t);
      const lean = i % 2 ? 0.16 : -0.16, len = 0.17, head = Math.min(1, t / burn) * len * 0.5;
      const px = (tx + lean * head) * W, py = ty * H + head * W, bx = (tx + lean * len) * W, by = ty * H + len * W;
      ctx.save();
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      const wire = ctx.createLinearGradient(px, py, bx, by);
      wire.addColorStop(0, 'rgba(120,108,100,.95)'); wire.addColorStop(0.5, 'rgba(96,88,84,.9)'); wire.addColorStop(1, 'rgba(176,168,160,.85)');
      ctx.strokeStyle = wire; ctx.lineWidth = Math.max(1.2, W * 0.0024); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(bx, by); ctx.stroke();
      if (on > 0.01) {
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = on;
        const r = W * 0.07; ctx.drawImage(this.glow('lusis', LUSIS, r), px - r, py - r, r * 2, r * 2);
        sys.em = (sys.em || 0) + dt * (this.s.low ? 45 : 120) * (this.q >= 3 ? 0.6 : 1) * on;
        while (sys.em > 1) {
          sys.em -= 1;
          const ang = rnd(0, 6.283), sp = rnd(0.07, 0.24), c = Math.random() < 0.3 ? '255,255,235' : '255,205,120';
          this.add({ sys, kind: 'ember', x: px / W, y: py / H, vx: Math.cos(ang) * sp, vy: (Math.sin(ang) * sp * W) / H, life: rnd(0.24, 0.6), age: 0, c, rgb: `rgb(${c})` });
        }
      }
      ctx.restore();
    });
  }

  firework(sys, shot = {}) {
    const reg = this.region(sys.cfg.region, [0.25, 0.25, 0.5, 0.18]);
    const [x, y] = shot.at || [reg[0] + rnd(0.1, reg[2] - 0.1), reg[1] + rnd(0, reg[3])];
    if (shot.rise) { // climb first, then open
      this.add({ sys, kind: 'shell', x, y, x0: x + rnd(-0.02, 0.02), y0: Math.min(this.bounds.b, y + 0.2), x1: x, y1: y, life: 0.8, age: 0, done: () => this.firework(sys, { ...shot, at: [x, y], rise: false }) });
      return;
    }
    const c = pickOf(sys.cfg.colors || ['255,214,160', '255,190,210', '200,220,255']);
    const n = Math.round((this.s.low ? 26 : (shot.n || 46)) * (this.q >= 3 ? 0.6 : 1)), round = this.geo.w / this.geo.h;
    const [s0, s1] = shot.speed || [0.03, 0.1], [l0, l1] = shot.life || [1.5, 2.1];
    this.add({ sys, kind: 'bloom', x, y, r: s1 * 1.5, c, life: 1.5, age: 0 });
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * 6.283 * 3 + rnd(-0.08, 0.08), inner = shot.willow && i % 2; // three loose shells, not one ring
      const sp = s0 + (s1 - s0) * Math.sqrt(rnd(0.12, 1)) * (inner ? 0.62 : 1);
      this.add({ sys, kind: 'spark', x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp * round, r: rnd(0.0012, 0.0024), c: inner ? '255,224,168' : c, life: rnd(l0, l1), age: 0 });
    }
  }

  pause() {
    this.paused = true; cancelAnimationFrame(this.raf); clearTimeout(this.nap); this.raf = 0; this.anims.forEach((a) => { try { a.pause(); } catch {} });
    if (this.remote) this.post({ type: 'pause' });
  }
  resume() {
    if (!this.running) return; this.paused = false; this.anims.forEach((a) => { try { a.play(); } catch {} });
    if (this.remote) this.post({ type: 'resume' });
    else if (this.canvas && this.systems.length && !this.raf) this.loop();
  }

  stopEffects() {
    this.anims.forEach((a) => { try { a.cancel(); } catch {} });
    this.anims = [];
    this.nodes.forEach((n) => n.remove()); this.nodes = []; this.covers = [];
    cancelAnimationFrame(this.raf); clearTimeout(this.nap); this.raf = 0; this.parts = []; this.systems = []; this.held = null;
    if (this.remote) this.post({ type: 'stop' });
    else if (this.ctx) { this.ctx.setTransform(1, 0, 0, 1, 0, 0); this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); }
    this.blank = true;
  }

  stop() { this.running = false; this.stopEffects(); }
  refresh(showing = null) { if (this.running && this.s.state === 'settled') this.start(false, showing); }
  destroy() {
    this.gone = true; this.stop();
    if (this.remote) { this.post({ type: 'destroy' }); hub.live.delete(this.remote); this.remote = 0; }
    if (DOC) { document.removeEventListener('visibilitychange', this.onVis); this.io.disconnect(); this.ro.disconnect(); this.canvas && this.canvas.remove(); }
    this.sprites.clear();
  }
}
