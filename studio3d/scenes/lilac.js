// Lilac Wishes: a pearl envelope opens, an iridescent card glides out of it, and a glass ribbon writes the Lorcove "l"
// across the card while a second card looks over its shoulder. The words are live text, printed on the card by the page.
const LILAC_LOOKS = { // envelope, its inside, the card, the small card, the glass ribbon, the room
  lilac: [[.66, .55, .93], [.36, .22, .70], [.90, .84, 1], [.62, .82, 1], [.60, .33, 1], [.765, .690, .965]],
  rose: [[.95, .60, .74], [.70, .22, .42], [1, .86, .92], [.96, .80, .62], [.95, .13, .42], [.965, .720, .790]],
  ocean: [[.46, .66, .95], [.14, .30, .68], [.82, .92, 1], [.70, .94, .86], [.07, .36, .97], [.640, .790, .965]],
  mint: [[.52, .83, .70], [.12, .44, .34], [.86, 1, .94], [.96, .92, .68], [.05, .62, .42], [.690, .900, .815]],
};

function lilac({ look = 'lilac', aspect = 'portrait' } = {}) {
  const portrait = aspect === 'portrait', [shell, inner, sheet, small, glass, room] = LILAC_LOOKS[look], FZ = portrait ? -1.62 : -1.52, N = 102, FPS = 30;
  const set = new Shape(), env = new Shape(), flap = new Shape(), card = new Shape(), side = new Shape(), stars = [new Shape(), new Shape(), new Shape()];
  set.sheet((u, v) => { const x = (u - .5) * 30, a = v * 16; if (a < 10.4) return [x, -8 + a, FZ]; const b = a - 10.4, R = 2.4, q = b / R; return q < Math.PI / 2 ? [x, 2.4 + R * Math.sin(q), FZ + R * (1 - Math.cos(q))] : [x, 2.4 + R, FZ + R + (b - R * Math.PI / 2) * 4.4]; }, 4, 64, MAT.PAPER, { id: 8 });

  /* ── the envelope: its origin is the middle of its lower edge ── */
  const W = 1.90, H = 1.26, YB = .085, YF = -.165, hem = (pts, r) => env.wire(pts, r, MAT.GLOSS, { id: 3, sides: 8 });
  brick(env, [0, YB, H / 2], [W / 2 - .01, .0095, H / 2], .009, MAT.PAPER, 2);
  const edgeZ = (x) => { const k = clamp01((x + W / 2) / (W / 2 + .12)); return H * (1 - .70 * (.80 * k + .20 * k * k)) - .010; }, low = (x) => { const k = Math.abs(x) / (W / 2); return .455 * H * (1 - k) ** 1.06 * (1 - .10 * Math.exp(-((x / .12) ** 2))) - .010 * Math.exp(-((x / .10) ** 2)); };
  for (const s of [-1, 1]) { // the two side leaves, then the lower one over them
    env.sheet((u, v) => { const x = -W / 2 + u * (W / 2 + .10), z = v * edgeZ(x); return [s * -x * -1, YF - .018 * Math.sin(Math.PI * v) * Math.sin(Math.PI * Math.min(1, u * 1.1)), z]; }, 44, 26, MAT.PAPER, { id: 1 });
    hem(Array.from({ length: 40 }, (_, i) => { const x = -W / 2 + i / 39 * (W / 2 + .06); return [s * x, YF - .003, edgeZ(x)]; }), .0060);
    env.sheet((u, v) => { const a = Math.PI * u, r = (YB - YF) / 2; return [s * (W / 2 + r * .62 * Math.sin(a)), (YB + YF) / 2 - r * Math.cos(a), v * H * (1 - .012 * Math.sin(a))]; }, 12, 14, MAT.PAPER, { id: 1 }); // soft folded sides
  }
  env.sheet((u, v) => { const x = (u - .5) * W, z = v * low(x); return [x, YF - .030 - .014 * Math.sin(Math.PI * v) * (1 - (2 * x / W) ** 2), z]; }, 90, 18, MAT.PAPER, { id: 1 });
  hem(Array.from({ length: 80 }, (_, i) => { const x = (i / 79 - .5) * W * .995; return [x, YF - .033, low(x)]; }), .0062);
  const ELL = [[-.100, 0, .030], [-.050, 0, .046], [.010, 0, .092], [.072, 0, .180], [.094, 0, .262], [.064, 0, .302], [.020, 0, .270], [-.010, 0, .180], [-.012, 0, .090], [.018, 0, .036], [.070, 0, .030], [.128, 0, .078]]; // the Lorcove l
  env.wire(spline(ELL.map(([x, , z]) => { const X = x * 1.25, Z = z * 1.25 + .075; return [X, YF - .0335 - .014 * Math.sin(Math.PI * clamp01(Z / low(X))) * (1 - (2 * X / W) ** 2), Z]; })), .0085, MAT.PAPER, { id: 1, sides: 12 });

  /* ── its top leaf, hinged on the upper edge, hanging down in front when closed ── */
  const FL = .86, half = (d) => W / 2 * (1 - (d / FL) ** 1.22) ** .86 + .0;
  flap.sheet((u, v) => { const d = v * FL * .9995, w = half(d); return [(u - .5) * 2 * w, -.014 * Math.sin(Math.PI * v), -d]; }, 50, 34, MAT.PAPER, { id: 1 });
  flap.sheet((u, v) => { const d = v * FL * .9995, w = half(d); return [(u - .5) * 2 * w, .006 - .014 * Math.sin(Math.PI * v), -d]; }, 50, 34, MAT.PAPER, { id: 2 });
  flap.wire(Array.from({ length: 81 }, (_, i) => { const k = i / 40 - 1, d = FL * (1 - Math.abs(k) ** 1.5); return [Math.sign(k) * half(Math.min(d, FL * .9995)), -.002 - .014 * Math.sin(Math.PI * d / FL), -d]; }), .0062, MAT.GLOSS, { id: 3, sides: 8 });
  flap.ball([0, -.030, -FL + .150], .092, MAT.GLASS, { seg: 40, id: 4, squash: [1, .42, 1] }); // a glass seal

  /* ── the card and the small card ── */
  const CW = 1.60, CH = portrait ? 2.42 : 2.12, CT = .050; plate(card, CW, CH, .165, CT, .023, MAT.PEARL, 5); plate(side, 1.04, 1.42, .105, .036, .016, MAT.PEARL, 6);
  sparkle(side, M.move(.26, -.030, .42), .135, MAT.GLASS, 4); side.wire([[-.22, -.024, -.02], [-.02, -.024, -.02]], .0065, MAT.GLOSS, { id: 7 });
  for (const [k, top, y, id] of [[0, (x) => -.12 - .62 * (x - .02) ** 2 - .10 * x, -.0225, 9], [1, (x) => -.36 - .70 * (x - .06) ** 2 - .16 * x, -.0265, 7]]) { // two hills of coloured glass along its lower edge
    side.sheet((u, v) => { const x = (u - .5) * 1.00, b = -.69 + (Math.abs(x) > .42 ? .5 * (Math.abs(x) - .42) : 0); return [x, y, b + v * Math.max(.002, top(x) - b)]; }, 40, 10, MAT.PEARL, { id }); side.wire(Array.from({ length: 40 }, (_, i) => { const x = (i / 39 - .5) * 1.0; return [x, y - .001, top(x)]; }), .0042, MAT.GLOSS, { id: 3, sides: 6 });
  }

  /* ── the glass ribbon on the card, for any moment of its growing ── */
  const LZ = portrait ? .02 : .12, path = spline([[-.52, -.104, -1.06], [-.28, -.106, -.80], [.06, -.108, -.60], [.34, -.225, -.38], [.56, -.205, -.06], [.620, -.160, .26], [.48, -.130, .44], [.300, -.116, .34], [.195, -.110, .04], [.205, -.107, -.26], [.330, -.106, -.50], [.500, -.104, -.60], [.640, -.104, -.56], [.735, -.104, -.42]].map(([x, y, z]) => [x, y, z + LZ]), 22);
  const ribbon = (t) => { const g = new Shape(), k = easeOut(.95, 2.45, t, 2.3); if (k < .02) return g; const n = Math.max(6, Math.round(path.length * k)), pts = path.slice(0, n), tip = (i) => { const d = n - 1 - i; return d < 7 ? Math.sqrt(Math.max(.02, 1 - ((7 - d) / 7) ** 2)) : 1; }; g.wire(pts, (u) => { const i = u * (n - 1), q = i / path.length; return (.060 + .013 * Math.sin(q * 9 + .5)) * tip(i); }, MAT.GLASS, { id: 4, sides: 30 }); return g; };

  const boxes = [softBox([-4.2, -6.6, 5.6], [0, 0, -.3], 2.4, 2.4, 1420, [1, .985, 1]), softBox([4.6, -4.0, 1.4], [0, 0, -.2], .8, 5, 330, [.20, .80, 1]), softBox([-5.0, -3.4, -.2], [0, 0, -.2], .8, 5, 290, [1, .30, .90]), softBox([.6, 3.6, 6.0], [0, 0, -1], 4, 1.6, 420, [1, 1, 1]), softBox([1.4, -12, 3.6], [0, 0, 0], 9, 3.4, 190, [.98, .96, 1])];

  /* ── the motion ── */
  const dist = 9, tan = (portrait ? 4.62 : 2.86) / 2 / dist;
  const pose = (t) => {
    const calm = 1 - smooth(2.5, 3.25, t), push = easeOut(.1, 3.2, t, 2.2), near = dist * (1.06 - .06 * push), zc0 = portrait ? -.80 : -.50, zc1 = portrait ? -.38 : -.27, zc = zc0 + (zc1 - zc0) * smooth(.55, 2.0, t), E = M.mul(M.move(0, 0, FZ + .002), M.turn(0, 0, 0)), back = 1.70158, over = (a, b, s = 1) => { const k = clamp01((t - a) / (b - a)) - 1; return k <= -1 ? 0 : 1 + (s * back + 1) * k ** 3 + s * back * k * k; };
    const lift = 189 * smooth(.12, .80, t) + calm * 3 * Math.sin(Math.max(0, t - .80) * 9) * Math.exp(-Math.max(0, t - .80) * 3.4) * (t > .80 ? 1 : 0), up = over(.70, 1.92, .55), lean = over(1.05, 2.15, .9), w = Math.sin(t * 1.9) * calm;
    const z0 = FZ + .06 - CH / 2 + 1.12, z1 = FZ + .12 + CH / 2, tilt = portrait ? 3.2 : 4.6, yh = YF - .042 + (.075 - YF + .042) * smooth(40, 120, lift); // the leaf is folded over from the back, so it ends up behind the card
    return {
      place: [M.id(), E, M.mul(E, M.mul(M.move(0, yh, H - .004), M.turn(-lift, 0, 0))), M.mul(M.move(-.02 * up, .010, z0 + (z1 - z0) * up), M.turn(0, tilt * up + .5 * w, -3.5 * Math.sin(Math.PI * clamp01((t - .8) / 1.4)))),
        M.mul(M.move((portrait ? .50 : 1.02) + (portrait ? .20 : .24) * lean, .62, FZ + .73 - 1.6 * (1 - lean) + (portrait ? 1.06 : .03) * lean), M.turn(0, -13 * lean + .6 * w, 9)), null,
        ...[[portrait ? -.84 : -1.42, -.35, portrait ? 1.30 : .78, 1.15, 26], [portrait ? .80 : 1.72, -.5, portrait ? 1.56 : .86, 1.55, -22], [portrait ? -.30 : -1.96, -.7, portrait ? 1.62 : .18, 1.9, 34]].map(([x, y, z, t0, a], i) => { const k = over(t0, t0 + .7, 1.4); return M.mul(M.move(x, y, z + .03 * Math.sin(t * 1.4 + i * 2) * calm), M.mul(M.turn(0, a * .3, a + 120 * (1 - k) + 8 * w), [Math.max(.001, k), 0, 0, 0, 0, Math.max(.001, k), 0, 0, 0, 0, Math.max(.001, k), 0])); })].map((m, i, all) => m || all[3]),
      on: [true, true, true, true, t > .9, true, true, true, true], cam: { p: [0, -near, zc], tan, focus: near - .10, lens: .085 }, lamps: [], quads: boxes, bulbs: [], sparks: [],
    };
  };
  stars.forEach((g, i) => sparkle(g, M.id(), [.150, .115, .085][i], i === 1 ? MAT.PEARL : MAT.GLASS, i === 1 ? 3 : 4));

  const mouth = [-1, -.8, -.6, -.4, -.2, 0, .2, .4, .6, .8, 1].map((k) => { const x = k * W / 2; return [x, YF - .02, FZ + .002 + Math.max(edgeZ(x), edgeZ(-x), low(x))]; }); // the envelope's front: the words rise out from behind it with the card
  return {
    hide: (t) => (t < 2.2 ? mouth : null),
    fps: FPS, frames: N, shutter: .46 / FPS, bounces: 7, pearl: 0, clear: .62, shapes: [set, env, flap, card, side, new Shape(), ...stars], live: [{ obj: 5, make: ribbon }], copies: 4, room: 18000, pose,
    print: { settled: [3, [-CW / 2 + .155, CH / 2 - .165, CW / 2 - .155, -.36, -CT / 2 - .002], 1, (t) => t > .50], aside: [4, [-.42, .44, .18, .04, -.020], 1, (t) => t > 1.2], frame: [3, [-CW / 2, CH / 2, CW / 2, -CH / 2, -CT / 2], 1, (t) => t > .7] }, // frame: the whole card, for the home page, where it leans out of its panel
    look: { inks: [[.98, .97, 1, 0], [...shell, 3], [...inner, 3], [1, 1, 1, .1], [...glass, 10], [...sheet, 0], [...small, 0], [small[0] * .62, small[1] * .66, small[2], 0], [...room, 4], [small[0] * .78, small[1] * .86, small[2], 0]], ribbon: glass }, bulb: { rgb: [1, 1, 1], gain: 0, r: .01 },
    sky: { zenith: [.40, .38, .56], horizon: [.46, .40, .62], ground: [.26, .19, .42] }, back: { at: [0, 0], width: 30, far: 14, blur: .4, gain: .2, lift: 1, tint: [1, 1, 1], bokeh: 1 },
    grade: { vivid: true, exposure: .80, contrast: 1.16, saturation: 1.10, vignette: .12, bloom: .06, spread: .55, warm: [1, 1, 1], keep: 9 },
  };
}
lilac.pictures = { paper: 'grain' };
SCENES.lilac = lilac;
