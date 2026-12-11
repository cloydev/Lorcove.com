// Birthday Pop's own scene: an old television at a party. A knob clicks, a thin line of light opens into a picture, the set
// hops for joy and balloons come up behind it. The moving picture on the screen and the words on its plate are live.
const TV_LOOKS = { coral: { shell: [.90, .115, .060], face: [.97, .885, .72], room: [1, .56, .20], floor: [.99, .40, .22], party: [[1, .74, .12], [.10, .66, .62], [.98, .22, .42], [.27, .45, .95], [.98, .93, .84]] } };

function tv({ look = 'coral', aspect = 'portrait' } = {}) {
  const portrait = aspect === 'portrait', L = TV_LOOKS[look] || TV_LOOKS.coral, r = dice(77), N = 96, FPS = 30, FLOOR = portrait ? -1.66 : -1.42, SW = 1.90, SH = 1.76, SZ = .235, TZ = FLOOR + .22 + 1.22;
  const room = new Shape(), shell = new Shape(), knobR = new Shape(), knobL = new Shape(), rods = [new Shape(), new Shape()], flags = new Shape(), sign = new Shape(), bits = new Shape();
  // inks: 0 paper, 1 shell, 2 face, 3 wall, 4 floor, 5 rubber, 6 glass, 7 steel, 8 the light on the screen, 9–13 party colours, 14 gold-brown
  const inks = [[.985, .97, .93, 2], [...L.shell, .16], [...L.face, .20], [...L.room, .55], [...L.floor, 4], [.020, .016, .016, .30], [.010, .014, .018, 0], [.90, .88, .86, .16], [.72, .90, 1, 3.4], ...L.party.map((c) => [...c, .20]), [.42, .20, .07, .24]];

  /* ── the room: a wall that curves into the table ── */
  room.sheet((u, v) => { const x = (u - .5) * 34, a = v * 18; if (a < 10.4) return [x, -8 + a, FLOOR]; const b = a - 10.4, R = 1.5, q = b / R; return q < Math.PI / 2 ? [x, 2.4 + R * Math.sin(q), FLOOR + R * (1 - Math.cos(q))] : [x, 2.4 + R, FLOOR + R + (b - R * Math.PI / 2) * 4.4]; }, 4, 64, MAT.MATTE, { id: 3 });

  /* ── the set: its middle at 0, its front facing -Y ── */
  brick(shell, [0, .06, 0], [1.125, .62, 1.205], .300, MAT.MATTE, 1); { const f = shell.t.length; plate(shell, 2.06, 2.22, .270, .070, .030, MAT.MATTE, 2); shell.place(M.move(0, -.560, 0), f); }
  { const f = shell.t.length; plate(shell, SW + .115, SH + .115, .330, .050, .022, MAT.MATTE, 5); shell.place(M.move(0, -.590, SZ), f); } // the rubber round the glass
  const bulge = (x, z) => -.608 - .075 * (1 - (x / (SW / 2)) ** 2) * (1 - ((z + SH / 2) / (SH / 2)) ** 2); { const f = shell.t.length; roundCard(shell, SW, SH, .290, .006, MAT.GLOSS, 6, bulge, { nx: 60, nz: 56 }); shell.place(M.move(0, 0, SZ + SH / 2), f); }
  inlay(shell, roundRect(1.98, 2.14, .240, 1.07), .0075, -.5965, MAT.STEEL, 7); // a chrome line round the face
  const CZ = -.872; { const f = shell.t.length; plate(shell, 1.12, .235, .050, .020, .008, MAT.STEEL, 7); plate(shell, 1.07, .188, .036, .026, .006, MAT.PAPER, 0); shell.place(M.move(0, -.602, CZ), f); } // the plate with the words
  const dial = (g, q) => { lathe(g, soften([[q, 0], [q, -.085], [q * .80, -.125], [0, -.125]], .018), MAT.STEEL, 7, { seg: 56 }); lathe(g, [[q * .70, -.1265], [q * .62, -.133], [0, -.133]], MAT.MATTE, 1, { seg: 40 }); for (let i = 0; i < 26; i++) { const a = i / 26 * 2 * Math.PI; g.wire([[q * 1.005 * Math.cos(a), -.012, q * 1.005 * Math.sin(a)], [q * 1.005 * Math.cos(a), -.080, q * 1.005 * Math.sin(a)]], .0060, MAT.STEEL, { id: 7, sides: 5 }); } brick(g, [0, -.137, q * .42], [.011, .008, q * .22], .006, MAT.MATTE, 0 + 5); };
  dial(knobL, .118); dial(knobR, .118); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = rad(225 - i * 33.75); shell.ball([s * .785 + .162 * Math.cos(a), -.598, CZ + .162 * Math.sin(a)], .0085, MAT.MATTE, { seg: 8, id: 1 }); }
  for (const s of [-1, 1]) for (const y of [-.34, .42]) { const f = shell.t.length; lathe(shell, soften([[.085, 0], [.085, .02], [.046, .30], [0, .30]], .01), MAT.MATTE, 14, { seg: 28 }); shell.place(M.mul(M.move(s * .80, y, -1.185), M.mul(M.turn(-90, 0, 0), M.turn(0, 0, 0))), f); } // four little legs
  shell.ball([.10, .06, 1.195], .165, MAT.STEEL, { seg: 40, id: 7, squash: [1.25, .9, .62] }); // where the aerials stand
  rods.forEach((g, i) => { const s = i ? 1 : -1; g.wire([[0, 0, 0], [0, 0, .52]], .0135, MAT.STEEL, { id: 7, sides: 12 }); g.wire([[0, 0, .50], [0, 0, .98]], .0088, MAT.STEEL, { id: 7, sides: 12 }); g.ball([0, 0, 1.0], .036, MAT.GLOSS, { seg: 24, id: i ? 9 : 10 }); void s; });
  { const f = shell.t.length, H = .60, Q = .250; shell.sheet((u, v) => { const a = 2 * Math.PI * u, k = v; return [Q * (1 - k) * Math.cos(a), Q * (1 - k) * Math.sin(a), H * k]; }, 64, 10, MAT.MATTE, { loopU: true, id: 12 }); // a party hat
    for (let i = 0; i < 4; i++) shell.wire(Array.from({ length: 60 }, (_, j) => { const k = .10 + i * .22 + j / 59 * .20, a = j / 59 * 2 * Math.PI; return [(Q * (1 - k) + .006) * Math.cos(a), (Q * (1 - k) + .006) * Math.sin(a), H * k]; }), .013, MAT.MATTE, { id: 9 + (i % 2) * 4, sides: 6 }); for (let i = 0; i < 46; i++) shell.ball([r(-.06, .06), r(-.06, .06), H + r(-.03, .07)], r(.022, .036), MAT.MATTE, { seg: 8, id: 13 }); shell.place(M.mul(M.move(-.70, -.02, 1.155), M.turn(6, -17, 0)), f); }

  /* ── flags, presents, and in a wide view a board with the words ── */
  const rope = (x, k) => (portrait ? 2.26 : 1.52) - (portrait ? .42 : .34) * Math.cos(x * (portrait ? 1.2 : .52) + k) ** 2, WX = portrait ? 1.7 : 3.7; flags.wire(Array.from({ length: 60 }, (_, i) => { const x = (i / 59 - .5) * 2 * WX; return [x, 1.05, rope(x, .3)]; }), .008, MAT.MATTE, { id: 0, sides: 6 });
  for (let i = 0, n = portrait ? 7 : 15; i < n; i++) { const x = -WX + (i + .5) * 2 * WX / n, z = rope(x, .3), w = .185, sl = (rope(x + .1, .3) - rope(x - .1, .3)) / .2, f = flags.t.length; flags.sheet((u, v) => { const k = 1 - v * .999, b = (u - .5) * 2 * w * k; return [b, -.02 * Math.sin(v * 3 + i) - .03 * Math.sin(u * 4 + i * 2) * v, b * sl - v * .40]; }, 8, 8, MAT.MATTE, { id: 9 + i % 5 }); flags.place(M.move(x, 1.05, z), f); }
  const gift = (x, y, w, h, c, s, turn) => { const f = bits.t.length; brick(bits, [0, 0, h / 2], [w / 2, w / 2, h / 2], .020, MAT.MATTE, c); brick(bits, [0, 0, h], [w / 2 + .022, w / 2 + .022, .052], .018, MAT.MATTE, c); for (const q of [0, 1]) brick(bits, [0, 0, h / 2 + .006], q ? [w * .10, w / 2 + .026, h / 2 + .052] : [w / 2 + .026, w * .10, h / 2 + .052], .010, MAT.GLOSS, s); const k = bits.t.length; for (const q of [-1, 1]) bits.wire(Array.from({ length: 34 }, (_, i) => { const a = i / 33 * 2 * Math.PI; return [q * (.025 + w * .30 * (1 - Math.cos(a)) / 2), .02 * Math.sin(a * 2), .022 + w * .17 * Math.sin(a) + w * .14 * (1 - Math.cos(a)) / 2]; }), (u) => .020 + .012 * Math.sin(u * Math.PI), MAT.GLOSS, { id: s, sides: 10 }); bits.place(M.move(0, 0, h + .05), k); bits.place(M.mul(M.move(x, y, FLOOR), M.turn(0, 0, turn)), f); };
  if (portrait) { gift(-.90, -1.12, .42, .36, 10, 9, 18); gift(.94, -1.22, .34, .46, 12, 13, -24); } else { gift(2.62, -.50, .56, .50, 10, 9, -18); gift(2.30, -1.05, .34, .30, 9, 11, 22); gift(-2.72, -.72, .46, .40, 12, 13, 24); }
  for (let i = 0; i < (portrait ? 46 : 90); i++) { const x = r(-1, 1) * (portrait ? 1.5 : 3.3), y = r(-2.6, .4), f = bits.t.length; bits.sheet((u, v) => [(u - .5) * .065, (v - .5) * .042, .008 + .014 * Math.sin(u * 3)], 3, 1, MAT.MATTE, { id: 9 + i % 5 }); bits.place(M.mul(M.move(x, y, FLOOR), M.turn(r(-12, 12), r(-12, 12), r(0, 360))), f); }
  if (!portrait) { plate(sign, 1.86, 2.06, .12, .060, .024, MAT.MATTE, 1); { const f = sign.t.length; plate(sign, 1.68, 1.88, .070, .050, .012, MAT.PAPER, 0); sign.place(M.move(0, -.020, 0), f); } for (const s of [-1, 1]) sign.wire([[s * .52, .04, -.98], [s * .66, .12, -1.36]], .040, MAT.WOOD, { sides: 10 }); }

  /* ── balloons, each with its own moment ── */
  const spots = (portrait ? [[-.98, .78, 1.06, .34, 12, .86], [1.00, .92, .88, .36, 10, 1.00], [.74, 1.30, 1.62, .27, 9, 1.20], [-.62, 1.40, 1.78, .25, 11, 1.10]] : [[-.10, .95, .70, .36, 12, .86], [2.46, .95, .62, .38, 10, 1.0], [2.06, 1.35, 1.10, .27, 9, 1.2], [.18, 1.40, 1.16, .26, 11, 1.1], [-3.0, .9, .50, .32, 9, 1.05]]), fly = spots.map(([, , , q, c]) => { const g = new Shape(); balloon(g, q, c, { string: 2.0, lean: .10 }); return g; });

  /* ── the light on the screen: first a line, then the whole glass ── */
  const open = (t) => smooth(.66, .86, t), beam = (t) => { const g = new Shape(), k = open(t), w = SW * (.30 + .70 * smooth(.56, .68, t)), h = Math.max(.022, SH * k); roundCard(g, w - .02, h - .004, Math.min(.285, h * .48), .004, MAT.EMIT, 8, (x, z) => bulge(x, z - (SH - h) / 2) - .006, { nx: 40, nz: 34 }); g.place(M.move(0, 0, SZ + h / 2)); return g; };

  const boxes = [softBox([-4.2, -6.6, 5.8], [0, 0, 0], 1.9, 1.9, 1720, [1, .95, .86]), softBox([5.0, -4.4, 1.6], [0, 0, 0], 1, 5, 300, [1, .82, .72]), softBox([.6, 3.0, 6.0], [0, 0, 0], 4, 1.6, 340, [1, .9, .78]), softBox([1.2, -12, 3.4], [0, 0, 0], 9, 3.4, 150, [1, .97, .94])];
  const dist = 9, tan = (portrait ? 4.62 : 3.30) / 2 / dist, X = portrait ? 0 : 1.12, back = 1.70158, over = (a, b, s = 1) => { const k = clamp01((t0 - a) / (b - a)) - 1; return k <= -1 ? 0 : 1 + (s * back + 1) * k ** 3 + s * back * k * k; }; let t0 = 0;
  const pose = (t) => {
    t0 = t; const calm = 1 - smooth(2.4, 3.1, t), push = easeOut(0, 3.1, t, 2.2), near = dist * (1.06 - .06 * push), click = smooth(.26, .38, t), hop = (a, h) => { const k = (t - a) / .34; return k > 0 && k < 1 ? h * 4 * k * (1 - k) : 0; }, z = hop(1.00, .13) + hop(1.36, .055), lean = 5.5 * Math.sin((t - 1.0) * 9) * Math.exp(-Math.max(0, t - 1.0) * 2.6) * (t > 1 ? 1 : 0), wob = (f, q) => (t > .34 ? 8 * Math.exp(-(t - .34) * 1.5) * Math.sin((t - .34) * f + q) : 0) + 1.2 * Math.sin(t * 2 + q) * calm;
    const T = M.mul(M.move(X, .10, FLOOR + .225 + z), M.mul(M.turn(0, lean, 0), M.mul(M.turn(0, 0, portrait ? 0 : -5), M.move(0, 0, 1.22 - .225 + .205)))), s = portrait ? 1 : .86, K = M.mul(T, [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, portrait ? 0 : -(1 - s) * 1.42]);
    return {
      place: [M.id(), K, M.mul(K, M.mul(M.move(-.785, -.598, CZ), M.turn(0, 34, 0))), M.mul(K, M.mul(M.move(.785, -.598, CZ), M.turn(0, -60 + 118 * click, 0))), M.mul(K, M.mul(M.move(.02, .06, 1.25), M.turn(0, -32 + wob(24, 0), 0))), M.mul(K, M.mul(M.move(.18, .06, 1.25), M.turn(0, 30 + wob(21, 1.4), 0))), M.id(), K, M.mul(M.move(-1.50, .30, FLOOR + 1.36), M.turn(0, 2.2, 14)), M.id(),
        ...spots.map(([x, y, h, , , a], i) => { const k = over(a, a + .95, .7); return M.mul(M.move(x + .02 * Math.sin(t * 1.5 + i * 2) * calm, y, h - 3.6 * (1 - k) - .10), M.turn(3 * Math.sin(t * 1.3 + i) * calm, 5 * Math.sin(t * 1.1 + i * 2.1) * calm + (i % 2 ? 5 : -5), 0)); })],
      on: [true, true, true, true, true, true, true, t > .56, !portrait, true, ...spots.map(([, , , , , a]) => t > a)], cam: { p: [0, -near, portrait ? .06 : .02], tan, focus: near - .58, lens: .105 }, lamps: t > .60 ? [{ at: M.at(K, [0, -1.15, SZ]), r: .34, rgb: [.62, .86, 1], watt: 62 * open(t) }] : [], quads: boxes, bulbs: [], sparks: [],
    };
  };

  return {
    fps: FPS, frames: N, shutter: .46 / FPS, bounces: 6, pearl: 0, shapes: [room, shell, knobL, knobR, ...rods, flags, new Shape(), sign, bits, ...fly], live: [{ obj: 7, make: beam }], copies: 4, room: 7000, pose,
    print: { label: [1, [-.515, CZ + .080, .515, CZ - .080, -.617], 1, () => true], settled: [1, [-SW / 2, SZ + SH / 2, SW / 2, SZ - SH / 2, -.640], 1, (t) => t > .94], aside: [8, [-.74, .84, .74, -.84, -.048], 1, () => !portrait] },
    look: { inks, ribbon: [.98, .22, .30] }, bulb: { rgb: [1, 1, 1], gain: 0, r: .01 },
    sky: { zenith: [.34, .30, .26], horizon: [.36, .28, .22], ground: [.26, .14, .08] }, back: { at: [0, 0], width: 30, far: 14, blur: .4, gain: .2, lift: 1, tint: [1, 1, 1], bokeh: 1 },
    grade: { vivid: true, exposure: .88, contrast: 1.16, saturation: 1.06, vignette: .18, bloom: .065, spread: .6, warm: [1, 1, 1], keep: 9 },
  };
}
tv.pictures = { paper: 'grain' };
SCENES.tv = tv;
