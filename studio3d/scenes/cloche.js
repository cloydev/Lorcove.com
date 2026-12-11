// Forever Rose: a preserved rose under a glass cloche on a walnut base, a string of fairy lights wound around its stem, and the
// invitation on a small gold easel on the blush satin in front of it. The dome is lifted away, a few petals drift down, and the camera
// comes close until the card fills the picture. The names are live text, printed on the card by the page.
const CLOCHE_LOOKS = { blush: { rose: [.96, .68, .70], deep: [.84, .40, .46], card: [.988, .970, .955], back: [.10, .055, .065] } };

function cloche({ look = 'blush', aspect = 'portrait' } = {}) {
  const portrait = aspect === 'portrait', L = CLOCHE_LOOKS[look] || CLOCHE_LOOKS.blush, r = dice(63), N = 108, FPS = 30;
  const room = new Shape(), base = new Shape(), dome = new Shape(), rose = new Shape(), card = new Shape(), lights = new Shape(), petals = new Shape();
  // inks: 0 card, 1 rose, 2 deeper petals, 3 back wall, 4 fairy light, 5 moss, 6 gold, 7 lights far behind (soft: they are wide out of focus)
  const inks = [[...L.card, 0], [...L.rose, .10], [...L.deep, .10], [...L.back, .85], [1, .80, .52, 6.0], [.045, .075, .030, .90], [.97, .74, .56, .18], [1, .78, .52, .55]];
  const BZ = portrait ? -1.30 : -1.05, BR = .95; // the top of the base, its radius

  /* ── a table under blush satin, smooth where the base stands and softly rumpled around it; far behind, a dark room whose lights are out of focus ── */
  room.sheet((u, v) => { const x = (u - .5) * 14, y = -4.2 + 8.4 * v, d = clamp01((Math.hypot(x, (y - .15) * 1.15) - 1.35) / 1.4), w = Math.sin(x * 1.7 + 1.3 * Math.sin(y * .9)) * .5 + .5; return [x, y, BZ - .33 - .002 + d * (.055 * w ** 1.5 + .014 * noise3(x * 1.6, y * 1.6, 5))]; }, 260, 160, MAT.SATIN);
  room.sheet((u, v) => [(u - .5) * 22, 4.2 + .4 * noise3(u * 3, v * 3, 2), (v - .5) * 16], 40, 30, MAT.MATTE, { id: 3 });
  for (let i = 0; i < 22; i++) { const x = r(-5, 5), z = r(-2.5, 4.5); room.ball([x, 3.6, z], r(.035, .06), MAT.EMIT, { seg: 10, id: 7 }); } // lights far behind: bokeh

  /* ── the walnut base, turned on a lathe, with moss on top ── */
  lathe(base, soften([[0, 0], [BR + .06, 0], [BR + .10, .05], [BR + .04, .14], [BR - .02, .16], [BR - .02, .22], [BR + .06, .27], [BR + .06, .33], [0, .33]], .025).map(([q, y]) => [q, y]), MAT.WOOD, 0, { at: [0, 0, 0] });
  base.place(M.mul(M.move(0, .15, BZ - .33), M.turn(90, 0, 0)));
  for (let i = 0; i < 760; i++) { const a = r(0, 6.283), q = Math.sqrt(r(0, 1)) * (BR - .10); base.ball([q * Math.cos(a), .15 + q * Math.sin(a) * .55, BZ + .008 + r(0, .03)], r(.009, .022), MAT.MATTE, { seg: 5, id: 5 }); } // moss: many small dark clumps

  /* ── the rose: petals in rings, each curling outwards, on a stem with two leaves ── */
  const RZ = BZ + 1.86; // the middle of the bloom: a long-stemmed rose, its bloom high above the card
  rose.wire([[0, .10, BZ + .02], [.02, .08, BZ + .60], [-.01, .06, BZ + 1.20], [0, .05, RZ - .10]], (k) => .026 - .008 * k, MAT.STEM, { sides: 9 });
  for (const [z, a] of [[BZ + 1.02, -38], [BZ + 1.26, 212]]) leaf(rose, M.mul(M.move(0, .06, z), M.turn(0, a, 0)), .24, .12, .10, 7);
  // the bloom, the size of a real rose next to the card: a tight heart of petals rolled round each other, opening outwards ring by ring,
  // the outer petals cupped with their edges curling back; it looks a little upwards
  const bloom = rose.t.length;
  [[4, .12, .085, 1.36, 1.5, .02], [5, .165, .11, 1.16, 1.25, .05], [6, .215, .135, .93, 1.05, .09], [7, .26, .155, .69, .88, .15], [8, .30, .165, .44, .72, .21]].forEach(([n, len, wide, lift, cup, curl], k) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI + k * .71 + r(-.12, .12), f = rose.t.length;
      rose.sheet(petal(len * r(.94, 1.06), wide * r(.94, 1.08), lift + r(-.05, .05), cup, curl * r(.8, 1.2)), 13, 11, MAT.PETAL, { id: (k < 2 ? 3000 : 2000) + 10 + k * 9 + i });
      rose.place(M.turn(0, (a * 180) / Math.PI, 0), f);
    }
  });
  rose.ball([0, .045, 0], .055, MAT.STEM, { seg: 14, squash: [1, .7, 1] }); // the green cup behind the bloom
  rose.place(M.mul(M.move(0, .02, RZ), M.turn(-24, 0, 0)), bloom);

  /* ── the card on a little gold easel on the satin, in front of the cloche ── */
  const CW = .80, CH = 1.04, CT = .014, CY = -1.34, CZ0 = BZ - .33 + .07, cardAt = M.mul(M.move(0, CY, CZ0 + CH), M.turn(-9, 0, 0)); // on the easel's ledge, leaning back a little
  roundCard(card, CW, CH, .03, CT, MAT.PAPER, 0, (x, z) => .004 * (2 * x / CW) ** 2, { nx: 48, nz: 64 });
  inlay(card, roundRect(CW - .12, CH - .12, .02, -.06), .0026, (x, z) => -.0078, MAT.FOIL, 0);
  for (const s of [-1, 1]) lights.wire([[s * .30, CY + .30, BZ - .33], [s * .22, CY + .22, CZ0 + .50], [s * .12, CY + .16, CZ0 + .86]], .010, MAT.STEEL, { sides: 6, id: 6 }); // the easel's legs, behind the card
  lights.wire([[0, CY + .42, BZ - .33], [0, CY + .17, CZ0 + .80]], .009, MAT.STEEL, { sides: 6, id: 6 }); // and its third leg
  lights.wire([[-.34, CY - .025, CZ0 - .005], [.34, CY - .025, CZ0 - .005]], .013, MAT.STEEL, { sides: 6, id: 6 }); // its ledge
  for (const s of [-1, 1]) lights.wire([[s * .30, CY - .02, BZ - .33], [s * .30, CY - .02, CZ0 - .01]], .008, MAT.STEEL, { sides: 6, id: 6 }); // the ledge's feet

  /* ── fairy lights wound around the stem and over the moss ── */
  const coil = Array.from({ length: 90 }, (_, i) => { const u = i / 89, a = u * 6.283 * 3.2, q = .14 + .55 * (1 - u) * (1 - u); return [q * Math.cos(a), .10 + q * Math.sin(a) * .6, BZ + .05 + .95 * u]; });
  lights.wire(coil, .0035, MAT.WIRE, { sides: 4 });
  for (let i = 4; i < coil.length; i += 6) lights.ball(coil[i], .018, MAT.EMIT, { seg: 10, id: 4 });

  /* ── the glass cloche: a dome turned on a lathe, with a knob on top ── */
  const H = 2.75, R = BR - .06, prof = []; for (let i = 0; i <= 40; i++) { const u = i / 40, y = H * u, q = u < .62 ? R : R * Math.sqrt(Math.max(0, 1 - ((u - .62) / .38) ** 2)); prof.push([Math.max(.0005, q), y]); }
  lathe(dome, prof, MAT.GLASS, 0, { at: [0, 0, 0] }); lathe(dome, prof.map(([q, y]) => [Math.max(.0004, q - .012), y]), MAT.GLASS, 0, { at: [0, 0, 0], flip: true });
  dome.ball([0, H + .07, 0], .085, MAT.GLASS, { seg: 18 }); dome.wire(Array.from({ length: 49 }, (_, i) => { const a = 2 * Math.PI * i / 48; return [R * Math.cos(a), .012, R * Math.sin(a)]; }), .012, MAT.BRASS, { sides: 6, loop: true });

  /* ── petals that drift down after the dome is lifted ── */
  const drift = [[-.55, -.40, .35], [.62, -.55, .55], [.18, -.70, .78], [-.30, -.62, 1.0], [.40, -.35, 1.2]];
  for (const [x, y, d] of drift) { const f = petals.t.length; petals.sheet(petal(.20, .07, .10, .8, .06), 12, 10, MAT.PETAL, { id: 2001 }); petals.place(M.mul(M.move(x, y, 0), M.turn(r(-40, 40), r(0, 360), r(-40, 40))), f); }

  const boxes = [softBox([-3.8, -6.0, 4.6], [0, 0, BZ + 1.0], 1.3, 1.3, 1500, [1, .86, .70]), softBox([4.4, -4.4, 1.4], [0, 0, BZ + .8], 1.0, 4, 260, [.70, .78, 1]), softBox([0, 2.5, 6.0], [0, 0, BZ + 1.2], 4, 1.2, 420, [1, .82, .66])];
  const dist = 9, tan = (portrait ? 4.40 : 3.20) / 2 / dist, ease = (a, b, t) => { const k = clamp01((t - a) / (b - a)); return k * k * (3 - 2 * k); };
  const pose = (t) => {
    const lift = ease(.30, 1.55, t), push = easeOut(.6, 3.5, t, 2.2), near = dist * (1.02 - (portrait ? .22 : .08) * push), z = BZ + 1.30 + ((portrait ? .62 : .80) - 1.30) * push, fall = clamp01((t - 1.2) / 2.3);
    const domeAt = M.mul(M.move(.06 * lift, .10 * lift, BZ + 3.8 * lift ** 1.6), M.mul(M.turn(90, 0, 0), M.turn(0, 20 * lift, 6 * lift)));
    return {
      place: [M.id(), M.id(), domeAt, M.id(), cardAt, M.id(), M.move(0, 0, CZ0 + CH + 1.6 - 2.6 * fall)],
      on: [true, true, t < 1.75, true, true, true, t > 1.1], cam: { p: [0, -near, z], tan, focus: near + CY - .05, lens: .07 },
      lamps: [], quads: boxes, bulbs: [], sparks: [],
    };
  };
  const inner = .10;
  return {
    fps: FPS, frames: N, shutter: .46 / FPS, bounces: 6, pearl: 0, clear: .6, shapes: [room, base, dome, rose, card, lights, petals], live: [], copies: 4, room: 2000, pose,
    print: { settled: [4, [-CW / 2 + inner, -inner, CW / 2 - inner, -CH + inner, -CT / 2 - .0008], 1, (t) => t > 1.8] },
    look: { inks, ribbon: [.92, .74, .74] }, bulb: { rgb: [1, .82, .56], gain: 1, r: .02 },
    sky: { zenith: [.08, .06, .07], horizon: [.10, .07, .08], ground: [.06, .04, .05] }, back: { at: [0, 0], width: 30, far: 14, blur: .4, gain: .2, lift: 1, tint: [1, 1, 1], bokeh: 1 },
    grade: { exposure: 1.0, contrast: 1.12, saturation: 1.06, vignette: .36, bloom: .10, spread: .6, warm: [1.04, 1, .96], keep: 9 },
  };
}
cloche.pictures = { paper: 'grain' };
SCENES.cloche = cloche;
