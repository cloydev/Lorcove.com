// Resolves template placeholders against draft data. All output is plain text (textContent).

/** Computed values such as greetingText = custom headline, else the chosen preset label. */
export function computed(template, draft, key) {
  const spec = (template.computed || {})[key];
  if (!spec) return '';
  const own = String(draft.fields[spec.from] || '').trim();
  if (own) return own;
  const f = (template.fields || []).find((x) => x.id === spec.fallbackChoice);
  if (!f) return '';
  const c = (f.choices || []).find((x) => x.id === draft.fields[f.id]);
  return c ? c.label : '';
}

function fieldDef(template, id) { return (template.fields || []).find((f) => f.id === id); }

export function fmtEvent(ev, style = 'long') {
  if (!ev || !ev.local) return '';
  const date = ev.utc ? new Date(ev.utc) : new Date(ev.local);
  const tz = ev.tz || 'Asia/Manila';
  const o = { timeZone: tz };
  try {
    switch (style) {
      case 'date': return new Intl.DateTimeFormat('en-US', { ...o, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
      case 'short': return new Intl.DateTimeFormat('en-US', { ...o, day: 'numeric', month: 'short', year: 'numeric' }).format(date);
      case 'time': return new Intl.DateTimeFormat('en-US', { ...o, hour: 'numeric', minute: '2-digit' }).format(date);
      case 'label': return ev.label || '';
      case 'year': return new Intl.DateTimeFormat('en-US', { ...o, year: 'numeric' }).format(date);
      case 'weekday': return new Intl.DateTimeFormat('en-US', { ...o, weekday: 'long' }).format(date);
      case 'dayMonth': return new Intl.DateTimeFormat('en-US', { ...o, day: 'numeric', month: 'long' }).format(date);
      default: return new Intl.DateTimeFormat('en-US', { ...o, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date);
    }
  } catch { return ev.local.replace('T', ' '); }
}

/** Value of one placeholder name; '' when empty. Supports {date:field}, {time:field}, {year:field}. */
export function value(template, draft, name, extra = {}) {
  if (name in extra) return String(extra[name] ?? '');
  const [fmt, id] = name.includes(':') ? name.split(':') : [null, name];
  if (fmt) {
    const v = draft.fields[id];
    return v && typeof v === 'object' ? fmtEvent(v, fmt) : '';
  }
  if (template.computed && template.computed[name]) return computed(template, draft, name);
  if (name === 'coverEyebrow') return template.coverEyebrow || '';
  const v = draft.fields[name];
  if (v == null) return '';
  const f = fieldDef(template, name);
  if (f && f.type === 'choice') { const c = f.choices.find((x) => x.id === v); return c ? c.label : ''; }
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'object' && 'name' in v) return v.hidden ? '' : String(v.name || '');
  if (typeof v === 'object' && v.local) return fmtEvent(v, 'long');
  return String(v);
}

/** Fills "{a} and {b|fallback}". Returns '' when any placeholder without fallback is empty (strict lines). */
export function fill(template, draft, str, extra = {}, strict = false) {
  let missing = false;
  const out = String(str || '').replace(/\{([\w:]+)(?:\|([^}]*))?\}/g, (_, name, fb) => {
    const v = value(template, draft, name, extra);
    if (v === '' && fb === undefined) missing = true;
    return v !== '' ? v : (fb ?? '');
  });
  return strict && missing ? '' : out.trim();
}

/** Friendly short form of a long name: "Ma. Concepción Ñiño-Dela Cruz" → "Concepción" (skips "Ma.", "Sto.", "Jr."). */
export function shortName(name, max = 18) {
  const n = String(name || '').trim().replace(/\s+/g, ' ');
  if (n.length <= max) return n;
  for (const w of n.split(' ')) { if (/^\p{L}{1,4}\.$/u.test(w)) continue; if (w.length >= 2) return w; }
  return n.split(' ')[0];
}

/** Lines for an art slot, honouring requires/unless rules. */
export function slotLines(template, draft, slot, extra = {}) {
  const has = (k) => value(template, draft, k, extra) !== '';
  const out = [];
  for (const [src, line] of (slot.lines || []).entries()) {
    if (line.requires && ![].concat(line.requires).every(has)) continue;
    if (line.unless && [].concat(line.unless).some(has)) continue;
    const text = fill(template, draft, line.text, extra, true);
    if (!text) continue;
    // A shorter form for the art when a very long name cannot fit even at the smallest readable size.
    const ex = { ...extra };
    for (const [, n] of String(line.text).matchAll(/\{(\w+)\}/g)) { const f = fieldDef(template, n); if (f && f.type === 'text') ex[n] = shortName(value(template, draft, n, extra)); }
    const short = fill(template, draft, line.text, ex, true);
    out.push({ text, style: line.style || 'body', short: short !== text ? short : null, src }); // src: which template line it came from (the editor opens that line's field)
  }
  return out;
}

/**
 * Sizes a slot's type (via --fit). Long names shrink to a comfortable size and wrap; if wrapping would leave
 * the art, they shrink a little more (never below `floor`), and only then use the short form of the name.
 * Short names grow a little into the space they have, but never enough to break onto another line.
 * Sizes are relative to the scene, so the editor preview and the guest's phone always match.
 * Waits for web fonts so measurements are real.
 */
export function fitSlot(el, min = 0.5, max = 1.22, floor = 0.4) {
  if (!el || !el.isConnected) return;
  const kids = Array.from(el.children);
  if (!kids.length || !el.clientHeight) return;
  // Measure the laid-out lines themselves (offset* ignore transforms and decorative pseudo-elements).
  const height = () => { const first = kids[0], last = kids[kids.length - 1]; return last.offsetTop + last.offsetHeight - first.offsetTop; };
  const over = (room = 1) => height() > el.clientHeight * room + 1 || kids.some((c) => c.scrollWidth > c.clientWidth + 1);
  const lines = () => kids.map((c) => Math.round(c.offsetHeight / (parseFloat(getComputedStyle(c).lineHeight) || 1))).join();
  for (const c of kids) if (c.dataset.full) { c.textContent = c.dataset.full; delete c.dataset.full; }
  el.classList.remove('tight');
  el.style.setProperty('--fit', '1');
  if (!over()) {
    const base = lines();
    let lo = 1, hi = max;
    for (let i = 0; i < 6; i++) {
      const mid = (lo + hi) / 2;
      el.style.setProperty('--fit', mid.toFixed(3));
      if (over(0.88) || lines() !== base) hi = mid; else lo = mid;
    }
    el.style.setProperty('--fit', lo.toFixed(3));
    return;
  }
  const largest = (lo, hi) => { // binary search for the largest size that fits
    for (let i = 0; i < 8; i++) { const mid = (lo + hi) / 2; el.style.setProperty('--fit', mid.toFixed(3)); if (over()) hi = mid; else lo = mid; }
    el.style.setProperty('--fit', lo.toFixed(3));
  };
  el.style.setProperty('--fit', String(min));
  if (!over()) return largest(min, 1);
  el.style.setProperty('--fit', String(floor));
  if (!over()) return largest(floor, min);
  const shorter = kids.filter((c) => c.dataset.short);
  if (shorter.length) {
    for (const c of shorter) { c.dataset.full = c.textContent; c.textContent = c.dataset.short; }
    el.style.setProperty('--fit', String(floor));
    if (!over()) return largest(floor, 1);
  }
  el.classList.add('tight');
}
