// Forever Rose's own scene for the video: an antique oval mirror on a dressing table, perfume bottles of cut glass, a string
// of pearls and a rose. The photo or the moving picture plays in the mirror's glass; the words are on a little card tucked into
// its frame. What is in the mirror and on the card is live: the page lays it there.
const VANITY_LOOKS = { blush: { wall: [.62, .46, .46], table: [.94, .90, .86], rose: [.96, .68, .70], deep: [.84, .40, .46], card: [.988, .97, .955] } };

function vanity({ look = 'blush', aspect = 'portrait' } = {}) {
  const portrait = aspect === 'portrait', L = VANITY_LOOKS[look] || VANITY_LOOKS.blush, r = dice(71), N = 90, FPS = 30;
  const wall = new Shape(), table = new Shape(), frame = new Shape(), glass = new Shape(), card = new Shape(), things = new Shape();
  // inks: 0 card, 1 wall, 2 table top, 3 rose, 4 the mirror's dark glass, 5 perfume (a pink liquid), 6 gold, 7 the rose's deeper heart
  const inks = [[...L.card, 0], [...L.wall, .85], [...L.table, .12], [...L.rose, .10], [.03, .03, .04, 0], [.95, .55, .62, .55], [.97, .75, .50, .16], [...L.deep, .10]];
  const MZ = portrait ? .55 : .40, RX = .74, RZ = .96, TZ = MZ - RZ - .34; // the mirror's middle, its half width and height, the table top

  /* ── a wall with soft panelling, out of focus ── */
  wall.sheet((u, v) => { const x = (u - .5) * 14, z = (v - .5) * 10, p = Math.abs(((x % 1.8) + 1.8) % 1.8 - .9) < .02 ? .02 : 0; return [x, 1.6 + p + .01 * noise3(x * 2, z * 2, 4), z]; }, 280, 40, MAT.MATTE, { id: 1 });
  /* ── the dressing table: a top of pale marble-like enamel with a rounded edge ── */
  brick(table, [0, -.2, TZ - .05], [4.5, 1.6, .05], .03, MAT.GLOSS, 2);

  /* ── the mirror: an oval of dark glass in a burnished gilt frame with a beaded edge and pearls, a blush satin bow on top ── */
  const oval = (rx, rz, y, k = 120) => Array.from({ length: k + 1 }, (_, i) => { const a = 2 * Math.PI * i / k; return [rx * Math.cos(a), y, MZ + rz * Math.sin(a)]; });
  frame.wire(oval(RX + .07, RZ + .07, .02, 240), .075, MAT.STEEL, { sides: 18, loop: true, id: 6 });
  for (const [x, , z] of oval(RX, RZ, -.045, 150)) frame.ball([x, -.045, z], .0145, MAT.STEEL, { seg: 10, id: 6 }); // beads on the inner lip, just outside the picture
  frame.wire(oval(RX + .17, RZ + .17, .04), .026, MAT.STEEL, { sides: 10, loop: true, id: 6 });
  for (const [x, , z] of oval(RX + .17, RZ + .17, 0, 70)) frame.ball([x, .012, z], .022, MAT.PEARL, { seg: 10, id: 0 });
  { const f = frame.t.length; satinBow(frame, .26, .10, .15, { spread: .20 }); frame.place(M.move(0, -.05, MZ + RZ + .31), f); } // its tails end on the frame, never over the glass
  glass.sheet((u, v) => { const a = 2 * Math.PI * u, q = Math.sqrt(v); return [RX * q * Math.cos(a), .03, MZ + RZ * q * Math.sin(a)]; }, 96, 16, MAT.GLOSS, { id: 4 });
  // the stand: two brass arms down to the table
  for (const s of [-1, 1]) frame.wire([[s * (RX + .10), .05, MZ - .30], [s * (RX + .22), .05, TZ + .30], [s * (RX + .14), .05, TZ + .02]], .028, MAT.STEEL, { sides: 8, id: 6 });

  /* ── a little card standing on the table in front of the mirror, below its glass (the picture never covers it) ── */
  plate(card, .56, .34, .03, .010, .004, MAT.PAPER, 0);

  /* ── on the table: two cut-glass perfume bottles, a string of pearls and a rose ── */
  const bottle = (x, y, s, cap) => { const f = things.t.length; lathe(things, soften([[0, 0], [.20, 0], [.22, .04], [.22, .34], [.10, .44], [.06, .46], [.06, .52], [0, .52]], .02), MAT.GLASS, 0, { at: [0, 0, 0] }); lathe(things, [[0, .02], [.19, .02], [.19, .24], [0, .24]], MAT.GLOSS, 5, { at: [0, 0, 0] }); things.place(M.mul(M.move(x, y, TZ), M.mul(M.turn(90, 0, 0), [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0])), f);
    const g = things.t.length; things.ball([0, 0, 0], .11, MAT.GLASS, { seg: 20 }); things.place(M.move(x, y, TZ + .52 * s + .09 * s * cap), g); };
  bottle(portrait ? -.70 : -1.30, -.55, 1.0, 1); bottle(portrait ? -.38 : -.92, -.40, .72, 1.2);
  for (let i = 0; i < 40; i++) { const u = i / 39, x = (portrait ? .30 : .80) + .62 * u, y = -.60 + .18 * Math.sin(u * 5), z = TZ + .028; things.ball([x, y, z], .028, MAT.PEARL, { seg: 12, id: 0 }); }
  { const f = things.t.length; [[4, .12, .085, 1.36, 1.5, .02], [5, .165, .11, 1.16, 1.25, .05], [6, .215, .135, .93, 1.05, .09], [7, .26, .155, .69, .88, .15], [8, .30, .165, .44, .72, .21]].forEach(([n, len, wide, lift, cup, curl], k) => { for (let i = 0; i < n; i++) { const a = (i / n) * 360 + k * 41 + r(-7, 7), g = things.t.length; things.sheet(petal(len * r(.94, 1.06), wide * r(.94, 1.08), lift + r(-.05, .05), cup, curl * r(.8, 1.2)), 12, 10, MAT.PETAL, { id: (k < 2 ? 8000 : 4000) + 20 + k * 9 + i }); things.place(M.turn(0, a, 0), g); } }); things.ball([0, .045, 0], .055, MAT.STEM, { seg: 12, squash: [1, .7, 1] }); things.place(M.mul(M.move(portrait ? .74 : 1.25, -.70, TZ + .15), M.turn(-62, 0, 0)), f); }
  things.wire([[portrait ? .78 : 1.29, -.64, TZ + .05], [portrait ? 1.00 : 1.51, -.50, TZ + .028], [portrait ? 1.24 : 1.75, -.38, TZ + .026]], .016, MAT.STEM, { sides: 7 }); // its stem, lying on the table

  const boxes = [softBox([-4.0, -6.0, 4.2], [0, 0, MZ], 1.4, 1.4, 1400, [1, .88, .76]), softBox([4.4, -4.0, 1.4], [0, 0, MZ], 1.0, 4, 240, [.72, .80, 1]), softBox([0, -6.5, -3.0], [0, 0, 0], 6, 2, 140, [1, .90, .84])];
  const dist = 9, tan = (portrait ? 4.40 : 3.20) / 2 / dist, CX = portrait ? .06 : .50, CZ = TZ + .185;
  const pose = (t) => {
    const push = easeOut(0, 2.9, t, 2.2), near = dist * (1.10 - .10 * push);
    return {
      place: [M.id(), M.id(), M.id(), M.id(), M.mul(M.move(CX, -.40, CZ), M.mul(M.turn(-10, 0, 0), M.turn(0, -4, 0))), M.id()],
      on: [true, true, true, true, true, true], cam: { p: [0, -near, MZ - .26 + .10 * (1 - push)], tan, focus: near, lens: .09 }, lamps: [], quads: boxes, bulbs: [], sparks: [],
    };
  };
  return {
    fps: FPS, frames: N, shutter: .46 / FPS, bounces: 6, pearl: 0, shapes: [wall, table, frame, glass, card, things], live: [], copies: 4, room: 2000, pose,
    print: { settled: [3, [-RX * .985, MZ + RZ * .985, RX * .985, MZ - RZ * .985, .0298], 1, (t) => t > .20], /* the whole oval: the page rounds the picture (shape round) */ caption: [4, [-.24, .13, .24, -.13, -.0061], 1, (t) => t > .20] },
    look: { inks, ribbon: [.92, .74, .74] }, bulb: { rgb: [1, 1, 1], gain: 0, r: .01 },
    sky: { zenith: [.30, .24, .26], horizon: [.34, .27, .28], ground: [.20, .15, .16] }, back: { at: [0, 0], width: 30, far: 14, blur: .4, gain: .2, lift: 1, tint: [1, 1, 1], bokeh: 1 },
    grade: { exposure: 1.02, contrast: 1.10, saturation: 1.06, vignette: .34, bloom: .06, spread: .55, warm: [1.03, 1, .97], keep: 9 },
  };
}
vanity.pictures = { paper: 'grain' };
SCENES.vanity = vanity;
