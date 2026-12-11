// Lilac Wishes' own scene: an instant camera takes a picture. The button goes down, the flash fires, the rollers push the
// print out of the slot and it swings down to face you. What is on the print (a photo or a moving picture), the words under
// it and the name on the camera's label are live: the page lays them on the paper.
const CAMERA_LOOKS = { lilac: { body: [.36, .23, .74], top: [.86, .80, .97], trim: [.24, .13, .56], button: [1, .30, .50], room: [.60, .47, .92], stripes: [[1, .36, .60], [1, .62, .36], [1, .86, .40], [.40, .84, .70], [.40, .70, 1]] } };

function camera({ look = 'lilac', aspect = 'portrait' } = {}) {
  const portrait = aspect === 'portrait', L = CAMERA_LOOKS[look] || CAMERA_LOOKS.lilac, r = dice(31), N = 96, FPS = 30, PW = 1.78, PH = 2.26, SLOT = [0, -.565, -.635];
  const set = new Shape(), body = new Shape(), press = new Shape(), flash = new Shape(), glow = new Shape(), card = new Shape(), hearts = new Shape(), line = new Shape();
  // inks: 0 print, 1 the undeveloped picture, 2 body, 3 top, 4 dark trim, 5 button, 6 room, 7 black glass, 8 steel, 9 label, 10–14 stripes, 15 light
  const inks = [[.965, .955, .945, 2], [.60, .62, .66, 2], [...L.body, .20], [...L.top, .22], [...L.trim, .18], [...L.button, .04], [...L.room, .50], [.012, .010, .022, 0], [.86, .85, .90, .22], [.985, .98, .97, 2], ...L.stripes.map((c) => [...c, .20]), [1, .84, .58, 1.9]];

  /* ── the room: a smooth wall, a string of lights with a few prints, all out of focus ── */
  set.sheet((u, v) => { const x = (u - .5) * 34, a = v * 18, FZ = portrait ? -2.85 : -2.0; if (a < 10.4) return [x, -8 + a, FZ]; const b = a - 10.4, R = 2.6, q = b / R; return q < Math.PI / 2 ? [x, 2.4 + R * Math.sin(q), FZ + R * (1 - Math.cos(q))] : [x, 2.4 + R, FZ + R + (b - R * Math.PI / 2) * 4.4]; }, 4, 64, MAT.MATTE, { id: 6 });
  const sag = (x) => (portrait ? 2.72 : 1.84) - .34 * Math.cos(x * (portrait ? .95 : .62)) ** 2, wide = portrait ? 2.6 : 5.2;
  line.wire(Array.from({ length: 70 }, (_, i) => { const x = (i / 69 - .5) * 2 * wide; return [x, 2.6, sag(x)]; }), .010, MAT.MATTE, { id: 4, sides: 6 });
  for (let i = 0; i < (portrait ? 8 : 15); i++) { const x = -wide + (i + .5) * 2 * wide / (portrait ? 8 : 15), z = sag(x); line.wire([[x, 2.6, z], [x, 2.6, z - .07]], .016, MAT.MATTE, { id: 4, sides: 6 }); line.ball([x, 2.6, z - .125], .058, MAT.EMIT, { seg: 16, id: 15, squash: [1, 1, 1.25] }); }
  for (const [x, a, c] of portrait ? [[-1.55, 5, 10], [1.62, -6, 13]] : [[-3.5, 5, 10], [3.42, -5, 12], [-4.6, -3, 13]]) { const f = line.t.length; plate(line, .62, .78, .02, .012, .004, MAT.PAPER, 0); line.flat([[-.25, -.0085, -.18], [.25, -.0085, -.18], [.25, -.0085, .31], [-.25, -.0085, .31]], MAT.MATTE, c); line.place(M.mul(M.move(x, 2.52, sag(x) - .46), M.turn(0, a, 0)), f); brick(line, [x, 2.48, sag(x) - .06], [.028, .03, .075], .012, MAT.WOOD, 3); }

  /* ── the camera, its middle at 0, its front facing -Y ── */
  brick(body, [0, .04, -.31], [1.02, .52, .37], .115, MAT.MATTE, 2); brick(body, [0, .12, .34], [.95, .42, .36], .150, MAT.MATTE, 3);
  for (const s of [-1, 1]) brick(body, [s * .745, -.02, .035], [.285, .505, .028], .022, MAT.MATTE, 4); // the seam between the two halves, round the lens
  brick(body, [0, -.505, -.565], [.965, .075, .115], .055, MAT.MATTE, 4); brick(body, [0, -.555, -.640], [.915, .030, .016], .012, MAT.GLOSS, 7); // the mouth and its dark slot
  L.stripes.forEach((_, i) => { const x = -.715 + i * .068; body.sheet((u, v) => { const z = .030 - v * .470, b = Math.max(0, z + .020) * 0; return [x + (u - .5) * .068, -.4815 - b, z - .030]; }, 2, 4, MAT.MATTE, { id: 10 + i }); });
  { const f = body.t.length; plate(body, 1.18, .225, .040, .012, .005, MAT.PAPER, 9); body.place(M.move(.300, -.4860, -.235), f); } // the label
  const LX = 0, LZ = .235; // the lens looks out of the middle
  lathe(body, soften([[.470, -.15], [.470, -.46], [.395, -.60], [.350, -.60], [.335, -.555]], .035), MAT.MATTE, 2, { at: [LX, 0, LZ] }); lathe(body, soften([[.336, -.590], [.350, -.612], [.318, -.612], [.306, -.585]], .010), MAT.STEEL, 8, { at: [LX, 0, LZ] });
  lathe(body, [[.335, -.560], [.262, -.500], [.262, -.478], [.205, -.440], [.205, -.425], [.160, -.40], [0, -.40]], MAT.GLOSS, 7, { at: [LX, 0, LZ] }); body.ball([LX, -.430, LZ], .245, MAT.GLOSS, { seg: 48, id: 7, squash: [1, .40, 1] });
  lathe(body, [[.268, -.505], [.262, -.512], [.256, -.505]], MAT.STEEL, 8, { at: [LX, 0, LZ] });
  for (let i = 0; i < 44; i++) { const a = i / 44 * 2 * Math.PI; body.wire([[LX + .474 * Math.cos(a), -.20, LZ + .474 * Math.sin(a)], [LX + .474 * Math.cos(a), -.42, LZ + .474 * Math.sin(a)]], .0085, MAT.MATTE, { id: 4, sides: 5 }); } // the grip of the ring
  brick(body, [.660, -.300, .510], [.195, .035, .120], .030, MAT.MATTE, 4); brick(body, [.660, -.325, .510], [.150, .020, .080], .018, MAT.GLOSS, 7); // the finder
  brick(body, [-.655, -.300, .500], [.215, .040, .140], .030, MAT.MATTE, 4); // the frame of the flash
  flash.sheet((u, v) => [-.655 + (u - .5) * .370, -.344 - .006 * Math.abs(Math.sin(u * 34)), .500 + (v - .5) * .220], 120, 3, MAT.MATTE, { id: 9 });
  glow.sheet((u, v) => [-.655 + (u - .5) * .370, -.352, .500 + (v - .5) * .220], 2, 2, MAT.EMIT, { id: 14 });
  press.ball([.735, -.470, .075], .105, MAT.GLOSS, { seg: 40, id: 5, squash: [1, .55, 1] }); body.wire(Array.from({ length: 40 }, (_, i) => { const a = i / 40 * 2 * Math.PI; return [.735 + .118 * Math.cos(a), -.462, .075 + .118 * Math.sin(a)]; }), .012, MAT.STEEL, { id: 8, loop: true });
  for (const s of [-1, 1]) { body.wire(Array.from({ length: 22 }, (_, i) => { const a = i / 22 * 2 * Math.PI; return [s * (1.035 + .050 * Math.cos(a)), .06, .240 + .058 * Math.sin(a)]; }), .013, MAT.STEEL, { id: 8, loop: true }); }
  // a satin strap that hangs to one side
  body.sheet((u, v) => { const q = u * Math.PI, w = (v - .5) * .115, x = 1.075 + .34 * Math.sin(q) + .05 * Math.sin(q * 3), z = .215 - 1.10 * u + .30 * Math.sin(q); return [x + w * Math.cos(q * .8 + .3), .05 - .16 * Math.sin(q) - w * .5, z + w * Math.sin(q * .8 + .3)]; }, 60, 6, MAT.SATIN);

  /* ── the print: only the part that has left the slot is there ── */
  const out = (t) => { const k = clamp01((t - .86) / 1.02); return clamp01(k * .97 + .030 * smooth(0, 1, k) + .008 * Math.sin(k * 40) * (1 - k)); }; // pushed by small rollers: even, with the hum of a motor
  const print = (t) => { const g = new Shape(), h = Math.max(.03, out(t) * PH); plate(g, PW, h, Math.min(.035, h * .4), .014, .005, MAT.PAPER, 0); g.place(M.move(0, 0, h / 2)); const top = Math.min(h - .01, PH - .135); if (top > .42) g.flat([[-PW / 2 + .10, -.0078, .405], [PW / 2 - .10, -.0078, .405], [PW / 2 - .10, -.0078, top], [-PW / 2 + .10, -.0078, top]], MAT.PAPER, 1); return g; };
  const fall = (t) => 90 - 78 * smooth(1.52, 2.02, t) - 12 * smooth(.9, 1.7, t) + (t > 1.96 ? 9 * Math.exp(-(t - 1.96) * 3.6) * Math.sin((t - 1.96) * 8.6) : 0); // degrees the print still points at you

  /* ── in a wide view a card stands beside it; hearts float in the air ── */
  if (!portrait) { plate(card, 1.72, 2.04, .16, .050, .022, MAT.PEARL, 3); card.place(M.turn(0, 0, 0)); }
  const spots = portrait ? [[-.92, .5, -1.55, .115, 16], [.98, .7, -1.95, .085, -20], [-1.02, -.5, 2.02, .070, 24], [.90, .9, -.05, .060, -12]] : [[-2.62, .4, -1.05, .130, 16], [2.50, .6, -.95, .120, -18], [2.66, -.3, .80, .080, 20], [-2.60, .8, 1.0, .075, -14], [.10, .9, -1.25, .070, 12]];

  const boxes = [softBox([-4.0, -6.8, 5.4], [0, 0, .4], 1.7, 1.7, 1750, [1, .97, .95]), softBox([4.8, -4.2, 1.2], [0, 0, 0], .9, 5, 260, [.36, .62, 1]), softBox([-5.0, -3.6, -.4], [0, 0, 0], .9, 5, 250, [1, .40, .80]), softBox([.8, 3.8, 6.2], [0, 0, 0], 4, 1.6, 360, [1, 1, 1]), softBox([1.4, -12, 3.2], [0, 0, 0], 9, 3.4, 110, [.98, .96, 1])];
  const dist = 9, tan = (portrait ? 4.62 : 3.10) / 2 / dist;
  const pose = (t) => {
    const calm = 1 - smooth(2.3, 3.1, t), push = easeOut(0, 3.1, t, 2.2), near = dist * (1.06 - .06 * push), kick = .030 * Math.exp(-Math.max(0, t - .46) * 9) * (t > .46 ? 1 : 0), S = portrait ? 1 : .77;
    const bob = .014 * Math.sin(t * 2.2) * calm, B = M.mul(M.move(portrait ? 0 : 1.02, .12 + kick * 2, (portrait ? 1.24 : .83) + bob), M.mul(M.turn(5.5 + kick * 60, portrait ? -1.2 : -2, portrait ? 3 : -5), [S, 0, 0, 0, 0, S, 0, 0, 0, 0, S, 0]));
    const P = M.mul(B, M.mul(M.move(...SLOT), M.mul(M.turn(-fall(t), 0, 0), M.move(0, 0, -out(t) * PH)))), fire = t > .50 && t < .60 ? 1 : 0;
    return {
      place: [M.id(), M.id(), B, M.mul(B, M.move(0, .055 * smooth(.34, .44, t) * (1 - smooth(.62, .78, t)), 0)), B, B, P, M.mul(M.move(-1.42, .34, -.02 + .01 * Math.sin(t * 1.7) * calm), M.turn(0, -4, 12)), M.id()],
      on: [true, true, true, true, true, fire > 0, t > .86, !portrait, true], cam: { p: [0, -near, portrait ? -.06 : -.06], tan, focus: near - (portrait ? .25 : .20), lens: .115 },
      lamps: fire ? [{ at: M.at(B, [-.655, -.75, .50]), r: .22, rgb: [.92, .94, 1], watt: 2600 }] : [], quads: boxes, bulbs: [], sparks: [],
    };
  };
  for (const [x, y, z, R, a] of spots) puffHeart(hearts, M.mul(M.move(x, y, z), M.turn(0, a, a * .8)), R, MAT.GLOSS, 5);

  return {
    fps: FPS, frames: N, shutter: .46 / FPS, bounces: 6, pearl: 0, shapes: [set, line, body, press, flash, glow, new Shape(), card, hearts], live: [{ obj: 6, make: print }], copies: 4, room: 9000, pose,
    print: { label: [2, [.300 - .555, -.235 + .094, .300 + .555, -.235 - .094, -.4935], 1, () => true], settled: [6, [-PW / 2 + .10, PH - .135, PW / 2 - .10, .405, -.0082], 1, (t) => t > 1.80], caption: [6, [-PW / 2 + .12, .360, PW / 2 - .12, .050, -.0076], 1, (t) => t > 1.80], aside: [7, [-.70, .84, .70, -.84, -.026], 1, () => !portrait] },
    look: { inks, ribbon: [.94, .52, .86] }, bulb: { rgb: [1, 1, 1], gain: 0, r: .01 },
    sky: { zenith: [.26, .24, .40], horizon: [.28, .24, .44], ground: [.17, .12, .30] }, back: { at: [0, 0], width: 30, far: 14, blur: .4, gain: .2, lift: 1, tint: [1, 1, 1], bokeh: 1 },
    grade: { vivid: true, exposure: .80, contrast: 1.20, saturation: 1.10, vignette: .20, bloom: .070, spread: .6, warm: [1, 1, 1], keep: 9 },
  };
}
camera.pictures = { paper: 'grain' };
SCENES.camera = camera;
