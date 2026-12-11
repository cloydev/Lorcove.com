// Heirloom Box: the invitation comes in a velvet keepsake box on champagne satin. The lid with its gold medallion is lifted
// towards you and away, a sheet of vellum slides off, and on the letterpress card inside are the names, edged in gold foil.
// Two gold rings rest on the satin beside it, with a sprig of eucalyptus and baby's breath. The names are live text, printed
// on the card by the page.
const HEIRLOOM_LOOKS = { // velvet, the satin under it, the card
  midnight: [[.016, .026, .074], [.80, .70, .56], [.985, .968, .925]],
  emerald: [[.008, .050, .034], [.82, .74, .60], [.985, .968, .925]],
  wine: [[.084, .008, .020], [.84, .72, .60], [.985, .968, .925]],
};

function heirloom({ look = 'midnight', aspect = 'portrait' } = {}) {
  const portrait = aspect === 'portrait', r = dice(41), [velvet, satinInk, cardInk] = HEIRLOOM_LOOKS[look], N = 112, FPS = 30;
  const ground = new Shape(), tray = new Shape(), lid = new Shape(), card = new Shape(), vellum = new Shape(), rings = new Shape(), around = new Shape(), gobo = new Shape();
  const CW = 1.46, CH = 2.04, BW = CW + .36, BD = CH + .36, WALL = .09, BH = .19, ZC = portrait ? .06 : 0, XC = portrait ? 0 : -.55;

  /* ── champagne satin, pulled into long soft folds that run past the box ── */
  const fold = (x, z) => {
    const a = x * .55 + z * .95 + .42 * noise3(x * .8, z * .8, 3), b = x * .95 - z * .35 + .34 * noise3(x * .7, z * .9, 9), hill = (q, w) => Math.exp(-((((q % 1.1) + 1.1) % 1.1 - .55) ** 2) / w);
    const under = Math.max(0, 1 - Math.max(Math.abs(x - XC) - BW / 2 - .10, Math.abs(z - ZC) - BD / 2 - .10, 0) / .45); // flat under the box
    return -(hill(a, .022) * .17 + hill(a * 1.7 + .4, .016) * .06 + hill(b * .8 + .2, .05) * .11) * (1 - under) - .004 * noise3(x * 6, z * 6, 5);
  };
  const GX = portrait ? 2.2 : 5.4, GZ = portrait ? 3.4 : 3.0;
  ground.sheet((u, v) => { const x = (u - .5) * 2 * GX, z = ZC + (v - .5) * 2 * GZ; return [x, fold(x, z) + .002, z]; }, portrait ? 170 : 330, portrait ? 260 : 210, MAT.SATIN);

  /* ── the velvet tray: a floor and four walls with a gold line along the top ── */
  const VEL = 3, rim = .028;
  brick(tray, [XC, -.016, ZC], [BW / 2, .016, BD / 2], .012, MAT.VELVET, VEL);
  for (const s of [-1, 1]) {
    brick(tray, [XC + s * (BW / 2 - WALL / 2), -BH / 2, ZC], [WALL / 2, BH / 2, BD / 2], rim, MAT.VELVET, VEL);
    brick(tray, [XC, -BH / 2, ZC + s * (BD / 2 - WALL / 2)], [BW / 2 - WALL + .004, BH / 2, WALL / 2], rim, MAT.VELVET, VEL);
  }
  inlay(tray, roundRect(BW - WALL, BD - WALL, .03, ZC + (BD - WALL) / 2).map(([x, z]) => [x + XC, z]), .0065, -BH - .0012, MAT.FOIL, 0);

  /* ── the card: heavy cotton paper, a gold foil border, printed by the page ── */
  const CT = .016, bend = (x, z) => .006 * (2 * x / CW) ** 2 - .004 * (2 * (z + CH / 2) / CH) ** 2, cy = -.036, top = ZC + CH / 2;
  roundCard(card, CW, CH, .022, CT, MAT.PAPER, 1, bend, { nx: 64, nz: 90 });
  const face = (x, z) => bend(x, z) - CT / 2 - .0007;
  inlay(card, roundRect(CW - .16, CH - .16, .012, -.08), .0030, face, MAT.FOIL, 0); inlay(card, roundRect(CW - .20, CH - .20, .010, -.10), .0011, face, MAT.FOIL, 0);
  card.place(M.move(XC, cy, top));

  /* ── the vellum over the card, tied with nothing: it lies there and is drawn away ── */
  const VW = CW + .05, VH = CH + .05;
  vellum.sheet((u, v) => { const x = (u - .5) * VW, z = (.5 - v) * VH, sag = .010 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v); return [x, -.006 - sag + .004 * noise3(x * 3, z * 3, 21), z]; }, 40, 56, MAT.SILK, { id: 4 });

  /* ── the lid: velvet, a gold border and a round gold medallion with a four-pointed star ── */
  const LW = BW + .05, LD = BD + .05, LT = .045, SK = .13;
  brick(lid, [0, -LT / 2, 0], [LW / 2, LT / 2, LD / 2], .02, MAT.VELVET, VEL);
  for (const s of [-1, 1]) { brick(lid, [s * (LW / 2 - .02), SK / 2 - LT, 0], [.02, SK / 2, LD / 2], .012, MAT.VELVET, VEL); brick(lid, [0, SK / 2 - LT, s * (LD / 2 - .02)], [LW / 2 - .04, SK / 2, .02], .012, MAT.VELVET, VEL); }
  inlay(lid, roundRect(LW - .16, LD - .16, .05, (LD - .16) / 2), .0045, -LT - .0012, MAT.FOIL, 0); inlay(lid, roundRect(LW - .21, LD - .21, .04, (LD - .21) / 2), .0016, -LT - .0012, MAT.FOIL, 0);
  const disc = (R, y, mat, id = 0) => { const n = [0, -1, 0], seg = 64; for (let i = 0; i < seg; i++) { const a = 2 * Math.PI * i / seg, b = 2 * Math.PI * (i + 1) / seg; lid.tri([0, y, 0], [R * Math.cos(a), y, R * Math.sin(a)], [R * Math.cos(b), y, R * Math.sin(b)], n, n, n, [.5, .5], [1, 0], [1, 1], mat, id); } };
  disc(.205, -LT - .0014, MAT.FOIL); lid.wire(Array.from({ length: 73 }, (_, i) => { const a = 2 * Math.PI * i / 72; return [.205 * Math.cos(a), -LT - .006, .205 * Math.sin(a)]; }), .008, MAT.BRASS, { sides: 8, loop: true });
  lid.wire(Array.from({ length: 73 }, (_, i) => { const a = 2 * Math.PI * i / 72; return [.165 * Math.cos(a), -LT - .004, .165 * Math.sin(a)]; }), .0035, MAT.BRASS, { sides: 6, loop: true });
  let from = lid.t.length; sparkle(lid, M.id(), .12, MAT.FOIL, 0, .10); lid.place(M.mul(M.move(0, -LT - .010, 0), M.turn(0, 45, 0)), from);

  /* ── two gold rings on the satin: a plain band and one with a stone held by four claws ── */
  const band = (g, R, w, t, mat, id) => g.sheet((u, v) => { const a = 2 * Math.PI * u, b = 2 * Math.PI * v, c = Math.cos(b), s = Math.sin(b), k = .55, sx = Math.sign(c) * Math.abs(c) ** k, sy = Math.sign(s) * Math.abs(s) ** k, q = R + t * (sx + .16 * (1 - sy * sy)); return [q * Math.cos(a), w * sy, q * Math.sin(a)]; }, 120, 30, mat, { loopU: true, loopV: true, id });
  const GOLD = 5, ringAt = portrait ? [[.48, ZC - BD / 2 - .44, 18], [.70, ZC - BD / 2 - .30, -10]] : [[XC + BW / 2 + .62, ZC - .52, 18], [XC + BW / 2 + .86, ZC - .36, -10]];
  from = rings.t.length; band(rings, .105, .026, .018, MAT.STEEL, GOLD); rings.place(M.mul(M.move(ringAt[0][0], fold(ringAt[0][0], ringAt[0][1]) - .030, ringAt[0][1]), M.turn(4, ringAt[0][2], -3)), from);
  from = rings.t.length; band(rings, .098, .020, .015, MAT.STEEL, GOLD);
  for (let i = 0; i < 4; i++) { const a = rad(45 + 90 * i), q = .046; rings.wire([[q * .5 * Math.cos(a), -.012, .098 + q * .5 * Math.sin(a)], [q * Math.cos(a), -.050, .098 + q * Math.sin(a)]], .0055, MAT.STEEL, { sides: 6, id: GOLD }); }
  rings.ball([0, -.058, .098], .040, MAT.GLASS, { seg: 22, squash: [1, .72, 1] });
  rings.place(M.mul(M.move(ringAt[1][0], fold(ringAt[1][0], ringAt[1][1]) - .060, ringAt[1][1]), M.turn(-14, ringAt[1][2], 8)), from);

  /* ── eucalyptus and baby's breath on the satin ── */
  const sprigAt = portrait ? [[-.78, ZC + BD / 2 + .52, 200], [.86, ZC + BD / 2 + .30, 330]] : [[XC - BW / 2 - .70, ZC + .62, 120], [XC + BW / 2 + .55, ZC + .70, 300]];
  for (const [sx, sz, spin] of sprigAt) {
    const c = Math.cos(rad(spin)), s = Math.sin(rad(spin)), at = (u) => [sx + c * .95 * u + .10 * Math.sin(u * 3), fold(sx, sz) - .022, sz + s * .95 * u + .06 * Math.cos(u * 4)];
    around.wire(Array.from({ length: 16 }, (_, i) => at(i / 15)), (k) => .0085 - .004 * k, MAT.STEM, { sides: 7 });
    for (let i = 0; i < 9; i++) { const u = .08 + .10 * i, p = at(u), side = i % 2 ? 1 : -1; leaf(around, lay(p[0] - s * side * .02, p[1] - .006, p[2] + c * side * .02, spin + side * 70 + r(-12, 12), r(-8, 8), 0), r(.15, .20), r(.15, .19), r(.02, .06), Math.floor(r(0, 50))); }
    for (let i = 0; i < 26; i++) { const u = r(.05, 1.05), p = at(Math.min(1, u)), d = r(.02, .14), a = r(0, 6.28), q = [p[0] + d * Math.cos(a), p[1] - .012 - r(0, .02), p[2] + d * Math.sin(a)]; around.wire([[p[0], p[1] - .006, p[2]], q], .0022, MAT.STEM, { sides: 4 }); for (let k = 0; k < 3; k++) around.ball([q[0] + r(-.012, .012), q[1] - .004, q[2] + r(-.012, .012)], r(.009, .014), MAT.PAPER, { seg: 7, id: 6 }); }
  }

  /* ── a branch outside the window: never seen, only its shadow ── */
  for (let i = 0; i < 34; i++) { const a = r(-1.35, 1.35), b = r(-1.0, 1.0); leaf(gobo, M.mul(M.move(a, r(-.5, .5), b), M.turn(r(-50, 50), r(0, 360), r(-50, 50))), r(.42, .70), r(.16, .28), .1, 3); }
  for (let i = 0; i < 5; i++) gobo.wire([[-1.6, r(-.3, .3), r(-1, 1)], [0, 0, r(-.6, .6)], [1.6, r(-.3, .3), r(-1, 1)]], .016, MAT.STEM, { sides: 5 });

  const sun = [-2.9, -6.4, 7.0], aim = [XC, 0, ZC], way = V.unit(V.sub(sun, aim)), boxes = [{ ...softBox(sun, aim, .32, .32, 2300, [1, .84, .62]), small: true }, softBox([4.6, -8, 2.2], [0, 0, 0], 6, 6, 300, [.80, .88, 1]), softBox([-5.5, -5, -2.0], [0, 0, 0], 3, 5, 80, [1, .90, .76])];

  /* ── the motion ── */
  const dist = 9, tan = (portrait ? 4.70 : 3.36) / 2 / dist, ease = (a, b, t) => { const k = clamp01((t - a) / (b - a)); return k * k * (3 - 2 * k); };
  const pose = (t) => {
    const push = easeOut(.1, 3.6, t, 2.4), near = dist * (1.08 - .08 * push), tip = 7 * (1 - easeOut(.2, 3.4, t, 2.2)), whole = M.mul(M.move(0, 0, ZC), M.mul(M.turn(-tip, 0, 0), M.move(0, 0, -ZC)));
    // the lid: lifted towards you, tipped, carried up and away to the left
    const up = ease(.30, 1.05, t), away = ease(.80, 1.75, t), lidAt = M.mul(M.move(XC - 3.2 * away ** 1.4, -BH - .006 - 1.9 * up - .9 * away, ZC + .9 * away + .18 * up), M.turn(-20 * up - 18 * away, 16 * away, 9 * up + 22 * away));
    // the vellum: it lifts at one edge and is drawn off to the right
    const lift = ease(1.15, 1.50, t), slide = ease(1.35, 2.45, t), velAt = M.mul(M.move(XC + 3.4 * slide ** 1.3, cy - CT / 2 - .004 - .26 * lift - .30 * slide, ZC + .20 * slide), M.turn(0, -9 * slide, -6 * lift - 10 * slide));
    return {
      place: [M.id(), M.id(), lidAt, M.id(), velAt, M.id(), M.id()].map((m) => M.mul(whole, m)).concat([M.mul(M.move(...V.add(aim, V.mul(way, 4.2))), M.turn(0, 0, 0))]),
      on: [true, true, t < 1.85, true, t < 2.55, true, true, true], cam: { p: [0, -near, ZC + (portrait ? -.02 : 0)], tan, focus: near - .10, lens: .060 }, lamps: [], quads: boxes, bulbs: [], sparks: [],
    };
  };

  const inner = .12; // the names stay inside the gold border
  return {
    fps: FPS, frames: N, shutter: .46 / FPS, bounces: 5, pearl: 0, shapes: [ground, tray, lid, card, vellum, rings, around, gobo], live: [], copies: 4, room: 40000, pose,
    print: { settled: [3, [XC - CW / 2 + inner, top - inner - .03, XC + CW / 2 - inner, top - CH + inner + .03, cy - CT / 2 - .0008], 1, (t) => t > 2.20] },
    look: { inks: [[...cardInk, 0], [...cardInk, 0], [1, 1, 1, 0], [...velvet, 0], [.96, .95, .93, 0], [.98, .78, .46, .05], [.97, .97, .96, 0]], ribbon: satinInk }, bulb: { rgb: [1, 1, 1], gain: 0, r: .01 },
    sky: { zenith: [.40, .46, .56], horizon: [.46, .44, .40], ground: [.22, .19, .16] }, back: { at: [0, 0], width: 30, far: 14, blur: .4, gain: .2, lift: 1, tint: [1, 1, 1], bokeh: 1 },
    grade: { exposure: 1.02, contrast: 1.12, saturation: 1.08, vignette: .32, bloom: .045, spread: .55, warm: [1.03, 1, .96], keep: 9 },
  };
}
heirloom.pictures = { paper: 'grain' };
SCENES.heirloom = heirloom;
