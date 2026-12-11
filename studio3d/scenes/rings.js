// Two gold rings on champagne satin with sampaguita beside them. Petals drift past and the light of a window moves over the
// folds; everything comes back to where it began, so the film loops. It is the video a wedding's storybook starts with.
function rings({ look = 'gold', aspect = 'portrait' } = {}) {
  const portrait = aspect === 'portrait', r = dice(31), T = 5, satin = new Shape(), bands = new Shape(), lean = new Shape(), around = new Shape(), gobo = new Shape();

  /* ── satin pulled into long soft folds that run past the rings ── */
  const fold = (x, z) => { const a = x * .55 + z * .95 + .42 * noise3(x * .8, z * .8, 3), b = x * .95 - z * .35 + .34 * noise3(x * .7, z * .9, 9), hill = (q, w) => Math.exp(-((((q % 1.1) + 1.1) % 1.1 - .55) ** 2) / w), flat = smooth(.70, 1.22, Math.hypot(x * 1.0, (z + .04) * .95)); return -(hill(a, .022) * .20 + hill(a * 1.7 + .4, .016) * .07 + hill(b * .8 + .2, .05) * .13) * (.11 + .89 * flat) - .03 * noise3(x * 2, z * 2, 6); };
  satin.sheet((u, v) => { const x = (u - .5) * 5.2, z = (v - .5) * 5.2; return [x, fold(x, z), z]; }, 260, 260, MAT.SATIN);

  /* ── a ring: a rounded band around an axis along Y ── */
  const band = (g, R, w, t) => g.sheet((u, v) => { const a = 2 * Math.PI * u, b = 2 * Math.PI * v, c = Math.cos(b), s = Math.sin(b), k = .55, sx = Math.sign(c) * Math.abs(c) ** k, sy = Math.sign(s) * Math.abs(s) ** k, q = R + t * (sx + .16 * (1 - sy * sy)); return [q * Math.cos(a), w * sy, q * Math.sin(a)]; }, 150, 36, MAT.BRASS, { loopU: true, loopV: true });
  band(bands, .50, .085, .036); band(lean, .42, .070, .032);
  for (let i = 0; i < 9; i++) { const a = rad(90 + (i - 4) * 9.4), R = .42 + .036; lean.ball([R * Math.cos(a), 0, R * Math.sin(a)], .0265, MAT.PEARL, { seg: 18, id: 7 }); } // a row of small pearls on the second one

  /* ── sampaguita, leaves, a few pearls ── */
  for (const [x, z, sp, l, w] of [[-.92, .78, 20, .86, .40], [-.86, .62, -52, .74, .36], [-1.06, .98, 84, .66, .32], [.94, -.98, 205, .78, .37], [1.04, -.80, 140, .62, .30]]) leaf(around, lay(x, topOf(fold, x, z, sp, l) - .02, z, sp, r(-6, 6), 0), l, w, r(.10, .18), Math.floor(r(0, 50)));
  for (const [x, z, s, sp] of [[-.78, .84, 1.55, 10], [-1.04, .42, 1.18, 70], [-.40, 1.10, 1.12, 150], [.92, -.82, 1.36, 40], [.62, -1.16, 1.02, 110]]) sampaguita(around, lay(x, fold(x, z) - .10, z, sp, r(-16, 16), r(-16, 16)), s, r, { id: Math.floor(r(0, 80)) });
  for (const [x, z, sp] of [[-.10, 1.02, 30], [.30, -1.02, 200]]) bud(around, lay(x, fold(x, z) - .04, z, sp), 1.3, r);
  for (let i = 0; i < 13; i++) { const a = i * 2.4, q = .72 + .07 * i, x = q * Math.cos(a) * .8, z = q * Math.sin(a); around.ball([x, fold(x, z) - .030, z], r(.020, .036), MAT.PEARL, { seg: 20, id: 7 }); }

  /* ── petals that fall past, nearer to the lens ── */
  const drift = [[-.55, -1.1, .10, 1], [.48, -.8, .52, 1], [.10, -1.7, .82, 1], [-.95, -.6, .36, 1], [.92, -1.4, .68, 1], [.60, -.5, .20, 1], [-.22, -.55, .62, 1]], petals = (t) => { const g = new Shape(); drift.forEach(([x, y, p, n], i) => { const k = ((t / T * n + p) % 1 + 1) % 1, f = g.t.length; g.sheet(petal(.17, .055, .12, .8, .05), 12, 10, MAT.PETAL, { id: 5 + i }); g.place(M.mul(M.move(x + .16 * Math.sin(2 * Math.PI * (k * 1 + p * 3)), y, 1.75 - 3.5 * k), M.turn(70 * Math.sin(2 * Math.PI * (k + p)), 360 * k + 60 * i, 50 * Math.cos(2 * Math.PI * (k * 2 + p)))), f); }); return g; };
  for (let i = 0; i < 26; i++) { const a = r(-1.35, 1.35), b = r(-1.0, 1.0); leaf(gobo, M.mul(M.move(a, r(-.5, .5), b), M.turn(r(-50, 50), r(0, 360), r(-50, 50))), r(.42, .70), r(.16, .28), .1, 3); }

  const sun = [-3.0, -5.4, 6.6], aim = [0, 0, 0], way = V.unit(V.sub(sun, aim)), boxes = [{ ...softBox(sun, aim, .34, .34, 1750, [1, .85, .64]), small: true }, softBox([4.5, -8, 2.5], [0, 0, 0], 6, 4, 210, [.82, .89, 1]), softBox([-5, -5, -3], [0, 0, 0], 3, 5, 80, [1, .88, .74])], dist = 7, view = portrait ? 2.46 : 1.9;
  return {
    fps: 25, frames: T * 25, shutter: .5 / 25, bounces: 6, pearl: 1, shapes: [satin, bands, lean, around, new Shape(), gobo], live: [{ obj: 4, make: petals }], copies: 3, room: 5000,
    pose: (t) => { const a = 2 * Math.PI * t / T, sway = [.06 + .22 * Math.sin(a), .02 + .08 * Math.cos(a)], whole = M.turn(-16 + 3 * Math.cos(a), 0, 3.5 * Math.sin(a)), y0 = fold(0, -.04) - .125; return {
      place: [M.id(), M.mul(M.move(-.14, y0 - .02, -.12), M.turn(5, 0, -4)), M.mul(M.move(.24, y0 - .30, .13), M.turn(52, 14, 24)), M.id(), M.id()].map((m) => M.mul(whole, m)).concat([M.mul(M.move(...V.add(aim, V.mul(way, 4.2))), M.turn(5 * Math.sin(a), 3 * Math.cos(a), 4 * Math.sin(a + 1)))]),
      on: [true, true, true, true, true, true], cam: { p: [sway[0], -dist, sway[1]], tan: view / 2 / dist * (1 - .03 * Math.cos(a)), focus: dist - .36, lens: .085 }, lamps: [], quads: boxes, bulbs: [], sparks: [] }; },
    print: {}, look: { inks: [[1, 1, 1, 0], [1, 1, 1, 0], [1, 1, 1, 0], [1, 1, 1, 0], [1, 1, 1, 0], [1, 1, 1, 0], [1, 1, 1, 0], [.90, .86, .98, 0]], ribbon: [.80, .68, .52] }, bulb: { rgb: [1, 1, 1], gain: 0, r: .01 },
    sky: { zenith: [.74, .74, .78], horizon: [.20, .18, .16], ground: [.16, .13, .11] }, back: { at: [0, 0], width: 30, far: 14, blur: .4, gain: .2, lift: 1, tint: [1, 1, 1], bokeh: 1 },
    grade: { exposure: 1, contrast: 1.12, saturation: 1.10, vignette: .34, bloom: .06, spread: .55, warm: [1.02, 1, .97], keep: 9 },
  };
}
rings.pictures = { paper: 'grain' };
SCENES.rings = rings;
