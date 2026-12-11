// Tiny DOM helpers shared by every Lorcove page.
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function on(target, type, sel, fn, opts) {
  if (typeof sel === 'function') { target.addEventListener(type, sel, fn); return () => target.removeEventListener(type, sel, fn); }
  const h = (e) => {
    const t = e.target;
    if (!t || typeof t.closest !== 'function') return; // document/window/text targets (e.g. captured pointerenter)
    const m = t.closest(sel);
    if (m && target.contains(m)) fn(e, m);
  };
  target.addEventListener(type, h, opts);
  return () => target.removeEventListener(type, h, opts);
}

/** h('button.btn.primary', {type: 'button', onclick}, 'Label', childNode) */
export function h(tag, attrs = {}, ...children) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += (el.className ? ' ' : '') + v;
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) { if (p.startsWith('--')) el.style.setProperty(p, x); else el.style[p] = x; } // --custom needs setProperty
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'text') el.textContent = v;
    else if (k === 'html') el.innerHTML = v; // only ever used with trusted static markup
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}

/** Install folder ("" on lorcove.com, "/lorcove" at localhost/lorcove) and a helper for app paths. */
// (Read only on a page: the ambient worker, renderer/ambient-worker.js, loads this module too and has no document.)
export const BASE = (typeof document !== 'undefined' && document.documentElement.dataset.base) || '';
export const at = (path) => BASE + path;

export const ASSET_BASE = (() => {
  if (typeof document === 'undefined') return BASE + '/assets/';
  const s = document.querySelector('script[type="module"][src*="/assets/v"]');
  const m = s && s.getAttribute('src').match(/^(.*\/assets\/v[0-9a-z]+\/)/);
  return m ? m[1] : BASE + '/assets/';
})();

export function icon(id, size = 20, cls = 'ic') {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', cls); svg.setAttribute('width', size); svg.setAttribute('height', size);
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', ASSET_BASE + 'icons-sprite.svg#' + id);
  svg.append(use);
  return svg;
}

export function readJson(id) {
  const el = document.getElementById(id);
  if (!el) return null;
  try { return JSON.parse(el.textContent); } catch { return null; }
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function debounce(fn, ms) {
  let t;
  const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  d.flush = (...a) => { clearTimeout(t); fn(...a); };
  d.cancel = () => clearTimeout(t);
  return d;
}

export function uid(n = 16) {
  const a = new Uint8Array(n); crypto.getRandomValues(a);
  return Array.from(a, (b) => 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[b % 62]).join('');
}

export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** In-product Simple view: settled still, no motion. Persists per browser. */
export function simpleView(set) {
  if (set !== undefined) {
    try { localStorage.setItem('lc-simple', set ? '1' : '0'); } catch {}
    document.documentElement.classList.toggle('simple', !!set);
    return !!set;
  }
  if (new URLSearchParams(location.search).get('simple') === '1') return true;
  try { return localStorage.getItem('lc-simple') === '1'; } catch { return false; }
}

/**
 * A weak device: the SAME design, drawn lighter (smaller canvases, fewer particles, fewer pictures a second for what is
 * drawn by hand). Never a reason to switch a design or its motion off: what moves is moved by the graphics card anyway.
 * Saving data is not weakness (see saveData()).
 */
export function lowPower() {
  const c = navigator.connection;
  if (c && /(^|-)2g$/.test(c.effectiveType || '')) return true;
  if (navigator.deviceMemory && navigator.deviceMemory <= 2) return true;
  if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) return true;
  return false;
}

/**
 * "Reduce motion" is on (often a phone's battery saver, sometimes a person's own need) and Simple view is not: the design
 * still plays, in its gentle way: it fades and rises instead of swinging and flying, and nothing moves forever.
 */
export const gentleMotion = () => prefersReducedMotion() && !simpleView();

/** A slow line (2G/3G or Data Saver): waits longer for what has to arrive before giving up on it. */
export const slowLine = () => { const c = navigator.connection; return !!(c && (c.saveData || /(^|-)(2g|3g)$/.test(c.effectiveType || ''))); };

export const saveData = () => !!(navigator.connection && navigator.connection.saveData);

/** A creator's clip that starts at its best moment (media.start, seconds, Draft::mediaRef): it begins there and loops back there. */
export function startAt(v, start) {
  const s = +start || 0; if (!v || !(s > 0)) return v;
  v.loop = false; const src = v.getAttribute('src') || ''; if (src && !/#t=/.test(src)) v.src = src + '#t=' + s;
  v.addEventListener('ended', () => { try { v.currentTime = s; const p = v.play(); if (p) p.catch(() => {}); } catch { /* not ready yet */ } });
  return v;
}
