// Heirloom Box's own scene for the video: a burnished gilt frame hung by a champagne satin ribbon on a wall of pleated velvet,
// candles burning on a black marble mantel in front of it. The camera comes closer as the candlelight settles; the photo or the moving picture plays inside the frame, and the words
// are on the brass plaque under it. What is in the frame and on the plaque is live: the page lays it there.
const GILT_LOOKS = { midnight: { velvet: [.016, .026, .074], wax: [.95, .92, .86], board: [.010, .012, .020] } };

function gilt({ look = 'midnight', aspect = 'portrait' } = {}) {
  const portrait = aspect === 'portrait', L = GILT_LOOKS[look] || GILT_LOOKS.midnight, r = dice(57), N = 96, FPS = 30;
  const wall = new Shape(), frame = new Shape(), board = new Shape(), plaque = new Shape(), sticks = new Shape(), flames = new Shape();
  // inks: 0 board, 1 (unused), 2 wax, 3 velvet, 4 the flame, 5 its bright heart, 6 pearls, 7 burnished gold, 8 brushed gold, 9 black marble
  const inks = [[...L.board, 0], [.86, .66, .34, 0], [...L.wax, .30], [...L.velvet, 0], [1, .52, .18, 2.4], [1, .84, .52, 5.2], [.95, .92, .88, 0], [.97, .76, .43, .16], [.93, .72, .40, .30], [.020, .019, .024, 0]];
  const IW = 1.30, IH = 1.62, FZ = .30, MW = .17; // the window, where the frame hangs, the width of the moulding

  /* ── pleated velvet behind it all ── */
  wall.sheet((u, v) => { const x = (u - .5) * 16, z = (v - .5) * 12, p = Math.sin(x * 3.3 + .5 * Math.sin(z * .6)) * .5 + .5, q = Math.sin(x * 7.1 + 1.3) * .5 + .5; return [x, 1.15 + .16 * p ** 1.6 + .035 * q + .02 * noise3(x * 2, z * 2, 7), z]; }, 520, 60, MAT.VELVET, { id: 3 });

  /* ── the frame: a row of gold beads at the picture, a round burnished moulding, a slim one outside it, pearls, rosettes ── */
  const loop = (w, h, rr, y, n = 220) => { const p = roundRect(w, h, rr, h / 2, Math.max(.01, (2 * (w + h)) / n)); return p.map(([x, z]) => [x, y, FZ + z]); };
  frame.wire(loop(IW + MW * 1.15, IH + MW * 1.15, .05, -.055, 320), MW * .52, MAT.STEEL, { sides: 20, loop: true, id: 7 }); // the round moulding
  for (const [x, z] of roundRect(IW + .034, IH + .034, .012, (IH + .034) / 2, .032)) frame.ball([x, -.020, FZ + z], .0165, MAT.STEEL, { seg: 10, id: 7 }); // beads against the picture
  frame.wire(loop(IW + MW * 1.95, IH + MW * 1.95, .06, -.040), .028, MAT.STEEL, { sides: 12, loop: true, id: 7 }); // a slim moulding outside
  frame.wire(loop(IW + MW * 2.30, IH + MW * 2.30, .07, -.030), .026, MAT.STEEL, { sides: 10, loop: true, id: 8 }); // the outer bead
  for (const [x, , z] of loop(IW + MW * 2.30, IH + MW * 2.30, .07, -.06, 120)) frame.ball([x, -.058, z], .021, MAT.PEARL, { seg: 12, id: 6 }); // pearls on it
  brick(frame, [0, .025, FZ], [(IW + MW * 2.4) / 2, .030, (IH + MW * 2.4) / 2], .02, MAT.WOOD, 0); // the back of the frame
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // rosettes
    const cx = sx * (IW / 2 + MW * .58), cz = FZ + sz * (IH / 2 + MW * .58), f = frame.t.length;
    sparkle(frame, M.id(), .105, MAT.STEEL, 7, .12); frame.place(M.mul(M.move(cx, -.13, cz), M.turn(90, 0, 0)), f);
    frame.ball([cx, -.150, cz], .032, MAT.PEARL, { seg: 16, id: 6 });
  }
  /* ── it hangs by a champagne satin ribbon from high above, a bow at the top of the frame ── */
  const TOP = FZ + (IH + MW * 2.30) / 2 + .02;
  frame.sheet((u, v) => [(v - .5) * .13 * (1 - .10 * u), .015 + .012 * Math.sin(u * 7 + v * 2), TOP - .02 + u * 3.4], 30, 4, MAT.SATIN);
  { const f = frame.t.length; satinBow(frame, .28, .12, .27, { spread: .24 }); frame.place(M.move(0, -.07, TOP + .17), f); } // the bow sits on the ribbon above the frame; its tails end on the moulding, never over the picture
  brick(board, [0, .0, FZ], [IW / 2 + .02, .010, IH / 2 + .02], .004, MAT.MATTE, 0); // the dark board the picture is laid on

  /* ── the brass plaque under it ── */
  const PZ = FZ - IH / 2 - MW * 1.4 - .20; { const f = plaque.t.length; plate(plaque, .90, .22, .04, .022, .008, MAT.STEEL, 8); plaque.place(M.move(0, -.10, PZ), f); }
  for (const s of [-1, 1]) plaque.ball([s * .39, -.118, PZ], .012, MAT.STEEL, { seg: 10, id: 7 });

  /* ── a black marble mantel in front; a gold candlestick on each side, a tall candle, a flame that breathes ── */
  const CX = portrait ? .84 : 1.95, CZ = portrait ? -1.78 : -1.18, CY = -.55;
  brick(sticks, [0, .05, CZ - .04], [4.6, 1.10, .04], .014, MAT.GLOSS, 9);
  for (const s of [-1, 1]) {
    const at = [s * CX, CY, CZ], f = sticks.t.length;
    lathe(sticks, soften([[.0, .0], [.19, .0], [.19, .04], [.08, .10], [.055, .40], [.095, .46], [.05, .52], [.05, .80], [.12, .84], [.12, .88], [.06, .90], [.0, .90]], .02), MAT.STEEL, 7, { at: [0, 0, 0] });
    lathe(sticks, [[.0, .88], [.050, .88], [.050, 1.60], [.046, 1.63], [.010, 1.64], [.0, 1.64]], MAT.MATTE, 2, { at: [0, 0, 0] });
    sticks.wire([[0, 1.635, 0], [.004, 1.665, 0], [.010, 1.685, 0]], .0035, MAT.MATTE, { sides: 5 }); // the wick
    sticks.place(M.mul(M.move(...at), M.turn(90, 0, 0)), f);
  }
  flames.ball([0, 0, .050], .025, MAT.EMIT, { seg: 16, id: 4, squash: [1, 1, 2.6] }); flames.ball([0, -.005, .034], .014, MAT.EMIT, { seg: 12, id: 5, squash: [1, 1, 2.1] }); // a teardrop of light round a bright heart

  const boxes = [softBox([-4.2, -6.4, 4.8], [0, 0, FZ], 1.4, 1.4, 1350, [1, .86, .66]), softBox([5.0, -5.0, 1.0], [0, 0, 0], 1.2, 4, 160, [.55, .66, 1]), softBox([0, -7.5, -3.5], [0, 0, 0], 6, 2, 120, [1, .92, .82]), softBox([-7.0, -.6, 2.4], [0, 1.2, .6], 1.0, 6, 520, [1, .80, .58])]; // the last one rakes across the pleats
  const dist = 9, tan = (portrait ? 4.50 : 3.30) / 2 / dist;
  const pose = (t) => {
    const push = easeOut(0, 3.2, t, 2.2), near = dist * (1.10 - .10 * push), rise = .10 * (1 - push), flick = (k) => 1 + .10 * Math.sin(t * 13.1 + k * 2) + .06 * Math.sin(t * 29.7 + k * 5) + .04 * noise3(t * 6, k, 3);
    const flame = (s, k) => M.mul(M.move(s * CX, CY + .002, CZ + 1.66), [1 / flick(k), 0, .05 * Math.sin(t * 3.1 + k * 4), 0, 0, 1, 0, 0, 0, 0, flick(k + 9), 0]);
    return {
      place: [M.id(), M.id(), M.id(), M.id(), M.id(), flame(-1, 0)].concat([flame(1, 1)]),
      on: [true, true, true, true, true, true, true], cam: { p: [0, -near, FZ - .14 + rise], tan, focus: near - .06, lens: .10 },
      lamps: [-1, 1].map((s, k) => ({ at: [s * CX, CY - .02, CZ + 1.71], r: .035, rgb: [1, .66, .32], watt: 250 * flick(k) })), quads: boxes, bulbs: [], sparks: [],
    };
  };

  return {
    fps: FPS, frames: N, shutter: .46 / FPS, bounces: 6, pearl: 0, shapes: [wall, frame, board, plaque, sticks, flames, flames], live: [], copies: 4, room: 2000, pose,
    print: { settled: [2, [-IW / 2, FZ + IH / 2, IW / 2, FZ - IH / 2, -.0108], 1, (t) => t > .25], caption: [3, [-.40, PZ + .085, .40, PZ - .085, -.1125], 1, (t) => t > .25] },
    look: { inks, ribbon: [.80, .68, .52] }, bulb: { rgb: [1, 1, 1], gain: 0, r: .01 },
    sky: { zenith: [.08, .08, .12], horizon: [.10, .09, .12], ground: [.06, .05, .07] }, back: { at: [0, 0], width: 30, far: 14, blur: .4, gain: .2, lift: 1, tint: [1, 1, 1], bokeh: 1 },
    grade: { exposure: 1.0, contrast: 1.14, saturation: 1.06, vignette: .40, bloom: .09, spread: .6, warm: [1.04, 1, .95], keep: 9 },
  };
}
gilt.pictures = { paper: 'grain' };
SCENES.gilt = gilt;
