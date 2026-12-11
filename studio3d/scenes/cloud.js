// First Light: a baby's mobile at sunrise. The sun comes up, the cloud turns a little, and the pearl card under it turns
// on its satin ribbon from the cover to the invitation. The photo, the name and the date are live, printed by the page.
const CLOUD_LOOKS = { // sky top, middle, bottom; sunlight; ribbon; far clouds
  sky: [[.26, .47, .90], [.56, .72, .97], [.98, .76, .68], [.74, .50, .26], [.30, .52, .88], [.96, .90, .95]],
  blush: [[.72, .42, .62], [.96, .66, .74], [1, .84, .72], [.60, .44, .24], [.90, .40, .52], [1, .92, .94]],
  mint: [[.24, .58, .58], [.56, .84, .78], [.98, .92, .74], [.56, .48, .24], [.22, .60, .48], [.94, .98, .95]],
  lilac: [[.40, .32, .84], [.70, .62, .97], [1, .80, .82], [.60, .46, .30], [.50, .34, .88], [.95, .92, 1]],
};

function cloud({ look = 'sky', aspect = 'portrait' } = {}) {
  const portrait = aspect === 'portrait', r = dice(9), [top, mid, low, light, satin, puff] = CLOUD_LOOKS[look], N = 92, FPS = 30;
  const main = new Shape(), card = new Shape(), hung = new Shape(), near = new Shape(), far = new Shape();
  /** A cloud: one long soft body and round heads on it. */
  const fluff = (g, x, y, z, s, heads, id) => { for (const [a, b, c, q] of heads) g.ball([x + a * s, y + b * s, z + c * s], q * s, MAT.CLOUD, { seg: 40, id }); };
  const A = [[0, 0, 0, .52], [-.52, .02, -.10, .40], [.52, .02, -.08, .42], [-.95, .04, -.20, .28], [.98, .04, -.18, .29], [-.26, -.10, .24, .36], [.28, -.06, .28, .38], [.02, .10, .38, .34], [-.70, -.12, -.16, .26], [.74, -.14, -.14, .27], [-.02, -.26, -.14, .34], [-.40, -.26, -.18, .25], [.38, -.26, -.18, .26]];
  fluff(main, 0, 0, 0, .86, A, 1);

  /* ── golden stars, a moon and a heart on threads ── */
  const solid = (pts, R, d, at) => { const n = pts.length, from = hung.t.length; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], c = [0, s * d, 0], p = [a[0] * R, 0, a[1] * R], q = [b[0] * R, 0, b[1] * R], m = V.unit(V.cross(V.sub(p, c), V.sub(q, c))), k = m[1] * s < 0 ? V.mul(m, -1) : m; hung.tri(c, p, q, k, k, k, [0, 0], [1, 0], [0, 1], MAT.FOIL); } hung.place(at, from); };
  const star = Array.from({ length: 10 }, (_, i) => { const a = rad(90 + 36 * i), q = i % 2 ? .46 : 1; return [q * Math.cos(a), q * Math.sin(a)]; });
  for (const [x, y, z, s, t] of portrait ? [[-.92, -.06, -.62, .100, 8], [.94, -.04, -.48, .118, -10], [-.99, .10, -1.22, .070, -6], [1.00, .12, -1.10, .064, 14]] : [[-.93, -.06, -.56, .105, 8], [.95, -.04, -.44, .120, -10], [-1.00, .10, -1.10, .075, -6], [1.02, .12, -.98, .070, 14]]) { solid(star, s, s * .32, M.mul(M.move(x, y, z), M.turn(0, t, t * 2))); hung.wire([[x, y, z + s * .9], [x * .92, y, .0]], .0034, MAT.CORD, { sides: 5 }); hung.ball([x, y, z + s + .022], .017, MAT.GLOSS, { id: 2 }); }

  /* ── the card: the invitation faces -Y, the cover +Y ── */
  const CW = 1.66, CH = 2.06, R = .16, CT = .040, TOP = -.92; plate(card, CW, CH, R, CT, .018, MAT.PEARL, 3); card.place(M.move(0, 0, -CH / 2));
  for (const s of [-1, 1]) { const from = card.t.length; inlay(card, roundRect(CW - .13, CH - .13, R - .045, -.065), .0052, -CT / 2 - .0012, MAT.FOIL); inlay(card, roundRect(CW - .18, CH - .18, R - .065, -.090), .0020, -CT / 2 - .0012, MAT.FOIL); if (s > 0) { const q = (a, d) => [d * Math.cos(rad(a)), -.60 + d * Math.sin(rad(a))]; for (let i = 0; i < 16; i++) inlay(card, [q(i * 22.5, .155), q(i * 22.5, i % 2 ? .215 : .255)], .0046, -CT / 2 - .0014, MAT.FOIL, 0, false); inlay(card, Array.from({ length: 60 }, (_, i) => q(i * 6, .118)), .0060, -CT / 2 - .0014, MAT.FOIL); const c = [0, -CT / 2 - .030, -.60]; for (let i = 0; i < 40; i++) { const p = q(i * 9, .098), u = q(i * 9 + 9, .098), P = [p[0], -CT / 2 - .001, p[1]], U = [u[0], -CT / 2 - .001, u[1]], f = (v) => V.unit([v[0] * .8, -.10, (v[1] + .60) * .8]); card.tri(c, P, U, [0, -1, 0], f(p), f(u), [0, 0], [1, 0], [0, 1], MAT.FOIL); } card.place(M.turn(0, 0, 180), from); } } // a pressed sun on the cover
  let from = card.t.length; satinBow(card, .30, .150, .30, { spread: .17 }); card.place(M.move(0, -CT / 2 - .010, .010), from);
  card.sheet((u, v) => { const w = v - .5; return [w * .085, -.004 * Math.cos(w * 9), .90 * u]; }, 24, 8, MAT.SATIN); card.wire(Array.from({ length: 24 }, (_, i) => { const a = i * Math.PI / 12; return [.032 * Math.cos(a), CT / 2 + .004, -.045 + .032 * Math.sin(a)]; }), .0062, MAT.FOIL, { loop: true });

  /* ── clouds around ── */
  const B = A.filter((_, i) => i !== 3 && i !== 8), C = A.filter((_, i) => i !== 4 && i !== 10);
  if (portrait) { fluff(near, -1.02, -1.2, -2.42, .72, B, 1); fluff(near, .98, -1.5, -2.58, .70, C, 1); fluff(far, -1.5, 3.2, .60, .62, C, 4); fluff(far, 1.75, 3.6, 1.35, .66, B, 4); fluff(far, .6, 4.2, -2.1, 1.05, A, 4); fluff(far, -1.9, 4.4, -1.5, .9, B, 4); }
  else { fluff(near, -2.75, -1.2, -1.78, .86, B, 1); fluff(near, 2.80, -1.5, -1.86, .82, C, 1); fluff(near, -.9, -1.0, -2.52, .74, A, 1); fluff(near, 1.1, -.9, -2.58, .70, B, 1); fluff(far, -3.4, 3.2, .66, .80, C, 4); fluff(far, 3.7, 3.6, 1.10, .84, B, 4); fluff(far, 2.2, 4.2, -1.5, 1.05, A, 4); fluff(far, -2.6, 4.4, -1.1, .9, B, 4); fluff(far, 5.6, 5, -.6, 1.1, A, 4); fluff(far, -6.0, 5, -.9, 1.1, A, 4); }

  const dist = 9, tan = (portrait ? 4.62 : 4.05) / 2 / dist, nudge = (t, t0, amp, f, d) => (t <= t0 ? 0 : amp * Math.exp(-d * (t - t0)) * Math.sin(2 * Math.PI * f * (t - t0)));
  const pose = (t) => {
    const calm = 1 - smooth(2.2, 2.95, t), up = easeOut(.10, 2.6, t, 2.0), push = easeOut(0, 2.95, t, 2.2), near_ = dist * (1.06 - .06 * push), z = portrait ? -.62 : -.66, u = Math.max(0, t - .34), a = 2.5, b = 2.75, turned = Math.exp(-a * u) * (Math.cos(b * u) + a / b * Math.sin(b * u)) * (1 - smooth(2.0, 2.85, t)), ZT = portrait ? 1.02 : .80;
    const cloudAt = M.mul(M.move(0, 0, ZT + .035 * Math.sin(t * 2.2) * calm), M.turn(0, nudge(t, .12, 1.2, .5, .9) * calm, (-7 - 12 * Math.exp(-1.2 * t) * Math.cos(2.6 * t) * (1 - smooth(2.0, 2.85, t)))));
    return {
      place: [cloudAt, M.mul(M.move(0, 0, ZT + TOP + .5), M.mul(M.turn(nudge(t, .34, 2.6, .95, 1.5) * calm, nudge(t, .34, -2.0, .8, 1.4) * calm, 180 * turned), M.move(0, 0, -.5))), cloudAt, M.move(0, 0, -.16 * (1 - up)), M.move(.10 * (1 - up), 0, 0)],
      on: [true, true, true, true, true], cam: { p: [0, -near_, z], tan, focus: near_ - .05, lens: .115 }, sun: [portrait ? .20 + .13 * up : .16 + .16 * up, .30 + .95 * up],
      lamps: [], quads: [softBox([-4.4, -6.6, 5.4], [0, 0, -.2], 2.6, 2.6, 900 + 340 * up, [1, .96, .90]), softBox([3.4, 4.4, -2.2], [0, 0, 0], 3.4, 2.2, 330 * (.25 + .75 * up), [1, .70, .46]), softBox([5.6, -5, 1.0], [0, 0, -.3], 3, 5, 150, [.72, .84, 1]), softBox([0, -12, 3], [0, 0, 0], 12, 5, 170, [1, .98, .96])], bulbs: [], sparks: [],
    };
  };
  return {
    fps: FPS, frames: N, shutter: .44 / FPS, bounces: 7, pearl: 0, shapes: [main, card, hung, near, far], pose,
    print: { settled: [1, [-CW / 2 + .150, -.330, CW / 2 - .150, -CH + .130, -CT / 2 - .002], 1], closed: [1, [-CW / 2 + .150, -.930, CW / 2 - .150, -CH + .190, CT / 2 + .002], -1] },
    look: { inks: [[1, 1, 1, 0], [.97, .965, .985, 0], [1, .97, .93, .1], [.97, .955, .985, 0], [...puff, 0]], ribbon: satin }, bulb: { rgb: [1, 1, 1], gain: 0, r: .01 },
    sky: { zenith: V.mul(top, .72), horizon: V.mul(mid, .62), ground: V.mul(low, .56) }, back: { at: [0, 0], width: 20, far: 14, blur: .4, gain: 1, lift: 1, tint: [1, 1, 1], bokeh: 1, paint: [top, mid, low], glow: light, glowAt: [0, .3, portrait ? .26 : .40, portrait ? .22 : .30] },
    grade: { vivid: true, exposure: .97, contrast: 1.10, saturation: 1.06, vignette: .10, bloom: .07, spread: .60, warm: [1, 1, 1], keep: 9 },
  };
}
cloud.teaser = (s) => { const p = s.pose, closed = p(0).place[1]; s.pose = (t) => { const a = p(t); a.place[1] = closed; return a; }; };
cloud.pictures = { paper: 'grain' };
SCENES.cloud = cloud;
