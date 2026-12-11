// The page's silk, drawn off the page's own thread (see offThread() in aurora.js). The page hands over its canvas and sends its
// scroll position, size, pointer and whether anyone can see it; the drawing is done by the very same silk() as on the page, so it
// looks exactly the same. A slow device or one without a fast graphics card gets the same single still picture as on the page.
import { silk } from './aurora.js';

const OPT = { antialias: false, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: false, depth: false, stencil: false, powerPreference: 'low-power' }; // see aurora.js
const env = { y: 0, w: 1, h: 1, mouse: [0.5, 0.5], touch: true, low: false, calm: false, rest: () => still(true) };
let cv = null, gl = null, s = null;

/** One last picture goes to the page as a bitmap, which takes the canvas's place there; then the graphics context can go. */
function still(slow) {
  s.run(false); s.draw();
  const picture = cv.transferToImageBitmap();
  postMessage({ type: 'still', picture, slow }, [picture]);
  const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
}

onmessage = (e) => {
  const m = e.data || {};
  if (m.type === 'init') {
    cv = m.canvas; Object.assign(env, { y: m.y, w: m.w, h: m.h, touch: m.touch, low: !!m.low });
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (s) s.run(false); postMessage({ type: 'lost' }); }); // the page shows the still gradient instead
    let fast = null;
    try { fast = cv.getContext('webgl', { ...OPT, failIfMajorPerformanceCaveat: true }); gl = fast || cv.getContext('webgl', OPT); s = gl && typeof requestAnimationFrame === 'function' ? silk(cv, gl, !!fast, m.strength, env) : null; } catch { s = null; }
    postMessage({ type: 'hello', ok: !!s, fast: !!fast });
    if (!s) return;
    if (s.calm) still(false); else s.run(m.on);
    return;
  }
  if (!s) return;
  if (m.type === 'y') env.y = m.y;
  else if (m.type === 'm') { env.mouse[0] = m.x; env.mouse[1] = m.y; }
  else if (m.type === 'size') { env.w = m.w; env.h = m.h; s.size(); }
  else if (m.type === 'run') s.run(m.on);
};
