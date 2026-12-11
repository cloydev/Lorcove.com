// Runs a Fun page in a box: the guest page (js/play.js), the editor's stage and the gallery preview. The cover is markup
// the server drew (views/guest/play-cover.php); its names and photos follow the draft here ([data-bind], [data-photo]).
import { h, $, $$, on } from '../lib/dom.js';
import { music, trackFor } from '../renderer/audio.js';
import { shareLink } from '../lib/share.js';
import { Stage, sfx, context, anim, fadeIn, EASE, calm, burst } from './kit.js';

const GAMES = { videoke: () => import('./videoke.js'), huli: () => import('./huli.js'), pareho: () => import('./pareho.js'), flowers: () => import('./flowers.js'), date: () => import('./date.js'), knockout: () => import('./knockout.js'), claw: () => import('./claw.js'), treat: () => import('./treat.js'), quiz: () => import('./quiz.js'), sorry: () => import('./sorry.js'), scanner: () => import('./scanner.js'), flight: () => import('./flight.js'), tarot: () => import('./tarot.js'), arena: () => import('./arena.js'), goats: () => import('./goats.js'), meme: () => import('./meme.js'), champ: () => import('./champ.js') };

/** How the cover leaves when it is tapped: each design in its own world's way. at: the tap inside the cover and w, hh its
 * size, in the cover's own px. Only transform, opacity and clip-path move; with calm motion every cover simply fades. */
const EXITS = {
  // the bouquet closes into the tap like a bud
  flowers: (at, w, hh) => ({ kind: 'petal', colors: ['#ff8fab', '#ffc2d1', '#ffffff'], dur: 720, ease: EASE.in, frames: [{ clipPath: `circle(${Math.ceil(Math.hypot(w, hh))}px at ${at[0]}px ${at[1]}px)` }, { clipPath: `circle(0px at ${at[0]}px ${at[1]}px)` }] }),
  // the projector's shutter: the picture closes to a line of light
  date: () => ({ kind: 'star', colors: ['#ffd56b', '#ffffff'], dur: 620, ease: EASE.io, frames: [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(50% 0 50% 0)' }] }),
  // knocked out of the frame
  knockout: () => ({ kind: 'spark', colors: ['#ff4d6d', '#ffd166', '#ffffff'], dur: 640, ease: EASE.in, frames: [{ transform: 'none' }, { transform: 'translate(-5%, 1%) rotate(-3deg)', offset: 0.22 }, { transform: 'translate(118%, -14%) rotate(16deg)' }] }),
  // the prize drops down the chute
  claw: () => ({ kind: 'star', colors: ['#ff6fb5', '#7bdff2', '#ffe066'], dur: 700, ease: EASE.in, frames: [{ transform: 'none' }, { transform: 'translateY(-5%)', offset: 0.25 }, { transform: 'translateY(112%) rotate(4deg)' }] }),
  // the studio cuts away: an old television switching off
  quiz: () => ({ kind: 'confetti', colors: ['#ffd60a', '#ff4d8d', '#4cc9f0'], dur: 600, ease: EASE.io, frames: [{ transform: 'none', opacity: 1 }, { transform: 'scale(1, .006)', opacity: 1, offset: 0.55 }, { transform: 'scale(0, .006)', opacity: 0 }] }),
  // the cloche lifts
  treat: () => ({ kind: 'spark', colors: ['#f6d58e', '#ffffff'], dur: 760, ease: EASE.in, frames: [{ transform: 'none' }, { transform: 'translateY(-3%) rotate(-1.5deg)', offset: 0.25 }, { transform: 'translateY(-115%) rotate(-7deg)' }] }),
  // a wipe across the fogged window
  sorry: () => ({ kind: 'heart', colors: ['#ff8fa3', '#ffffff'], dur: 820, ease: EASE.io, frames: [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 0 100%)' }] }),
  // the scan line passes from top to bottom
  scanner: () => ({ kind: 'spark', colors: ['#5ef2d6', '#ffffff'], dur: 760, ease: 'cubic-bezier(.45,0,.55,1)', frames: [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(100% 0 0 0)' }] }),
  // the card turns over
  tarot: () => ({ kind: 'star', colors: ['#f2d27a', '#c7a2ff', '#ffffff'], dur: 600, ease: EASE.in, frames: [{ transform: 'perspective(900px) rotateY(0deg)', opacity: 1 }, { transform: 'perspective(900px) rotateY(-88deg)', opacity: 0.6 }] }),
  // take-off
  flight: () => ({ kind: 'spark', colors: ['#ffffff', '#9ad1ff'], dur: 820, ease: EASE.in, frames: [{ transform: 'none' }, { transform: 'translate(6%, -4%) rotate(-3deg)', offset: 0.3 }, { transform: 'translate(55%, -125%) rotate(-12deg) scale(.7)' }] }),
  // an impact zoom into the arena
  arena: () => ({ kind: 'spark', colors: ['#ffd166', '#ef476f', '#ffffff'], dur: 600, ease: EASE.in, frames: [{ transform: 'none', opacity: 1 }, { transform: 'scale(.95)', opacity: 1, offset: 0.2 }, { transform: 'scale(1.6)', opacity: 0 }] }),
  // the next post: swiped up out of the feed
  // the studio card flips up like a game-show title, hearts in its wake
  pareho: () => ({ kind: 'heart', colors: ['#ff2d87', '#ffd23f', '#19d3ff'], dur: 640, ease: EASE.in, frames: [{ transform: 'none', opacity: 1 }, { transform: 'scale(.95)', opacity: 1, offset: 0.2 }, { transform: 'perspective(900px) rotateX(72deg) translateY(-26%)', opacity: 0 }] }),
  // lightning: the whole card goes white for a breath, then the storm takes it
  huli: () => ({ kind: 'spark', colors: ['#ffd60a', '#cfe0ff', '#ffffff'], dur: 700, ease: EASE.io, frames: [{ filter: 'none', opacity: 1, transform: 'none' }, { filter: 'brightness(3) saturate(0)', opacity: 1, transform: 'scale(1.02)', offset: 0.12 }, { filter: 'brightness(.6)', opacity: 1, transform: 'scale(1.01)', offset: 0.3 }, { filter: 'brightness(2.2) saturate(0)', opacity: 0.9, transform: 'scale(1.04)', offset: 0.42 }, { filter: 'brightness(.4)', opacity: 0, transform: 'scale(1.1) rotate(-2deg)' }] }),
  // the TV switches off: down to a line of light, then out
  videoke: () => ({ kind: 'spark', colors: ['#ffd23f', '#ff4fa3', '#29d3ff'], dur: 620, ease: EASE.io, frames: [{ transform: 'none', filter: 'none', opacity: 1 }, { transform: 'scaleY(.012) scaleX(1.05)', filter: 'brightness(2.4)', opacity: 1, offset: 0.55 }, { transform: 'scaleY(.012) scaleX(0)', filter: 'brightness(3)', opacity: 0 }] }),
  meme: () => ({ kind: 'star', colors: ['#ffd400', '#ff4fa3', '#111111'], dur: 520, ease: EASE.io, frames: [{ transform: 'none' }, { transform: 'translateY(-110%)' }] }),
  // the barn stays shut: the cover fades into the same closed doors, which the first scene swings open
  goats: () => LEAVE(),
  // a jab, and the cover is gone
  champ: () => ({ kind: 'spark', colors: ['#ffc93c', '#fff3c4', '#e63946'], dur: 620, ease: EASE.in, frames: [{ transform: 'none' }, { transform: 'scale(.96)', offset: 0.18 }, { transform: 'translate(-120%, -6%) rotate(-10deg)' }] }),
};
/** A soft zoom out: the goats' cover, and any design without a way of its own. */
const LEAVE = () => ({ kind: 'spark', colors: ['#ffffff', '#ffe3a3'], dur: 650, ease: EASE.in, frames: [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.08)' }] });
/** Names and photos of the cover, from the draft. */
export function bind(root, ctx) {
  const say = { me: ctx.me, you: ctx.you, from: ctx.from, to: ctx.to, pair: `${ctx.me} & ${ctx.you}` };
  $$('[data-bind]', root).forEach((el) => { const v = say[el.dataset.bind]; if (v !== undefined && el.textContent !== v) el.textContent = v; });
  $$('[data-photo]', root).forEach((img) => {
    const [who, n] = img.dataset.photo.split(':'), list = who === 'from' ? ctx.fromPics : who === 'to' ? ctx.toPics : ctx.pics[who] || [], p = list[+n || 0];
    if (!p) { img.hidden = true; return; } img.hidden = false;
    if (img.getAttribute('src') !== p.src) { img.src = p.src; if (p.srcset) img.srcset = p.srcset; else img.removeAttribute('srcset'); }
    img.style.objectPosition = `${(p.focal[0] * 100).toFixed(1)}% ${(p.focal[1] * 100).toFixed(1)}%`;
  });
}

/**
 * Starts a page. mode: 'guest' sends answers; 'editor' and 'preview' never do. Returns { replay, destroy }.
 * opts.autoplay skips the cover (the editor's "Play" button).
 */
/**
 * The creator's surprise clips (Premium section "surprise": a greeting, a meme, a scream), full screen the moment the
 * cover is tapped, one after another, each from where the creator chose; then the game. Started inside the tap, so
 * they play with sound; Skip leaves at once.
 */
function surprise(root, clips, who) {
  return new Promise((done) => {
    const v = h('video.pl-sp-v', { playsinline: '', preload: 'auto' }); v.playsInline = true;
    const skip = h('button.pl-sp-skip', { type: 'button' }, h('span', { text: 'Skip' }), h('i', { text: '›', 'aria-hidden': 'true' }));
    const box = h('div.pl-surprise', { role: 'dialog', 'aria-label': `A surprise from ${who}` }, v, h('p.pl-sp-tag', { text: `A surprise from ${who}` }), skip);
    root.append(box);
    let i = 0, over = false;
    const end = () => { if (over) return; over = true; v.pause(); music.duck(false); anim(box, [{ opacity: 1 }, { opacity: 0 }], { duration: 350 }).then(() => box.remove()); done(); };
    const next = () => {
      if (i >= clips.length) return end();
      const c = clips[i++]; v.poster = c.poster || ''; v.src = c.src;
      v.play().catch(() => { v.muted = true; v.play().catch(next); }); // sound refused: still the picture
    };
    v.addEventListener('ended', next); v.addEventListener('error', next);
    on(skip, 'click', end);
    music.duck(true);
    next();
  });
}

export function start(root, data, { mode = 'guest', autoplay = false, onFinale = null } = {}) {
  const ctx = context(data, { mode, answerUrl: data.answerUrl || '', token: data.formToken || '' });
  // ?live=code: this page is played together, each on their own phone (live.js). The one invited plays as "you" and the
  // creator sees it happen and reacts; a design made for two (export const live = true) gives the creator a seat of its own.
  let live = null;
  const liveReady = mode === 'guest' && data.liveUrl && /[?&]live=/.test(location.search)
    ? import('./live.js').then((L) => {
      const room = L.roomFromUrl(); if (!room) return null;
      live = new L.Live({ url: data.liveUrl, token: data.formToken || '', room });
      ctx.live = live; ctx.seat = room.as;
      L.layer(root, live, { me: ctx.me, you: ctx.you });
      live.start(); on(window, 'pagehide', () => live.stop());
      return L;
    }).catch((e) => { console.error(e); return null; })
    : Promise.resolve(null);
  const post = ctx.send;
  ctx.send = (a) => { if (live && live.room.as === 'me') return Promise.resolve(); if (live) live.send('answer', a); return post(a); }; // the creator's own moves are not answers
  const cover = $('.pl-cover', root), stageEl = $('.pl-stage', root), fx = $('.pl-fx', root), end = $('.pl-end', root);
  bind(root, ctx);
  const tr = trackFor(data.template, data.draft, data.media); if (mode !== 'editor' && tr) music.set(tr.url, tr.volume);
  const tune = $('[data-sound]', root.ownerDocument);
  if (tune && tr) {
    const show = () => { tune.setAttribute('aria-pressed', String(music.playing)); tune.setAttribute('aria-label', music.playing ? 'Turn the music off' : 'Turn the music on'); tune.classList.toggle('on', music.playing); };
    music.on(show); on(tune, 'click', () => { sfx.wake(); music.toggle(); }); show();
  }
  const load = GAMES[ctx.game] ? GAMES[ctx.game]() : Promise.reject(new Error('unknown game'));
  let stage = null, run = 0, mod = null;

  const finale = (scene) => {
    const panel = end ? end.cloneNode(true) : h('div.pl-end');
    panel.hidden = false; panel.classList.add('in'); $$('[data-quick]', panel).forEach((f) => delete f.dataset.wired);
    if (!end || !$('[data-again]', panel)) panel.prepend(h('div.pl-row', {}, h('button.pl-btn.ghost', { type: 'button', 'data-again': '' }, h('span', { text: 'Play again' }))));
    scene.append(panel);
    on(panel, 'click', '[data-again]', () => replay());
    on(panel, 'click', '[data-share]', (e, b) => shareLink({ url: b.dataset.url, title: document.title }));
    if (mode === 'guest') import('../quick.js').then(({ wireQuick, madeMini }) => wireQuick(null, (view, d, form) => { form.replaceWith(view); view.tabIndex = -1; view.focus({ preventScroll: true }); }, madeMini)).catch(() => {});
    $$('[data-report]', panel).forEach((b) => on(b, 'click', () => { const d = $('#report-dialog'); if (d) d.showModal(); }));
    anim(panel, [{ transform: 'translateY(30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 800, delay: 300, easing: EASE.out });
    if (onFinale) onFinale(panel);
    if (live && live.room.as === 'you') live.send('end', {});
  };

  const go = async () => {
    const mine = ++run;
    mod = mod || await load;
    const L = await liveReady;
    if (mine !== run) return;
    stage = stage || new Stage(stageEl); stage.clear();
    root.dataset.state = 'playing';
    if (L && live && live.room.as === 'me' && !mod.live) { // the creator watches the other phone and reacts
      const s = stage.scene('lv-room'), v = L.seat(s, live, { me: ctx.me, you: ctx.you, title: (data.template && data.template.name) || '' });
      on(v.again, 'click', () => shareLink({ url: live.room.invite, title: document.title }));
      await stage.show(s, { how: 'fade' });
      return;
    }
    if (live && live.room.as === 'you' && !stage.told) { const show = stage.show.bind(stage); stage.told = true; stage.show = (s, o) => { live.send('scene', {}); return show(s, o); }; }
    try { await mod.play(ctx, stage, fx, { finale, alive: () => mine === run, live }); }
    catch (err) { if (mine === run) console.error(err); }
  };
  const replay = () => { sfx.stopAll(); fx.replaceChildren(); go(); };

  const open = (e) => {
    if (root.dataset.state !== 'cover') return;
    if (e) e.preventDefault();
    root.dataset.state = 'opening';
    sfx.wake(); if (tr && mode !== 'editor' && !music.muted) music.play(); // inside the tap: phones allow sound from here on
    if (tune && tr) tune.hidden = false;
    const r = root.getBoundingClientRect(), tapped = !!(e && e.clientX), at = tapped ? [e.clientX - r.left, e.clientY - r.top] : [r.width / 2, r.height * 0.6];
    const k = r.width ? cover.offsetWidth / r.width : 1; // the editor shows the page scaled down; the cover moves in its own px
    const ex = (EXITS[ctx.game] || LEAVE)([at[0] * k, at[1] * k], cover.offsetWidth, cover.offsetHeight);
    if (tapped && !calm()) burst(fx, at[0], at[1], { kind: ex.kind, n: 14, colors: ex.colors, power: 0.6 });
    const leave = calm() ? anim(cover, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }) : anim(cover, ex.frames, { duration: ex.dur, easing: ex.ease });
    leave.then(() => { cover.hidden = true; });
    if (ctx.surprise && ctx.surprise.length && mode !== 'editor') surprise(root, ctx.surprise, ctx.from).then(go); else go(); // the creator's clips first
  };
  if (cover) { on(cover, 'click', open); on(cover, 'keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') open(e); }); }
  if (autoplay || !cover) { if (cover) cover.hidden = true; go(); }
  return {
    ctx, replay, open,
    update(next) { Object.assign(data, next); const c = context(data, { mode }); Object.assign(ctx, c); bind(root, ctx); },
    destroy() { run++; sfx.stopAll(); if (stage) stage.clear(); fx.replaceChildren(); },
    /** Back to the first screen (the editor's "Show the cover"). */
    cover() { run++; sfx.stopAll(); if (stage) stage.clear(); fx.replaceChildren(); if (cover) { cover.getAnimations().forEach((a) => a.cancel()); cover.hidden = false; } root.dataset.state = 'cover'; },
  };
}
