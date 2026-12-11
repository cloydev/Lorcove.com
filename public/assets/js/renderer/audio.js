// One music track per page. Starts only from a user gesture; respects a remembered mute.
class Music {
  constructor() {
    this.el = null; this.src = ''; this.volume = 0.7; this.want = false; this.fadeRaf = 0; this.subs = new Set(); this.blocked = this.ducked = false;
    document.addEventListener('visibilitychange', () => {
      if (!this.el) return;
      if (document.hidden) { this.el.pause(); }
      else if (this.want) { this.el.play().catch(() => {}); }
    });
  }

  get muted() { try { return sessionStorage.getItem('lc-sound') === 'off'; } catch { return false; } }
  set muted(v) { try { sessionStorage.setItem('lc-sound', v ? 'off' : 'on'); } catch {} }
  get playing() { return !!(this.el && !this.el.paused && this.want); }
  get available() { return !!this.src; }

  set(src, volume = 0.7) {
    this.volume = Math.max(0, Math.min(1, volume));
    if (src === this.src) { if (this.el) this.el.volume = this.volume; return; }
    this.stop();
    this.src = src || '';
    if (!src) { this.emit(); return; }
    this.el = new Audio();
    this.el.preload = 'none';
    // #t=42 (trackFor): the song opens on the creator's chosen line, and comes back to that line when it ends
    const at = /#t=(\d+(?:\.\d+)?)/.exec(src), start = at ? +at[1] : 0;
    this.el.loop = !start;
    if (start) { const el = this.el; el.addEventListener('ended', () => { if (this.el !== el || !this.want) return; el.currentTime = start; el.play().catch(() => {}); }); }
    this.el.src = src;
    this.el.volume = 0;
    this.el.addEventListener('playing', () => this.emit());
    this.el.addEventListener('pause', () => this.emit());
    this.emit();
  }

  /** Call inside a click/tap handler. Resolves false when the browser blocks playback. */
  async play({ fadeMs = 900 } = {}) {
    if (!this.el) return false;
    this.want = true; this.muted = false;
    try {
      this.el.volume = 0;
      await this.el.play();
      this.blocked = false;
      this.fade(this.volume, fadeMs);
      this.emit();
      return true;
    } catch {
      this.want = false; this.blocked = true; this.emit();
      return false;
    }
  }

  pause({ remember = true } = {}) {
    this.want = false;
    if (remember) this.muted = true;
    if (!this.el) return;
    this.fade(0, 250, () => this.el && this.el.pause());
    this.emit();
  }

  toggle() { return this.playing ? (this.pause(), false) : this.play(); }

  /** Steps back while a video speaks. Where a page may not set the volume (iPhone) the music pauses instead. */
  duck(on) {
    if (this.ducked === on) return; this.ducked = on; if (!this.el || !this.want) return;
    if (on) this.fade(this.volume * 0.1, 500, () => { if (this.ducked && this.el && this.el.volume > this.volume * 0.5) this.el.pause(); });
    else { if (this.el.paused) this.el.play().catch(() => {}); this.fade(this.volume, 900); }
  }

  setVolume(v) { this.volume = v; if (this.el && this.playing) this.el.volume = v; }

  fade(to, ms, done) {
    cancelAnimationFrame(this.fadeRaf);
    const el = this.el; if (!el) return;
    const from = el.volume, t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k < 1) this.fadeRaf = requestAnimationFrame(step); else done && done();
    };
    this.fadeRaf = requestAnimationFrame(step);
  }

  stop() {
    this.want = false;
    if (this.el) { this.el.pause(); this.el.removeAttribute('src'); this.el.load(); }
    this.el = null; this.src = '';
  }

  on(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
  emit() { this.subs.forEach((f) => f(this)); }
}

export const music = new Music();

/** Resolves the audio URL for a draft (stock track or an upload). */
export function trackFor(template, draft, media) {
  const f = (template.fields || []).find((x) => x.type === 'audio');
  if (!f) return null;
  const v = draft.fields[f.id];
  if (!v || v.source === 'none') return null;
  const item = v.source === 'stock' ? media.stock[v.id] : media.uploads[v.id];
  return item ? { url: item.url + (v.start > 0 ? '#t=' + v.start : ''), volume: v.volume ?? 0.7, start: v.start || 0, title: item.title || item.name || 'Music' } : null; // #t=: from the line the creator chose
}
