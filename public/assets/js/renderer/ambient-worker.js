// The ambient layers, drawn off the page's own thread (see remote() in ambient.js). The page hands over a layer's canvas and
// tells this worker where the stage is, when to start, pause, resume and stop; the drawing is done by the very same Ambient
// and Air classes as on the page, so a layer looks exactly the same wherever it is drawn.
import { Ambient } from './ambient.js';
import { Air } from './flock.js';

const live = new Map();
const ok = (() => {
  try { return typeof requestAnimationFrame === 'function' && typeof OffscreenCanvas !== 'undefined' && !!new OffscreenCanvas(1, 1).getContext('2d'); } catch { return false; }
})();
postMessage({ type: 'hello', ok });

onmessage = (e) => {
  const m = e.data || {};
  if (m.type === 'attach') {
    const i = m.init || {}, layer = m.kind === 'air' ? new Air(null, i.look, i.low) : new Ambient(i.scene);
    layer.canvas = m.canvas; layer.ctx = m.canvas.getContext('2d'); layer.measure = () => {}; // the page measures
    if (i.dpr) layer.dpr = i.dpr;
    if (typeof i.q === 'number') layer.q = i.q;
    live.set(m.id, layer);
    return;
  }
  const layer = live.get(m.id);
  if (!layer) return;
  if (m.type === 'geo') { layer.geo = m.geo; layer.bounds = m.bounds; if (m.aspect) layer.s.aspect = m.aspect; layer.devPx = m.devPx || 1; }
  else if (m.type === 'scene') { layer.s.state = m.state; layer.s.lamps = m.lamps; }
  else if (m.type === 'start') { layer.running = true; layer.paused = false; layer.startCanvas(m.systems, m.opening, m.showing); }
  else if (m.type === 'pause') layer.pause();
  else if (m.type === 'resume') { layer.running = true; layer.resume(); }
  else if (m.type === 'stop') layer.stopEffects();
  else if (m.type === 'destroy') { layer.stop(); live.delete(m.id); }
};
