// JSON API client: CSRF header, owner key header, consistent errors.
import { at } from './dom.js';

function csrf() {
  const m = document.querySelector('meta[name="csrf-token"]');
  if (m && m.content) return m.content;
  const c = document.cookie.split('; ').find((x) => x.startsWith('lc_csrf=') || x.startsWith('__Host-lc_csrf='));
  return c ? decodeURIComponent(c.split('=')[1]) : '';
}

export class ApiError extends Error {
  constructor(status, code, message, details) { super(message); this.status = status; this.code = code; this.details = details || {}; }
}

export async function api(path, { method = 'GET', body, ownerKey, signal, headers = {}, form } = {}) {
  const h = { Accept: 'application/json', ...headers };
  if (method !== 'GET') h['X-CSRF-Token'] = csrf();
  if (ownerKey) h['X-Owner-Key'] = ownerKey;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { h['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  let res;
  try {
    res = await fetch(path.startsWith('/') ? at(path) : path, { method, headers: h, body: payload, credentials: 'same-origin', signal });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new ApiError(0, 'offline', 'You appear to be offline. Your changes are kept on this device.');
  }
  let data = null;
  try { data = await res.json(); } catch { /* non-JSON */ }
  if (!res.ok || !data || data.ok === false) {
    const err = data && data.error ? data.error : { code: 'http_' + res.status, message: res.status >= 500 ? 'Something went wrong on our side. Please try again.' : 'That did not work.' };
    throw new ApiError(res.status, err.code, err.message, err.details);
  }
  return data;
}

export function track(event, dimension = '') {
  try {
    const body = JSON.stringify({ event, dimension });
    if (navigator.sendBeacon) navigator.sendBeacon(at('/api/events'), new Blob([body], { type: 'application/json' }));
    else fetch(at('/api/events'), { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true });
  } catch { /* analytics never breaks the page */ }
}
