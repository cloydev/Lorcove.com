// Paskong Parol's own scene: the capiz window of an old Filipino house on Christmas night. Its shutters of shell panes slide
// apart and the warm light of the house comes out; what the family sees inside is live (a photo or a moving picture), and so
// are the words on the beam and on the sill.
const CAPIZ_LOOKS = { noche: { wall: [.020, .075, .062], beam: [.030, .110, .088], inside: [1, .80, .52], bow: [.56, .012, .022], panes: [[1, .93, .80], [1, .90, .74], [1, .95, .86], [1, .88, .70], [.98, .94, .84], [1, .70, .30], [.96, .24, .16]] } };

function capiz({ look = 'noche', aspect = 'portrait' } = {}) {
  const portrait = aspect === 'portrait', L = CAPIZ_LOOKS[look] || CAPIZ_LOOKS.noche, r = dice(41), N = 93, FPS = 30;
  const Z0 = portrait ? -1.34 : -1.04, Z1 = portrait ? 1.36 : 1.08, PW = portrait ? 1.22 : 1.38, GO = portrait ? 1.075 : 1.35, WIDE = portrait ? 2.2 : 4.6;
  const house = new Shape(), left = new Shape(), right = new Shape(), rest = new Shape(), green = new Shape(), stars = [new Shape(), new Shape()], far = new Shape();
  // inks: 0 wall, 1 beam, 2 the wall inside, 3 red balls, 4 candle light, 5 linen (unused), 6 brass plate, 7 dark
  const inks = [[...L.wall, .34], [...L.beam, .26], [...L.inside, .60], [.60, .010, .020, .04], [1, .66, .26, 4.5], [1, 1, 1, 0], [.95, .74, .40, .24], [.006, .012, .012, .40]];

  /* ── the house: planks, the beam over the window, the sill, and the little window with turned posts under it ── */
  const block = (c, h, e, mat, id) => brick(house, c, h, e, mat, id);
  for (let i = 0; i < 4; i++) block([0, .14, Z1 + .50 + i * .30], [WIDE, .05, .146], .012, MAT.MATTE, 0);
  block([0, .02, Z1 + .205], [WIDE, .16, .190], .030, MAT.MATTE, 1); block([0, -.10, Z1 + .410], [WIDE, .20, .034], .022, MAT.WOOD, 2); block([0, -.06, Z1 + .010], [WIDE, .17, .026], .014, MAT.WOOD, 5); // the beam and its mouldings
  inlay(house, [[-WIDE, Z1 + .345], [WIDE, Z1 + .345]], .0065, -.1415, MAT.FOIL, 0, false); inlay(house, [[-WIDE, Z1 + .062], [WIDE, Z1 + .062]], .0065, -.1415, MAT.FOIL, 0, false);
  block([0, -.14, Z0 - .055], [WIDE, .26, .050], .030, MAT.WOOD, 3); block([0, -.02, Z0 - .150], [WIDE, .15, .050], .016, MAT.WOOD, 4); // the sill
  const low = Z0 - .20, deep = portrait ? .86 : .52; block([0, -.02, low - deep - .07], [WIDE, .16, .075], .020, MAT.WOOD, 6); for (let i = 0, n = portrait ? 10 : 24; i < n; i++) { const x = (i + .5 - n / 2) * (portrait ? .262 : .255); spindle(house, [x, .02, low - deep], [[0, .052], [.04, .058], [.09, .034], [.20, .058], [.34, .066], [.48, .044], [.60, .030], [.70, .046], [.78, .060], [.86, .050]].map(([z, q]) => [z * deep / .86, q * .92]), MAT.WOOD, 7 + i, 22); }
  block([0, .14, low - deep - .75], [WIDE, .05, .62], .012, MAT.MATTE, 0);
  far.sheet((u, v) => [(u - .5) * 12, 1.9, (v - .5) * 8], 2, 2, MAT.MATTE, { id: 2 }); far.sheet((u, v) => [(u - .5) * 12, .3 + v * 1.7, Z0 - 1.2], 2, 2, MAT.WOOD, { id: 1 });

  /* ── a shutter: a wooden frame, thin bars, and a pane of shell in every square ── */
  const shutter = (g, x0, w, cols, rows) => {
    const h = Z1 - Z0 - .012, cx = x0 + w / 2, cz = (Z0 + Z1) / 2, E = .070, T = .034, bar = .0125, from = g.t.length; let id = Math.round(Math.abs(x0) * 10);
    for (const s of [-1, 1]) { brick(g, [cx + s * (w / 2 - E / 2), 0, cz], [E / 2, T, h / 2], .010, MAT.WOOD, 11 + id + s); brick(g, [cx, 0, cz + s * (h / 2 - E / 2)], [w / 2 - E, T, E / 2], .010, MAT.WOOD, 21 + id + s); }
    const X0 = cx - w / 2 + E, X1 = cx + w / 2 - E, A = cz - h / 2 + E, B = cz + h / 2 - E, cw = (X1 - X0) / cols, ch = (B - A) / rows;
    for (let i = 1; i < cols; i++) brick(g, [X0 + i * cw, -.004, cz], [bar, .020, (B - A) / 2], .006, MAT.WOOD, 31 + i); for (let j = 1; j < rows; j++) brick(g, [cx, -.004, A + j * ch], [(X1 - X0) / 2, .019, bar], .006, MAT.WOOD, 41 + j);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const a = [X0 + i * cw + bar, X0 + (i + 1) * cw - bar], b = [A + j * ch + bar, A + (j + 1) * ch - bar], q = () => .006 + r(-.004, .004); g.flat([[a[0], q(), b[0]], [a[1], q(), b[0]], [a[1], q(), b[1]], [a[0], q(), b[1]]], MAT.PANE, Math.floor(r(0, 5)) + 8 * Math.floor(r(0, 60))); } // the number also tells one shell from another
    void from;
  };
  const C = portrait ? 5 : 6, R = portrait ? 11 : 9; shutter(left, -PW, PW, C, R); shutter(right, 0, PW, C, R); if (!portrait) for (const s of [-1, 1]) for (const k of [1, 2]) shutter(rest, s > 0 ? k * PW : -(k + 1) * PW, PW, C, R);
  for (const [g, s] of [[left, -1], [right, 1]]) { const x = s * .038, z = (Z0 + Z1) / 2 - .10; brick(g, [x, -.045, z], [.015, .012, .11], .010, MAT.BRASS); g.ball([x, -.060, z + .09], .017, MAT.BRASS, { seg: 14 }); g.ball([x, -.060, z - .09], .017, MAT.BRASS, { seg: 14 }); }

  /* ── pine, gold and red along the sill, a bow in the middle ── */
  const GW = portrait ? 1.30 : 3.1, n = portrait ? 30 : 66; for (let i = 0; i < n; i++) { const x = (i / (n - 1) - .5) * 2 * GW, up = i % 3 === 1; pineTwig(green, x, -.36 - r(0, .10), Z0 - .075 + r(-.03, .02) - .05 * Math.cos(x * 3.1), (x < 0 ? 180 : 0) + (x < 0 ? 1 : -1) * (up ? r(-34, -8) : r(4, 46)), r(.30, .46), r, 30); }
  for (let i = 0, m = portrait ? 13 : 27; i < m; i++) { const x = (i / (m - 1) - .5) * 2 * GW * .96 + r(-.05, .05); if (Math.abs(x) < .20) continue; green.ball([x, -.50 - r(0, .06), Z0 - .10 + r(-.09, .04)], r(.044, .078), i % 2 ? MAT.BRASS : MAT.GLOSS, { seg: 28, id: 3 }); }
  for (let i = 0, m = portrait ? 12 : 26; i < m; i++) green.ball([(i / (m - 1) - .5) * 2 * GW, -.53 + r(-.03, .03), Z0 - .02 + r(-.10, .06)], .0150, MAT.EMIT, { seg: 10, id: 4 });
  { const f = green.t.length; satinBow(green, .34, .150, .50, { spread: .20 }); green.place(M.move(0, -.50, Z0 - .05), f); }

  /* ── star lanterns in front ── */
  const hang = portrait ? [[-.78, -.62, Z1 + .02, .250, 5], [.82, -.46, Z1 + .20, .195, 0]] : [[-2.05, -.66, Z1 - .16, .300, 5], [2.10, -.50, Z1 + .02, .250, 0]]; hang.forEach(([, , , q, p], i) => starLantern(stars[i], M.id(), q, { pane: p, deep: .36, wire: .0085 }));

  const boxes = [softBox([-4.6, -6.2, 5.4], [0, 0, 0], 2.2, 2.2, 250, [.48, .72, 1]), softBox([5.0, -5.0, .6], [0, 0, 0], 1.4, 5, 62, [1, .56, .30]), softBox([1.2, -12, 3.0], [0, 0, 0], 9, 3.4, 60, [.62, .84, 1])];
  const dist = 9, tan = (portrait ? 4.62 : 3.30) / 2 / dist, ease = (x) => { const k = clamp01(x); return k * k * k * (k * (k * 6 - 15) + 10); };
  const pose = (t) => {
    const calm = 1 - smooth(2.3, 3.05, t), push = easeOut(0, 3.0, t, 2.2), near = dist * (1.075 - .075 * push), k = ease((t - .30) / 1.42), knock = .012 * Math.exp(-Math.max(0, t - 1.60) * 12) * Math.sin(Math.max(0, t - 1.60) * 60), x = GO * k - knock, f = 1 + .05 * Math.sin(t * 7.1) * Math.sin(t * 4.3) * calm, glow = .86 + .30 * k;
    const sway = (i) => (2.2 * Math.sin(t * 1.6 + i * 1.9)) * (.35 + .65 * calm), swing = hang.map(([hx, y, z], i) => M.mul(M.move(hx, y, z + 3), M.mul(M.turn(0, sway(i), 0), M.mul(M.move(0, 0, -3), M.turn(0, 0, sway(i + 2) * 3)))));
    return {
      place: [M.id(), M.move(-x, 0, 0), M.move(x, 0, 0), M.move(0, .085, 0), M.id(), ...swing, M.id()],
      on: [true, true, true, !portrait, true, true, true, true], cam: { p: [0, -near, portrait ? .06 : .03], tan, focus: near - .02, lens: .060 }, quads: boxes, bulbs: [], sparks: [],
      lamps: [{ at: [-.95, .86, Z1 + .52], r: .15, rgb: [1, .66, .30], watt: 138 * f * glow }, { at: [.95, .86, Z1 + .52], r: .15, rgb: [1, .70, .36], watt: 138 * f * glow }, { at: [0, .62, Z0 - .13], r: .05, rgb: [1, .64, .28], watt: 46 * f }, ...hang.map(([, , , q], i) => ({ at: M.at(swing[i], [0, 0, 0]), r: .035, rgb: [1, .62, .26], watt: 260 * q * q * f }))],
    };
  };

  return {
    fps: FPS, frames: N, shutter: .46 / FPS, bounces: 6, pearl: 1, shapes: [house, left, right, rest, green, ...stars, far], copies: 4, room: 10, pose,
    print: { label: [0, [portrait ? -1.00 : -1.70, Z1 + .320, portrait ? 1.00 : 1.70, Z1 + .090, -.1425], 1, () => true], settled: [7, [-GO + .045, Z1 - .035, GO - .045, Z0 + .035, .080], 1, (t) => t > 1.36], caption: [0, [portrait ? -.80 : -1.2, low + .052, portrait ? .80 : 1.2, low - .080, -.1705], 1, () => false] },
    look: { inks, ribbon: L.bow, panes: L.panes }, bulb: { rgb: [1, .7, .4], gain: 0, r: .01 },
    sky: { zenith: [.020, .045, .060], horizon: [.030, .050, .060], ground: [.016, .022, .022] }, back: { at: [0, 0], width: 30, far: 14, blur: .4, gain: .05, lift: 1, tint: [.3, .5, .6], bokeh: 1 },
    grade: { exposure: 1.12, contrast: 1.12, saturation: 1.10, vignette: .30, bloom: .11, spread: .62, warm: [1.02, 1, .98], keep: 9 },
  };
}
capiz.pictures = { capiz: 'capiz-texture', paper: 'grain' };
SCENES.capiz = capiz;
