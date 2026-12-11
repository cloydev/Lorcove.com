// A white dove in flight, for the birds that leave the storybook: twelve moments of one wing beat, seen from above and
// behind (it can be turned to any heading on the page), from the front and from the side. Rendered with cutout=1, so only
// the bird is in the picture. The body is +X forward, +Z up, the wings reach along ±Y.
function dove() {
  const FE = MAT.FEATHER, DOWN = 1; // tag 1: the soft feathers of the body
  const BEAT = 12;

  const bird = (t) => {
    const n = Math.round(t * BEAT), q = (n % BEAT) / BEAT * 2 * Math.PI, g = new Shape(), bob = -.030 * Math.sin(q);
    /* body, neck and head in one piece */
    const line = spline([[-.50, .012, .014], [-.38, .004, .056], [-.18, -.012, .116], [.03, -.020, .146], [.19, .002, .126], [.30, .040, .090], [.385, .074, .077], [.450, .080, .061], [.498, .068, .022]], 8), N = line.length - 1;
    g.sheet((u, v) => { const [x, z, r] = line[Math.round(u * N)], a = 2 * Math.PI * v, fl = 1 + .020 * Math.sin(a * 9 + x * 30) * smooth(.3, .05, Math.abs(x)); return [x, r * 1.02 * Math.cos(a) * fl, bob + z + r * .96 * Math.sin(a) * fl]; }, N, 30, FE, { loopV: true, id: DOWN });
    g.wire([[.488, 0, bob + .066], [.525, 0, bob + .061], [.562, 0, bob + .046]], (k) => .0175 * (1 - k) + .0015, MAT.GLOSS, { sides: 10, id: 1 });
    for (const s of [-1, 1]) g.ball([.420, s * .0655, bob + .092], .0125, MAT.GLOSS, { seg: 12, id: 0 });

    /* one feather on a surface given by at(σ, χ, height): σ runs out along the wing, χ runs back from its front edge */
    const feather = (at, s0, c0, al, len, wide, h, id, { nu = 10, nv = 4, curve = .10 } = {}) => {
      const ca = Math.cos(al), sa = Math.sin(al);
      g.sheet((u, v) => { const w = (v - .5), a = u < .56 ? .46 + .54 * smooth(0, .56, u) : Math.sqrt(Math.max(0, 1 - ((u - .56) / .44) ** 2.5)), L = u * len, bow = curve * len * u * u, W = w * wide * a; return at(s0 + L * sa + W * ca - bow * ca, c0 + L * ca - W * sa + bow * sa, h + .006 * (1 - 4 * w * w) * (1 - u * .4) - .016 * u * u); }, nu, nv, FE, { id });
    };

    /* wings */
    const p1 = 12 + 46 * Math.sin(q), p2 = -4 + 25 * Math.sin(q - 1.35), p3 = 24 * Math.sin(q - 1.75), up = Math.max(0, Math.cos(q)), pitch = rad(-9 * Math.cos(q) - 4);
    const step = .02, Y = [0], Z = [0], A = []; for (let i = 0; i <= 64; i++) { const s = i * step, f = rad(p1 + p2 * smooth(.14, .36, s) + p3 * smooth(.30, .95, s)); A.push(f); Y.push(Y[i] + Math.cos(f) * step); Z.push(Z[i] + Math.sin(f) * step); }
    for (const s of [-1, 1]) {
      const at = (sg, ch, h) => { const k = Math.max(0, Math.min(63.99, sg / step)), i = Math.floor(k), m = k - i, f = A[i] + ((A[i + 1] ?? A[i]) - A[i]) * m, y = Y[i] + (Y[i + 1] - Y[i]) * m + Math.min(0, sg) * Math.cos(A[0]), z = Z[i] + (Z[i + 1] - Z[i]) * m, lead = .105 * smooth(0, .25, sg) - .050 * smooth(.28, .62, sg) - .10 * up * smooth(.2, .9, sg), hh = h - ch * Math.sin(pitch); return [.115 + lead - ch * Math.cos(pitch), s * (.070 + y - hh * Math.sin(f)), bob + .058 + z + hh * Math.cos(f)]; };
      for (let j = 0; j < 10; j++) { const k = j / 9; feather(at, .285 + .275 * k, .020, rad(22 + 63 * k ** .92 - 15 * up * k), .375 + .205 * Math.sin(Math.PI * (.10 + .72 * k)), .088 - .018 * k, -.0016 * j, 10 + j, { nu: 14, curve: .13 }); } // primaries
      for (let j = 0; j < 10; j++) { const k = j / 9; feather(at, -.010 + .300 * k, .020, rad(-10 + 31 * k), .290 + .085 * k, .092, .003 - .0012 * j, 24 + j); } // secondaries
      for (const side of [1, -1]) { for (let j = 0; j < 17; j++) { const k = j / 16; feather(at, -.005 + .545 * k, .006, rad(-6 + 70 * k ** 1.5 - 10 * up * k), .185 - .035 * k, .072 - .012 * k, side * (.012 + .0006 * j), 40 + j, { nu: 7 }); } for (let j = 0; j < 19; j++) { const k = j / 18; feather(at, .000 + .550 * k, -.006, rad(-2 + 62 * k ** 1.6), .108 - .020 * k, .054, side * (.021 + .0006 * j), 60 + j, { nu: 6 }); } }
      g.wire(Array.from({ length: 24 }, (_, i) => at(i / 23 * .560, .008, 0)), (k) => .0285 * (1 - .62 * k) + .002, FE, { sides: 12, id: DOWN }); // the arm in front
    }

    /* tail: a fan that opens on the down stroke */
    const open = .80 + .20 * Math.cos(q - .6);
    for (let j = 0; j < 11; j++) { const k = j / 5 - 1, al = k * rad(33) * open, len = .415 - .045 * k * k, ca = Math.cos(al), sa = Math.sin(al); g.sheet((u, v) => { const w = v - .5, a = u < .62 ? .40 + .60 * smooth(0, .62, u) : Math.sqrt(Math.max(0, 1 - ((u - .62) / .38) ** 2.8)), L = .030 + u * len, W = w * .094 * a; return [-.395 - L * ca + W * sa, L * sa + W * ca, bob + .010 - L * .10 + .0040 * Math.abs(5 - j) * -1 - .010 * (2 * w) ** 2 * .5 + .03 * u * u * Math.sin(q - 1)]; }, 12, 4, FE, { id: 80 + j }); }
    return g;
  };

  /* three ways of seeing it: columns are where its forward, its left and its up point on the page */
  const basis = (f, u) => { const F = V.unit(f), L = V.unit(V.cross(u, F)), U = V.cross(F, L); return [F[0], L[0], U[0], 0, F[1], L[1], U[1], 0, F[2], L[2], U[2], 0]; };
  const views = [basis([0, -.36, 1], [0, -1, -.36]), basis([.10, -1, .52], [0, .52, 1]), basis([1, -.42, .42], [-.36, -.42, .95])], shift = [[0, 0, .05], [0, 0, -.02], [-.02, 0, 0]];
  const sun = [-3.2, -6.2, 6.6], boxes = [{ ...softBox(sun, [0, 0, 0], 1.1, 1.1, 2300, [1, .91, .78]), small: true }, softBox([5, -6, 1.5], [0, 0, 0], 5, 5, 300, [.98, .96, .94]), softBox([0, -2, -6], [0, 0, 0], 5, 5, 150, [1, .86, .66])], dist = 9, tan = 2.16 / 2 / dist;
  return {
    fps: BEAT, frames: BEAT * 3, shutter: .0001, bounces: 6, pearl: 0, shapes: [new Shape()], live: [{ obj: 0, make: bird }], copies: 1, room: 30000,
    pose: (t) => { const v = Math.min(2, Math.floor(Math.round(t * BEAT) / BEAT)); return { place: [M.mul(M.move(...shift[v]), views[v])], on: [true], cam: { p: [0, -dist, 0], tan, focus: dist, lens: 0 }, lamps: [], quads: boxes, bulbs: [], sparks: [] }; },
    print: {}, look: { inks: [[.012, .010, .012, 0], [.86, .42, .36, .1], [1, 1, 1, 0], [1, 1, 1, 0], [1, 1, 1, 0], [1, 1, 1, 0]], ribbon: [1, 1, 1] }, bulb: { rgb: [1, 1, 1], gain: 0, r: .01 },
    sky: { zenith: [.70, .70, .72], horizon: [.50, .48, .46], ground: [.38, .33, .28] }, back: { at: [0, 0], width: 30, far: 14, blur: .4, gain: 0, lift: 1, tint: [1, 1, 1], bokeh: 1 },
    grade: { exposure: 1.12, contrast: 1.12, saturation: 1.02, vignette: 0, bloom: 0, spread: .5, warm: [1.01, 1, .985], keep: 9 },
  };
}
dove.pictures = { paper: 'grain' };
SCENES.dove = dove;
