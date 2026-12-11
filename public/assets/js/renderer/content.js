// What is under the stage, for the preview and the editor: the same markup and classes as app/views/guest/blocks.php.
import { h, icon, startAt } from '../lib/dom.js';
import { fill, value, fmtEvent } from './text.js';

const visible = (draft, section) => !section || !draft.sections || draft.sections[section] !== false;
const mediaItem = (ref, media) => (!ref || ref.source === 'none' ? null : ref.source === 'stock' ? media.stock[ref.id] : media.uploads[ref.id]);

function figure(item, ref, alt = '', sizes = '(min-width: 700px) 560px, 88vw') {
  if (!item) return null;
  const style = { objectPosition: ref && ref.focal ? `${ref.focal[0] * 100}% ${ref.focal[1] * 100}%` : '50% 50%' };
  if (item.kind === 'video') { const v = h('video', { src: item.url, poster: item.poster || null, playsinline: true, loop: true, preload: 'none', width: item.width || null, height: item.height || null, 'aria-label': alt || 'Video', style }); v.muted = true; startAt(v, ref && ref.start); return h('figure.g-figure', {}, v); }
  return h('figure.g-figure', {}, h('img', { src: item.url, srcset: item.srcset || null, sizes, alt, loading: 'lazy', decoding: 'async', style }));
}
function countdownText(cd) {
  if (!cd || !cd.utc) return null; const diff = Math.floor((Date.parse(cd.utc) - Date.now()) / 1000);
  return { passed: diff <= 0, days: Math.max(0, Math.floor(diff / 86400)), when: `${fmtEvent(cd, 'date')}, ${fmtEvent(cd, 'time')}`, zone: String(cd.tz || '').split('/').pop().replace(/_/g, ' ') };
}
const mapUrl = (v) => (!v || v.hidden || !v.name ? null : v.map || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent((v.name + ' ' + (v.address || '')).trim()));

/** Renders the design's content blocks. opts.interactive = false keeps forms and links inert (editor). */
export function renderBlocks(t, draft, media, opts = {}) {
  const out = [], order = draft.blockOrder && draft.blockOrder.length ? draft.blockOrder : null; let blocks = opts.blocks || t.blocks || [];
  if (order && !opts.blocks) blocks = [...blocks].sort((a, b) => (order.indexOf(a.id) + 1 || 99) - (order.indexOf(b.id) + 1 || 99));
  for (const b of blocks) { if (!visible(draft, b.section)) continue; const el = block(t, draft, media, b, opts); if (el) { el.dataset.block = b.id || b.type; const p = pageOf(t, draft, b); if (p) Object.assign(el.dataset, { page: b.id, kind: b.type, ...p }); out.push(el); } }
  return out;
}

/** How a page opens, what drifts behind it and what flies out of it: the design's way with the creator's changes. Mirrors Story::resolve(). */
export const pageOf = (t, draft, b) => { const std = t.story && t.story.pages[b.id]; return std ? { ...std, ...(((draft.story || {}).pages || {})[b.id] || {}) } : null; };
/** The whole story of a draft, for renderer/story.js. */
export const storyOf = (t, draft) => ({ look: (draft.story && draft.story.look) || t.story.look, paper: (draft.story && draft.story.paper) || t.story.paper, pages: Object.fromEntries(Object.keys(t.story.pages).map((id) => [id, pageOf(t, draft, { id })])) });

const draw = {
  names(t, d, media, b) {
    const lead = b.kicker ? fill(t, d, b.kicker) : '', date = b.date ? fill(t, d, b.date, {}, true) : '';
    return h('section.g-card.g-names', {}, lead ? h('p.g-lead', { text: lead }) : null, h('h2.g-title.big', { text: fill(t, d, b.names) }), b.sub ? h('p.g-body', { text: fill(t, d, b.sub) }) : null, date ? h('p.g-date', { text: date }) : null);
  },
  countdown(t, d, media, b) {
    const cd = d.fields[b.field], ct = countdownText(cd); if (!ct) return null; const sec = h('section.g-card.g-count', { 'data-countdown': '', 'data-utc': cd.utc });
    if (!ct.passed) sec.append(h('p.g-lead', { text: fill(t, d, b.kicker || 'Counting down') }), h('div.tiles', { role: 'timer' }, ...[['d', 'Days', String(ct.days)], ['h', 'Hours', '--'], ['m', 'Minutes', '--'], ['s', 'Seconds', '--']].map(([u, l, v]) => h('div.tile', {}, h('b', { 'data-u': u, text: v }), h('span', { text: l })))), h('p.when', { text: `${ct.when}, ${ct.zone} time` }));
    sec.append(h('p.arrived', { 'data-arrived': '', hidden: !ct.passed }, fill(t, d, b.arrived || 'It is time!'), b.arrivedNote ? h('small', { text: fill(t, d, b.arrivedNote) }) : null)); return sec;
  },
  message(t, d, media, b) {
    const body = value(t, d, b.body || ''), ref = b.media && visible(d, b.mediaSection) ? d.fields[b.media] : null, item = mediaItem(ref, media); let title = fill(t, d, b.title || ''); if (!title && !body && !item) return null; if (!title) title = fill(t, d, b.kicker || '');
    return h('section.g-card.g-message', {}, title ? h('h2.g-title', { text: title }) : null, body ? h('p.g-body', { text: body }) : null, figure(item, ref, b.mediaAlt || ''));
  },
  film(t, d, media, b) {
    const pick = (f) => { const r = f && d.fields[f]; return r && r.source && r.source !== 'none' ? r : null; }, ref = pick(b.field) || pick(b.or), item = mediaItem(ref, media), lead = [].concat(b.lead || []).map((x) => fill(t, d, x, {}, true)).find(Boolean) || '', words = b.words ? value(t, d, b.words) : ''; if (!item && !lead && !words) return null;
    return h('section.g-book', { 'aria-label': b.alt || 'Video' }, figure(item, ref, b.alt || ''), lead ? h('h2.g-title', { text: lead }) : null, !item && words ? h('p.g-body', { text: words }) : null);
  },
  details(t, d, media, b, opts) {
    const rows = [], off = opts.interactive ? null : '-1';
    for (const it of b.items) {
      const lines = [], venue = it.venue ? d.fields[it.venue] : null; if (it.event) { const ev = d.fields[it.event]; if (ev && ev.local) lines.push(fmtEvent(ev, 'date'), fmtEvent(ev, 'time')); }
      if (venue && !venue.hidden && venue.name) { lines.push(venue.name); if (venue.address) lines.push(venue.address); } if (it.text) { const tx = fill(t, d, it.text, {}, true); if (tx) lines.push(tx); } if (lines.length) rows.push({ it, lines, map: venue ? mapUrl(venue) : null });
    }
    if (!rows.length) return null;
    return h('section.g-card.g-details', { id: opts.interactive ? 'details' : null }, h('h2.g-title', { text: b.title || 'The details' }),
      h('div.g-event', {}, ...rows.map((r) => h('div.item', {}, h('span.ico', {}, icon(r.it.icon || 'calendar', 24)), h('div', {}, h('h3', { text: r.it.label }), ...r.lines.map((l) => h('p', { text: l })), r.map ? h('a.g-btn', { href: opts.interactive ? r.map : null, target: '_blank', rel: 'noopener', tabindex: off }, icon('venue', 20), 'Open map') : null)))),
      b.calendar ? h('div.g-actions', {}, h('a.g-btn.solid', { href: opts.icsUrl || null, tabindex: off }, icon('calendar', 20), 'Add to calendar')) : null);
  },
  gallery(t, d, media, b) {
    const items = (d.fields[b.field] || []).map((ref) => [ref, mediaItem(ref, media)]).filter((p) => p[1]); if (!items.length) return null;
    return h('section.g-card.g-gallery', {}, h('h2.g-title', { text: b.title || 'Gallery' }), h('div.g-shots', {}, ...items.map(([ref, item]) => figure(item, ref, '', '(min-width: 700px) 280px, 44vw'))));
  },
  rsvp(t, d, media, b, opts) {
    const cfg = d.rsvp || {}, disabled = !opts.interactive; if (!cfg.enabled) return null;
    return h('section.g-card.g-rsvp', {}, h('h2.g-title', { text: fill(t, d, b.title || 'Will you join us?') }), cfg.deadline ? h('p.g-body', { text: 'Kindly reply by ' + new Date(cfg.deadline + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) + '.' }) : null,
      h('form.g-form', { onsubmit: (e) => e.preventDefault() }, h('label', {}, 'Your name', h('input', { name: 'name', disabled })),
        h('fieldset', {}, h('legend', { text: 'Will you attend?' }), h('div.choices', {}, h('label', {}, h('input', { type: 'radio', name: 'attending', value: 'yes', disabled }), 'Joyfully yes'), h('label', {}, h('input', { type: 'radio', name: 'attending', value: 'no', disabled }), 'Sadly no'))),
        h('label', {}, 'Number of guests, including you', h('select', { name: 'partySize', disabled }, ...Array.from({ length: cfg.maxParty || 4 }, (_, i) => h('option', { value: i + 1, text: String(i + 1) })))),
        cfg.contact ? h('label', {}, 'Email or phone (optional)', h('input', { name: 'contact', disabled })) : null, h('label', {}, 'Message for the hosts (optional)', h('textarea', { name: 'message', rows: 3, disabled })),
        h('button.g-btn.solid', { type: 'button', disabled }, icon('rsvp', 20), 'Send reply'), h('p.fine', { text: opts.interactive ? 'Only the hosts see replies.' : 'Guests reply here. Replies appear in My studio.' })));
  },
  signature(t, d, media, b) { const name = b.text ? fill(t, d, b.text, {}, true) : value(t, d, b.name || 'sender'); return name ? h('section.g-card.g-sign', {}, h('p', { text: b.lead || 'With love,' }), h('strong', { text: name })) : null; },
  tabs(t, d, media, b, opts) {
    const id = Math.random().toString(36).slice(2, 7), list = h('div', { role: 'tablist', 'aria-label': b.label || 'Greetings' }), wrap = h('section.g-tabs', { 'data-tabs': '' }, list);
    b.tabs.forEach((tab, i) => {
      const btn = h('button', { role: 'tab', type: 'button', id: `tab-${id}-${tab.id}`, 'aria-controls': `panel-${id}-${tab.id}`, 'aria-selected': String(i === 0), tabindex: i === 0 ? '0' : '-1', text: tab.label }); list.append(btn);
      wrap.append(h('div', { role: 'tabpanel', id: `panel-${id}-${tab.id}`, 'aria-labelledby': btn.id, hidden: i !== 0 }, ...renderBlocks(t, d, media, { ...opts, blocks: tab.blocks })));
      btn.addEventListener('click', () => { wrap.querySelectorAll('[role=tab]').forEach((x) => { const on = x === btn; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; wrap.querySelector('#' + x.getAttribute('aria-controls')).hidden = !on; }); opts.onTab && opts.onTab(tab.id); });
    });
    return wrap;
  },
};
const block = (t, d, media, b, opts) => (draw[b.type] ? draw[b.type](t, d, media, b, opts) : null);

/** The design's colours and lettering as CSS variables, and what its pages are made of (css/papers.css). Mirrors Text::themeStyle(). */
export function applyTheme(el, t, draft) {
  const own = draft.theme || {}, pal = (t.palettes || []).find((p) => p.id === own.palette) || (t.palettes || [])[0], ty = (t.typography || []).find((x) => x.id === own.typography) || (t.typography || [])[0], set = (k, v) => el.style.setProperty(k, v);
  if (pal) for (const [k, v] of Object.entries(pal.vars)) set(k, v);
  if (ty) { set('--f-display', `'${ty.display}', 'Google Sans Flex', sans-serif`); set('--f-text', `'${ty.text}', 'Google Sans Flex', sans-serif`); set('--f-weight', ty.weight || 400); set('--f-track', (ty.track || 0) + 'em'); set('--f-size', ty.size || 1); set('--f-caps', ty.caps ? 'uppercase' : 'none'); }
  if (t.story) el.dataset.paper = storyOf(t, draft).paper; set('--stage-bg', t.art.stageBg); set('--stage-ink', t.art.stageInk || '#ffffff');
}
