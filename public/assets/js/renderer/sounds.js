// The small sounds of the pages: a leaf turning, a letter, wings. Heard only while the guest has the music on, never over a
// video that speaks, and loaded only for the page that is about to open. Made by bin/compose-sounds.php.
import { ASSET_BASE } from '../lib/dom.js';
import { music } from './audio.js';

let ctx = null; const kept = new Map();
const load = (name) => { if (!kept.has(name)) kept.set(name, fetch(`${ASSET_BASE}audio/fx-${name}.m4a`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => ctx.decodeAudioData(b)).catch(() => null)); return kept.get(name); };

/** Call inside the tap that opens the page: phones allow sound only from then on. */
export function wake() { try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch { ctx = null; } }
export function fetchSounds(names) { if (ctx && music.want) names.forEach(load); }
export async function sound(name, volume = 0.42, delay = 0) {
  if (!name || !ctx || !music.want || music.ducked || document.hidden) return; const b = await load(name); if (!b || !music.want) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = volume; s.buffer = b; s.connect(g); g.connect(ctx.destination); s.start(ctx.currentTime + delay);
}
