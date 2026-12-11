// Live rooms: a Fun page played together, each on their own phone, at the same time (app/src/Domain/Live.php).
// The invite is the page's own link with ?live=code. The creator's own side also carries #k=secret, which this file
// takes off the address at once and keeps for the tab. Both phones ask the server every 0.5–2 s (no sockets: the site
// runs on shared hosting) and send their moves with the same call. Between the two, only a design's own moves and
// the reactions below travel: no free text.
import { h, on } from '../lib/dom.js';
import { sfx, buzz, calm } from './kit.js';

/** What one can send the other: an emoji, or a word every Filipino group chat knows. */
export const REACTIONS = [
  { id: 'heart', e: '❤️', label: 'Heart' }, { id: 'haha', e: '😂', label: 'Haha' }, { id: 'aww', e: '🥺', label: 'Aww' },
  { id: 'love', e: '😍', label: 'In love' }, { id: 'fire', e: '🔥', label: 'Fire' }, { id: 'clap', e: '👏', label: 'Clap' },
  { id: 'ayie', t: 'Ayieee!' }, { id: 'sanaall', t: 'Sana all!' }, { id: 'kilig', t: 'Kilig!' }, { id: 'charot', t: 'Charot!' },
  { id: 'awit', t: 'Awit!' }, { id: 'grabe', t: 'Grabe!' }, { id: 'pak', t: 'Pak!' }, { id: 'g', t: 'G!' },
];
const BY_ID = Object.fromEntries(REACTIONS.map((r) => [r.id, r]));

/** The room this page was opened into, or null. "me" (the creator, with its secret) or "you" (the one invited). */
export function roomFromUrl() {
  const u = new URL(location.href), code = (u.searchParams.get('live') || '').toLowerCase();
  if (!/^[a-z0-9]{6,12}$/.test(code)) return null;
  const store = `lc-live-${code}`, secret = new URLSearchParams(u.hash.slice(1)).get('k');
  let saved = {}; try { saved = JSON.parse(sessionStorage.getItem(store) || '{}') || {}; } catch { /* private mode */ }
  const save = (v) => { try { sessionStorage.setItem(store, JSON.stringify(v)); } catch { /* private mode: this tab only */ } };
  if (secret) { saved = { as: 'me', key: secret }; save(saved); history.replaceState(history.state, '', u.pathname + u.search); }
  return { code, as: saved.as === 'me' ? 'me' : 'you', key: saved.key || '', save, invite: u.origin + u.pathname + '?live=' + code };
}

/** One seat in a room: send(type, data) queues a move; on(type, fn) hears the other's; 'presence', 'over', 'online'. */
export class Live {
  constructor({ url, token, room }) {
    Object.assign(this, { url, token, room, after: 0, out: [], seen: new Set(), handlers: {}, here: { me: false, you: false }, fast: false, over: false, timer: 0, busy: false, fails: 0 });
    this.other = room.as === 'me' ? 'you' : 'me';
  }
  on(type, fn) { (this.handlers[type] ||= []).push(fn); return this; }
  emit(type, ...a) { for (const f of this.handlers[type] || []) { try { f(...a); } catch (e) { console.error(e); } } }
  /** Queues a move and asks soon; the newest 24 wait if the line is down. */
  send(t, d = {}) { if (this.over) return; this.out.push({ t, d }); if (this.out.length > 24) this.out.splice(0, this.out.length - 24); this.soon(); }
  soon(ms = 30) { if (this.over) return; clearTimeout(this.timer); this.timer = setTimeout(() => this.poll(), ms); }
  /** While a round is on, ask twice a second; otherwise about once a second, or every two while waiting. */
  pace(fast) { this.fast = !!fast; if (fast) this.soon(); }
  start() {
    this.send('hello', {});
    on(document, 'visibilitychange', () => { if (!document.hidden) this.soon(); });
    on(window, 'online', () => this.soon());
    return this;
  }
  async poll() {
    if (this.over) return;
    if (this.busy) { this.soon(150); return; }
    this.busy = true; clearTimeout(this.timer);
    const send = this.out.splice(0, 8);
    let wait = 1600;
    try {
      const r = await fetch(this.url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ token: this.token, code: this.room.code, as: this.room.as, key: this.room.key, after: this.after, send }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) {
        if ([403, 404, 409, 410, 429].includes(r.status)) { this.over = true; this.emit('over', (j.error && j.error.message) || 'This live room has ended.', (j.error && j.error.code) || ''); return; }
        throw new Error('again');
      }
      if (j.key) { this.room.key = j.key; this.room.save({ as: this.room.as, key: j.key }); }
      this.after = Math.max(this.after, j.last || 0);
      const was = this.here[this.other];
      this.here = j.here || this.here;
      if (this.fails) { this.fails = 0; this.emit('online'); }
      if (was !== this.here[this.other] || !this.started) { this.started = true; this.emit('presence', this.here[this.other]); }
      for (const e of j.events || []) {
        if (this.seen.has(e.id)) continue;
        this.seen.add(e.id); this.emit(e.t, e.d || {}, e); this.emit('*', e);
      }
      if (this.seen.size > 500) this.seen = new Set([...this.seen].slice(-250));
      wait = document.hidden ? 4000 : (this.fast || this.out.length) ? 450 : this.here[this.other] ? 900 : 1800;
    } catch {
      this.out.unshift(...send); // not sent: they go first next time
      this.fails++; if (this.fails === 2) this.emit('offline');
      wait = Math.min(8000, 900 * this.fails);
    } finally { this.busy = false; }
    if (!this.over) this.soon(wait);
  }
  /** Says goodbye (best effort) and stops asking. */
  stop() {
    if (this.over) return;
    try { navigator.sendBeacon?.(this.url, new Blob([JSON.stringify({ token: this.token, code: this.room.code, as: this.room.as, key: this.room.key, after: this.after, send: [{ t: 'bye', d: {} }] })], { type: 'application/json' })); } catch { /* gone anyway */ }
    this.over = true; clearTimeout(this.timer);
  }
}

/** A reaction rising up the screen: big emoji, or a sticker word. Mine rise smaller, on the other side. */
export function floatReaction(layer, id, { mine = false } = {}) {
  const r = BY_ID[id]; if (!r || !layer) return;
  const el = h(`span.lv-float${r.t ? '.word' : ''}${mine ? '.mine' : ''}`, { text: r.e || r.t, 'aria-hidden': 'true' });
  el.style.setProperty('--x', `${mine ? 62 + Math.random() * 26 : 8 + Math.random() * 30}%`);
  el.style.setProperty('--tilt', `${(Math.random() * 16 - 8).toFixed(1)}deg`);
  layer.append(el);
  setTimeout(() => el.remove(), calm() ? 1300 : 2300);
}

/** The reaction tray: tap one, the other sees it rise on their screen. */
export function tray(onPick) {
  const box = h('div.lv-tray', { role: 'group', 'aria-label': 'Send a reaction' },
    ...REACTIONS.map((r) => h(`button.lv-rx${r.t ? '.word' : ''}`, { type: 'button', 'data-rx': r.id, 'aria-label': r.label || r.t, text: r.e || r.t })));
  on(box, 'click', '[data-rx]', (e, b) => { onPick(b.dataset.rx); sfx.pop(); buzz(6); });
  return box;
}

/**
 * On any Fun page opened into a room: a small LIVE pill (top left, the music button has the right) with who is here,
 * a tray of reactions under it, and what the other sends rising up the screen. Returns { say(text) } for the pill.
 */
export function layer(root, live, { me, you }) {
  const other = live.room.as === 'me' ? you : me;
  const dot = h('i.lv-dot', { 'aria-hidden': 'true' }), txt = h('span', { text: 'Connecting…' });
  const pill = h('button.lv-pill', { type: 'button', 'aria-expanded': 'false', 'aria-label': 'Live room: send a reaction' }, dot, h('b', { text: 'LIVE' }), txt, h('i.lv-smile', { text: '☺', 'aria-hidden': 'true' }));
  const floats = h('div.lv-floats', { 'aria-hidden': 'true' });
  const box = tray((id) => { live.send('react', { id }); floatReaction(floats, id, { mine: true }); close(); });
  box.hidden = true;
  const sr = h('p.sr-only', { 'aria-live': 'polite' });
  const wrap = h('div.lv-layer', {}, floats, pill, box, sr);
  root.append(wrap);
  const close = () => { box.hidden = true; pill.setAttribute('aria-expanded', 'false'); };
  on(pill, 'click', () => { const open = box.hidden; box.hidden = !open; pill.setAttribute('aria-expanded', String(open)); });
  const say = (t, cls = '') => { txt.textContent = t; pill.dataset.state = cls; };
  live.on('presence', (here) => {
    say(here ? `${other} is here` : live.room.as === 'you' ? `${other} will see what you choose` : `Waiting for ${other}…`, here ? 'here' : 'away');
    if (here) { sr.textContent = `${other} is here, live.`; sfx.pop(); }
  });
  live.on('react', (d) => { floatReaction(floats, d.id); buzz(10); sfx.pop(); const r = BY_ID[d.id]; if (r) sr.textContent = `${other}: ${r.t || r.label}`; });
  live.on('offline', () => say('Reconnecting…', 'away'));
  live.on('over', (msg) => { say('Live room ended', 'over'); sr.textContent = msg; setTimeout(() => wrap.classList.add('gone'), 6000); });
  return { say, floats };
}

/**
 * The creator's side of a page that plays alone (every Fun design but the live ones): watch them play and react.
 * What they do arrives as it happens: when they open it, each new part, what they chose (in words, from the server),
 * the end.
 */
export function seat(host, live, { me, you, title }) {
  const feed = h('ol.lv-feed', { 'aria-live': 'polite' });
  const status = h('p.lv-status', {}, h('i.lv-dot', { 'aria-hidden': 'true' }), h('span', { text: `Waiting for ${you} to open your invite…` }));
  const steps = h('div.lv-steps', { 'aria-hidden': 'true' });
  const floats = h('div.lv-floats', { 'aria-hidden': 'true' });
  const again = h('button.pl-btn.ghost.lv-again', { type: 'button' }, h('span', { text: 'Send the invite again' }));
  const panel = h('section.lv-seat', { 'aria-label': `Live with ${you}` },
    h('header', {}, h('p.lv-tag', {}, h('i.lv-dot', { 'aria-hidden': 'true' }), 'LIVE'), h('h2', { text: `${me} & ${you}` }), h('p.lv-sub', { text: title })),
    status, steps, feed, h('div.lv-foot', {}, tray((id) => { live.send('react', { id }); floatReaction(floats, id, { mine: true }); }), again), floats);
  host.append(panel);
  const add = (text, cls = '') => {
    const li = h(`li${cls ? '.' + cls : ''}`, {}, h('time', { text: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) }), h('span', { text }));
    feed.append(li); li.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
  };
  let parts = 0;
  live.on('presence', (here) => {
    status.lastChild.textContent = here ? `${you} is here, live` : `Waiting for ${you} to open your invite…`;
    status.dataset.state = here ? 'here' : 'away';
    add(here ? `${you} opened your invite 🎉` : `${you} stepped away`, here ? 'big' : 'quiet');
  });
  live.on('scene', () => { parts++; steps.append(h('i')); if (parts > 1) add(`${you} moved on: part ${parts}`, 'quiet'); else add(`${you} opened the page`); });
  live.on('answer', (d) => { if (d.s) add(d.s, 'big'); });
  live.on('react', (d) => { floatReaction(floats, d.id); buzz(10); sfx.pop(); const r = REACTIONS.find((x) => x.id === d.id); if (r) add(`${you}: ${r.e || r.t}`, 'rx'); });
  live.on('end', () => add(`${you} reached the end ✨`, 'big'));
  live.on('bye', () => add(`${you} closed the page`, 'quiet'));
  live.on('over', (msg) => { status.lastChild.textContent = msg; status.dataset.state = 'over'; });
  return { panel, again, add };
}
