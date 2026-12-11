// Videoke Para Sa'yo: the one who made it reserved a song on a videoke machine. The guest dials 143 on the remote, the
// TV wakes, and the singer's own clip plays from the second they chose (or their photos are the music video over the
// machine's cheesy backing track). The dedication lights up word by word like karaoke lyrics while the guest claps,
// swoons or calls it sintunado; then the scoring screen rolls, lands on 87, says "recount" and settles on 100.
// No song lyrics are shown: the words on screen are the creator's own.
import { h, on } from '../lib/dom.js';
import { music } from '../renderer/audio.js';
import { anim, wait, words, rise, fadeIn, EASE, calm, burst, buzz, sfx, photo, stories, rnd, fit, centre } from './kit.js';

const CODE = ['1', '4', '3'];
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '★', '0', '#'];

export async function play(ctx, stage, fx, { finale, alive }) {
  const S = { ctx, stage, fx, alive, claps: 0, kilig: 0, sinta: 0, encore: false, clip: serenade(ctx) };
  await dial(S);
  for (;;) {
    if (!alive()) return;
    await sing(S);
    if (!(await score(S))) break;
    S.encore = true;
  }
  ctx.send({ claps: S.claps, kilig: S.kilig, sintunado: S.sinta, encore: S.encore, score: 100 });
  await reel(S);
  await theEnd(S, finale);
}

/** The singer's own clip (field "serenade"), from where they chose; null: their photos are the music video. */
function serenade(ctx) {
  const v = ctx.D.fields.serenade, M = ctx.M || {};
  if (!v || v.source === 'none') return null;
  const m = v.source === 'stock' ? (M.stock || {})[v.id] : (M.uploads || {})[v.id];
  return m && m.url ? { src: m.url + (v.start > 0 ? '#t=' + v.start : ''), start: +v.start || 0, poster: m.poster || '' } : null;
}

const song = (ctx) => ctx.text('song') || 'Kanta Para Sa’yo';

/** The room, the TV and the machine: every scene is in the same sala. */
function room(cls) {
  const lights = h('div.vk-lights', { 'aria-hidden': 'true' }, ...Array.from({ length: 9 }, (_, i) => h('i', { style: { '--i': i, '--y': (4 * (1 - ((i - 4) / 4) ** 2)).toFixed(2) } }))); // the wire sags in the middle
  return [h('i.vk-wall', { 'aria-hidden': 'true' }), lights, h('i.vk-floor', { 'aria-hidden': 'true' }), h(`div.vk-tv${cls ? '.' + cls : ''}`, {}, h('div.vk-glass'), h('i.vk-scan', { 'aria-hidden': 'true' }))];
}

// ── Dial 143 on the machine ─────────────────────────────────────────────────────────────────────────────────────
async function dial(S) {
  const { ctx, stage } = S;
  const s = stage.scene('vk-dial');
  const [wall, lights, floor, tv] = room('off');
  const led = h('p.vk-led', { 'aria-live': 'polite' }, h('span', { text: '- - -' }));
  const keys = KEYS.map((k) => h('button.vk-key', { type: 'button', 'data-k': k, 'aria-label': `Key ${k}` }, h('b', { text: k })));
  const startBtn = h('button.vk-start', { type: 'button', disabled: true }, h('span', { text: 'START' }));
  const pad = h('div.vk-pad', { role: 'group', 'aria-label': 'Videoke remote' }, ...keys);
  const hint = h('p.vk-hint', {}, 'Dial ', h('b', { text: '1 · 4 · 3' }), ' then START');
  const who = h('p.vk-who', {}, h('small', { text: 'Song reserved by' }), h('b', { text: ctx.from }));
  const box = h('div.vk-machine', {}, h('p.vk-brand', { 'aria-hidden': 'true' }, h('b', { text: 'VIDEOKE' }), h('i', { text: '♪' })), led, pad, startBtn);
  s.append(wall, lights, floor, tv, who, box, hint);
  [who, box, hint].forEach((x) => (x.style.opacity = 0));
  // listen before the buttons show
  let typed = [];
  const glow = () => { keys.forEach((k) => k.classList.toggle('next', typed.length < 3 && k.dataset.k === CODE[typed.length])); };
  const done = new Promise((resolve) => {
    on(pad, 'click', '[data-k]', (e, b) => {
      if (typed.length >= 3) return;
      const k = b.dataset.k; sfx.key(); buzz(6);
      anim(b.firstChild, [{ transform: 'scale(.86)' }, { transform: 'none' }], { duration: 180, fill: 'none' });
      if (k !== CODE[typed.length]) {
        typed = []; led.firstChild.textContent = 'ERR'; led.classList.add('err'); sfx.boo();
        hint.replaceChildren('Hindi ’yan. ', h('b', { text: '143' }), ' ang kanta natin.');
        setTimeout(() => { led.classList.remove('err'); led.firstChild.textContent = '- - -'; glow(); }, 900);
        return;
      }
      typed.push(k);
      led.firstChild.textContent = [...typed, ...Array(3 - typed.length).fill('-')].join(' ');
      glow();
      if (typed.length === 3) {
        led.firstChild.textContent = '1 4 3 ♥'; sfx.ding();
        hint.replaceChildren(h('b', { text: '143' }), ' = I love you. Now press START.');
        startBtn.disabled = false; startBtn.classList.add('go');
      }
    });
    on(startBtn, 'click', () => {
      if (startBtn.disabled) return;
      startBtn.disabled = true; sfx.zip(); buzz(14);
      unlock(S); // inside the tap: the singer's clip may speak later
      resolve();
    });
  });
  await stage.show(s, { how: 'fade' });
  anim(tv, [{ transform: 'translateY(-4%) scale(.97)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 900, easing: EASE.out });
  await wait(300); who.style.opacity = ''; fadeIn(who, { y: 10 });
  await wait(250); box.style.opacity = ''; anim(box, [{ transform: 'translateY(18%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 800, easing: EASE.spring });
  await wait(450); hint.style.opacity = ''; fadeIn(hint, { y: 8 }); glow();
  await done;
  // the TV wakes: a line of light opens into the blue screen
  tv.classList.remove('off'); tv.classList.add('on');
  const card = h('div.vk-now', {}, h('p.vk-no', {}, h('small', { text: 'No.' }), h('b', { text: '143' })), h('p.vk-title', { text: song(ctx) }), h('p.vk-for', {}, `${ctx.from} `, h('i', { text: '→' }), ` ${ctx.to}`));
  tv.querySelector('.vk-glass').append(card);
  await anim(tv.querySelector('.vk-glass'), [{ transform: 'scaleY(.006) scaleX(.6)', filter: 'brightness(4)' }, { transform: 'scaleY(.006) scaleX(1)', filter: 'brightness(3)', offset: 0.35 }, { transform: 'none', filter: 'none' }], { duration: calm() ? 300 : 700, easing: EASE.out });
  await wait(1700);
}

/** Inside the START tap: let the clip's video element speak later (iPhone allows sound only from a tap). */
function unlock(S) {
  if (!S.clip) return;
  const v = h('video.vk-vid', { playsinline: '', preload: 'auto' }); v.playsInline = true; v.src = S.clip.src; if (S.clip.poster) v.poster = S.clip.poster;
  S.vid = v;
  v.play().then(() => { v.pause(); try { v.currentTime = S.clip.start; } catch { /* not seekable yet */ } }).catch(() => { v.muted = true; S.mutedClip = true; });
}

// ── The song: the clip or the photos, the dedication as karaoke, the claps ─────────────────────────────────────
async function sing(S) {
  const { ctx, stage, fx } = S;
  const s = stage.scene('vk-sing');
  const [wall, lights, floor, tv] = room('on');
  const glass = tv.querySelector('.vk-glass');
  const head = h('p.vk-bar', {}, h('b', { text: '143' }), h('span', { text: song(ctx) }), h('i', { text: `♪ ${ctx.from}` }));
  const lines = [ctx.text('line1'), ctx.text('line2')].filter(Boolean);
  const lyr = h('div.vk-lyrics', { 'aria-live': 'off' }, ...lines.map((t) => h('p', {}, ...t.split(/\s+/).map((w) => h('span', { text: w + ' ' })))));
  let mv;
  if (S.clip) {
    const v = S.vid || h('video.vk-vid', { playsinline: '', src: S.clip.src }); v.playsInline = true;
    mv = h('div.vk-mv', {}, v);
  } else {
    const pics = [...ctx.pics.me, ...ctx.pics.you].filter(Boolean);
    mv = h('div.vk-mv.slides', {}, ...pics.map((p, i) => h('div.vk-slide', {}, photo(p, '', i < ctx.pics.me.length ? ctx.me : ctx.you))));
  }
  // the photos take turns, slowly pushing in, like the scenery behind videoke lyrics
  const slides = [...mv.querySelectorAll('.vk-slide')]; let turn = 0, slideTimer = 0;
  if (slides.length) { slides[0].classList.add('on'); if (slides.length > 1) slideTimer = setInterval(() => { slides[turn % slides.length].classList.remove('on'); turn++; slides[turn % slides.length].classList.add('on'); }, 3600); }
  glass.append(mv, head, lyr);
  const counts = { clap: h('b', { text: '0' }), kilig: h('b', { text: '0' }), sinta: h('b', { text: '0' }) };
  const rx = (id, emo, label) => h('button.vk-rx', { type: 'button', 'data-rx': id, 'aria-label': label }, h('i', { text: emo, 'aria-hidden': 'true' }), h('span', { text: label }), counts[id]);
  const bar = h('div.vk-rxs', { role: 'group', 'aria-label': 'React to the song' }, rx('clap', '👏', 'Palakpakan'), rx('kilig', '💖', 'Kilig'), rx('sinta', '😂', 'Sintunado'));
  const next = h('button.pl-btn.vk-next', { type: 'button', hidden: true }, h('span', { text: 'Score na! 💯' }));
  const sound = S.clip && S.mutedClip ? h('button.vk-sound', { type: 'button' }, '🔊 Tap for sound') : null;
  s.append(wall, lights, floor, tv, bar, next, ...(sound ? [sound] : []));
  // listen before anything shows
  on(bar, 'click', '[data-rx]', (e, b) => {
    const id = b.dataset.rx, emo = b.firstChild.textContent;
    if (id === 'clap') { S.claps++; sfx.clap(); } else if (id === 'kilig') { S.kilig++; sfx.kiss(); } else { S.sinta++; sfx.whiff(); }
    counts[id].textContent = String(id === 'clap' ? S.claps : id === 'kilig' ? S.kilig : S.sinta);
    buzz(8);
    const [x, y] = centre(b, stage);
    const f = h('span.vk-fly', { text: emo, 'aria-hidden': 'true' }); f.style.left = `${x}px`; f.style.top = `${y}px`; fx.append(f);
    anim(f, [{ transform: 'translate(-50%, -50%) scale(.6)', opacity: 1 }, { transform: `translate(calc(-50% + ${rnd(-40, 40)}px), calc(-50% - ${rnd(160, 260)}px)) scale(1.3)`, opacity: 0 }], { duration: calm() ? 500 : 1300, easing: EASE.out }).then(() => f.remove());
    if (id === 'sinta' && S.sinta === 3) toast(s, 'Sintunado pero buong puso 🥹');
  });
  let ended = false;
  const finish = new Promise((resolve) => {
    on(next, 'click', () => { ended = true; resolve(); });
    if (sound) on(sound, 'click', () => { const v = mv.querySelector('video'); v.muted = false; v.play().catch(() => {}); S.mutedClip = false; sound.remove(); });
  });
  await stage.show(s, { how: 'fade' });
  // the clip plays from the chosen second with the music stepping back; or the photos, over the music
  const v = mv.querySelector('video');
  let clipDone = Promise.resolve();
  if (v) {
    music.duck(true);
    try { if (S.clip.start && Math.abs(v.currentTime - S.clip.start) > 1) v.currentTime = S.clip.start; } catch { /* seeks when it can */ }
    v.muted = !!S.mutedClip;
    v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
    clipDone = new Promise((r) => { v.addEventListener('ended', r, { once: true }); v.addEventListener('error', r, { once: true }); });
  }
  // the dedication, word by word, like the machine's lyrics
  const karaoke = (async () => {
    for (const p of lyr.children) {
      p.classList.add('now');
      for (const w of p.children) { if (ended) return; w.classList.add('lit'); await wait(calm() ? 260 : 420); }
      await wait(900); p.classList.remove('now'); p.classList.add('sung');
    }
  })();
  await wait(4500);
  next.hidden = false; anim(next, [{ transform: 'translateY(12px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500, easing: EASE.out });
  await Promise.race([finish, v ? clipDone : Promise.all([karaoke, wait(12000)])]);
  ended = true; clearInterval(slideTimer);
  if (v) { v.pause(); music.duck(false); }
}

/** A short line over the scene. */
function toast(s, text) {
  const t = h('p.vk-toast', { text }); s.append(t);
  anim(t, [{ transform: 'translate(-50%, 10px)', opacity: 0 }, { transform: 'translate(-50%, 0)', opacity: 1, offset: 0.15 }, { transform: 'translate(-50%, 0)', opacity: 1, offset: 0.85 }, { transform: 'translate(-50%, -6px)', opacity: 0 }], { duration: 2400, fill: 'none' }).then(() => t.remove());
}

// ── The scoring screen: 87… recount… 100 ──────────────────────────────────────────────────────────────────────
async function score(S) {
  const { ctx, stage, fx } = S;
  const s = stage.scene('vk-score');
  const [wall, lights, floor, tv] = room('on');
  const glass = tv.querySelector('.vk-glass');
  const num = h('p.vk-num', { 'aria-live': 'polite' }, h('b', { text: '00' }));
  const word = h('p.vk-word', { text: 'Your score' });
  glass.append(h('p.vk-bar', {}, h('b', { text: '143' }), h('span', { text: song(ctx) })), word, num);
  const sub = h('p.vk-sub', { text: '' });
  const again = h('button.pl-btn.ghost.vk-again', { type: 'button' }, h('span', { text: 'Encore! 🎤' }));
  const go = h('button.pl-btn.vk-go', { type: 'button' }, h('span', { text: 'Next ›' }));
  const row = h('div.pl-row.vk-row', {}, again, go);
  s.append(wall, lights, floor, tv, sub, row);
  sub.style.opacity = 0; row.style.opacity = 0; row.inert = true;
  const choice = new Promise((r) => { on(again, 'click', () => r(true)); on(go, 'click', () => r(false)); });
  await stage.show(s, { how: 'fade' });
  const roll = async (to, ms) => {
    const t0 = performance.now();
    if (!calm()) for (let k = 0; k < Math.floor(ms / 70); k++) sfx.noise(0.05, { f0: 190, f1: 150, q: 0.8, vol: 0.1 + k * 0.003, at: k * 0.07 });
    while (performance.now() - t0 < ms) { num.firstChild.textContent = String(Math.floor(rnd(10, 99))); await wait(calm() ? 160 : 60); }
    num.firstChild.textContent = String(to);
  };
  await roll(87, 2000);
  word.textContent = 'Galing!'; sfx.ding();
  await wait(1100);
  word.textContent = 'Teka… recount 🤔'; num.classList.add('shake'); sfx.boo(); buzz(20);
  await wait(1100); num.classList.remove('shake');
  await roll(100, 1600);
  word.textContent = 'PERFECT!'; num.classList.add('win');
  sfx.cheer(); [523, 659, 784, 1047].forEach((f, i) => sfx.tone('square', f, f, 0.16, 0.08, i * 0.12)); buzz([20, 40, 20]);
  const [cx, cy] = centre(num, stage); burst(fx, cx, cy, { kind: 'confetti', n: 60, colors: ['#ffd23f', '#ff4fa3', '#29d3ff', '#ffffff'], power: 1.4 });
  sub.textContent = `Para sa’yo, ${ctx.to}. Kahit sintunado. 💯`;
  sub.style.opacity = ''; fadeIn(sub, { y: 8 });
  await wait(700); row.style.opacity = ''; row.inert = false; fadeIn(row, { y: 10 });
  return choice;
}

// ── The Premium reel ─────────────────────────────────────────────────────────────────────────────────────────
async function reel(S) {
  const { ctx, stage } = S;
  if (!ctx.reel) return;
  const items = [{ type: 'title', text: 'Behind the song', sub: `${ctx.me} & ${ctx.you}` }];
  for (let i = 0; i < 3; i++) {
    if (ctx.videos[i]) items.push(ctx.videos[i]);
    if (ctx.pics.me[i]) items.push({ type: 'image', ...ctx.pics.me[i], alt: ctx.me });
    if (ctx.pics.you[i]) items.push({ type: 'image', ...ctx.pics.you[i], alt: ctx.you });
  }
  if (items.length < 3) return;
  const s = stage.scene('vk-reel'), st = stories(items, { cls: 'vk-st', label: 'Behind the song', titleMs: 2000 });
  s.append(st);
  await stage.show(s, { how: 'fade' });
  await st.play(); st.stop();
}

// ── The last word, on a little stage ───────────────────────────────────────────────────────────────────────────
async function theEnd(S, finale) {
  const { ctx, stage } = S;
  const s = stage.scene('vk-end');
  const two = h('div.vk-duo', {}, h('figure.vk-p1', {}, photo(ctx.pics.me[0], '', ctx.me), h('figcaption', { text: `🎤 ${ctx.me}` })), h('figure.vk-p2', {}, photo(ctx.pics.you[0], '', ctx.you), h('figcaption', { text: `💖 ${ctx.you}` })));
  const head = words('Salamat sa pakikinig.', 'h2', 'vk-e1');
  const msg = ctx.text('message').split(/\n+/).filter(Boolean).map((t) => words(t, 'p', 'vk-e2'));
  const sign = h('p.vk-sign', { text: `— ${ctx.from}` });
  const box = h('div.vk-ebox', {}, head, ...msg, sign);
  s.append(h('i.vk-spot', { 'aria-hidden': 'true' }), two, box);
  [two, head, sign, ...msg].forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how: 'fade' });
  two.style.opacity = ''; anim(two, [{ transform: 'translateY(20px) scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 900, easing: EASE.spring });
  sfx.chime();
  await wait(500); head.style.opacity = ''; fit(head); await rise(head, { stagger: 80 });
  for (const m of msg) { m.style.opacity = ''; await rise(m, { stagger: 40, dur: 600 }); }
  sign.style.opacity = ''; await fadeIn(sign, { y: 6 });
  finale(s);
  // on a Free guest link the end panel covers the lower half: the duo and the words move up out of its way
  const end = s.querySelector('.pl-end');
  if (end) { await wait(400); const lift = Math.max(0, box.getBoundingClientRect().bottom - end.getBoundingClientRect().top + 12); if (lift > 0) { s.classList.add('lifted'); anim(s.querySelector('.vk-wrap') || box, [{ transform: 'none' }, { transform: `translateY(${-lift}px)` }], { duration: 600, easing: EASE.out }); anim(two, [{ transform: 'none' }, { transform: `translateY(${-lift}px) scale(.86)` }], { duration: 600, easing: EASE.out }); } }
}
