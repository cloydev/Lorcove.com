// Lorcove editor.
import { $, $$, h, icon, on, readJson, debounce, uid, prefersReducedMotion, at } from './lib/dom.js';
import { api, ApiError, track } from './lib/api.js';
import { openDialog, toast, announce, busy, confirmDialog } from './lib/ui.js';
import { Scene } from './renderer/scene.js';
import { renderBlocks, applyTheme, storyOf } from './renderer/content.js';
import { startCountdowns } from './renderer/countdown.js';
import { music, trackFor } from './renderer/audio.js';
import { fmtEvent, computed } from './renderer/text.js';
import { openPlans } from './plans.js';
import { madeView } from './quick.js';
import { aurora } from './lib/aurora.js';
import './lib/page-turn.js';

const RANK = { free: 0, premium: 1, studio: 2 };
const boot = readJson('lc-editor');
const T = boot.template;
const S = {
  access: boot.access, user: boot.user, demo: boot.demo, project: null, ownerKey: null,
  draft: null, revision: 0, saveState: 'idle', dirtySinceSave: false, publishedOnce: false,
  history: [], future: [], media: { stock: {}, uploads: Object.fromEntries((boot.uploads || []).map((m) => [m.id, m])) }, scene: null, stopCount: null,
  pose: 'settled', device: 'phone', tab: 'content', opId: null, lastPublished: null,
};
for (const s of boot.stock) S.media.stock[s.id] = s;
const can = (tier) => RANK[S.access.tier] >= RANK[tier || 'free'];
const locked = (tier) => !S.demo && !can(tier);
try { S.freeNoteClosed = localStorage.getItem('lc-free-note') === '1'; } catch {}

/* Free plan: photos and videos of one's own, no account needed; each upload is unlocked first by a few short pages with ads
   (/unlock, Domain\Unlock). Premium uploads straight away. The server decides; this explains. */
const ownFiles = () => [...new Set(T.fields.flatMap((f) => { const v = S.draft.fields[f.id]; return f.type === 'gallery' ? (v || []) : ['media', 'audio'].includes(f.type) && v ? [v] : []; }).filter((r) => r.source === 'upload').map((r) => r.id))];
const ownPhotos = (except) => ownFiles().filter((id) => id !== except && (S.media.uploads[id] || { kind: 'image' }).kind === 'image');
const unlocked = () => can('premium') || !S.access.free || !S.access.free.gate || S.access.free.left > 0;
const clone = (o) => JSON.parse(JSON.stringify(o));
const recoveryKey = () => `lc-draft:${T.id}:${S.project ? S.project.id : 'new'}`;

/* ───────────────── boot (invoked at the end of this module) ───────────────── */
async function init() {
  if (boot.project && boot.project.needsKey) {
    const key = readOwnerKey(boot.project.id);
    if (!key) return showKeyMissing();
    S.ownerKey = key;
    try { const r = await api(`/api/projects/${boot.project.id}`, { ownerKey: key }); S.project = r.project; S.answers = r.answers || null; for (const m of r.uploads || []) S.media.uploads[m.id] = m; } // photos added without an account come with the greeting
    catch (e) { return showKeyMissing(e.message); }
  } else if (boot.project) {
    S.project = boot.project; S.answers = boot.answers || null;
  }
  S.draft = clone(S.project ? S.project.draft : boot.draft);
  S.revision = S.project ? S.project.revision : 0;
  if (!S.project) for (const [k, v] of Object.entries(boot.sample || {})) if (S.demo) S.draft.fields[k] = v;
  if (S.project && S.project.link) S.publishedOnce = S.project.link.status === 'live';
  const back = backFromUnlock(); // ?unlocked=photo|video: the pages with ads were done; the work of this tab comes back as it was
  offerRecovery(!!back);
  buildStage();
  buildInspector();
  wireChrome();
  renderNotice();
  if (back) afterUnlock(back);
  setStatus(S.project ? (S.project.status === 'published' ? (S.project.unpublishedChanges ? 'Unpublished changes' : 'Published') : 'Saved') : 'Not live yet', S.project ? 'ok' : 'idle');
  updateHistoryButtons();
  window.addEventListener('beforeunload', (e) => { if (S.dirtySinceSave && !hasRecovery()) { e.preventDefault(); e.returnValue = ''; } });
}

function readOwnerKey(pid) {
  const m = location.hash.match(/k=([A-Za-z0-9_-]{20,})/);
  if (m) {
    try { localStorage.setItem('lc-owner:' + pid, m[1]); } catch {}
    history.replaceState(null, '', location.pathname); // never keep the key in the visible URL
    return m[1];
  }
  try { return localStorage.getItem('lc-owner:' + pid); } catch { return null; }
}

function showKeyMissing(msg) {
  $('[data-panels]').replaceChildren(h('div.notice.warn', {}, h('p', { text: msg || 'Open this greeting from its private edit link to make changes.' }),
    h('p', { text: 'If you saved it to an account, sign in instead.' }), h('a.btn', { href: boot.urls.signin + '?next=' + encodeURIComponent(location.pathname) }, 'Sign in')));
}

/* ───────────────── stage + preview ───────────────── */
function buildStage() {
  if (T.play) return buildPlayStage();
  const root = $('[data-root]');
  const stage = $('[data-stage]');
  const screen = $('[data-screen]');
  const fitFrame = () => root.style.setProperty('--frame-h', screen.clientHeight + 'px');
  new ResizeObserver(fitFrame).observe(screen);
  fitFrame();
  applyTheme(root, T, S.draft);
  S.scene = new Scene(stage, { template: T, draft: S.draft, media: S.media, mode: 'editor', lowPower: false }); S.scene.sample = Object.fromEntries((T.quick || []).map((q) => [q.field, q.placeholder])); S.scene.renderText();
  S.scene.settleNow();
  for (const [key, el] of Object.entries(S.scene.slots)) {
    el.classList.add('editable');
    el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', 'Edit the words on the card');
    el.removeAttribute('aria-hidden');
    el.addEventListener('click', (e) => focusFieldForSlot(key, e.target));
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); focusFieldForSlot(key); } });
  }
  setTimeout(() => Object.values(S.scene.slots).forEach((el) => el.classList.add('hint')), 900);
  renderContent();
  const audio = trackFor(T, S.draft, S.media);
  syncMusicButton(audio);
}

/* A Fun page: the design itself plays on the stage. Its cover follows the names and photos as they are typed; "Play it"
   runs it from the start, "Show the cover" goes back. Nothing is sent from here: answers come from the people it is for. */
function buildPlayStage() {
  const root = $('#play');
  let run = null, wanted = false;
  S.scene = { // what the rest of the editor asks of a stage
    slots: {}, sample: {}, scene: root, currentAspect: () => 'portrait',
    update(d) { if (run) run.update({ draft: d, media: S.media }); },
    replay() { if (!run) { wanted = true; return; } if (root.dataset.state === 'cover') run.open(); else run.replay(); },
    settleNow() { if (run) run.cover(); },
    cancel() {}, prepare: () => Promise.resolve(), applyStaticPose() {}, setState() {}, renderText() {},
  };
  import('./play/mount.js').then(({ start }) => { run = start(root, { template: T, draft: S.draft, media: S.media }, { mode: 'editor' }); if (wanted) S.scene.replay(); })
    .catch((e) => { console.error(e); toast('The preview could not start. Please refresh.', { kind: 'err' }); });
  syncMusicButton(trackFor(T, S.draft, S.media));
}

/**
 * Tapping a line on the card opens that line's own field (the name, "with love, Jeo" → the sender, the year → the
 * date). Anything else on the card (a fixed word, the greeting) opens the card's first field: on a fresh card that
 * is the name, which is what people come to type. Fields locked to a plan are skipped rather than leaving the sheet
 * open with nothing focused.
 */
function focusFieldForSlot(key, target) {
  const lines = T.scene.slots[key].lines || [];
  const refs = (line) => [...String((line || {}).text || '').matchAll(/\{([\w:]+)/g)].map((m) => m[1].split(':').pop());
  const isField = (n) => T.fields.some((f) => f.id === n);
  const direct = (line) => refs(line).filter(isField);
  const computed = (line) => refs(line).filter((n) => n === 'greetingText').map(() => (T.computed.greetingText || {}).from).filter(isField);
  const ln = target && target.closest ? target.closest('.ln[data-src]') : null;
  const tapped = ln ? lines[Number(ln.dataset.src)] : null;
  const order = [...direct(tapped), ...lines.flatMap(direct), ...lines.flatMap(computed), ...T.fields.filter((f) => f.type === 'text').map((f) => f.id)];
  openSheet();
  selectTab('content');
  const input = order.map((id) => $(`[data-field="${id}"]`)).filter(Boolean)
    .map((box) => box.querySelector('input:not([type=hidden]):not(:disabled), textarea:not(:disabled), select:not(:disabled)')).find(Boolean);
  if (input) { input.focus({ preventScroll: false }); input.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' }); }
}

const renderContent = debounce(() => {
  if (T.play) return; // a Fun page is its stage alone
  const col = $('[data-blocks]'); stopShow();
  col.replaceChildren(...renderBlocks(T, S.draft, S.media, { interactive: false }));
  if (S.stopCount) S.stopCount();
  S.stopCount = startCountdowns(col);
}, 60);

function syncMusicButton(audio) {
  const b = $('[data-music]');
  b.hidden = !audio;
  if (!audio) { music.stop(); return; }
  music.set(audio.url, audio.volume);
  const label = () => { b.querySelector('span').textContent = music.playing ? 'Pause music' : 'Play music'; b.setAttribute('aria-pressed', String(music.playing)); };
  if (!b.dataset.wired) { b.dataset.wired = '1'; b.addEventListener('click', () => music.toggle()); music.on(label); }
  label();
}

/* ───────────────── state changes ───────────────── */
let lastPushKey = null, pushTimer = null;
function change(mutator, { key = null, relayout = false } = {}) {
  if (endLook) endLook();
  const before = clone(S.draft);
  mutator(S.draft);
  if (JSON.stringify(before) === JSON.stringify(S.draft)) return;
  // group keystrokes on the same control into one undo step
  if (key !== lastPushKey || !pushTimer) { S.history.push(before); if (S.history.length > 80) S.history.shift(); S.future = []; }
  lastPushKey = key; clearTimeout(pushTimer); pushTimer = setTimeout(() => { pushTimer = null; lastPushKey = null; }, 700);
  afterChange(relayout);
}

function afterChange(relayout = false) {
  S.dirtySinceSave = true;
  S.scene.update(S.draft, { relayout });
  applyTheme($('[data-root]'), T, S.draft);
  renderContent();
  syncMusicButton(trackFor(T, S.draft, S.media));
  saveRecovery();
  updateHistoryButtons();
  if (S.publishedOnce) setStatus('Unpublished changes', 'idle');
  if (canAutosave()) autosave();
  else if (!S.publishedOnce) setStatus('Changes kept on this device', 'idle');
}

function undo() { if (!S.history.length) return; S.future.push(clone(S.draft)); S.draft = S.history.pop(); rebuildControls(); afterChange(true); announce('Undone'); }
function redo() { if (!S.future.length) return; S.history.push(clone(S.draft)); S.draft = S.future.pop(); rebuildControls(); afterChange(true); announce('Redone'); }
function updateHistoryButtons() { $('[data-undo]').disabled = !S.history.length; $('[data-redo]').disabled = !S.future.length; }

/**
 * Shows a locked look on the stage for a few seconds. Nothing is written to the draft,
 * so a creator can judge a satin or an effect before deciding on a plan.
 */
let endLook = null;
function tryLook(label, tier, reason, mutate) {
  if (endLook) endLook();
  const sample = clone(S.draft);
  mutate(sample);
  const show = (d) => { S.scene.update(d, { relayout: true }); applyTheme($('[data-root]'), T, d); };
  show(sample);
  const note = toast('', { timeout: 0 });
  note.classList.add('look');
  const finish = () => { clearTimeout(timer); note.remove(); endLook = null; show(S.draft); };
  note.replaceChildren(icon('preview'), h('span', { text: `${label} · just a look, not saved` }),
    h('button', { type: 'button', onclick: () => { finish(); plans(reason, tier); } }, tier === 'studio' ? 'Get Studio' : 'Get Premium'));
  const timer = setTimeout(finish, 8000);
  endLook = finish;
}
const plans = (reason, needed = 'premium') => openPlans({ reason, needed, access: S.access, plans: boot.plans, compare: boot.compare, urls: boot.urls, onAccess });

/* ───────────────── persistence ───────────────── */
const saveRecovery = debounce(() => {
  try { localStorage.setItem(recoveryKey(), JSON.stringify({ at: Date.now(), revision: S.revision, draft: S.draft, user: S.user ? S.user.id : null })); } catch {}
}, 400);
function hasRecovery() { try { return !!localStorage.getItem(recoveryKey()); } catch { return false; } }
function clearRecovery() { try { localStorage.removeItem(recoveryKey()); } catch {} }

/** quiet: coming back from the pages with ads, the work left a moment ago returns without asking. */
function offerRecovery(quiet = false) {
  let rec = null;
  try { rec = JSON.parse(localStorage.getItem(recoveryKey()) || 'null'); } catch {}
  if (!rec || !rec.draft || (rec.user || null) !== (S.user ? S.user.id : null)) return;
  if (JSON.stringify(rec.draft) === JSON.stringify(S.draft)) return;
  if (quiet && Date.now() - rec.at < 6 * 3600e3) { S.draft = rec.draft; return; }
  const restore = () => { S.history.push(clone(S.draft)); S.draft = rec.draft; if (S.scene) { rebuildControls(); afterChange(true); } n.remove(); toast('Restored your unsaved changes'); };
  const discard = () => { clearRecovery(); n.remove(); };
  const n = h('div.ed-notice.info', {}, icon('alert', 18), h('span', { text: `You have unsaved changes from ${new Date(rec.at).toLocaleString()}.` }),
    h('button.btn.sm', { type: 'button', onclick: () => (S.scene ? restore() : setTimeout(restore, 50)) }, 'Restore'), h('button.btn.sm.secondary', { type: 'button', onclick: discard }, 'Discard'));
  $('.ed-notices').append(n);
}

function canAutosave() { return !!(S.project && S.project.owned && can('premium') && !S.demo && !(S.project.readOnly)); }

const autosave = debounce(() => saveNow(), 1200);
let saving = null;
async function saveNow({ manual = false } = {}) {
  if (!S.project) { if (manual) await ensureProject(); else return; }
  if (!canAutosave()) { if (manual) plans('drafts'); return; }
  if (saving) { await saving; }
  setStatus('Saving…', 'busy');
  saving = (async () => {
    try {
      const r = await api(`/api/projects/${S.project.id}/draft`, { method: 'PATCH', body: { draft: S.draft, baseRevision: S.revision } });
      S.revision = r.revision; S.dirtySinceSave = false; S.project.revision = r.revision;
      setStatus(S.publishedOnce ? 'Saved · unpublished changes' : 'Saved', 'ok');
      saveRecovery();
    } catch (e) { handleSaveError(e); }
    finally { saving = null; }
  })();
  return saving;
}

function handleSaveError(e) {
  if (e instanceof ApiError && e.status === 409 && e.code === 'stale_revision') return conflictDialog(e.details);
  if (e instanceof ApiError && e.status === 402) { setStatus('Saving needs Premium', 'err'); return plans((e.details.reasons || [])[0], e.details.needed); }
  if (e instanceof ApiError && e.code === 'offline') { setStatus('Offline · changes on this device', 'err', { label: 'Retry save', fn: () => saveNow() }); return; }
  setStatus(e.message || 'Could not save', 'err', { label: 'Retry save', fn: () => saveNow() });
}

function conflictDialog(details) {
  const mine = clone(S.draft);
  const d = openDialog({
    title: 'Changed somewhere else', persistent: true,
    body: h('div', {}, h('p', { text: 'This project was saved from another tab or device after you opened it. Nothing was overwritten.' }),
      h('p.muted', { text: 'Keep your version as a separate copy, or load the other version here.' })),
    footer: [
      h('button.btn.secondary', { type: 'button', onclick: async () => { d.close(); S.draft = details.draft; S.revision = details.currentRevision; rebuildControls(); afterChange(true); setStatus('Loaded the latest version', 'ok'); } }, 'Load the other version'),
      h('button.btn', { type: 'button', onclick: async () => {
        d.close();
        try {
          const r = await api(`/api/projects/${S.project.id}/duplicate`, { method: 'POST', body: {} });
          const copy = r.project;
          await api(`/api/projects/${copy.id}/draft`, { method: 'PATCH', body: { draft: mine, baseRevision: copy.revision } });
          location.href = at('/studio/projects/' + copy.id + '?copied=1');
        } catch (e) { toast(e.message, { kind: 'err' }); }
      } }, 'Keep mine as a copy'),
    ],
  });
}

async function ensureProject() {
  if (S.project) return S.project;
  const r = await api('/api/projects', { method: 'POST', body: { templateId: T.id, draft: S.draft } });
  S.project = r.project;
  S.revision = r.project.revision;
  if (r.ownerKey) {
    S.ownerKey = r.ownerKey;
    try { localStorage.setItem('lc-owner:' + S.project.id, r.ownerKey); } catch {}
  }
  const oldKey = `lc-draft:${T.id}:new`;
  try { localStorage.removeItem(oldKey); } catch {}
  history.replaceState(null, '', at('/edit/' + S.project.id));
  return S.project;
}

/* ───────────────── status + notices ───────────────── */
function setStatus(text, kind = 'idle', action) {
  const el = $('[data-status]');
  el.dataset.kind = kind;
  el.replaceChildren(h('span.dot', { 'aria-hidden': 'true' }), h('span', { text }));
  if (action) el.append(h('button', { type: 'button', onclick: action.fn }, action.label));
}

function renderNotice() {
  const n = $('[data-notice]');
  n.className = 'ed-notice';
  if (S.demo) {
    n.hidden = false;
    n.classList.add('info');
    n.replaceChildren(icon('lock', 18), h('span', { text: `Demo: ${T.name} is a Premium template. Try everything here; publishing needs Premium.` }),
      h('button.btn.sm', { type: 'button', onclick: () => plans('template', T.access) }, 'See plans'));
    return;
  }
  if (S.project && S.project.readOnly) {
    n.hidden = false;
    const ended = S.access.expired ? new Date(S.access.expired.endedAt).toLocaleDateString() : '';
    n.replaceChildren(icon('lock', 18), h('span', { text: `This draft uses ${S.project.requires.tier} features${ended ? ' and your access ended on ' + ended : ''}. It is read-only; its published link stays live until its hosting end.` }),
      h('button.btn.sm', { type: 'button', onclick: () => plans('expired', S.project.requires.tier) }, 'Restore access'));
    $$('.ed-inspector input, .ed-inspector textarea, .ed-inspector select, .ed-inspector button:not([role=tab])').forEach((x) => (x.disabled = true));
    return;
  }
  n.hidden = true;
  if (can('premium') || S.freeNoteClosed) return;
  const { gate, steps } = S.access.free || {};
  n.hidden = false;
  n.classList.add('free');
  n.replaceChildren(h('span', {}, h('strong', { text: 'Free: ' }), `${T.play ? 'both your names' : T.rsvp ? 'names, date, place' : 'your name'}, ${T.play ? 'photos of each of you' : 'your own photos and videos'}${gate ? ` (each upload unlocks after ${steps === 1 ? 'one short page' : steps + ' short pages'} with ads)` : ''}. The design stays as you see it.`),
    h('button.btn.sm.secondary', { type: 'button', onclick: () => plans('') }, 'See all plans'),
    h('button.icon-btn.sm', { type: 'button', 'aria-label': 'Hide this note', onclick: () => { S.freeNoteClosed = true; n.hidden = true; try { localStorage.setItem('lc-free-note', '1'); } catch {} } }, icon('close', 16)));
}

/** After access returns (a plan from our team): refresh state and keep the creator in this draft. */
async function onAccess(state) {
  S.access = state;
  S.demo = !S.project && RANK[state.tier] < RANK[T.access];
  if (S.project) { try { const r = await api(`/api/projects/${S.project.id}`, { ownerKey: S.ownerKey }); S.project = r.project; } catch {} }
  rebuildControls();
  renderNotice();
  toast(state.tier === 'free' ? 'Request sent' : `${state.tier === 'studio' ? 'Studio' : 'Premium'} is on. Keep going.`);
}

/* ───────────────── inspector ───────────────── */
const TABS = T.play ? [ // a Fun page brings its own look: what changes is the names, the photos and the words
  { id: 'content', label: 'Content', icon: 'text' },
  { id: 'link', label: 'Link', icon: 'link' },
  { id: 'answers', label: 'Answers', icon: 'rsvp' },
] : [
  { id: 'content', label: 'Content', icon: 'text' },
  { id: 'style', label: 'Style', icon: 'effects' },
  { id: 'layers', label: 'Parts', icon: 'layer' },
  { id: 'link', label: 'Link', icon: 'link' },
];
const GROUP_LABEL = { names: 'Names', words: 'Words', media: 'Photo, clip & music', timing: 'Countdown', event: 'Event', details: 'Details', couple: 'The couple', child: 'The little one', ceremony: 'Ceremony', reception: 'Reception', rsvp: 'RSVP', holidays: 'Holidays', quiz: 'Your answers (the quiz)' };

function buildInspector() {
  const tabs = $('[data-tabs]');
  tabs.replaceChildren(...TABS.map((t) => h('button', { type: 'button', role: 'tab', id: 'tab-' + t.id, 'aria-controls': 'panel-' + t.id, 'aria-selected': String(t.id === S.tab), tabindex: t.id === S.tab ? '0' : '-1', onclick: () => selectTab(t.id) }, icon(t.icon, 18), t.label)));
  tabs.addEventListener('keydown', (e) => {
    if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
    const i = TABS.findIndex((t) => t.id === S.tab);
    selectTab(TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length].id, true);
  });
  rebuildControls();
}

const TURN = { up: -90, down: 90, left: 180, right: 0 };
const arrow = (d) => { const i = icon('chevron', 18); i.style.transform = `rotate(${TURN[d]}deg)`; return i; };

function selectTab(id, focus = false) {
  if (id !== S.tab) { $('[data-panels]').scrollTop = 0; const old = id === 'link' && $('#panel-link'); if (old) old.replaceWith(panel('link', linkPanel())); if (id === 'answers') loadAnswers(); }
  S.tab = id;
  $$('[data-tabs] [role=tab]').forEach((b) => { const on = b.id === 'tab-' + id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); });
  $$('[data-panels] [role=tabpanel]').forEach((p) => (p.hidden = p.id !== 'panel-' + id));
}

function rebuildControls() {
  const panels = $('[data-panels]');
  const scroll = panels.scrollTop;
  panels.replaceChildren(...(T.play ? [panel('content', contentPanel()), panel('link', linkPanel()), panel('answers', answersPanel())]
    : [panel('content', contentPanel()), panel('style', stylePanel()), panel('layers', layersPanel()), panel('link', linkPanel())]));
  selectTab(S.tab);
  panels.scrollTop = scroll;
  if (S.project && S.project.readOnly) renderNotice();
}

const panel = (id, children) => h('div', { role: 'tabpanel', id: 'panel-' + id, 'aria-labelledby': 'tab-' + id }, ...children);

function lockButton(tier, reason) {
  return h('button.lock-btn' + (tier === 'studio' ? '.studio' : ''), { type: 'button', onclick: () => plans(reason, tier) }, icon('lock', 14), tier === 'studio' ? 'Studio' : 'Premium');
}

function contentPanel() {
  const groups = [];
  const byGroup = new Map();
  // A Fun page's extras (the reel of photos and videos at the end) are switches of their own: their fields show while they are on.
  const extras = T.play ? (T.sections || []) : [];
  const inExtra = (f) => extras.some((s) => s.id === f.section);
  for (const f of T.fields) { if (inExtra(f)) continue; const g = f.group || 'details'; if (!byGroup.has(g)) byGroup.set(g, []); byGroup.get(g).push(f); }
  const more = [];
  let placed = !extras.length;
  for (const [g, fields] of byGroup) {
    const open = fields.filter((f) => !locked(f.tier));
    more.push(...fields.filter((f) => locked(f.tier)));
    const name = g === 'media' && open.length < fields.length ? 'Your photos' : g === 'media' && extras.length ? 'Photos & music' : g === 'names' && open.length === 1 ? 'From' : GROUP_LABEL[g] || g;
    if (open.length) groups.push(h('fieldset.ed-group', {}, h('legend', { text: name }), ...open.map(fieldControl)));
    if (g === 'media' && !placed) { groups.push(...playExtras(extras)); placed = true; }
  }
  if (!placed) groups.push(...playExtras(extras));
  if (T.rsvp && !locked('premium')) groups.push(rsvpControls());
  const lockedExtras = extras.filter((s) => locked(s.tier));
  if (more.length || lockedExtras.length) groups.push(moreWithPremium(more, lockedExtras));
  return groups;
}

/** A Fun page's extras, such as the reel at the end: a switch, then the fields it brings (its videos) while it is on. */
function playExtras(extras) {
  return extras.filter((s) => !locked(s.tier)).map((s) => {
    const on = !!(S.draft.sections && S.draft.sections[s.id] === true);
    const id = 'x-' + s.id;
    const i = h('input', { id, type: 'checkbox', checked: on, onchange: () => {
      change((d) => { if (!d.sections || Array.isArray(d.sections)) d.sections = {}; d.sections[s.id] = i.checked; }); // an old draft may hold [] here
      rebuildControls();
    } });
    return h('fieldset.ed-group.ed-extra', {}, h('legend', { text: s.label }),
      h('div.toggle-row', {}, h('label.name', { for: id, text: s.hint || s.label }), h('span.switch', {}, i, h('span'))),
      ...(on ? T.fields.filter((f) => f.section === s.id).map(fieldControl) : []));
  });
}

/** Everything a plan adds to this page, in one quiet list instead of a page of greyed-out boxes. */
function moreWithPremium(fields, extras = []) {
  const now = (f) => { // what the page shows today for that part
    const v = S.draft.fields[f.id];
    if (f.type === 'choice') return (f.choices.find((c) => c.id === v) || {}).label;
    if (f.type === 'audio') return v && v.source === 'stock' ? (boot.stock.find((x) => x.id === v.id) || {}).title : '';
    if (f.type === 'countdown') return v && v.local ? fmtEvent({ ...v, utc: v.utc || localToUtc(v.local, v.tz) }, 'long') : '';
    return typeof v === 'string' && v.trim() ? v.trim().split('\n')[0] : f.id === 'recipient' ? 'Open with their name, if you like' : '';
  };
  const row = (label, hint, reason, tier = 'premium') => h('button.more-row', { type: 'button', onclick: () => plans(reason, tier) }, h('span', {}, h('b', { text: label }), hint ? h('small', { text: hint }) : null), icon('lock', 16));
  return h('section.ed-more', { 'aria-labelledby': 'more-title' },
    h('div.ed-more-head', {}, h('h3', { id: 'more-title', text: 'More with Premium' }), h('button.btn.sm.secondary', { type: 'button', onclick: () => plans('') }, 'See all plans')),
    ...fields.map((f) => row(f.label, now(f), f.type === 'audio' ? 'music' : 'field:' + f.id, f.tier)),
    ...extras.map((s) => row(s.label, s.hint, 'sections:' + s.id, s.tier)),
    T.rsvp ? row('RSVP', 'Ask your guests if they are coming', 'rsvp') : null);
}

function fieldControl(f) {
  const isLocked = locked(f.tier);
  const id = 'f-' + f.id;
  const wrap = h('div.ed-field' + (isLocked ? '.locked' : ''), { 'data-field': f.id });
  const v = S.draft.fields[f.id];
  const head = h('label', { for: id }, h('span', { text: f.label + (f.required ? ' *' : '') }), isLocked ? lockButton(f.tier, 'field:' + f.id) : null);
  switch (f.type) {
    case 'text': case 'textarea': case 'url': {
      const overridden = f.overrides && String(v || '').trim() !== '';
      const input = h(f.type === 'textarea' ? 'textarea' : 'input', { id, type: f.type === 'url' ? 'url' : 'text', maxlength: f.maxLength || 200, placeholder: f.placeholder || '', readonly: isLocked, autocomplete: 'off', spellcheck: f.type === 'textarea' ? 'true' : 'false', 'aria-describedby': id + '-c' });
      input.value = v || '';
      const count = h('span.count', { id: id + '-c', text: `${(v || '').length}/${f.maxLength || 200}` });
      head.append(count);
      input.addEventListener('input', () => { count.textContent = `${input.value.length}/${f.maxLength || 200}`; change((d) => { d.fields[f.id] = input.value; }, { key: f.id }); });
      if (isLocked) input.addEventListener('focus', () => {}, { once: true });
      wrap.append(head, input);
      if (f.hint) wrap.append(h('span.hint', { text: f.hint }));
      if (overridden) wrap.append(h('span.hint', { text: 'Replaces the greeting choice above.' }));
      return wrap;
    }
    case 'choice': {
      const seg = h('div.seg', { role: 'group', 'aria-label': f.label });
      for (const c of f.choices) {
        seg.append(h('button', { type: 'button', 'aria-pressed': String(v === c.id), disabled: isLocked, onclick: () => { change((d) => { d.fields[f.id] = c.id; }); $$('button', seg).forEach((b) => b.setAttribute('aria-pressed', String(b === seg.children[f.choices.indexOf(c)]))); } }, c.label));
      }
      wrap.append(h('div.label', {}, h('span', { text: f.label }), isLocked ? lockButton(f.tier, 'field:' + f.id) : null), seg);
      if (f.hint) { const hid = id + '-h'; wrap.append(h('span.hint', { id: hid, text: f.hint })); seg.setAttribute('aria-describedby', hid); } // e.g. who Messenger names as the sender
      return wrap;
    }
    case 'media': return mediaControl(f, wrap);
    case 'audio': return audioControl(f, wrap);
    case 'gallery': return galleryControl(f, wrap);
    case 'countdown': case 'event': return datetimeControl(f, wrap, isLocked);
    case 'venue': return venueControl(f, wrap, isLocked);
    case 'toggle': {
      const input = h('input', { type: 'checkbox', id, checked: !!v, disabled: isLocked, onchange: () => change((d) => { d.fields[f.id] = input.checked; }) });
      wrap.append(h('div.toggle-row', {}, h('label.name', { for: id, text: f.label }), h('span.switch', {}, input, h('span'))));
      return wrap;
    }
  }
  return wrap;
}

function stockFor(kinds) { return boot.stock.filter((s) => kinds.includes(s.kind)); }

function mediaControl(f, wrap) {
  const v = S.draft.fields[f.id] || { source: 'none' };
  const tray = h('div.tray', { role: 'group', 'aria-label': f.label });
  const pick = (ref) => change((d) => { d.fields[f.id] = ref; }, { relayout: true });
  const kinds = f.accept || ['image'];
  const lim = boot.limits;
  const note = [];
  const use = (m) => { pick({ source: 'upload', id: m.id, focal: [0.5, 0.5] }); rebuildControls(); };
  // Their own pictures come first: that is what makes it theirs. Library pictures follow.
  if (can('premium') || S.demo) {
    const accept = kinds.map((k) => ({ image: PHOTO, video: 'video/mp4' }[k])).join(',');
    tray.append(h('button.tile.upload', { type: 'button', onclick: () => (S.demo ? plans('uploads') : chooseFile(accept, use)) }, icon('upload', 22), 'Upload'));
    if (boot.quota && boot.quota.max) note.push(`${mb(boot.quota.used)} of ${mb(boot.quota.max)} used`);
  } else {
    const current = v.source === 'upload' ? v.id : null; // a new photo in this slot replaces this one
    if (kinds.includes('image')) tray.append(freeTile('photo', f, () => chooseFile(PHOTO, use, ownPhotos(current))));
    if (kinds.includes('video')) tray.append(freeTile('video', f, () => chooseFile('video/mp4', use)));
    note.push(gateNote());
  }
  for (const [mid, m] of Object.entries(S.media.uploads)) if (kinds.includes(m.kind)) tray.append(ownTile(mid, m, v.source === 'upload' && v.id === mid, () => use(m)));
  tray.append(h('button.tile.none', { type: 'button', 'aria-pressed': String(v.source === 'none'), onclick: () => { pick({ source: 'none' }); rebuildControls(); } }, icon('hidden', 22), 'None'));
  for (const s of stockFor(kinds)) {
    const tileLocked = locked(s.tier) || locked(f.tier);
    const t = h('button.tile' + (tileLocked ? '.locked' : ''), { type: 'button', 'aria-pressed': String(v.source === 'stock' && v.id === s.id), 'aria-label': s.title + (tileLocked ? ' (Premium)' : ''),
      onclick: () => { if (tileLocked) return plans('library', s.tier); pick({ source: 'stock', id: s.id, focal: [0.5, 0.5] }); rebuildControls(); } },
      h('img', { src: s.thumb || s.poster || s.url, alt: '', loading: 'lazy' }), s.kind === 'video' ? icon('video', 18, 'ic vid') : null,
      tileLocked ? h('span.badge', {}, icon('lock', 12), s.tier) : null);
    tray.append(t);
  }
  wrap.append(h('div.label', {}, h('span', { text: f.label })), tray);
  wrap.append(h('span.hint', { text: [...note, kinds.includes('image') ? `Photos up to ${mb(lim.image.bytes)}` : '', kinds.includes('video') ? `MP4 up to ${lim.video.seconds} s` : ''].filter(Boolean).join(' · ') + '.' }));
  const item = v.source === 'stock' ? S.media.stock[v.id] : v.source === 'upload' ? S.media.uploads[v.id] : null;
  if (item && item.kind === 'image') wrap.append(focalPicker(f, item, v));
  if (item && item.kind === 'video') wrap.append(startControl(f, v, 'The clip starts at', item.url));
  return wrap;
}

const PHOTO = 'image/jpeg,image/png,image/webp';

/** One of the creator's own files: tap to use it, × to delete it. */
function ownTile(id, m, on, use) {
  return h('div.tile-wrap', {},
    h('button.tile', { type: 'button', 'aria-pressed': String(on), 'aria-label': (m.kind === 'video' ? 'Your video ' : 'Your photo ') + (m.name || ''), onclick: use },
      m.kind === 'image' ? h('img', { src: m.thumb || m.url, alt: '' }) : h('video', { src: m.url, muted: true, preload: 'metadata' }), m.kind === 'video' ? icon('video', 18, 'ic vid') : null),
    h('button.tile-x', { type: 'button', 'aria-label': 'Delete ' + (m.name || 'this file'), onclick: () => deleteUpload(id) }, icon('close', 14)));
}

/* ── Free uploads: a few short pages with ads unlock each one (/unlock), then the file picker opens on the same slot ── */
const gateNote = () => { const fr = S.access.free || {}; if (!fr.gate) return ''; return fr.left > 0 ? `${fr.left} upload${fr.left === 1 ? '' : 's'} unlocked` : `Free uploads unlock after ${fr.steps === 1 ? 'one short page' : fr.steps + ' short pages'} with ads`; };

/** The creator's own photo or video on Free: straight to the file picker while this browser has an unlocked upload, else the pages first. */
function freeTile(kind, f, pickFile) {
  const ready = unlocked();
  return h('button.tile.upload.mine' + (ready ? '' : '.gated'), { type: 'button', 'data-add': kind, onclick: () => { S.lastAdd = { kind, field: f.id }; return unlocked() ? pickFile() : unlockFirst(kind, f.id); } },
    icon(ready ? (kind === 'video' ? 'video' : 'photo') : 'unlock', 22), h('b', { text: kind === 'video' ? 'Your video' : 'Your photo' }), h('small', { text: ready ? 'Ready' : 'Unlock' }));
}

/** Explains the pages, then goes there. The greeting exists first (Free uploads belong to it) and the work in this tab is kept for the way back. */
function unlockFirst(kind, fieldId) {
  const fr = S.access.free || {}, n = fr.steps || 3, what = kind === 'video' ? 'video' : 'photo';
  const go = async (b) => {
    b.disabled = true; b.setAttribute('aria-busy', 'true');
    try { await ensureProject(); } catch (e) { b.disabled = false; b.removeAttribute('aria-busy'); return toast(e.message || 'Could not start your greeting.', { kind: 'err' }); }
    try { localStorage.setItem(recoveryKey(), JSON.stringify({ at: Date.now(), revision: S.revision, draft: S.draft, user: S.user ? S.user.id : null })); } catch {}
    try { sessionStorage.setItem('lc-unlock-want', JSON.stringify({ kind: what, field: fieldId, project: S.project.id })); } catch {}
    S.dirtySinceSave = false; // the work is kept above, so leaving asks nothing
    location.assign(at(`/unlock?kind=${what}&back=${encodeURIComponent(location.pathname.slice((document.documentElement.dataset.base || '').length) || '/')}`));
  };
  const steps = h('ol.ed-unlock-steps', { 'aria-hidden': 'true' }, ...Array.from({ length: n }, (_, i) => h('li', { style: { '--i': i } }, h('b', { text: String(i + 1) }))), h('li.end', { style: { '--i': n } }, icon(what, 18)));
  const d = openDialog({
    className: 'ed-unlock-dlg',
    title: `Unlock your ${what}`,
    body: h('div.ed-unlock', {}, steps,
      h('p', { text: `Free ${what}s are paid for by ads. Go through ${n === 1 ? 'one short page' : n + ' short pages'}, a few seconds each, and you come straight back here to choose your ${what}.` }),
      h('p.muted', { text: fr.perPass > 1 ? `One pass unlocks ${fr.perPass} uploads for ${fr.minutes} minutes. No account needed.` : 'No account needed. Your greeting stays as it is.' })),
    footer: [h('button.btn.secondary', { type: 'button', onclick: () => { d.close(); plans('unlock'); } }, 'No ads with Premium'), h('button.btn', { type: 'button', onclick: (e) => go(e.currentTarget) }, icon('unlock', 20), `Unlock my ${what}`)],
  });
}

/** ?unlocked=photo|video in the address: the pages were done. Returns { kind, field } and tidies the address. */
function backFromUnlock() {
  const q = new URLSearchParams(location.search), kind = q.get('unlocked');
  if (!kind) return null;
  q.delete('unlocked'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
  let want = null; try { want = JSON.parse(sessionStorage.getItem('lc-unlock-want') || 'null'); sessionStorage.removeItem('lc-unlock-want'); } catch {}
  return { kind: kind === 'video' ? 'video' : 'photo', field: want && (!S.project || want.project === S.project.id) ? want.field : null };
}

/** Back from the pages: one tap opens the file picker on the slot that asked (a tap, because browsers open pickers only from one). */
function afterUnlock({ kind, field }) {
  const fr = S.access.free || {};
  if (fr.gate && !(fr.left > 0)) return toast('The pages were not finished, so nothing was unlocked. Try again.', { kind: 'err' });
  const tile = () => (field && $(`[data-field="${field}"] [data-add]`)) || $(`[data-add="${kind}"]`) || $('[data-add="gallery"]');
  const d = openDialog({
    className: 'ed-unlock-dlg',
    title: kind === 'video' ? 'Your video is unlocked' : 'Your photo is unlocked',
    body: h('div.ed-unlock.done', {}, h('div.ed-unlock-badge', { 'aria-hidden': 'true' }, icon('unlock', 34)), h('p', { text: `Thank you for waiting. Choose your ${kind} now${fr.left > 1 ? ` (${fr.left} uploads ready)` : ''}.` })),
    footer: [h('button.btn.secondary', { type: 'button', onclick: () => d.close() }, 'Later'), h('button.btn', { type: 'button', onclick: () => { d.close(); const t = tile(); if (t) { t.scrollIntoView({ block: 'center' }); t.click(); } } }, icon(kind === 'video' ? 'video' : 'photo', 20), `Choose my ${kind}`)],
  });
}

async function deleteUpload(id) {
  const m = S.media.uploads[id];
  if (!m) return;
  const ok = await confirmDialog({ title: m.kind === 'video' ? 'Delete this video?' : 'Delete this file?', danger: true, confirmLabel: 'Delete',
    message: 'It leaves this greeting and is removed from Lorcove.' });
  if (!ok) return;
  try { await api(`/api/media/${id}/delete${S.ownerKey ? '?project=' + S.project.id : ''}`, { method: 'POST', ownerKey: S.ownerKey, body: {} }); }
  catch (e) { return toast(e.message, { kind: 'err' }); }
  const without = (d) => { for (const f of T.fields) { const v = d.fields[f.id]; if (f.type === 'gallery') d.fields[f.id] = (v || []).filter((r) => r.id !== id); else if (v && v.source === 'upload' && v.id === id) d.fields[f.id] = { source: 'none' }; } };
  if (ownFiles().includes(id)) change(without, { relayout: true });
  for (const d of [...S.history, ...S.future]) without(d); // an undo must not bring a deleted file back
  delete S.media.uploads[id];
  rebuildControls();
  toast('Deleted');
}

function focalPicker(f, item, v) {
  const pin = h('span.pin');
  const box = h('div.focal', { role: 'group', 'aria-label': 'Focus point: tap the part of the photo that matters most' }, h('img', { src: item.thumb || item.url, alt: '' }), pin);
  const place = (fx, fy) => { pin.style.left = fx * 100 + '%'; pin.style.top = fy * 100 + '%'; };
  place(...(v.focal || [0.5, 0.5]));
  const set = (e) => { const r = box.getBoundingClientRect(); const fx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); const fy = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); place(fx, fy); change((d) => { d.fields[f.id] = { ...d.fields[f.id], focal: [+fx.toFixed(3), +fy.toFixed(3)] }; }, { key: 'focal' + f.id, relayout: true }); };
  box.addEventListener('pointerdown', (e) => { box.setPointerCapture(e.pointerId); set(e); });
  box.addEventListener('pointermove', (e) => { if (e.buttons) set(e); });
  const keys = h('div.seg', { style: { marginTop: '6px' } }, ...[['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]].map(([l, dx, dy]) => h('button', { type: 'button', 'aria-label': 'Move focus ' + l, onclick: () => {
    const cur = S.draft.fields[f.id].focal || [0.5, 0.5]; const n = [Math.max(0, Math.min(1, cur[0] + dx * 0.05)), Math.max(0, Math.min(1, cur[1] + dy * 0.05))]; place(...n); change((d) => { d.fields[f.id] = { ...d.fields[f.id], focal: n.map((x) => +x.toFixed(3)) }; }, { relayout: true });
  } }, arrow(l))));
  return h('div', { style: { marginTop: '12px' } }, h('div.label', { style: { marginBottom: '6px' } }, h('span', { text: 'Crop & focus point' })), box, keys);
}

function audioControl(f, wrap) {
  const v = S.draft.fields[f.id] || { source: 'none' };
  const list = h('div.tracks', { role: 'group', 'aria-label': f.label });
  const pick = (ref) => { change((d) => { d.fields[f.id] = ref; }); rebuildControls(); };
  list.append(h('button.track-row', { type: 'button', 'aria-pressed': String(v.source === 'none'), onclick: () => (locked(f.tier) ? plans('music') : pick({ source: 'none' })) }, icon('mute', 18), h('span.name', { text: 'No music (silent)' })));
  for (const s of stockFor(['audio'])) {
    const tLocked = locked(s.tier) || locked(f.tier);
    const row = h('div.track-row', { role: 'button', tabindex: '0', 'aria-pressed': String(v.source === 'stock' && v.id === s.id) },
      icon('music', 18), h('span.name', { text: s.title }), tLocked ? lockButton(s.tier, 'library') : null,
      h('button.icon-btn', { type: 'button', 'aria-label': 'Listen to ' + s.title, onclick: (e) => { e.stopPropagation(); previewTrack(s.url); } }, icon('play', 18)));
    const choose = () => { if (tLocked) return plans('library', s.tier); pick({ source: 'stock', id: s.id, volume: (v.volume ?? 0.7) }); };
    row.addEventListener('click', choose);
    row.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); } });
    list.append(row);
  }
  for (const [mid, m] of Object.entries(S.media.uploads)) if (m.kind === 'audio') list.append(h('button.track-row', { type: 'button', 'aria-pressed': String(v.source === 'upload' && v.id === mid), onclick: () => pick({ source: 'upload', id: mid, volume: 0.7 }) }, icon('music', 18), h('span.name', { text: m.name || 'Your music' })));
  const upLocked = !can('premium') || S.demo;
  list.append(h('button.track-row', { type: 'button', onclick: () => upLocked ? plans('music') : chooseFile('audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/ogg', (m) => pick({ source: 'upload', id: m.id, volume: 0.7 })) },
    icon(upLocked ? 'lock' : 'upload', 18), h('span.name', { text: upLocked ? 'Upload your own music (Premium)' : 'Upload your own music' })));
  wrap.append(h('div.label', {}, h('span', { text: f.label })), list);
  if (v.source !== 'none') {
    const volLocked = locked('premium');
    const range = h('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(v.volume ?? 0.7), disabled: volLocked, 'aria-label': 'Music volume',
      oninput: () => { music.setVolume(+range.value); change((d) => { d.fields[f.id] = { ...d.fields[f.id], volume: +range.value }; }, { key: 'vol' }); } });
    wrap.append(h('div.ed-field', { style: { marginTop: '10px' } }, h('div.label', {}, h('span', { text: 'Volume' }), volLocked ? lockButton('premium', 'volume') : null), h('div.range', {}, icon('mute', 18), range, icon('sound', 18))));
  }
  const tr = v.source === 'stock' ? S.media.stock[v.id] : v.source === 'upload' ? S.media.uploads[v.id] : null;
  if (tr) wrap.append(startControl(f, v, 'The song starts at', tr.url));
  wrap.append(h('span.hint', { text: 'Guests choose “Sound on” when they open it. Music never starts by itself.' }));
  return wrap;
}

/** Where a song or a clip starts, as m:ss: so it opens on its best line. ±5 s, and a listen from there. */
function startControl(f, v, label, url) {
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const parse = (t) => { const m = /^(?:(\d{1,2}):)?(\d{1,4})$/.exec(String(t).trim()); return m ? Math.min(3600, (+(m[1] || 0)) * 60 + +m[2]) : null; };
  const input = h('input.start-at', { type: 'text', inputmode: 'numeric', value: fmt(v.start || 0), placeholder: '0:00', 'aria-label': label + ' (minutes:seconds)', autocomplete: 'off' });
  const set = (s) => { input.value = fmt(s); change((d) => { const cur = { ...(d.fields[f.id] || {}) }; if (s > 0) cur.start = s; else delete cur.start; d.fields[f.id] = cur; }, { key: 'start-' + f.id }); };
  input.addEventListener('change', () => { const s = parse(input.value); if (s === null) { input.value = fmt((S.draft.fields[f.id] || {}).start || 0); toast('Type it like 1:05', { kind: 'err' }); return; } set(s); });
  const nudge = (d) => h('button.nudge', { type: 'button', 'aria-label': `${d < 0 ? 'Back' : 'Forward'} 5 seconds`, text: d < 0 ? '−5s' : '+5s', onclick: () => set(Math.max(0, (parse(input.value) || 0) + d)) });
  const hear = h('button.icon-btn', { type: 'button', 'aria-label': 'Listen from there', onclick: () => previewTrack(url + '#t=' + (parse(input.value) || 0), true) }, icon('play', 18));
  return h('div.ed-field.start', {}, h('div.label', {}, h('span', { text: label })), h('div.start-row', {}, nudge(-5), input, nudge(5), hear), h('span.hint', { text: 'Skip to the best part: type where it should start, like 0:42.' }));
}

let previewAudio = null;
function previewTrack(url, again = false) {
  if (previewAudio && previewAudio.src.endsWith(url) && !again) { previewAudio.paused ? previewAudio.play() : previewAudio.pause(); return; }
  if (previewAudio) previewAudio.pause();
  music.pause({ remember: false });
  previewAudio = new Audio(url); previewAudio.volume = 0.7; previewAudio.play().catch(() => toast('Your browser blocked playback.', { kind: 'err' }));
  setTimeout(() => previewAudio && previewAudio.pause(), 15000);
}

function galleryControl(f, wrap) {
  const isLocked = locked(f.tier);
  const list = S.draft.fields[f.id] || [];
  const isSamples = (l) => l.length > 0 && l.every((r) => r.source === 'stock' && [].concat(f.default || []).includes(r.id)), samples = isSamples(list); // the pictures the design comes with; your first own one takes their place
  const grid = h('div.tray');
  list.forEach((ref, i) => {
    const m = ref.source === 'stock' ? S.media.stock[ref.id] : S.media.uploads[ref.id];
    if (m) grid.append(h('button.tile', { type: 'button', 'aria-label': 'Remove photo ' + (i + 1), onclick: () => { change((d) => { d.fields[f.id].splice(i, 1); }); rebuildControls(); } }, h('img', { src: m.thumb || m.url, alt: '' }), h('span.badge', {}, icon('remove', 12), 'Remove')));
  });
  const each = T.freePhotos === 'each', mineHere = () => (S.draft.fields[f.id] || []).filter((r) => r.source === 'upload' && (S.media.uploads[r.id] || { kind: 'image' }).kind === 'image').map((r) => r.id);
  const ready = unlocked(); // on Free each upload is unlocked first by the pages with ads
  if (samples || list.length < (f.maxItems || 6)) grid.append(h('button.tile.upload' + (isLocked || ready ? '' : '.gated'), { type: 'button', 'data-add': 'gallery', onclick: () => { S.lastAdd = { kind: 'photo', field: f.id }; return S.demo ? plans('uploads') : isLocked ? plans('gallery', f.tier) : !unlocked() ? unlockFirst('photo', f.id)
    : chooseFile(PHOTO, (m) => { change((d) => { const now = d.fields[f.id] || []; d.fields[f.id] = [...(isSamples(now) ? [] : now), { source: 'upload', id: m.id, focal: [0.5, 0.5] }]; }); rebuildControls(); }, ownPhotos(), each ? mineHere() : null); } }, icon(isLocked ? 'lock' : ready ? 'upload' : 'unlock', 22), 'Add photo'));
  wrap.append(h('div.label', {}, h('span', { text: f.label }), isLocked ? lockButton(f.tier, 'gallery') : null), grid);
  if (!isLocked && !can('premium') && !S.demo) wrap.append(h('span.hint', { text: [samples ? 'These come with the design. Your first photo takes their place.' : '', gateNote() ? gateNote() + '.' : ''].filter(Boolean).join(' ') }));
  return wrap;
}

const ZONES = ['Asia/Manila', 'Asia/Singapore', 'Asia/Hong_Kong', 'Asia/Tokyo', 'Asia/Seoul', 'Asia/Dubai', 'Asia/Riyadh', 'Asia/Qatar', 'Australia/Sydney', 'Pacific/Auckland', 'Europe/London', 'Europe/Rome', 'Europe/Madrid', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Toronto', 'Pacific/Honolulu', 'Pacific/Guam'];
function datetimeControl(f, wrap, isLocked) {
  const v = S.draft.fields[f.id] || { tz: boot.tz, local: '' };
  const id = 'f-' + f.id;
  const input = h('input', { id, type: 'datetime-local', value: v.local || '', readonly: isLocked, disabled: isLocked });
  const tz = h('select', { 'aria-label': f.label + ' time zone', disabled: isLocked }, ...Array.from(new Set([v.tz || boot.tz, ...ZONES])).map((z) => h('option', { value: z, selected: z === (v.tz || boot.tz), text: z.replace(/_/g, ' ').replace('/', ' · ') })));
  const push = () => change((d) => { d.fields[f.id] = { ...(d.fields[f.id] || {}), tz: tz.value, local: input.value, utc: localToUtc(input.value, tz.value) }; }, { key: f.id });
  input.addEventListener('change', push); tz.addEventListener('change', push);
  wrap.append(h('label', { for: id }, h('span', { text: f.label + (f.required ? ' *' : '') }), isLocked ? lockButton(f.tier, 'field:' + f.id) : null), input, tz);
  if (v.local) wrap.append(h('span.hint', { text: fmtEvent({ ...v, utc: v.utc || localToUtc(v.local, v.tz) }, 'long') + ' · ' + String(v.tz).split('/').pop().replace(/_/g, ' ') + ' time' }));
  if (f.type === 'countdown') wrap.append(h('span.hint', { text: 'The countdown never rolls over to next year by itself.' }));
  return wrap;
}

/** Converts a wall-clock time in an IANA zone to a UTC ISO instant (for live preview; the server recomputes). */
function localToUtc(local, tz) {
  if (!local) return undefined;
  const [d, t] = local.split('T'); const [Y, M, D] = d.split('-').map(Number); const [hh, mm] = t.split(':').map(Number);
  let guess = Date.UTC(Y, M - 1, D, hh, mm);
  for (let i = 0; i < 2; i++) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(guess)).map((p) => [p.type, p.value]));
    const asLocal = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute);
    guess -= asLocal - Date.UTC(Y, M - 1, D, hh, mm);
  }
  return new Date(guess).toISOString().replace('.000Z', 'Z');
}

function venueControl(f, wrap, isLocked) {
  const v = S.draft.fields[f.id] || { name: '', address: '', map: '', hidden: false };
  const mk = (key, label, ph) => { const i = h('input', { type: key === 'map' ? 'url' : 'text', value: v[key] || '', placeholder: ph, readonly: isLocked, 'aria-label': f.label + ' ' + label });
    i.addEventListener('input', () => change((d) => { d.fields[f.id] = { ...(d.fields[f.id] || {}), [key]: i.value }; }, { key: f.id + key })); return h('label', { style: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', justifyContent: 'stretch', gap: '4px', fontSize: '14px', fontWeight: '500' } }, label, i); };
  const hide = h('input', { type: 'checkbox', checked: !!v.hidden, disabled: isLocked, onchange: () => change((d) => { d.fields[f.id] = { ...(d.fields[f.id] || {}), hidden: hide.checked }; }) });
  wrap.append(h('div.label', {}, h('span', { text: f.label }), isLocked ? lockButton(f.tier, 'field:' + f.id) : null), mk('name', 'Place', 'e.g. San Agustin Church'), mk('address', 'Address', 'Street, city'), mk('map', 'Map link (optional)', 'https://maps.app.goo.gl/…'),
    h('div.toggle-row', {}, h('span.name', { text: 'Hide this place from guests' }), h('span.switch', {}, hide, h('span'))),
    h('span.hint', { text: 'Hidden places are removed from the page, link previews, calendar files and maps.' }));
  return wrap;
}

function rsvpControls() {
  const r = S.draft.rsvp || {};
  const isLocked = locked('premium');
  const sw = (key, label) => { const i = h('input', { type: 'checkbox', checked: !!r[key], disabled: isLocked, onchange: () => { change((d) => { d.rsvp = { ...d.rsvp, [key]: i.checked }; }); } }); return h('div.toggle-row', {}, h('span.name', { text: label }), h('span.switch', {}, i, h('span'))); };
  const dl = h('input', { type: 'date', value: r.deadline || '', disabled: isLocked, onchange: () => change((d) => { d.rsvp = { ...d.rsvp, deadline: dl.value || null }; }) });
  const mp = h('select', { disabled: isLocked, onchange: () => change((d) => { d.rsvp = { ...d.rsvp, maxParty: +mp.value }; }) }, ...[1, 2, 3, 4, 5, 6, 8, 10].map((n) => h('option', { value: n, selected: n === (r.maxParty || 4), text: n + (n === 1 ? ' guest' : ' guests') })));
  const cap = h('input', { type: 'number', min: '1', max: '2000', value: r.capacity || '', placeholder: 'No limit', disabled: isLocked, onchange: () => change((d) => { d.rsvp = { ...d.rsvp, capacity: cap.value ? +cap.value : null }; }) });
  return h('fieldset.ed-group', {}, h('legend', {}, 'RSVP ', isLocked ? lockButton('premium', 'rsvp') : null),
    sw('enabled', 'Collect RSVPs'), sw('contact', 'Ask for email or phone'),
    h('div.ed-field', { style: { marginTop: '12px' } }, h('label', { text: 'Reply by' }), dl),
    h('div.ed-field', {}, h('label', { text: 'Most guests per reply' }), mp),
    h('div.ed-field', {}, h('label', { text: 'Total guest limit (optional)' }), cap),
    h('span.hint', { text: 'Only you see replies, in My studio. Guests never see the list.' }));
}

function stylePanel() {
  const out = [];
  const pals = T.palettes || [];
  if (pals.length) {
    out.push(h('fieldset.ed-group', {}, h('legend', { text: 'Page colors' }), h('div.swatches', { role: 'group', 'aria-label': 'Page colors' }, ...pals.map((p) => {
      const l = locked(p.tier);
      return h('button.swatch', { type: 'button', 'aria-pressed': String(S.draft.theme.palette === p.id), 'aria-label': p.label + (l ? ' (Premium)' : ''),
        onclick: () => { if (l) return tryLook(p.label, p.tier, 'colors', (d) => { d.theme.palette = p.id; }); change((d) => { d.theme.palette = p.id; }); rebuildControls(); } },
        h('i', { style: { background: `linear-gradient(135deg, ${p.swatch[0]} 0 55%, ${p.swatch[1]} 55%)` } }), p.label, l ? h('span.lock', {}, icon('lock', 13)) : null);
    }))));
  }
  for (const v of T.variants || []) out.push(variantControl(v));
  out.push(...storyGroups());
  const ty = T.typography || [];
  if (ty.length > 1) out.push(h('fieldset.ed-group', {}, h('legend', { text: 'Lettering' }), h('div.seg', {}, ...ty.map((x) => { const l = locked(x.tier);
    return h('button', { type: 'button', 'aria-pressed': String(S.draft.theme.typography === x.id), style: { fontFamily: `'${x.display}', serif`, fontSize: '18px' }, onclick: () => { if (l) return tryLook(x.label, x.tier, 'typography', (d) => { d.theme.typography = x.id; }); change((d) => { d.theme.typography = x.id; }); rebuildControls(); } }, x.label, l ? h('span.lock', {}, icon('lock', 13)) : null); }))));
  const lay = S.draft.layout;
  const lLocked = locked('premium');
  const scale = h('input', { type: 'range', min: '0.8', max: '1.25', step: '0.05', value: String(lay.scale), disabled: lLocked, 'aria-label': 'Name size', oninput: () => change((d) => { d.layout.scale = +scale.value; }, { key: 'scale' }) });
  const nud = (dx, dy, label, ic) => h('button.icon-btn', { type: 'button', 'aria-label': label, disabled: lLocked, onclick: () => { change((d) => { const n = d.layout.nudge; d.layout.nudge = [Math.max(-0.06, Math.min(0.06, +(n[0] + dx).toFixed(3))), Math.max(-0.06, Math.min(0.06, +(n[1] + dy).toFixed(3)))]; }); flashSafeArea(); } }, ic);
  out.push(h('fieldset.ed-group', {}, h('legend', {}, 'Layout ', lLocked ? lockButton('premium', 'layout') : null),
    h('div.ed-field', {}, h('div.label', { text: 'Text alignment' }), h('div.seg', {}, ...[['center', 'Centered'], ['left', 'Left']].map(([k, l]) => h('button', { type: 'button', disabled: lLocked, 'aria-pressed': String(lay.align === k), onclick: () => { change((d) => { d.layout.align = k; }); rebuildControls(); } }, l)))),
    h('div.ed-field', {}, h('div.label', { text: 'Name size' }), h('div.range', {}, h('small', { text: 'A' }), scale, h('strong', { text: 'A' }))),
    h('div.ed-field', {}, h('div.label', {}, h('span', { text: 'Position on the card' }), h('button.btn.sm.ghost', { type: 'button', disabled: lLocked, onclick: () => { change((d) => { d.layout.nudge = [0, 0]; }); } }, icon('reset', 16), 'Reset')),
      h('div.nudge', {}, nud(0, -0.01, 'Move text up', arrow('up')), nud(-0.01, 0, 'Move text left', arrow('left')), nud(0, 0, 'Show safe area', icon('crop', 18)), nud(0.01, 0, 'Move text right', arrow('right')), nud(0, 0.01, 'Move text down', arrow('down'))),
      h('span.hint', { text: 'Text stays inside the safe area of the art.' }))));
  const spLocked = locked('premium');
  out.push(h('fieldset.ed-group', {}, h('legend', {}, 'Opening speed ', spLocked ? lockButton('premium', 'timing') : null),
    h('div.seg', {}, ...[[0.75, 'Slower'], [1, 'Natural'], [1.25, 'Quicker']].map(([k, l]) => h('button', { type: 'button', disabled: spLocked, 'aria-pressed': String(S.draft.timing.speed === k), onclick: () => { change((d) => { d.timing.speed = k; }); rebuildControls(); } }, l)))));
  return out;
}

/* ───────────────── the 3D scene and the pages under the film ───────────────── */
const storyDraft = (d) => (d.story && d.story.pages ? d.story : (d.story = { look: null, paper: null, pages: {} }));
/** Writes one choice; what is the same as the design's own is left out, so it never asks for a plan. */
const setPage = (d, id, part, v) => { const s = storyDraft(d), own = { ...(s.pages[id] || {}) }; if (v === T.story.pages[id][part]) delete own[part]; else own[part] = v; if (Object.keys(own).length) s.pages[id] = own; else delete s.pages[id]; };
const setLook = (d, v) => { storyDraft(d).look = v === T.story.look ? null : v; }, setPaper = (d, v) => { storyDraft(d).paper = v === T.story.paper ? null : v; };
/** Options under the heading of the world they come from (Wedding, Christmas …); the ones without a world stand alone. */
const worlds = (list, opt) => [...new Set(list.map((x) => x.of || ''))].flatMap((w) => { const own = list.filter((x) => (x.of || '') === w).map(opt); return w ? h('optgroup', { label: w }, ...own) : own; });
/** The scene a draft's video plays in. */
const sceneOf = (d) => { const id = storyOf(T, d).look; return boot.books[(boot.story.look.find((x) => x.id === id) || {}).set || 'book'] || Object.values(boot.books)[0]; };
const storyCss = () => ($('link[href*="/css/story.css"]') ? Promise.resolve() : new Promise((done) => { const own = $('link[href*="/css/guest.css"]'), l = h('link', { rel: 'stylesheet', href: own.getAttribute('href').replace('guest.css', 'story.css') }); l.onload = l.onerror = () => done(); document.head.append(l); }));
/** Plays one page in the preview the way guests will see it; the rest of the page is simply open. */
async function playPage(id, draft = S.draft) {
  const [{ Story }] = await Promise.all([import('./renderer/story.js'), storyCss()]), screen = $('[data-screen]'), col = $('[data-blocks]'), host = col.parentElement; renderContent.cancel(); stopShow(); applyTheme($('[data-root]'), T, draft);
  col.replaceChildren(...renderBlocks(T, draft, S.media, { interactive: false })); const el = col.querySelector(`[data-page="${id}"]`); if (!el) { renderContent(); return toast('This page has nothing on it yet'); } const tab = el.closest('[role=tabpanel]'); if (tab && tab.hidden) { const b = document.getElementById(tab.getAttribute('aria-labelledby')); if (b) b.click(); }
  S.show = new Story(host, { template: T, draft, media: S.media, story: storyOf(T, draft), book: sceneOf(draft), root: screen, low: false, canSound: () => false, only: id, onOpen: (p) => { clearTimeout(curtain); curtain = setTimeout(() => showtime(false), p.burst === 'none' ? 1100 : 2700); } }).mount();
  if (document.body.classList.contains('sheet-open')) { showtime(true); clearTimeout(curtain); curtain = setTimeout(() => showtime(false), 14000); } requestAnimationFrame(() => S.show && S.show.goTo(id));
}
let curtain = 0;
/** On a phone the sheet steps aside while a page shows what it does, and comes back by itself (or with Edit). */
function showtime(on) { clearTimeout(curtain); if (on === document.body.classList.contains('showtime')) return; document.body.classList.toggle('showtime', on); peek(); }
function stopShow() { if (!S.show) return; S.show.destroy(); S.show = null; $('[data-blocks]').parentElement.querySelectorAll('.g-air').forEach((x) => x.remove()); }
function storyGroups() {
  const cat = boot.story, now = storyOf(T, S.draft), l = locked('premium'), label = (part, id) => (cat[part].find((x) => x.id === id) || {}).label, lockTo = () => (l ? lockButton('premium', 'story') : null);
  /** A locked choice is shown on the page and then put back; nothing is written to the draft. */
  const choose = (id, name, mutate) => { if (!l) { change(mutate); rebuildControls(); playPage(id); return; } const sample = clone(S.draft); mutate(sample); playPage(id, sample); if (endLook) endLook(); const note = toast('', { timeout: 0 }); note.classList.add('look'); const end = () => { clearTimeout(timer); note.remove(); endLook = null; applyTheme($('[data-root]'), T, S.draft); renderContent(); }, timer = setTimeout(end, 11000); endLook = end; note.replaceChildren(icon('preview'), h('span', { text: `${name} · just a look, not saved` }), h('button', { type: 'button', onclick: () => { end(); plans('story', 'premium'); } }, 'Get Premium')); };
  const film = Object.keys(cat.pages).find((id) => cat.pages[id].type === 'film'), out = [];
  const own = (list, id) => [...list.filter((x) => x.id === id), ...list.filter((x) => x.id !== id)], lockOn = (mine) => (l && !mine ? h('span.lock', {}, icon('lock', 13)) : null); // the design's own comes first
  if (film) out.push(h('fieldset.ed-group', {}, h('legend', {}, 'Where your video plays ', lockTo()), h('div.scenes', { role: 'group', 'aria-label': 'Where your video plays' }, ...own(cat.look, T.story.look).map((o) => h('button.scene-pick', { type: 'button', 'data-look': o.id, 'aria-pressed': String(now.look === o.id), onclick: () => choose(film, o.label, (d) => setLook(d, o.id)) }, h('img', { src: o.art, alt: '', loading: 'lazy', decoding: 'async', width: 360, height: 720 }), o.label, lockOn(o.id === T.story.look))))));
  out.push(h('fieldset.ed-group', {}, h('legend', {}, 'What the pages are made of ', lockTo()), h('div.swatches', { role: 'group', 'aria-label': 'What the pages are made of' }, ...own(cat.paper, T.story.paper).map((o) => h('button.swatch.art.sheet', { type: 'button', 'data-sheet': o.id, 'aria-pressed': String(now.paper === o.id), onclick: () => choose(($('[data-blocks] .g-card[data-page]') || { dataset: { page: film } }).dataset.page, o.label, (d) => setPaper(d, o.id)) }, h('i', { style: { background: o.swatch[0], boxShadow: `inset 0 0 0 6px ${o.swatch[1]}, inset 0 0 0 9px ${o.swatch[0]}` } }), o.label, lockOn(o.id === T.story.paper))))));
  const pick = (id, part, title) => { const p = cat.pages[id], list = cat[part].filter((x) => (part !== 'open' ? true : x.for ? x.for.includes(p.type) : p.type !== 'film')); if (list.length < 2) return null; const sel = h('select', { 'aria-label': `${p.name}: ${title}`, 'data-part': part, onchange: () => { const v = sel.value; if (l) sel.value = now.pages[id][part]; choose(id, label(part, v), (d) => setPage(d, id, part, v)); } }, ...worlds(list, (x) => h('option', { value: x.id, selected: x.id === now.pages[id][part], text: x.label }))); return h('label.ed-sub', {}, title, sel); };
  out.push(h('fieldset.ed-group.ed-pages', {}, h('legend', {}, 'How the pages open ', lockTo()), ...Object.entries(cat.pages).filter(([id]) => $(`[data-blocks] [data-page="${id}"]`) || S.draft.sections[(T.blocks.find((b) => b.id === id) || {}).section] !== false).map(([id, p]) => h('details.pg', { 'data-pg': id, open: S.openPage === id, ontoggle: (e) => { if (e.target.open) S.openPage = id; else if (S.openPage === id) S.openPage = null; } },
    h('summary', {}, h('span.thumb', {}, icon(BLOCK_ICON[p.type] || 'layer', 18)), h('span', {}, h('b', { text: p.name }), h('small', { text: [...new Set([label('open', now.pages[id].open), now.pages[id].air !== 'none' && label('air', now.pages[id].air), now.pages[id].burst !== 'none' && label('burst', now.pages[id].burst)].filter(Boolean))].join(', ') }))),
    h('div.pg-in', {}, pick(id, 'open', 'It opens as'), pick(id, 'air', 'Behind it'), pick(id, 'burst', 'Flies out when it opens'), h('button.btn.sm.secondary', { type: 'button', onclick: () => playPage(id) }, icon('play', 16), 'Play this page'))))));
  return out;
}

/** Art variants: real recoloured paper, satin, thread or capiz. Each option carries its own plan. */
function variantControl(v) {
  const chosen = S.draft.decor[v.id] || v.default;
  return h('fieldset.ed-group', {}, h('legend', { text: v.label }), h('div.swatches', { role: 'group', 'aria-label': v.label }, ...v.options.map((o) => {
    const tier = o.id === v.default ? 'free' : (o.tier || v.tier);
    const l = locked(tier);
    const set = (d) => { d.decor[v.id] = o.id; };
    return h('button.swatch.art' + (l ? '.locked' : ''), { type: 'button', 'aria-pressed': String(chosen === o.id), 'aria-label': o.label + (l ? ` (${tier === 'studio' ? 'Studio' : 'Premium'}: tap to look)` : ''),
      onclick: () => { if (l) return tryLook(o.label, tier, 'variant', set); change(set, { relayout: true }); rebuildControls(); } },
      h('i', { style: o.swatch ? { background: `linear-gradient(135deg, ${o.swatch[0]} 0%, ${o.swatch[0]} 34%, ${o.swatch[1]} 58%, ${o.swatch[0]} 100%)` } : {} }), o.label,
      l ? h('span.lock' + (tier === 'studio' ? '.studio' : ''), {}, icon('lock', 13)) : null);
  })));
}

function flashSafeArea() {
  const slot = Object.values(S.scene.slots).find((el) => !el.classList.contains('hidden'));
  if (!slot) return;
  const o = h('div.safe-overlay', { style: { left: slot.style.left, top: slot.style.top } });
  o.style.cssText = getComputedStyle(slot).cssText ? '' : '';
  const r = slot.getBoundingClientRect(), sr = S.scene.scene.getBoundingClientRect();
  Object.assign(o.style, { left: (r.left - sr.left) + 'px', top: (r.top - sr.top) + 'px', width: r.width + 'px', height: r.height + 'px' });
  S.scene.scene.append(o);
  setTimeout(() => o.remove(), 1200);
}

function layersPanel() {
  const out = [];
  const row = (label, checked, isLocked, tier, onToggle, extra = null, lead = null) => {
    const i = h('input', { type: 'checkbox', checked, disabled: isLocked, 'aria-label': (checked ? 'Hide ' : 'Show ') + label, onchange: () => onToggle(i.checked) });
    return h('li' + (checked ? '' : '.off'), {}, lead || icon(checked ? 'visible' : 'hidden', 18), h('span.name', { text: label }), extra, isLocked ? lockButton(tier, 'layers') : h('span.switch', {}, i, h('span')));
  };
  const secs = T.sections || [];
  if (secs.length) {
    const blocks = (T.blocks || []).filter((b) => b.section);
    const order = S.draft.blockOrder && S.draft.blockOrder.length ? S.draft.blockOrder : (T.blocks || []).map((b) => b.id);
    const move = (id, dir) => change((d) => { const o = (d.blockOrder && d.blockOrder.length ? d.blockOrder : (T.blocks || []).map((b) => b.id)).slice(); const i = o.indexOf(id); const j = i + dir; if (i < 0 || j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; d.blockOrder = o; });
    const reorderLocked = locked('premium');
    const items = secs.map((s) => {
      const b = blocks.find((x) => x.section === s.id);
      const extra = b && !reorderLocked ? h('span', { style: { display: 'flex', gap: '4px' } },
        h('button.icon-btn', { type: 'button', 'aria-label': 'Move ' + s.label + ' up', onclick: () => { move(b.id, -1); rebuildControls(); } }, icon('move-up', 16)),
        h('button.icon-btn', { type: 'button', 'aria-label': 'Move ' + s.label + ' down', onclick: () => { move(b.id, 1); rebuildControls(); } }, icon('move-down', 16))) : null;
      const ic = icon(BLOCK_ICON[b ? b.type : s.id] || 'layer', 18);
      return [order.indexOf(b ? b.id : '') , row(s.label, S.draft.sections[s.id] !== false, locked(s.tier), s.tier, (v) => { change((d) => { d.sections[s.id] = v; }); rebuildControls(); }, extra, h('span.thumb', {}, ic))];
    }).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    out.push(h('fieldset.ed-group', {}, h('legend', { text: 'Sections' }), h('ul.layer-list', {}, ...items), h('span.hint', { text: reorderLocked ? 'All of these are on your page. Premium can hide or move them.' : 'What you hide is not on the published page at all.' })));
  }
  const fx = T.effects || [];
  if (fx.length) {
    const on = (e) => (S.draft.effects[e.id] === undefined ? e.default !== false : S.draft.effects[e.id] !== false);
    out.push(h('fieldset.ed-group', {}, h('legend', { text: 'Effects' }), h('ul.layer-list', {}, ...fx.map((e) => {
      const l = locked(e.tier);
      const look = l && !on(e) ? h('button.btn.sm.ghost', { type: 'button', 'aria-label': 'Look at ' + e.label, onclick: () => { tryLook(e.label, e.tier, 'effects', (d) => { d.effects[e.id] = true; }); } }, 'Look') : null;
      return row(e.label, on(e), l, e.tier, (v) => { change((d) => { d.effects[e.id] = v; }); rebuildControls(); }, look, h('span.thumb', {}, icon('effects', 18)));
    }))));
  }
  return out;
}

const BLOCK_ICON = { film: 'play', countdown: 'timing', message: 'text', details: 'calendar', gallery: 'photo', rsvp: 'rsvp', signature: 'text', media: 'photo', tabs: 'dual-holiday', names: 'text', people: 'account' };

/* Free: the link is made for you when you publish, your name with a random ending, and it stays the same. Premium writes its own. */
const OCC = boot.occasion, HOST = OCC.base.replace(/^https?:\/\//, '').replace(/\/$/, ''), liveSlug = () => (S.project && S.project.link ? S.project.link.slug : '');
const linkLine = (name, end = '') => h('p.linkbox', {}, HOST + '/', h('b', { text: name }), end ? h('i', { text: end }) : null, '/' + OCC.suffix);
const ownLink = () => h('button.more-row', { type: 'button', onclick: () => plans('link') }, h('span', {}, h('b', { text: 'Choose your own link' }), h('small', { text: `${HOST}/${suggestSlug() || 'your-name'}/${OCC.suffix}` })), icon('lock', 18));
/** The address field with its live check. auto: our own suggestion may move to a free variation by itself. */
function slugField(value, onInput, auto = false) {
  const input = h('input', { id: 'f-slug', value, maxlength: '60', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Your link', 'aria-describedby': 'slug-state' }), state = h('p.slug-state', { id: 'slug-state', role: 'status' }), alts = h('div.alts'), offer = (list) => alts.replaceChildren(...(list || []).map((a) => h('button.chip', { type: 'button', onclick: () => { input.value = a; input.dispatchEvent(new Event('input')); } }, a))); let touched = !auto, typed = false;
  const check = debounce(async () => {
    const v = input.value.trim(); if (!v) { state.className = 'slug-state' + (typed ? ' bad' : ''); state.textContent = typed ? 'Type a link.' : 'Add the names first, or type your own.'; return; }
    try {
      const r = await api(`/api/slug-check?occasion=${OCC.key}&slug=${encodeURIComponent(v)}${S.project ? '&project=' + S.project.id : ''}&hint=${eventYear()}`);
      if (!r.available && !touched && (r.alternatives || []).length) { touched = true; input.value = r.alternatives[0]; onInput(input.value); check(); return; }
      state.className = 'slug-state ' + (r.available ? 'ok' : 'bad'); state.replaceChildren(icon(r.available ? 'check' : 'alert', 18), r.available ? `${HOST}/${r.slug}/${OCC.suffix} is yours` : r.reason || 'Not available'); offer(r.alternatives);
    } catch (e) { state.textContent = e.message; }
  }, 320);
  input.addEventListener('input', () => { touched = typed = true; const low = input.value.toLowerCase(); if (low !== input.value) { const at = input.selectionStart; input.value = low; input.setSelectionRange(at, at); } onInput(input.value.trim()); check(); }); check();
  return { el: h('div.ed-field', {}, h('div.slug-input', {}, h('span', { text: '/' }), input, h('span', { text: '/' + OCC.suffix })), state, alts), input, offer };
}
/** What a chat shows under the picture. Mirrors GuestView::shareMeta(). */
function shareTitle(t, d) {
  const f = d.fields, one = (k) => String(f[k] || '').trim(), names = !d.link.private;
  if (t.occasion === 'wedding') return names && one('partnerOne') && one('partnerTwo') ? `${one('partnerOne')} & ${one('partnerTwo')} are getting married 💍` : 'You’re invited to a wedding 💍';
  if (t.occasion === 'fun') { const from = one('myName' in f ? 'myName' : f.sender === 'her' ? 'herName' : 'hisName'); return names && from ? `${from} sent a magic ✨` : 'Someone sent you a magic ✨'; }
  if (t.occasion === 'christening') return names && one('childName') ? `You’re invited to ${one('childName')}’s christening 🕊️` : 'You’re invited to a christening 🕊️';
  const [what, sign] = { birthday: ['birthday surprise', '🎂'], christmas: ['Christmas surprise', '🎄'], newyear: ['New Year surprise', '🎆'], holidays: ['holiday surprise', '🎁'] }[t.occasion] || ['surprise', '💌'];
  return names && one('sender') ? `${one('sender')} sent you a ${what} ${sign}` : names && one('recipient') ? `A ${what} for ${one('recipient')} ${sign}` : `You have a ${what} ${sign}`;
}
function linkPanel() {
  const card = () => { const img = h('img', { src: T.art.base + 'social-og.jpg', alt: '', loading: 'lazy' }); if (T.play && !S.draft.link.private) pictureUrl().then((u) => { if (u) img.src = u; });
    return h('div.share-card', {}, img, h('div', {}, h('b', { text: shareTitle(T, S.draft) }), h('span', { text: HOST.split('/')[0] }))); };
  const show = h('input', { type: 'checkbox', checked: !S.draft.link.private, 'aria-label': 'Show the names in the link preview', onchange: () => { change((d) => { d.link.private = !show.checked; }); rebuildControls(); } }), own = can('premium') && !S.demo;
  return [
    h('fieldset.ed-group', {}, h('legend', { text: 'Your link' }), own ? slugField(S.draft.link.slug || liveSlug() || suggestSlug(), (v) => change((d) => { d.link.slug = v; }, { key: 'slug' })).el : linkLine(liveSlug() || suggestSlug() || 'your-name', liveSlug() ? '' : '-••••'),
      own ? null : h('p.hint', { text: liveSlug() ? 'This link stays the same when you publish changes.' : 'You get it when you publish: your name with a short random ending, so nobody can guess it.' })),
    own ? null : h('section.ed-more', {}, ownLink()),
    h('fieldset.ed-group', {}, h('legend', { text: 'In Messenger and Facebook' }), card(), h('div.toggle-row', {}, h('span.name', { text: 'Show the names here' }), h('span.switch', {}, show, h('span'))), h('span.hint', { text: 'This is what people see when you paste your link in a chat.' })),
    h('fieldset.ed-group', {}, h('legend', { text: 'How long it stays up' }), h('p.hint', { text: boot.policy })),
  ];
}

/* A Fun page's link picture ("Paolo sent a magic ✨"), drawn from the page: shown in the Link tab, sent before each publish. */
let picMemo = { key: '', url: '', blob: null };
async function linkPictureBlob() {
  const f = S.draft.fields, key = JSON.stringify([f.myName, f.yourName, (f.myPhotos || [])[0], (f.yourPhotos || [])[0], f.herName, f.hisName, f.sender, (f.herPhotos || [])[0], (f.hisPhotos || [])[0]]);
  if (picMemo.key === key && picMemo.blob) return picMemo.blob;
  const { linkPicture } = await import('./play/picture.js');
  const blob = await linkPicture({ template: T, draft: S.draft, media: S.media });
  if (picMemo.url) URL.revokeObjectURL(picMemo.url);
  picMemo = { key, blob, url: URL.createObjectURL(blob) };
  return blob;
}
const pictureUrl = () => linkPictureBlob().then(() => picMemo.url).catch(() => '');
async function sendLinkPicture() {
  if (!T.play || !S.project) return;
  try { const fd = new FormData(); fd.append('file', await linkPictureBlob(), 'picture.jpg'); await api(`/api/projects/${S.project.id}/picture`, { method: 'POST', form: fd, ownerKey: S.ownerKey }); }
  catch (e) { console.warn('The link picture was not sent', e); } // the design's own picture stands in
}

/* What the people who opened a Fun page chose: the creator reads it here, in My studio and by email. */
function answersPanel() {
  const when = (iso) => new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }), list = S.answers || [];
  const intro = !S.publishedOnce ? 'Publish your page and send the link. What they choose shows up here.' : list.length ? 'Newest first. Only you see these.' : 'Nobody has played it yet. When they do, what they chose shows up here' + (S.user ? ' and in your email.' : '.');
  return [h('fieldset.ed-group', {}, h('legend', { text: 'What they chose' }), h('p.hint', { text: intro }),
    ...(list.length ? [h('ul.ed-answers', {}, ...list.map((a) => h('li', {}, h('b', { text: a.summary }), h('small', { text: when(a.at) }))))] : []),
    ...(S.publishedOnce ? [h('button.btn.sm.secondary', { type: 'button', onclick: () => loadAnswers(true) }, icon('replay', 16), 'Check again')] : []))];
}
async function loadAnswers(manual = false) {
  if (!T.play || !S.project || !S.publishedOnce) return;
  try {
    const r = await api(`/api/projects/${S.project.id}`, { ownerKey: S.ownerKey }); S.answers = r.answers || [];
    const p = $('#panel-answers'); if (p) { p.replaceWith(panel('answers', answersPanel())); selectTab(S.tab); }
    if (manual) announce(S.answers.length ? `${S.answers.length} answers` : 'No answers yet');
  } catch (e) { if (manual) toast(e.message, { kind: 'err' }); }
}

/** Year of the template's event (or countdown), used to suggest "Jeo-&-Ghelee-2027" when a name is taken. */
function eventYear() {
  const f = T.fields.find((x) => x.type === 'event') || T.fields.find((x) => x.type === 'countdown');
  const v = f && S.draft.fields[f.id];
  return v && v.local ? v.local.slice(0, 4) : '';
}

function suggestSlug() {
  const pats = T.slugPatterns || ['{recipient}-from-{sender}', 'For-{recipient}', 'From-{sender}'];
  const ascii = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
  for (const p of pats) {
    let ok = true;
    const short = (v) => {
      if (v.length <= 18) return v;
      const w = v.split(/\s+/).find((x) => !/^\p{L}{1,4}\.$/u.test(x) && x.length >= 2);
      return w || v.split(/\s+/)[0];
    };
    const s = p.replace(/\{(\w+)\}/g, (_, k) => { const v = String(S.draft.fields[k] || '').trim().replace(/\s+/g, ' '); if (!v) ok = false; return short(v); });
    if (ok) return ascii(s).replace(/\s*&\s*/g, ' & ').replace(/[^A-Za-z0-9& -]+/g, ' ').trim().replace(/[\s-]+/g, '-').replace(/^[-&]+|[-&]+$/g, '').slice(0, 60).toLowerCase();
  }
  return '';
}

/* ───────────────── uploads ───────────────── */
/** @param keep the creator's photos this greeting goes on using (Free plan: the new one comes on top of these) */
function chooseFile(accept, done, keep = [], count = null) {
  const input = h('input', { type: 'file', accept, style: { display: 'none' } });
  document.body.append(input);
  input.addEventListener('change', () => { const f = input.files[0]; input.remove(); if (f) uploadFile(f, done, accept, keep, count); });
  input.click();
}

/** Photos from phones are far larger than any screen: shrink them here, which saves the creator's data and the guests' wait. */
async function shrink(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 900000 || !window.createImageBitmap) return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    if (k === 1 && file.size < 2500000) return file;
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close && bmp.close();
    const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
    const blob = await new Promise((r) => c.toBlob(r, type, 0.86));
    return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, '') + (blob.type === 'image/jpeg' ? '.jpg' : blob.type === 'image/webp' ? '.webp' : '.png'), { type: blob.type }) : file;
  } catch { return file; }
}

const mb = (n) => (n / 1048576 >= 10 ? Math.round(n / 1048576) : +(n / 1048576).toFixed(1)) + ' MB';

async function uploadFile(original, done, accept, keep = [], count = null) {
  const bar = h('i');
  const label = h('span', { text: `Preparing ${original.name}…` });
  const act = h('button', { type: 'button' }, 'Cancel');
  const t = toast('', { timeout: 0 });
  t.replaceChildren(icon('upload'), h('div', { style: { flex: '1', display: 'grid', gap: '6px' } }, label, h('div.progress', {}, bar)), act);
  const xhr = new XMLHttpRequest();
  let cancelled = false;
  const fail = (message, canRetry) => {
    t.classList.add('err'); t.setAttribute('role', 'alert');
    label.textContent = message; bar.parentElement.hidden = true;
    act.textContent = canRetry ? 'Retry' : 'Choose another';
    act.onclick = () => { t.remove(); canRetry ? uploadFile(original, done, accept, keep, count) : chooseFile(accept, done, keep, count); };
    setTimeout(() => t.remove(), 15000);
  };
  act.onclick = () => { cancelled = true; xhr.abort(); t.remove(); toast('Upload cancelled'); };
  const file = await shrink(original);
  if (cancelled) return;
  label.textContent = `Uploading ${file.name}…`;
  const kind = file.type.split('/')[0];
  const limit = boot.limits[kind];
  if (limit && file.size > limit.bytes) return fail(`${file.name} is ${mb(file.size)}. The limit is ${mb(limit.bytes)}.`, false);
  const q = boot.quota;
  if (q && q.max && q.used + file.size > q.max) return fail(`Not enough space: ${mb(q.used)} of ${mb(q.max)} is used. Delete a file in My studio first.`, false);
  const fd = new FormData(); fd.append('file', file);
  let to = '/api/media';
  if (!can('premium')) { // on Free the file belongs to this greeting, so the greeting has to exist first
    try { await ensureProject(); } catch (e) { return fail(e.message || 'Could not start your greeting.', true); }
    if (cancelled) return;
    to += `?project=${S.project.id}&keep=${keep.join(',')}` + (count ? `&count=${count.join(',')}` : ''); // count: on a Fun page, the photos already in this person's row
  }
  xhr.open('POST', at(to));
  if (S.ownerKey) xhr.setRequestHeader('X-Owner-Key', S.ownerKey);
  xhr.setRequestHeader('X-CSRF-Token', document.querySelector('meta[name="csrf-token"]').content);
  xhr.setRequestHeader('Accept', 'application/json');
  xhr.upload.onprogress = (e) => { if (e.lengthComputable) bar.style.width = Math.round((e.loaded / e.total) * 100) + '%'; };
  xhr.onload = () => {
    let d = null; try { d = JSON.parse(xhr.responseText); } catch {}
    if (xhr.status >= 200 && xhr.status < 300 && d && d.ok) {
      S.media.uploads[d.media.id] = d.media; boot.quota = d.quota || boot.quota; if (d.free) S.access.free = d.free;
      t.remove(); toast({ image: 'Your photo is ready', video: 'Your video is ready', audio: 'Your music is ready' }[d.media.kind]); done(d.media);
    } else if (d && d.error && d.error.code === 'unlock_needed') { // the pass ran out (another tab, or it expired): the pages first
      const x = d.error.details || {}; t.remove(); if (S.access.free) S.access.free.left = 0; rebuildControls(); unlockFirst(x.kind || kind.replace('image', 'photo'), S.lastAdd ? S.lastAdd.field : null);
    } else if (d && d.error && xhr.status === 402) {
      const x = d.error.details || {}; t.remove(); plans((x.reasons || [])[0] || 'uploads', x.needed);
    }
    else fail((d && d.error && d.error.message) || 'Upload failed.', xhr.status >= 500 || xhr.status === 429 || xhr.status === 408);
  };
  xhr.onerror = () => fail('Network problem while uploading. The file was not saved.', true);
  xhr.send(fd);
}

/* ───────────────── chrome: preview, publish, sheet ───────────────── */
function wireChrome() {
  $$('[data-preview]').forEach((b) => on(b, 'click', T.play ? () => { closeSheet(); S.scene.replay(); } : openPreview)); // a Fun page previews on its own stage
  $$('[data-publish]').forEach((b) => on(b, 'click', startPublish));
  on($('[data-save]'), 'click', () => saveNow({ manual: true }));
  $('[data-save]').hidden = !(can('premium') && S.user && !S.demo);
  on($('[data-undo]'), 'click', undo);
  on($('[data-redo]'), 'click', redo);
  on($('[data-play]'), 'click', () => { S.scene.replay(); });
  on($('[data-pose]'), 'click', (e) => {
    if (T.play) return S.scene.settleNow();
    const b = e.currentTarget;
    const closed = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(closed));
    if (closed) { S.scene.cancel(); S.scene.prepare().then(() => { S.scene.applyStaticPose('closed'); S.scene.setState('closed'); }); }
    else S.scene.settleNow();
  });
  on($('[data-device-toggle]'), 'click', (e) => {
    const b = e.currentTarget; const desk = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(desk));
    $('.ed-device').dataset.device = desk ? 'desktop' : 'phone';
    b.replaceChildren(icon(desk ? 'phone' : 'desktop', 18), desk ? 'Phone' : 'Desktop');
  });
  on($('[data-open-sheet]'), 'click', () => (document.body.classList.contains('showtime') ? showtime(false) : $('#ed-inspector').classList.contains('open') ? closeSheet() : openSheet()));
  on($('[data-close-sheet]'), 'click', closeSheet);
  on($('[data-panels]'), 'focusin', (e) => { const f = e.target.closest('[data-field]'); if (f) followField(f.dataset.field); });
  window.addEventListener('resize', debounce(peek, 120));
  document.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) { if (!/input|textarea/i.test(document.activeElement.tagName)) { e.preventDefault(); undo(); } }
    else if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { if (!/input|textarea/i.test(document.activeElement.tagName)) { e.preventDefault(); redo(); } }
    else if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); saveNow({ manual: true }); }
    else if (e.key === 'Escape' && $('#ed-inspector').classList.contains('open')) closeSheet();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && S.dirtySinceSave && canAutosave()) autosave.flush(); });
  window.addEventListener('blur', () => { if (S.dirtySinceSave && canAutosave()) autosave.flush(); });
  window.addEventListener('online', () => { if (S.dirtySinceSave && canAutosave()) saveNow(); });
}

const isPhone = () => matchMedia('(max-width: 1023px)').matches;
function openSheet() {
  if (!isPhone()) return;
  $('#ed-inspector').classList.add('open');
  document.body.classList.add('sheet-open');
  $('[data-open-sheet]').setAttribute('aria-expanded', 'true');
  $('[data-screen]').scrollTop = 0;
  peek();
}
function closeSheet() {
  if (!$('#ed-inspector').classList.contains('open')) return; showtime(false);
  $('#ed-inspector').classList.remove('open');
  document.body.classList.remove('sheet-open');
  const b = $('[data-open-sheet]'); b.setAttribute('aria-expanded', 'false'); b.focus();
  peek();
}

/** Where the card's centre sits inside the phone preview, ignoring the current slide. */
function focusPoint() {
  const dev = $('.ed-device'), m = new DOMMatrix(getComputedStyle(dev).transform);
  const d = dev.getBoundingClientRect(), k = m.a || 1, top = d.top - m.f, s = S.scene.scene.getBoundingClientRect();
  if (T.play) return { y: (s.top - d.top) / k + (0.42 * s.height) / k, h: (0.6 * s.height) / k, top, height: d.height / k }; // the names on the cover
  const f = T.scene.focus[S.scene.currentAspect()];
  return { y: (s.top - d.top) / k + ((f[1] + f[3] / 2) * s.height) / k, h: (f[3] * s.height) / k, top, height: d.height / k };
}

/** On phones the card stays in view above the open sheet: the preview slides (and shrinks a little if it must). */
function peek() {
  const dev = $('.ed-device'), sheet = $('#ed-inspector');
  if (!sheet.classList.contains('open') || document.body.classList.contains('showtime') || !isPhone()) { dev.style.transform = ''; return; }
  const p = focusPoint();
  const from = $('.ed-body').getBoundingClientRect().top, to = innerHeight - sheet.offsetHeight, room = to - from;
  const k = Math.max(0.6, Math.min(1, (room - 20) / p.h));
  dev.style.transformOrigin = '50% 0';
  dev.style.transform = `translateY(${Math.round(Math.min(0, from + room / 2 - p.top - p.y * k))}px) scale(${k.toFixed(3)})`;
}

/** Editing the message shows the message: the live page follows the field in focus. */
function followField(id) {
  if (T.play) return;
  const screen = $('[data-screen]');
  const onCard = Object.values(T.scene.slots || {}).some((s) => (s.lines || []).some((l) => new RegExp(`[{:|]${id}[}|]`).test(l.text)));
  const spec = onCard ? null : (T.blocks || []).find((b) => JSON.stringify(b).includes(`"${id}"`) || JSON.stringify(b).includes(`{${id}}`));
  const el = spec && $(`[data-blocks] [data-block="${spec.id}"]`);
  let top = 0;
  if (el) { const p = focusPoint(), e = el.getBoundingClientRect(), s = screen.getBoundingClientRect(), k = s.height / screen.clientHeight || 1; top = screen.scrollTop + (e.top - s.top) / k - Math.max(24, p.y - Math.min(e.height / k / 2, 150)); }
  screen.scrollTo({ top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

/** Full-screen guest preview of the unsaved working draft. */
function openPreview() {
  closeSheet();
  const opener = document.activeElement;
  const root = h('div.g-root.g-flow');
  applyTheme(root, T, S.draft);
  const stage = h('section.stage', { 'data-state': 'closed', 'aria-label': T.art.alt });
  const scroll = h('div.pv-scroll', {}, root);
  root.append(stage, h('div.g-sections', {}, h('div.g-col', {}, ...renderBlocks(T, S.draft, S.media, { interactive: false }))));
  let story = null; Promise.all([import('./renderer/story.js'), storyCss()]).then(([{ Story }]) => { if (wrap.isConnected) story = new Story(root.querySelector('.g-sections'), { template: T, draft: S.draft, media: S.media, story: storyOf(T, S.draft), book: sceneOf(S.draft), root: scroll, low: false, canSound: () => music.want }).mount(); });
  const close = () => { if (story) story.destroy(); scene.destroy(); stop(); music.pause({ remember: false }); wrap.remove(); document.body.style.overflow = ''; opener && opener.focus(); };
  const playBtn = h('button.tool', { type: 'button', 'aria-label': 'Replay the opening', onclick: () => scene.replay() }, icon('replay'));
  const skipBtn = h('button.tool', { type: 'button', 'aria-label': 'Skip the opening', onclick: () => scene.skip() }, icon('skip'));
  const soundBtn = h('button.tool', { type: 'button', 'aria-label': 'Sound', 'aria-pressed': 'false', hidden: !trackFor(T, S.draft, S.media), onclick: async () => { await music.toggle(); soundBtn.setAttribute('aria-pressed', String(music.playing)); soundBtn.replaceChildren(icon(music.playing ? 'sound' : 'mute')); } }, icon('mute'));
  const wrap = h('div.pv.ed-preview', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Preview' },
    scroll, h('div.pv-bar', {}, h('span.pv-title', {}, T.name, h('small', { text: 'Preview, not live yet' })), skipBtn, playBtn, soundBtn, h('button.tool', { type: 'button', 'aria-label': 'Close preview', onclick: close }, icon('close'))));
  document.body.append(wrap);
  document.body.style.overflow = 'hidden';
  const scene = new Scene(stage, { template: T, draft: S.draft, media: S.media, mode: 'preview' });
  const stop = startCountdowns(root);
  wrap.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  const audio = trackFor(T, S.draft, S.media);
  if (audio) { music.set(audio.url, audio.volume); music.play().then(() => { soundBtn.setAttribute('aria-pressed', String(music.playing)); soundBtn.replaceChildren(icon(music.playing ? 'sound' : 'mute')); }); }
  scene.prepare().then(() => scene.open());
  wrap.querySelector('.pv-bar .tool:last-child').focus();
  track('editor_preview', T.id);
}

/* ───────────────── publish ───────────────── */
async function startPublish() {
  closeSheet();
  if (S.demo) return plans('template', T.access);
  if (S.project && S.project.readOnly) return renderNotice();
  const missing = T.fields.filter((f) => f.required && ['text', 'textarea'].includes(f.type) && !String(S.draft.fields[f.id] || '').trim());
  if (missing.length) {
    const f = missing[0];
    selectTab('content'); openSheet();
    const el = $(`[data-field="${f.id}"] input, [data-field="${f.id}"] textarea`);
    if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); }
    toast(`Add ${f.label.toLowerCase()} before publishing.`, { kind: 'err' });
    return;
  }
  const own = can('premium'), err = h('p.err', { role: 'alert', hidden: true }), field = own ? slugField(S.draft.link.slug || liveSlug() || suggestSlug(), () => {}, !S.draft.link.slug && !liveSlug()) : null;
  const go = h('button.btn', { type: 'button' }, S.publishedOnce ? 'Publish changes' : 'Publish');
  const d = openDialog({
    title: S.publishedOnce ? 'Publish your changes?' : 'Ready to go live?',
    body: h('div', {}, h('p.muted', { text: S.publishedOnce ? 'The link stays the same. Everyone who has it sees the new version.' : 'This is your link. Only people you send it to can find it, and you can take it offline any time.' }),
      own ? field.el : linkLine(liveSlug() || suggestSlug() || 'your-name', liveSlug() ? '' : '-••••'), own || liveSlug() ? null : h('section.ed-more', {}, ownLink()), h('p.hint', { text: boot.policy }), err),
    footer: [h('button.btn.secondary', { type: 'button', onclick: () => d.close() }, 'Not yet'), go], initialFocus: go,
  });
  go.addEventListener('click', async () => {
    busy(go, true, 'Publishing…');
    err.hidden = true;
    S.opId = S.opId || 'op-' + uid(20); // reused on retry so a double publish yields one version
    try {
      const slug = own ? field.input.value.trim() : ''; if (own) S.draft.link.slug = slug;
      autosave.cancel(); // the publish request carries the full draft: no autosave may race it
      if (saving) await saving;
      await ensureProject();
      if (T.play) await Promise.race([sendLinkPicture(), new Promise((r) => setTimeout(r, 6000))]);
      const r = await api(`/api/projects/${S.project.id}/publish`, { method: 'POST', ownerKey: S.ownerKey, body: { draft: S.draft, baseRevision: canAutosave() ? S.revision : undefined, slug, operationId: S.opId } });
      autosave.cancel();
      S.opId = null; S.publishedOnce = true; S.dirtySinceSave = false; S.lastPublished = r.publication;
      S.revision = r.publication.revision; S.project.revision = r.publication.revision; S.project.link = { ...(S.project.link || {}), slug: r.publication.slug, url: r.publication.url, status: 'live' }; rebuildControls();
      clearRecovery();
      d.close();
      setStatus('Published', 'ok');
      sharePanel(r.publication);
    } catch (e) {
      busy(go, false);
      if (e instanceof ApiError && e.status === 402) { d.close(); return plans((e.details.reasons || [])[0], e.details.needed); }
      if (e instanceof ApiError && e.code === 'slug_taken') { S.opId = null; err.textContent = e.message; err.hidden = false; if (field) field.offer(e.details.alternatives); return; }
      if (e instanceof ApiError && e.code === 'stale_revision') { d.close(); return conflictDialog(e.details); }
      err.textContent = (e.message || 'Publishing failed.') + ' Your draft is safe; try again.'; err.hidden = false;
    }
  });
}

const whoLine = () => { const f = S.draft.fields, t = (k) => String(f[k] || '').trim(); if (T.play) return t('myName' in f ? 'myName' : f.sender === 'her' ? 'herName' : 'hisName') || T.name; return [t('partnerOne'), t('partnerTwo')].filter(Boolean).join(' & ') || t('childName') || t('sender') || T.name; };
function sharePanel(pub) {
  const edit = S.ownerKey ? location.origin + at(`/edit/${S.project.id}#k=${S.ownerKey}`) : null, view = madeView({ url: pub.url, kind: OCC.kind, complete: true, editUrl: edit, studioUrl: edit ? null : boot.urls.studio }, whoLine());
  view.append(...(T.play ? [] : [h('button.mk-copy.soft', { type: 'button', onclick: () => storyCover(pub) }, icon('download', 20), h('span', { text: 'Picture for your story' }))]), h('p.mk-fine', { text: pub.hostingEndsAt ? `It stays online until ${new Date(pub.hostingEndsAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}.` : pub.policy }));
  if (T.play) view.append(liveBox());
  if (!can('premium')) view.append(h('section.ed-more', {}, h('button.more-row', { type: 'button', onclick: () => plans('') }, h('span', {}, h('b', { text: 'Your own words, colors or music?' }), h('small', { text: 'See what each plan adds' })), icon('chevron', 18))));
  const d = openDialog({ title: 'It is live', body: view, footer: [h('button.btn.secondary', { type: 'button', onclick: () => d.close() }, 'Keep editing')], initialFocus: '.mk-copy' }); announce('Published. Your link is ready.');
}

/**
 * Fun pages, played together: a live room for two hours, its invite, and the creator's own side, which opens in a new
 * tab (Domain\Live, js/play/live.js). On a design made for two both play; on the others they play and you react.
 */
function liveBox() {
  const both = !!(T.play && T.play.live);
  const go = h('button.mk-copy.live', { type: 'button' }, icon('people', 20), h('span', { text: 'Play it live together' }));
  const box = h('section.ed-live', {}, h('p.mk-lead', {}, h('b', { text: 'Play it together, live. ' }), both ? 'You both play at the same time, each on your own phone.' : 'They play on their phone; you see it happen on yours and send reactions.'), go);
  go.addEventListener('click', async () => {
    busy(go, true);
    try {
      const r = await api(`/api/projects/${S.project.id}/live`, { method: 'POST', ownerKey: S.ownerKey, body: {} });
      track('live_open', T.id);
      const title = `Play with me, live: ${whoLine()}`;
      const send = h('button.mk-copy', { type: 'button' }, icon('send', 20), h('span', { text: '1. Send the invite' }));
      send.addEventListener('click', async () => {
        if (navigator.share) { navigator.share({ url: r.invite, title, text: title }).catch(() => {}); return; }
        try { await navigator.clipboard.writeText(r.invite); toast('Invite copied. Paste it in your chat.', { kind: 'ok' }); } catch { box.querySelector('.linkbox')?.focus(); }
      });
      const mine = h('a.mk-copy.soft', { href: r.host, target: '_blank', rel: 'noopener' }, icon('play', 20), h('span', { text: '2. Open your side' }));
      box.replaceChildren(h('p.mk-ok', {}, icon('check', 22), 'Live room open for 2 hours'),
        h('p.mk-lead', { text: 'Send the invite, then open your side and keep it open. The invite works for one person.' }),
        h('div.mk-link.linkbox', { tabindex: '0', 'aria-label': 'The invite' }, h('span', { text: r.invite.replace(/^https?:\/\//, '') })), send, mine);
    } catch (e) { busy(go, false); toast(e.message || 'The live room did not open. Try again.', { kind: 'err' }); }
  });
  return box;
}

/** Personalised 1080×1920 story cover drawn in the browser (no server render). */
async function storyCover(pub) {
  track('share_story', T.id);
  const img = new Image(); img.src = T.art.base + 'social-story.jpg'; await img.decode().catch(() => {});
  const c = document.createElement('canvas'), x = c.getContext('2d'), ty = (T.typography || []).find((t) => t.id === S.draft.theme.typography) || T.typography[0], ink = T.art.stageInk, size = Math.round(96 * (ty.size || 1)), face = `${ty.weight || 400} ${size}px "${ty.display}"`; c.width = 1080; c.height = 1920; x.drawImage(img, 0, 0, 1080, 1920);
  const g = x.createLinearGradient(0, 1080, 0, 1920); g.addColorStop(0, T.art.stageBg + '00'); g.addColorStop(0.62, T.art.stageBg + 'e6'); g.addColorStop(1, T.art.stageBg); x.fillStyle = g; x.fillRect(0, 1080, 1080, 840);
  await Promise.all([document.fonts.load(face), document.fonts.load('600 36px "Google Sans Flex"')]).catch(() => {}); x.fillStyle = ink; x.textAlign = 'center';
  const say = computed(T, S.draft, 'greetingText') || whoLine(); x.font = '600 38px "Google Sans Flex"'; x.fillText(T.coverEyebrow || T.name, 540, 1500); x.font = face; if ('letterSpacing' in x) x.letterSpacing = (ty.track || 0) * size + 'px'; wrapText(x, ty.caps ? say.toUpperCase() : say, 540, 1640, 940, size * 1.06); if ('letterSpacing' in x) x.letterSpacing = '0px';
  x.font = '500 32px "Google Sans Flex"'; x.globalAlpha = 0.82; x.fillText(pub.url.replace(/^https?:\/\//, ''), 540, 1830); x.globalAlpha = 1;
  c.toBlob((b) => { const a = h('a', { href: URL.createObjectURL(b), download: `${T.id}-story.png` }); document.body.append(a); a.click(); a.remove(); toast('Picture saved'); }, 'image/png');
}
function wrapText(x, text, cx, y, max, lh) {
  const words = String(text).split(/\s+/); let line = ''; const lines = [];
  for (const w of words) { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > max && line) { lines.push(line); line = w; } else line = t; }
  lines.push(line);
  lines.slice(0, 3).forEach((l, i) => x.fillText(l, cx, y + i * lh - (lines.length - 1) * lh / 2));
}

// Boot last, so every module-level constant above is initialised first.
aurora(0.8);
init().catch((e) => { console.error(e); toast('The editor could not start. Please refresh.', { kind: 'err', timeout: 0 }); });
