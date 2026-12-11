// The page's background: three lengths of iridescent silk drifting very slowly behind everything. Drawn small and
// stretched, and only as often as the eye can tell: 30 times a second while the page or the mouse moves (20 on a phone), half of
// that at rest, never when nobody is looking. Between two pictures it asks the browser for nothing. A weak phone, a PC that has to
// draw without its graphics card, and one that falls behind get the same silk as one still picture.
// Where the browser can hand a canvas to a worker, the silk is drawn there (aurora-worker.js runs the very same silk() below), so
// the page's own thread draws no frame for it: drawn on the page, every picture also made the page restyle its running animations,
// check its observers and commit. Elsewhere, if the worker fails, or with ?aurora=page, it is drawn on the page as before.
import { prefersReducedMotion, lowPower } from './dom.js';

const FS = `precision mediump float; uniform vec2 r, m; uniform float t, s, k;
void main() {
  vec2 p = (gl_FragCoord.xy - .5 * r) / min(r.x, r.y); p.y += s * .42; p += (m - .5) * .07; vec3 c = vec3(.981, .980, .997);
  for (int i = 0; i < 4; i++) {
    float f = float(i), y = .46 - f * .62 + .22 * sin(p.x * 1.30 + t * .20 + f * 1.9) + .09 * sin(p.x * 3.0 - t * .16 + f * 3.1), w = .17 + .075 * sin(p.x * 1.7 + t * .14 + f * 2.3), d = (p.y - y) / w, body = exp(-d * d * 1.3);
    float fold = .5 + .5 * sin(d * 5.2 + p.x * 2.6 + 1.5 * sin(p.x * 1.9 + t * .18 + f) + t * .22); vec3 a = mix(vec3(.83, .74, 1.), vec3(.70, .91, 1.), .5 + .5 * sin(p.x * 1.1 + f * 2. + t * .10)); a = mix(a, vec3(1., .82, .95), smoothstep(.50, 1., sin(p.x * .9 - f * 1.3 + t * .12)));
    c = mix(c, a, body * (.22 + .40 * fold) * k); c += body * pow(fold, 10.) * .13 * k;
  }
  gl_FragColor = vec4(c, 1.);
}`;
// alpha: a canvas that is cleared (a new size, a lost context) shows the page's own colour behind it, never black. With an
// opaque buffer, iPhones flashed black on every scroll: the address bar changes the height, and every new size cleared it.
const OPT = { antialias: false, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: false, depth: false, stencil: false, powerPreference: 'low-power' };

/** The silk on one canvas: the program, the size, one picture and the loop that paces the pictures. `env` holds the page's scroll
 *  position (y), size (w, h) and pointer (mouse), read live on the page and sent over to the worker; touch (a phone's pace), calm
 *  (one still picture) and rest() (called once if frames keep coming late: the silk then stands still). Null if the program fails. */
export function silk(cv, gl, fast, strength, env) {
  const make = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); return x; }, pr = gl.createProgram();
  gl.attachShader(pr, make(gl.VERTEX_SHADER, 'attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }')); gl.attachShader(pr, make(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  // A weak device draws the very same silk smaller and less often (it moves slowly: 18 pictures a second look the same).
  const u = Object.fromEntries(['r', 'm', 't', 's', 'k'].map((n) => [n, gl.getUniformLocation(pr, n)])), calm = !fast || env.calm, every = env.low ? 56 : env.touch ? 48 : 32, idle = every * 2, mouse = env.mouse, soft = [0.5, 0.5]; let raf = 0, tick = 0, last = 0, asked = 0, slow = 0, rested = false, t = 40, y = env.y, bw = 0, bh = 0;
  // A new size clears the picture, so the silk is drawn again in the same moment. A phone's address bar changes the height a
  // little on every scroll: for that the soft silk is only stretched (no new size, nothing cleared).
  const size = (force = false) => {
    const q = Math.min(env.low ? 0.26 : 0.36, (env.low ? 300 : 420) / Math.max(1, env.w)), w = Math.max(96, Math.round(env.w * q)), hh = Math.max(96, Math.round(env.h * q));
    if (!force && w === bw && bh && Math.abs(hh - bh) / bh < 0.22) return;
    bw = cv.width = w; bh = cv.height = hh; gl.viewport(0, 0, w, hh); if (u.r) draw();
  };
  function draw() { gl.uniform2f(u.r, cv.width, cv.height); gl.uniform2f(u.m, soft[0], soft[1]); gl.uniform1f(u.t, t); gl.uniform1f(u.s, y / Math.max(1, env.h)); gl.uniform1f(u.k, strength * (0.62 + 0.38 * Math.max(0, 1 - y / env.h))); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  const ask = () => { asked = performance.now(); raf = requestAnimationFrame(loop); };
  function loop(now) {
    const late = performance.now() - asked; // a phone that keeps handing over its frames late: the silk stands still from now on
    if (late > 42 && late < 400) { if (++slow > 40) { rested = true; env.rest(); return; } } else if (slow > 0) slow -= 0.5;
    const moves = Math.abs(env.y - y) > 1 || Math.abs(mouse[0] - soft[0]) + Math.abs(mouse[1] - soft[1]) > 0.01; t += Math.min(0.12, (now - last) / 1000); last = now; y += (env.y - y) * 0.16; soft[0] += (mouse[0] - soft[0]) * 0.05; soft[1] += (mouse[1] - soft[1]) * 0.05; draw(); tick = setTimeout(ask, (moves ? every : idle) - 8);
  }
  size();
  return { calm, size, draw, run(on) { cancelAnimationFrame(raf); clearTimeout(tick); if (on && !rested) { last = performance.now(); ask(); } } };
}

export function aurora(strength = 0.62) {
  if (document.querySelector('.aurora')) return;
  const cv = document.createElement('canvas'); cv.className = 'aurora'; cv.setAttribute('aria-hidden', 'true'); document.body.prepend(cv);
  if (!prefersReducedMotion() && offThread(cv, strength)) return; // a weak device too: it draws the silk smaller and less often
  onPage(cv, strength);
}

/** Where no silk can be drawn (no graphics context, or it was lost): the same colours, still, on a layer of its own (no repaint on scroll). */
function flat(cv) { const d = document.createElement('div'); d.className = 'aurora aurora-flat'; d.setAttribute('aria-hidden', 'true'); if (cv && cv.isConnected) cv.replaceWith(d); else document.body.prepend(d); }

/** A still picture of the silk takes the canvas's place (a plain 2D canvas, so the graphics context can go). */
function standStill(cv, picture, w, h) {
  const p = document.createElement('canvas'), c = p.getContext('2d', { alpha: false }); if (!c) return false;
  p.className = 'aurora'; p.setAttribute('aria-hidden', 'true'); p.width = w; p.height = h; c.drawImage(picture, 0, 0); cv.replaceWith(p); return true;
}

function onPage(cv, strength) {
  const fast = cv.getContext('webgl', { ...OPT, failIfMajorPerformanceCaveat: true }), gl = fast || cv.getContext('webgl', OPT); if (!fast) document.documentElement.classList.add('low');
  if (!gl) return flat(cv);
  const resize = () => s.size(), env = { get y() { return scrollY; }, get w() { return innerWidth; }, get h() { return innerHeight; }, mouse: [0.5, 0.5], touch: matchMedia('(hover: none)').matches, calm: prefersReducedMotion(), low: lowPower(), rest: () => { removeEventListener('resize', resize); still(); document.documentElement.classList.add('low'); } };
  const s = silk(cv, gl, !!fast, strength, env);
  if (!s) return flat(cv);
  // iPhones drop the graphics context of a page they put aside: the silk turns into the still gradient, never a black screen.
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); s.run(false); removeEventListener('resize', resize); flat(cv); }, { once: true });
  function still() { s.draw(); if (!standStill(cv, cv, cv.width, cv.height)) return; const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
  if (s.calm) return still(); addEventListener('resize', resize);
  addEventListener('pointermove', (e) => { env.mouse[0] = e.clientX / innerWidth; env.mouse[1] = 1 - e.clientY / innerHeight; }, { passive: true });
  const run = () => s.run(!document.hidden && !document.body.classList.contains('pv-open')); document.addEventListener('visibilitychange', run); new MutationObserver(run).observe(document.body, { attributes: true, attributeFilter: ['class'] }); run();
}

/** Hands the canvas to the worker and keeps it told of the scroll position, size, pointer and whether anyone can see the silk.
 *  False, and nothing changed, when the browser cannot. If the worker fails later, a fresh canvas is drawn on the page instead. */
function offThread(cv, strength) {
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || !('transferControlToOffscreen' in HTMLCanvasElement.prototype) || /[?&]aurora=page\b/.test(location.search)) return false;
  let w = null, off = null;
  try { w = new Worker(new URL('./aurora-worker.js', import.meta.url), { type: 'module' }); off = cv.transferControlToOffscreen(); } catch { if (w) w.terminate(); return false; }
  const post = (m) => { try { w.postMessage(m); } catch { /* the worker is gone */ } };
  const onScroll = () => post({ type: 'y', y: scrollY }), onSize = () => post({ type: 'size', w: innerWidth, h: innerHeight });
  const onMove = (e) => post({ type: 'm', x: e.clientX / innerWidth, y: 1 - e.clientY / innerHeight });
  const run = () => post({ type: 'run', on: !document.hidden && !document.body.classList.contains('pv-open') });
  const mo = new MutationObserver(run); let done = false, ready = false;
  const quit = () => { if (done) return; done = true; clearTimeout(wait); removeEventListener('scroll', onScroll); removeEventListener('resize', onSize); removeEventListener('pointermove', onMove); document.removeEventListener('visibilitychange', run); mo.disconnect(); w.terminate(); };
  const fail = () => { if (done) return; quit(); const c = cv.cloneNode(false); cv.replaceWith(c); onPage(c, strength); }; // drawn on the page, as before
  const wait = setTimeout(fail, 4000);
  w.onerror = fail;
  w.onmessage = (e) => {
    const m = e.data || {};
    if (m.type === 'hello') { clearTimeout(wait); if (!m.ok) return fail(); ready = true; if (!m.fast) document.documentElement.classList.add('low'); }
    else if (m.type === 'still' && ready) { standStill(cv, m.picture, m.picture.width, m.picture.height); m.picture.close(); if (m.slow) document.documentElement.classList.add('low'); quit(); }
    else if (m.type === 'lost') { quit(); flat(cv); }
  };
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onSize); addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('visibilitychange', run); mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  w.postMessage({ type: 'init', canvas: off, strength, y: scrollY, w: innerWidth, h: innerHeight, touch: matchMedia('(hover: none)').matches, low: lowPower(), on: !document.hidden && !document.body.classList.contains('pv-open') }, [off]);
  return true;
}
