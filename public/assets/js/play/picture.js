// The picture a Fun page's link shows in Messenger and Facebook: who sent it ("Paolo sent a magic ✨"), their photo,
// the design's own look. Drawn in the editor from the page itself (1200 × 630 JPEG); the server keeps it with the link.
import { context, meYou } from './kit.js';

const W = 1200, H = 630;
const SANS = '"Google Sans Flex", "GSF Fallback", system-ui, sans-serif', SERIF = '"Instrument Serif", Georgia, serif', PUNCH = '"Lorcove Punch", "Google Sans Flex", sans-serif';

/** @returns {Promise<Blob>} a 1200 × 630 JPEG */
export async function linkPicture(data, { type = 'image/jpeg', quality = 0.88 } = {}) {
  const ctx = context(data, { mode: 'editor' });
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  await Promise.all([`italic 400 100px ${SERIF}`, `400 100px ${SERIF}`, `900 100px ${PUNCH}`, `600 30px ${SANS}`, `700 24px ${SANS}`, ...(FONTS[ctx.game] || [])].map((f) => document.fonts.load(f).catch(() => {})));
  const F = meYou(ctx.D.fields), from = String(F.myName || '').trim() || 'Someone', to = String(F.yourName || '').trim(); // as typed: no stand-in names on a link
  const pics = { me: await load(ctx.pics.me[0]), you: await load(ctx.pics.you[0]) };
  (DRAW[ctx.game] || DRAW.flowers)(x, { ctx, from, to, pics, mine: pics.me });
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('no picture'))), type, quality));
}

const DRAW = {
  flowers(x, { from, to, mine, ctx }) {
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#fbf5ec'); g.addColorStop(1, '#f1ddcc'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    glow(x, 1010, 60, 520, 'rgba(214, 92, 70, .2)'); glow(x, 220, 640, 420, 'rgba(120, 150, 90, .14)');
    grain(x, 0.05);
    for (const [px, py, r, a, col] of [[1080, 520, 34, 0.6, '#e0796a'], [1140, 420, 20, -0.9, '#ef9a8a'], [560, 560, 22, 2.1, '#e0796a'], [1110, 120, 16, 0.3, '#f0a99b'], [520, 70, 18, -1.6, '#ef9a8a']]) petal(x, px, py, r, a, col);
    // a polaroid with tape
    x.save(); x.translate(285, 318); x.rotate(-0.06);
    shadow(x, 'rgba(70, 40, 20, .28)', 40, 18); x.fillStyle = '#fffdf8'; rr(x, -205, -250, 410, 500, 6); x.fill(); x.shadowColor = 'transparent';
    photo(x, mine, -185, -230, 370, 390, 3, ctx.fromPics[0]);
    x.fillStyle = '#3a2a22'; x.font = `italic 400 40px ${SERIF}`; x.textAlign = 'center'; x.fillText(to ? `for ${clip(x, to, 300)}` : 'for you', 0, 218);
    x.rotate(0.12); x.fillStyle = 'rgba(232, 214, 178, .82)'; x.fillRect(-70, -272, 140, 40);
    x.restore();
    text(x, { eyebrow: 'Flowers for you · a delivery', eyeCol: '#b5432f', name: from, nameFont: (s) => `italic 400 ${s}px ${SERIF}`, nameCol: '#2b1a14', line: 'sent a magic ✨', lineFont: (s) => `400 ${s}px ${SERIF}`, lineCol: '#2b1a14',
      sub: to ? `For ${to}. Tap to open it 💐` : 'Tap to open it 💐', subCol: 'rgba(43, 26, 20, .7)', foot: 'rgba(43, 26, 20, .5)' });
  },
  date(x, { from, to, mine, ctx }) {
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3d0f19'); g.addColorStop(1, '#13060a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 16; i++) { const fx = i * 80, f = x.createLinearGradient(fx, 0, fx + 80, 0); f.addColorStop(0, 'rgba(0, 0, 0, .22)'); f.addColorStop(0.5, 'rgba(255, 120, 140, .05)'); f.addColorStop(1, 'rgba(0, 0, 0, .22)'); x.fillStyle = f; x.fillRect(fx, 0, 80, H); }
    glow(x, 290, 300, 380, 'rgba(255, 190, 110, .18)'); grain(x, 0.06);
    // the marquee: the photo inside a frame of bulbs
    const fx0 = 64, fy0 = 56, fw = 452, fh = 518;
    x.fillStyle = '#1d0a0f'; rr(x, fx0, fy0, fw, fh, 26); x.fill();
    x.strokeStyle = '#c9963f'; x.lineWidth = 3; rr(x, fx0 + 10, fy0 + 10, fw - 20, fh - 20, 18); x.stroke();
    photo(x, mine, fx0 + 34, fy0 + 34, fw - 68, fh - 68, 10, ctx.fromPics[0]);
    bulbs(x, fx0, fy0, fw, fh, 26);
    text(x, { eyebrow: 'Now showing · one night only', eyeCol: '#f2c46d', name: from, nameFont: (s) => `italic 400 ${s}px ${SERIF}`, nameCol: '#f6d79a', line: 'sent a magic ✨', lineFont: (s) => `400 ${s}px ${SERIF}`, lineCol: '#fff4e2',
      sub: to ? `Starring ${to}. Tap to open it 🎬` : 'Tap to open it 🎬', subCol: 'rgba(255, 244, 226, .74)', foot: 'rgba(255, 244, 226, .5)' });
    // a ticket stub
    x.save(); x.translate(1060, 548); x.rotate(-0.08); x.fillStyle = '#f2c46d'; rr(x, -88, -26, 176, 52, 8); x.fill();
    x.fillStyle = '#3d0f19'; x.font = `800 20px ${SANS}`; x.textAlign = 'center'; x.textBaseline = 'middle'; spaced(x, 'ADMIT ONE', 0, 1, 3.4, 'center'); x.restore();
  },
  claw(x, { from, to, mine, ctx }) {
    const SCRIPT = '"Great Vibes", "Instrument Serif", cursive', ROUND = '"Lorcove Round", "Google Sans Flex", sans-serif';
    const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#1a0a2a'); bg.addColorStop(1, '#07030d'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    glow(x, 285, 330, 440, 'rgba(255, 79, 154, .36)'); glow(x, 1120, 60, 420, 'rgba(68, 241, 255, .16)'); glow(x, 780, 660, 380, 'rgba(167, 123, 255, .24)');
    for (const [bx, by, r, col] of [[566, 64, 6, 'rgba(255, 211, 107, .9)'], [1160, 250, 5, 'rgba(68, 241, 255, .9)'], [1120, 566, 8, 'rgba(255, 79, 154, .85)'], [640, 594, 4, 'rgba(255, 255, 255, .7)'], [28, 118, 6, 'rgba(68, 241, 255, .8)'], [34, 560, 5, 'rgba(255, 211, 107, .8)']]) { shadow(x, col, 22, 0); x.fillStyle = col; x.beginPath(); x.arc(bx, by, r, 0, Math.PI * 2); x.fill(); }
    x.shadowColor = 'transparent'; grain(x, 0.05);
    // the cabinet: candy pink with chrome trim
    const cg = x.createLinearGradient(0, 24, 0, 614); cg.addColorStop(0, '#ff63ad'); cg.addColorStop(0.45, '#e2257f'); cg.addColorStop(1, '#a80d55');
    shadow(x, 'rgba(255, 79, 154, .6)', 70, 0); x.fillStyle = cg; rr(x, 58, 24, 454, 590, 38); x.fill(); x.shadowColor = 'transparent';
    x.lineWidth = 7; x.strokeStyle = '#c9ced6'; rr(x, 58, 24, 454, 590, 38); x.stroke(); x.lineWidth = 2; x.strokeStyle = 'rgba(255, 255, 255, .35)'; rr(x, 67, 33, 436, 572, 31); x.stroke();
    // the marquee: bulbs and the neon sign
    const mg = x.createRadialGradient(285, 40, 10, 285, 100, 250); mg.addColorStop(0, '#3a1450'); mg.addColorStop(1, '#1b0827'); x.fillStyle = mg; rr(x, 84, 50, 402, 118, 24); x.fill();
    for (let i = 0; i < 12; i++) { shadow(x, 'rgba(255, 211, 107, .9)', 12, 0); x.fillStyle = i % 3 ? '#ffe3a3' : 'rgba(255, 227, 163, .4)'; x.beginPath(); x.arc(108 + i * 32.2, 63, 4.5, 0, Math.PI * 2); x.fill(); }
    x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.save(); x.translate(200, 150); x.rotate(-0.08); x.font = `400 86px ${SCRIPT}`; shadow(x, 'rgba(255, 79, 154, .95)', 26, 0); x.fillStyle = '#ffe6f2'; x.fillText('Love', 0, 0); x.fillText('Love', 0, 0); x.restore();
    x.font = `800 58px ${ROUND}`; shadow(x, 'rgba(68, 241, 255, .95)', 24, 0); x.fillStyle = '#e9feff'; spaced(x, 'CLAW', 378, 142, 3, 'center'); spaced(x, 'CLAW', 378, 142, 3, 'center'); x.shadowColor = 'transparent';
    // the glass
    const GX = 84, GY = 184, GW = 402, GH = 406;
    x.save(); rr(x, GX, GY, GW, GH, 20); x.clip();
    const gg = x.createLinearGradient(0, GY, 0, GY + GH); gg.addColorStop(0, '#2c1240'); gg.addColorStop(0.6, '#4a1550'); gg.addColorStop(1, '#5c1a58'); x.fillStyle = gg; x.fillRect(GX, GY, GW, GH);
    const pg = x.createRadialGradient(285, GY + GH + 30, 20, 285, GY + GH + 30, 320); pg.addColorStop(0, 'rgba(255, 79, 154, .62)'); pg.addColorStop(1, 'rgba(255, 79, 154, 0)'); x.fillStyle = pg; x.fillRect(GX, GY, GW, GH);
    x.fillStyle = 'rgba(0, 0, 0, .22)'; for (let yy = GY + 14; yy < GY + GH; yy += 18) for (let xx = GX + 9 + ((yy / 18) % 2) * 9; xx < GX + GW; xx += 18) { x.beginPath(); x.arc(xx, yy, 2.6, 0, Math.PI * 2); x.fill(); }
    const cap = (cx, cy, r, col, rot) => {
      x.save(); x.translate(cx, cy); x.rotate(rot);
      shadow(x, 'rgba(0, 0, 0, .45)', 14, 7);
      const gb = x.createLinearGradient(0, 0, 0, r); gb.addColorStop(0, col); gb.addColorStop(1, 'rgba(40, 0, 20, .9)');
      x.beginPath(); x.arc(0, 0, r, 0, Math.PI); x.closePath(); x.fillStyle = col; x.fill(); x.shadowColor = 'transparent'; x.globalAlpha = 0.45; x.fillStyle = gb; x.fill(); x.globalAlpha = 1;
      x.fillStyle = '#f6ecd8'; rr(x, -r * 0.5, -r * 0.62, r, r * 0.6, 4); x.fill();
      x.beginPath(); x.arc(0, 0, r, Math.PI, Math.PI * 2); x.closePath(); x.fillStyle = 'rgba(255, 255, 255, .2)'; x.fill(); x.lineWidth = 2; x.strokeStyle = 'rgba(255, 255, 255, .55)'; x.stroke();
      x.fillStyle = 'rgba(0, 0, 0, .35)'; x.fillRect(-r, -1.5, r * 2, 3);
      x.fillStyle = 'rgba(255, 255, 255, .9)'; x.beginPath(); x.ellipse(-r * 0.42, -r * 0.52, r * 0.16, r * 0.09, -0.6, 0, Math.PI * 2); x.fill();
      x.restore();
    };
    const COLS = ['#ff4f9a', '#ffcc2e', '#35d9b8', '#a77bff', '#3fa9ff', '#ff7a3d'];
    [[146, 512, 0.2], [424, 506, -0.3], [214, 528, -0.15], [356, 530, 0.25]].forEach(([cx, cy, r], i) => cap(cx, cy, 36, COLS[(i + 2) % 6], r));
    // the claw, holding the plush heart
    const HX = 285, HY = 414, K = 10.6, heart = new Path2D('M12 21.6s-7.6-4.7-10.1-9.5C.4 8.7 2.3 4.6 6.4 4.2c2.4-.2 4 1 5.6 3 1.6-2 3.2-3.2 5.6-3 4.1.4 6 4.5 4.5 7.9-2.5 4.8-10.1 9.5-10.1 9.5z');
    const atHeart = (k) => { x.translate(HX - 12 * k, HY - 12.9 * k); x.scale(k, k); };
    x.fillStyle = '#8e96a1'; x.fillRect(HX - 2.5, GY, 5, 250 - GY + 8); // the cable
    x.save(); atHeart(K); shadow(x, 'rgba(0, 0, 0, .5)', 30, 14); const hb = x.createRadialGradient(8, 8, 1, 12, 12, 14); hb.addColorStop(0, '#ffc0dc'); hb.addColorStop(0.5, '#ff5c9f'); hb.addColorStop(1, '#c4135f'); x.fillStyle = hb; x.fill(heart); x.restore(); x.shadowColor = 'transparent';
    x.save(); x.translate(HX, HY + 6); x.scale(0.7, 0.7); x.translate(-HX, -HY); atHeart(K); x.clip(heart); x.setTransform(1, 0, 0, 1, 0, 0);
    if (mine) photo(x, mine, HX - 92, HY - 84, 184, 172, 0, ctx.fromPics[0]);
    else { const q = x.createRadialGradient(HX - 30, HY - 40, 10, HX, HY, 130); q.addColorStop(0, '#fff0f6'); q.addColorStop(1, '#ffc2dc'); x.fillStyle = q; x.fillRect(HX - 92, HY - 84, 184, 172); x.fillStyle = '#e2257f'; x.font = `800 92px ${ROUND}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', HX, HY + 6); x.textBaseline = 'alphabetic'; } // nobody yet: a mystery prize
    x.restore();
    x.save(); x.translate(HX, HY + 3); x.scale(0.86, 0.86); x.translate(-HX, -HY); atHeart(K); x.setLineDash([0.75, 0.6]); x.lineCap = 'round'; x.lineWidth = 0.24; x.strokeStyle = 'rgba(255, 255, 255, .92)'; x.stroke(heart); x.restore();
    const chrome = (X0, X1) => { const g = x.createLinearGradient(X0, 0, X1, 0); g.addColorStop(0, '#4b525c'); g.addColorStop(0.3, '#f4f6f9'); g.addColorStop(0.55, '#8e96a1'); g.addColorStop(0.78, '#e3e7ec'); g.addColorStop(1, '#454b54'); return g; };
    x.lineCap = 'round'; shadow(x, 'rgba(0, 0, 0, .4)', 8, 4);
    x.lineWidth = 11; x.strokeStyle = '#6a717b'; x.beginPath(); x.moveTo(HX, 282); x.lineTo(HX + 4, 334); x.stroke();
    for (const side of [-1, 1]) { x.strokeStyle = chrome(HX + side * 70, HX); x.lineWidth = 13; x.beginPath(); x.moveTo(HX + side * 14, 280); x.bezierCurveTo(HX + side * 64, 296, HX + side * 78, 334, HX + side * 50, 358); x.stroke(); x.strokeStyle = '#26222c'; x.lineWidth = 13; x.beginPath(); x.moveTo(HX + side * 52, 356); x.lineTo(HX + side * 42, 364); x.stroke(); }
    x.fillStyle = chrome(HX - 28, HX + 28); rr(x, HX - 28, 246, 56, 42, 12); x.fill(); x.shadowColor = 'transparent';
    shadow(x, '#ff3b5c', 14, 0); x.fillStyle = '#ff3b5c'; x.beginPath(); x.arc(HX, 278, 5, 0, Math.PI * 2); x.fill(); x.shadowColor = 'transparent';
    // the grand prize tag and the front row
    x.save(); x.translate(HX + 102, HY - 74); x.rotate(0.24); shadow(x, 'rgba(0, 0, 0, .35)', 10, 5); const tg = x.createLinearGradient(0, -18, 0, 18); tg.addColorStop(0, '#fff6d2'); tg.addColorStop(1, '#ffd36b'); x.fillStyle = tg; rr(x, -70, -19, 140, 38, 9); x.fill(); x.shadowColor = 'transparent';
    x.fillStyle = '#8a3b00'; x.font = `800 17px ${ROUND}`; x.textBaseline = 'middle'; spaced(x, 'GRAND PRIZE', 0, 1, 1.6, 'center'); x.restore(); x.textBaseline = 'alphabetic';
    [[116, 560, -0.2], [194, 566, 0.3], [276, 570, -0.1], [358, 566, 0.2], [440, 560, -0.25]].forEach(([cx, cy, r], i) => cap(cx, cy, 38, COLS[i % 6], r));
    x.fillStyle = 'rgba(18, 6, 26, .85)'; x.fillRect(GX, GY + GH - 18, GW, 18);
    const rg = x.createLinearGradient(0, GY, 0, GY + 26); rg.addColorStop(0, '#e9ecf0'); rg.addColorStop(0.45, '#9aa1ab'); rg.addColorStop(0.5, '#50565f'); rg.addColorStop(1, '#8d949e'); x.fillStyle = rg; x.fillRect(GX, GY, GW, 24);
    const sh = x.createLinearGradient(GX, GY, GX + GW, GY + GH); sh.addColorStop(0.16, 'rgba(255, 255, 255, 0)'); sh.addColorStop(0.2, 'rgba(255, 255, 255, .14)'); sh.addColorStop(0.28, 'rgba(255, 255, 255, .03)'); sh.addColorStop(0.32, 'rgba(255, 255, 255, 0)'); x.fillStyle = sh; x.fillRect(GX, GY, GW, GH);
    x.restore();
    x.lineWidth = 6; x.strokeStyle = '#d5d9df'; rr(x, GX, GY, GW, GH, 20); x.stroke();
    text(x, { left: 572, eyebrow: 'Love Claw · free play', eyeCol: '#ffd36b', name: from, nameFont: (s) => `400 ${s}px ${SCRIPT}`, nameCol: '#ffe6f2', nameGlow: 'rgba(255, 79, 154, .85)',
      line: 'sent a magic ✨', lineFont: (s) => `800 ${s}px ${ROUND}`, lineCol: '#e9feff', lineGlow: 'rgba(68, 241, 255, .7)', lineSize: 60,
      sub: to ? `Free play for ${to} 🧸` : 'Free play, one grand prize 🧸', subCol: 'rgba(255, 255, 255, .78)', foot: 'rgba(255, 255, 255, .45)' });
  },
  treat(x, { from, to, mine, ctx }) {
    const bg = x.createRadialGradient(285, 250, 40, 285, 300, 780); bg.addColorStop(0, '#2e1d14'); bg.addColorStop(0.55, '#170f0b'); bg.addColorStop(1, '#080504'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    for (const [bx, by, r, a] of [[58, 92, 26, 0.34], [172, 38, 40, 0.18], [430, 64, 22, 0.4], [548, 156, 34, 0.18], [700, 44, 30, 0.15], [880, 112, 18, 0.28], [1012, 58, 44, 0.13], [1150, 150, 24, 0.24], [646, 262, 14, 0.28], [1112, 306, 30, 0.11]]) {
      const g = x.createRadialGradient(bx, by, 0, bx, by, r); g.addColorStop(0, `rgba(255, 200, 128, ${a})`); g.addColorStop(0.72, `rgba(255, 180, 100, ${a * 0.8})`); g.addColorStop(1, 'rgba(255, 180, 100, 0)'); x.fillStyle = g; x.beginPath(); x.arc(bx, by, r, 0, Math.PI * 2); x.fill();
    }
    // the walnut table, its grain running away from us
    const tg = x.createLinearGradient(0, 456, 0, H); tg.addColorStop(0, '#3b2418'); tg.addColorStop(0.5, '#5c3826'); tg.addColorStop(1, '#744a33'); x.fillStyle = tg; x.fillRect(0, 456, W, H - 456);
    x.strokeStyle = 'rgba(0, 0, 0, .2)'; x.lineWidth = 2; for (let i = -16; i < 34; i++) { x.beginPath(); x.moveTo(600 + i * 26, 456); x.lineTo(600 + i * 74, H); x.stroke(); }
    const fade = x.createLinearGradient(0, 450, 0, 530); fade.addColorStop(0, 'rgba(8, 5, 4, .92)'); fade.addColorStop(1, 'rgba(8, 5, 4, 0)'); x.fillStyle = fade; x.fillRect(0, 450, W, 80);
    glow(x, 285, 520, 380, 'rgba(255, 186, 104, .2)'); grain(x, 0.05);
    // the candle, its light
    glow(x, 522, 352, 230, 'rgba(255, 190, 100, .28)');
    const cb = x.createLinearGradient(508, 0, 536, 0); cb.addColorStop(0, '#cdbfa8'); cb.addColorStop(0.38, '#fffaf0'); cb.addColorStop(0.62, '#efe5d3'); cb.addColorStop(1, '#b2a389');
    shadow(x, 'rgba(0, 0, 0, .5)', 14, 6); x.fillStyle = cb; rr(x, 508, 378, 28, 100, 4); x.fill(); x.shadowColor = 'transparent';
    const hg = x.createLinearGradient(0, 468, 0, 488); hg.addColorStop(0, '#f3d38c'); hg.addColorStop(0.6, '#b07f33'); hg.addColorStop(1, '#6f4c1d'); x.fillStyle = hg; x.beginPath(); x.ellipse(522, 478, 34, 10, 0, 0, Math.PI * 2); x.fill();
    const fl = x.createRadialGradient(522, 368, 1, 522, 362, 22); fl.addColorStop(0, '#ffffff'); fl.addColorStop(0.3, '#fff2bd'); fl.addColorStop(0.6, '#ffbf57'); fl.addColorStop(1, 'rgba(255, 128, 32, 0)');
    shadow(x, 'rgba(255, 190, 90, .95)', 30, 0); x.fillStyle = fl; x.beginPath(); x.ellipse(522, 356, 11, 24, 0, 0, Math.PI * 2); x.fill(); x.shadowColor = 'transparent';
    x.fillStyle = '#2a1a10'; x.fillRect(521, 372, 2.4, 9);
    // the plate, and the chef standing on it in a gold ring, wearing the hat
    shadow(x, 'rgba(0, 0, 0, .55)', 30, 14); const pl = x.createRadialGradient(285, 516, 20, 285, 516, 200); pl.addColorStop(0, '#fdfcfa'); pl.addColorStop(0.62, '#f4f1ec'); pl.addColorStop(0.7, '#e2ddd4'); pl.addColorStop(0.78, '#fbfaf7'); pl.addColorStop(1, '#cbc3b6');
    x.fillStyle = pl; x.beginPath(); x.ellipse(285, 516, 196, 54, 0, 0, Math.PI * 2); x.fill(); x.shadowColor = 'transparent';
    const ring = x.createLinearGradient(150, 200, 420, 470); ring.addColorStop(0, '#f6d48d'); ring.addColorStop(0.35, '#b98535'); ring.addColorStop(0.55, '#fff0c4'); ring.addColorStop(0.8, '#a8762b'); ring.addColorStop(1, '#f6d48d');
    shadow(x, 'rgba(0, 0, 0, .55)', 40, 16); x.fillStyle = ring; x.beginPath(); x.arc(285, 340, 132, 0, Math.PI * 2); x.fill(); x.shadowColor = 'transparent';
    photo(x, mine, 165, 220, 240, 240, 120, ctx.fromPics[0]);
    x.save(); x.translate(141, 50); x.scale(2.4, 2.4); shadow(x, 'rgba(0, 0, 0, .35)', 10, 4);
    const tq = x.createRadialGradient(48, 26, 4, 60, 34, 70); tq.addColorStop(0, '#ffffff'); tq.addColorStop(0.72, '#f2eee7'); tq.addColorStop(1, '#d3cabb'); x.fillStyle = tq;
    x.fill(new Path2D('M28 60C8 58 6 30 26 26 26 8 50 0 60 14 70 0 94 8 94 26c20 4 18 32-2 34z')); x.shadowColor = 'transparent';
    x.fillStyle = '#f8f5ef'; x.fill(new Path2D('M30 56c16 6 44 6 60 0l-2 30c-18 4-38 4-56 0z'));
    x.strokeStyle = '#e2dbcf'; x.lineWidth = 1.6; x.stroke(new Path2D('M44 60v26M60 61v27M76 60v26')); x.strokeStyle = '#d6cdbe'; x.lineWidth = 2; x.stroke(new Path2D('M30 56c16 6 44 6 60 0'));
    x.restore();
    const brass = x.createLinearGradient(0, 452, 0, 492); brass.addColorStop(0, '#f5d995'); brass.addColorStop(0.55, '#c99743'); brass.addColorStop(1, '#a67630');
    shadow(x, 'rgba(0, 0, 0, .45)', 12, 5); x.fillStyle = brass; rr(x, 170, 448, 230, 42, 10); x.fill(); x.shadowColor = 'transparent';
    x.fillStyle = '#2b1a0e'; x.font = `800 15px ${SANS}`; x.textAlign = 'center'; x.textBaseline = 'middle'; spaced(x, 'TONIGHT’S CHEF', 285, 470, 2.4, 'center'); x.textBaseline = 'alphabetic';
    text(x, { left: 600, eyebrow: 'Treat ko! · dinner is served', eyeCol: '#e0b062', name: from, nameFont: (s) => `italic 400 ${s}px ${SERIF}`, nameCol: '#f3d08a', line: 'sent a magic ✨', lineFont: (s) => `400 ${s}px ${SERIF}`, lineCol: '#f7eee3',
      sub: to ? `Dinner for ${to}, on me 🍽️` : 'Dinner is served. Tap to be seated 🍽️', subCol: 'rgba(247, 238, 227, .76)', foot: 'rgba(247, 238, 227, .45)' });
  },
  sorry(x, { from, to, mine, ctx }) {
    const bg = x.createRadialGradient(600, 760, 60, 600, 560, 900); bg.addColorStop(0, '#3b2c6e'); bg.addColorStop(0.45, '#1f1f52'); bg.addColorStop(1, '#0b1030'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    // the city, out of focus
    for (const [bx, by, r, c] of [[70, 420, 34, '255, 184, 107'], [210, 520, 52, '95, 211, 230'], [330, 380, 26, '255, 226, 160'], [470, 560, 60, '255, 122, 168'], [640, 300, 30, '255, 184, 107'], [760, 470, 44, '130, 160, 255'],
      [880, 260, 24, '255, 236, 190'], [990, 520, 50, '255, 140, 110'], [1110, 360, 34, '95, 211, 230'], [1160, 560, 58, '255, 122, 168'], [560, 120, 20, '255, 226, 160'], [1040, 110, 26, '130, 160, 255']]) {
      const g = x.createRadialGradient(bx, by, 0, bx, by, r); g.addColorStop(0, `rgba(${c}, .5)`); g.addColorStop(0.62, `rgba(${c}, .2)`); g.addColorStop(1, `rgba(${c}, 0)`); x.fillStyle = g; x.beginPath(); x.arc(bx, by, r, 0, Math.PI * 2); x.fill();
    }
    // rain
    let s = 11; const rn = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    x.lineCap = 'round'; for (let i = 0; i < 240; i++) { const rx = rn() * W * 1.1, ry = rn() * H, l = 18 + rn() * 44; x.strokeStyle = `rgba(210, 228, 255, ${(0.12 + rn() * 0.3).toFixed(2)})`; x.lineWidth = 1 + rn() * 1.2; x.beginPath(); x.moveTo(rx, ry); x.lineTo(rx - l * 0.16, ry + l); x.stroke(); }
    // the window on the left: fogged, wiped clear around the face, a sign held up under it
    const P = [140, 92, 300, 330];
    photo(x, mine, P[0], P[1], P[2], P[3], 22, ctx.fromPics[0]);
    const tint = x.createLinearGradient(P[0], P[1], P[0] + P[2], P[1] + P[3]); tint.addColorStop(0, 'rgba(120, 150, 255, .14)'); tint.addColorStop(1, 'rgba(10, 12, 40, .3)'); x.fillStyle = tint; rr(x, P[0], P[1], P[2], P[3], 22); x.fill();
    const f = document.createElement('canvas'); f.width = 560; f.height = H; const fx = f.getContext('2d');
    const fg = fx.createLinearGradient(0, 0, 0, H); fg.addColorStop(0, 'rgba(150, 165, 205, .8)'); fg.addColorStop(0.55, 'rgba(136, 151, 192, .82)'); fg.addColorStop(1, 'rgba(120, 134, 178, .86)'); fx.fillStyle = fg; fx.fillRect(0, 0, 560, H);
    fx.globalCompositeOperation = 'destination-out'; fx.lineCap = 'round'; fx.lineJoin = 'round';
    const wipe = [[130, 150], [430, 130], [140, 250], [440, 240], [150, 350], [420, 360], [190, 430]];
    for (const [w, a] of [[118, 0.4], [86, 1]]) { fx.lineWidth = w; fx.strokeStyle = `rgba(0, 0, 0, ${a})`; fx.beginPath(); fx.moveTo(...wipe[0]); for (const p of wipe.slice(1)) fx.lineTo(...p); fx.stroke(); }
    for (let i = 0; i < 9; i++) { const dx = 150 + rn() * 280, dy = 400 + rn() * 70, dl = 20 + rn() * 50; fx.fillRect(dx, dy, 4, dl); fx.beginPath(); fx.arc(dx + 2, dy + dl, 4, 0, Math.PI * 2); fx.fill(); }
    fx.globalCompositeOperation = 'source-over'; fx.fillStyle = 'rgba(255, 255, 255, .45)'; for (let i = 0; i < 260; i++) { fx.beginPath(); fx.arc(rn() * 560, rn() * H, 0.8 + rn() * 2, 0, Math.PI * 2); fx.fill(); }
    x.drawImage(f, 0, 0);
    x.save(); x.translate(290, 498); x.rotate(-0.04); shadow(x, 'rgba(0, 0, 0, .5)', 18, 8);
    const kraft = x.createLinearGradient(0, -64, 0, 64); kraft.addColorStop(0, '#ddb680'); kraft.addColorStop(0.6, '#c99e66'); kraft.addColorStop(1, '#b98b55'); x.fillStyle = kraft; rr(x, -178, -62, 356, 124, 10); x.fill(); x.shadowColor = 'transparent';
    x.fillStyle = '#1e1712'; x.font = `800 54px "Lorcove Round", ${SANS}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Sorry na? 🥺', 0, 4, 330); x.restore(); x.textBaseline = 'alphabetic';
    const frame = x.createLinearGradient(0, 0, 0, H); frame.addColorStop(0, '#15122e'); frame.addColorStop(1, '#0a0918'); x.fillStyle = frame; x.fillRect(548, 0, 16, H);
    text(x, { left: 612, eyebrow: 'Sorry na? · at your window', eyeCol: '#b9c3ff', name: from, nameFont: (sz) => `800 ${sz}px "Lorcove Round", ${SANS}`, nameCol: '#ffd6e0', nameGlow: 'rgba(255, 143, 171, .45)',
      line: 'sent a magic ✨', lineFont: (sz) => `italic 400 ${sz}px ${SERIF}`, lineCol: '#f3f1ff',
      sub: to ? `For ${to}. Wipe the window 🥺` : 'Wipe the window to see who 🥺', subCol: 'rgba(243, 241, 255, .78)', foot: 'rgba(243, 241, 255, .45)' });
  },
  scanner(x, { from, to }) {
    const bg = x.createRadialGradient(320, 300, 40, 320, 300, 780); bg.addColorStop(0, '#0d2436'); bg.addColorStop(0.5, '#08121f'); bg.addColorStop(1, '#05070f'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(56, 232, 255, .07)'; x.lineWidth = 1;
    for (let g = 0; g <= W; g += 40) { x.beginPath(); x.moveTo(g + 0.5, 0); x.lineTo(g + 0.5, H); x.stroke(); }
    for (let g = 0; g <= H; g += 40) { x.beginPath(); x.moveTo(0, g + 0.5); x.lineTo(W, g + 0.5); x.stroke(); }
    for (let y = 0; y < H; y += 3) { x.fillStyle = 'rgba(0, 0, 0, .16)'; x.fillRect(0, y + 2, W, 1); } // scanlines
    x.strokeStyle = 'rgba(56, 232, 255, .7)'; x.lineWidth = 4; x.lineCap = 'round'; x.lineJoin = 'round';
    for (const [cx, cy, dx, dy] of [[26, 26, 1, 1], [W - 26, 26, -1, 1], [26, H - 26, 1, -1], [W - 26, H - 26, -1, -1]]) { x.beginPath(); x.moveTo(cx, cy + dy * 46); x.lineTo(cx, cy); x.lineTo(cx + dx * 46, cy); x.stroke(); }
    // the pad, half scanned: the thumbprint cyan above the scan line, pink below it
    const px = 140, py = 92, pw = 340, ph = 410;
    shadow(x, 'rgba(56, 232, 255, .4)', 60, 0); x.fillStyle = 'rgba(56, 232, 255, .09)'; rr(x, px, py, pw, ph, 62); x.fill(); x.shadowColor = 'transparent';
    x.strokeStyle = 'rgba(56, 232, 255, .65)'; x.lineWidth = 4; rr(x, px, py, pw, ph, 62); x.stroke();
    const dd = [];
    for (let i = 0; i < 12; i++) { const rx = 5 + i * 4.6, ry = 7 + i * 5.6, g = ((112 + ((i * 47) % 50)) * Math.PI) / 180, w = ((26 + (i % 3) * 10) * Math.PI) / 180, p = (a) => `${(60 + rx * Math.cos(a)).toFixed(1)} ${(70 + ry * Math.sin(a)).toFixed(1)}`; dd.push(`M${p(g + w / 2)}A${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 1 ${p(g - w / 2 + Math.PI * 2)}`); }
    for (let k = 0; k < 3; k++) { const y = 132 + k * 6; dd.push(`M${6 + k * 6} ${y}Q60 ${y - 16 + k * 3} ${114 - k * 6} ${y}`); }
    const print = new Path2D(dd.join('')), split = 0.56;
    x.save(); x.translate(px + pw * 0.12, py + ph * 0.1); x.scale((pw * 0.76) / 120, (ph * 0.8) / 150);
    x.save(); x.beginPath(); x.rect(-20, -20, 160, 20 + 150 * split); x.clip(); x.lineWidth = 2.2; x.strokeStyle = 'rgba(126, 240, 255, .72)'; x.stroke(print); x.restore();
    x.save(); x.beginPath(); x.rect(-20, 150 * split, 160, 200); x.clip(); x.lineWidth = 2.6; x.strokeStyle = '#ffc8f3'; x.stroke(print); x.restore();
    x.restore();
    const sy = py + ph * 0.1 + ph * 0.8 * split, sg = x.createLinearGradient(px, 0, px + pw, 0);
    sg.addColorStop(0, 'rgba(255, 179, 240, 0)'); sg.addColorStop(0.2, '#ffb3f0'); sg.addColorStop(0.5, '#ffffff'); sg.addColorStop(0.8, '#ffb3f0'); sg.addColorStop(1, 'rgba(255, 179, 240, 0)');
    shadow(x, 'rgba(255, 79, 216, .95)', 26, 0); x.fillStyle = sg; x.fillRect(px + 14, sy - 3, pw - 28, 6); x.shadowColor = 'transparent';
    // the heart monitor under it, racing
    const ey = 566; shadow(x, 'rgba(93, 255, 160, .6)', 16, 0); x.strokeStyle = '#5dffa0'; x.lineWidth = 4; x.beginPath(); x.moveTo(70, ey);
    for (const [a, b] of [[190, ey], [204, ey - 10], [218, ey], [236, ey], [244, ey + 9], [256, ey - 56], [268, ey + 24], [280, ey], [300, ey], [318, ey - 18], [336, ey], [380, ey], [392, ey - 8], [404, ey], [418, ey + 7], [428, ey - 50], [438, ey + 20], [448, ey], [550, ey]]) x.lineTo(a, b);
    x.stroke(); x.shadowColor = 'transparent';
    x.fillStyle = '#ff6fb5'; x.font = `700 22px ui-monospace, Consolas, monospace`; x.textAlign = 'left'; x.fillText('KILIG LEVEL 100%', 70, 62);
    text(x, { left: 560, eyebrow: 'Kilig scanner · love lab', eyeCol: '#7ef0ff', name: from, nameFont: (sz) => `300 ${sz}px "Lorcove Wide", ${SANS}`, nameCol: '#eaffff', nameGlow: 'rgba(56, 232, 255, .6)',
      line: 'sent a magic ✨', lineFont: (sz) => `italic 400 ${sz}px ${SERIF}`, lineCol: '#ffd1f4',
      sub: to ? `For ${to}. Scan your thumb 👆` : 'Scan your thumb to find out 👆', subCol: 'rgba(223, 252, 255, .78)', foot: 'rgba(223, 252, 255, .45)' });
  },
  flight(x, { from, to, mine, ctx }) {
    const ROUND = '"Lorcove Round", "Google Sans Flex", sans-serif', TAU = Math.PI * 2;
    let s = 5; const rn = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#040a17'); bg.addColorStop(0.55, '#0b1a36'); bg.addColorStop(1, '#1d2c52'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    glow(x, 280, 300, 470, 'rgba(110, 150, 255, .2)'); glow(x, 1112, 86, 280, 'rgba(255, 236, 200, .13)');
    for (let i = 0; i < 180; i++) { const sx = rn() * W, sy = rn() * H * 0.78, r = 0.5 + rn() * 1.3; x.fillStyle = `rgba(235, 242, 255, ${(0.2 + rn() * 0.6).toFixed(2)})`; x.beginPath(); x.arc(sx, sy, r, 0, TAU); x.fill(); }
    // the moon, and a jet flying to it
    shadow(x, 'rgba(255, 240, 210, .85)', 42, 0); x.fillStyle = '#fff4dc'; x.beginPath(); x.arc(1112, 86, 30, 0, TAU); x.fill(); x.shadowColor = 'transparent';
    x.fillStyle = 'rgba(196, 184, 160, .38)'; for (const [mx, my, mr] of [[1102, 78, 6], [1121, 95, 4.4], [1117, 71, 3]]) { x.beginPath(); x.arc(mx, my, mr, 0, TAU); x.fill(); }
    const trail = x.createLinearGradient(640, 150, 902, 112); trail.addColorStop(0, 'rgba(255, 255, 255, 0)'); trail.addColorStop(1, 'rgba(255, 255, 255, .5)');
    x.strokeStyle = trail; x.lineCap = 'round'; for (const d of [-3.5, 3.5]) { x.lineWidth = 2.6; x.beginPath(); x.moveTo(640, 150 + d); x.lineTo(902, 112 + d); x.stroke(); }
    x.save(); x.translate(926, 108); x.rotate(Math.atan2(-30, 210) + Math.PI / 2); x.scale(2.5, 2.5); x.translate(-12, -12);
    x.fillStyle = '#e8eefb'; x.fill(new Path2D('M12 2c.8 0 1.4.9 1.4 2v5.2l7.6 4.4v2l-7.6-2.3v4.6l2.2 1.7V21L12 20l-3.6 1v-1.4l2.2-1.7v-4.6L3 15.6v-2l7.6-4.4V4c0-1.1.6-2 1.4-2z'));
    for (const [lx, ly, c] of [[3.2, 14.8, '#ff4d5e'], [20.8, 14.8, '#4dff9a'], [12, 20.4, '#ffffff']]) { shadow(x, c, 8, 0); x.fillStyle = c; x.beginPath(); x.arc(lx, ly, 0.9, 0, TAU); x.fill(); }
    x.restore(); x.shadowColor = 'transparent';
    // the city along the bottom
    glow(x, 600, 720, 640, 'rgba(255, 181, 71, .22)');
    for (let i = 0; i < 300; i++) { const lx = rn() * W, ly = H - 3 - Math.pow(rn(), 2) * 52; x.fillStyle = rn() < 0.72 ? `rgba(255, 196, 110, ${(0.3 + rn() * 0.6).toFixed(2)})` : `rgba(190, 220, 255, ${(0.3 + rn() * 0.5).toFixed(2)})`; x.fillRect(lx, ly, 1.7, 1.7); }
    grain(x, 0.035);
    // the cabin window: the bezel, the blind pulled up, the sender on the other side of the glass
    const cx = 280, cy = 294;
    x.save(); shadow(x, 'rgba(0, 0, 0, .62)', 60, 26);
    const bz = x.createLinearGradient(cx - 190, 0, cx + 190, 0); bz.addColorStop(0, '#c4cbd8'); bz.addColorStop(0.5, '#f4f6fa'); bz.addColorStop(1, '#aeb6c6'); x.fillStyle = bz; rr(x, cx - 190, cy - 246, 380, 492, 190); x.fill(); x.restore();
    const rim = x.createLinearGradient(0, cy - 226, 0, cy + 226); rim.addColorStop(0, '#6f7a8e'); rim.addColorStop(1, '#d5dbe5'); x.fillStyle = rim; rr(x, cx - 168, cy - 224, 336, 448, 168); x.fill();
    photo(x, mine, cx - 152, cy - 208, 304, 416, 152, ctx.fromPics[0]);
    x.save(); rr(x, cx - 152, cy - 208, 304, 416, 152); x.clip();
    const tint = x.createLinearGradient(0, cy - 208, 0, cy + 208); tint.addColorStop(0, 'rgba(20, 40, 90, .04)'); tint.addColorStop(1, 'rgba(10, 20, 50, .34)'); x.fillStyle = tint; x.fillRect(cx - 152, cy - 208, 304, 416);
    const gl = x.createLinearGradient(cx - 152, cy - 208, cx + 90, cy + 60); gl.addColorStop(0, 'rgba(255, 255, 255, .3)'); gl.addColorStop(0.34, 'rgba(255, 255, 255, .05)'); gl.addColorStop(0.5, 'rgba(255, 255, 255, 0)'); x.fillStyle = gl; x.fillRect(cx - 152, cy - 208, 304, 416);
    const bl = x.createLinearGradient(0, cy - 208, 0, cy - 172); bl.addColorStop(0, '#e2e6ed'); bl.addColorStop(1, '#c1c8d3'); x.fillStyle = bl; x.fillRect(cx - 152, cy - 208, 304, 36);
    x.fillStyle = 'rgba(0, 0, 0, .28)'; x.fillRect(cx - 152, cy - 173, 304, 3);
    x.restore();
    x.fillStyle = '#7e8799'; rr(x, cx - 28, cy - 180, 56, 9, 4.5); x.fill();
    // the boarding pass, tucked against the window
    x.save(); x.translate(cx + 122, cy + 210); x.rotate(-0.09);
    const pw = 330, ph = 150, L0 = -pw / 2 + 18, T0 = -ph / 2, tx = pw / 2 - 94;
    shadow(x, 'rgba(0, 0, 0, .5)', 30, 14); x.fillStyle = '#fffaf0'; rr(x, -pw / 2, T0, pw, ph, 14); x.fill(); x.shadowColor = 'transparent';
    x.save(); rr(x, -pw / 2, T0, pw, ph, 14); x.clip(); const hd = x.createLinearGradient(-pw / 2, 0, pw / 2, 0); hd.addColorStop(0, '#ffb547'); hd.addColorStop(1, '#ff8a3d'); x.fillStyle = hd; x.fillRect(-pw / 2, T0, pw, 38); x.restore();
    x.textBaseline = 'middle'; x.fillStyle = '#2a1606'; x.font = `800 17px ${ROUND}`; spaced(x, 'SINTA AIR', L0, T0 + 20, 2.6);
    x.font = `700 13px ${SANS}`; spaced(x, 'BOARDING PASS', pw / 2 - 152, T0 + 20, 1.8); x.textBaseline = 'alphabetic';
    x.strokeStyle = 'rgba(26, 18, 6, .3)'; x.setLineDash([5, 5]); x.lineWidth = 2; x.beginPath(); x.moveTo(tx, T0 + 46); x.lineTo(tx, ph / 2 - 10); x.stroke(); x.setLineDash([]);
    const cell = (label, value, X, Y, maxW) => { x.fillStyle = 'rgba(26, 18, 6, .5)'; x.font = `700 11px ${SANS}`; spaced(x, label, X, Y, 1.6); x.fillStyle = '#141a2b'; x.font = `800 23px ${ROUND}`; x.fillText(clip(x, value, maxW), X, Y + 26); };
    cell('PASSENGER', (to || 'You').toUpperCase(), L0, T0 + 62, tx - L0 - 12); cell('FLIGHT', 'ST 214', L0, T0 + 108, 110); cell('GATE', '14', L0 + 120, T0 + 108, 60); cell('SEAT', '2A', tx + 16, T0 + 62, 70);
    let bx = tx + 16; s = 3; x.fillStyle = '#141a2b'; while (bx < pw / 2 - 16) { const bw = 1 + Math.floor(rn() * 3); x.fillRect(bx, ph / 2 - 50, bw, 34); bx += bw + 1 + Math.floor(rn() * 2.5); }
    x.restore();
    text(x, { left: 600, eyebrow: 'Sinta Air · flight ST 214', eyeCol: '#ffb547', name: from, nameFont: (sz) => `italic 400 ${sz}px ${SERIF}`, nameCol: '#ffffff', nameGlow: 'rgba(140, 180, 255, .55)',
      line: 'sent a magic ✨', lineFont: (sz) => `800 ${sz}px ${ROUND}`, lineCol: '#ffd27a', lineGlow: 'rgba(255, 181, 71, .5)', lineSize: 60,
      sub: to ? `Fly with me, ${to}? ✈️` : 'Fly with me? Tap to check in ✈️', subCol: 'rgba(238, 243, 255, .8)', foot: 'rgba(238, 243, 255, .45)' });
  },
  tarot(x, { from, to, mine, ctx }) {
    const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#2a1240'); bg.addColorStop(0.5, '#1a0a2a'); bg.addColorStop(1, '#100518'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    for (let s = 0; s < W; s += 72) { x.fillStyle = 'rgba(0, 0, 0, .14)'; x.fillRect(s + 36, 0, 36, H); } // the tent's stripes
    glow(x, 300, 350, 330, 'rgba(201, 140, 255, .34)'); glow(x, 300, 560, 260, 'rgba(255, 176, 92, .16)');
    // stars hung from the ceiling
    x.fillStyle = '#f6d98b';
    for (const [sx, sy, r] of [[90, 120, 9], [170, 80, 6], [460, 96, 8], [530, 170, 5], [70, 300, 5], [520, 330, 7], [250, 70, 5], [380, 60, 6]]) { shadow(x, 'rgba(246, 217, 139, .9)', 12, 0); x.beginPath(); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, rr2 = k % 2 ? r * 0.32 : r; x.lineTo(sx + rr2 * Math.sin(a), sy - rr2 * Math.cos(a)); } x.closePath(); x.fill(); }
    x.shadowColor = 'transparent';
    // three cards fanned behind the ball, backs up
    for (const [a, dx] of [[-0.42, -150], [0.42, 150], [0, 0]]) {
      x.save(); x.translate(300 + dx * 0.55, 300); x.rotate(a); shadow(x, 'rgba(0, 0, 0, .5)', 24, 10);
      x.fillStyle = '#2f1145'; rr(x, -78, -125, 156, 250, 12); x.fill(); x.shadowColor = 'transparent';
      x.strokeStyle = '#e9c46a'; x.lineWidth = 3; rr(x, -68, -115, 136, 230, 8); x.stroke(); x.lineWidth = 1.5; rr(x, -61, -108, 122, 216, 6); x.stroke();
      x.beginPath(); x.arc(0, 0, 26, 0, Math.PI * 2); x.stroke(); x.restore();
    }
    // the ball, with someone in the mist
    const cx = 300, cy = 352, R = 150;
    shadow(x, 'rgba(201, 140, 255, .8)', 70, 0); x.fillStyle = '#35145e'; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.fill(); x.shadowColor = 'transparent';
    x.save(); x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.clip();
    const orb = x.createRadialGradient(cx - 50, cy - 60, 6, cx, cy, R); orb.addColorStop(0, '#f3e6ff'); orb.addColorStop(0.2, '#caa4ff'); orb.addColorStop(0.55, '#7a45c4'); orb.addColorStop(1, '#2a0f4a'); x.fillStyle = orb; x.fillRect(cx - R, cy - R, R * 2, R * 2);
    x.globalAlpha = 0.8; photo(x, mine, cx - R * 0.8, cy - R * 0.85, R * 1.6, R * 1.7, R * 0.8, ctx.fromPics[0]); x.globalAlpha = 1;
    for (const [mx, my, mr, col] of [[cx - 60, cy - 20, 110, 'rgba(255, 214, 250, .36)'], [cx + 70, cy + 60, 100, 'rgba(150, 200, 255, .3)']]) { const m = x.createRadialGradient(mx, my, 0, mx, my, mr); m.addColorStop(0, col); m.addColorStop(1, 'rgba(0, 0, 0, 0)'); x.fillStyle = m; x.fillRect(mx - mr, my - mr, mr * 2, mr * 2); }
    const rim = x.createRadialGradient(cx, cy, R * 0.55, cx, cy, R); rim.addColorStop(0, 'rgba(70, 25, 130, 0)'); rim.addColorStop(1, 'rgba(30, 8, 60, .75)'); x.fillStyle = rim; x.fillRect(cx - R, cy - R, R * 2, R * 2);
    const sh = x.createRadialGradient(cx - 60, cy - 85, 2, cx - 60, cy - 85, 60); sh.addColorStop(0, 'rgba(255, 255, 255, .85)'); sh.addColorStop(1, 'rgba(255, 255, 255, 0)'); x.fillStyle = sh; x.fillRect(cx - 130, cy - 150, 140, 130);
    x.restore();
    // the brass stand and the cloth
    const st = x.createLinearGradient(cx - 90, 0, cx + 90, 0); st.addColorStop(0, '#6b4612'); st.addColorStop(0.3, '#f6d98b'); st.addColorStop(0.55, '#d4a03a'); st.addColorStop(1, '#5a3a0e');
    x.fillStyle = st; x.beginPath(); x.moveTo(cx - 70, cy + R - 14); x.lineTo(cx + 70, cy + R - 14); x.lineTo(cx + 96, cy + R + 44); x.lineTo(cx - 96, cy + R + 44); x.closePath(); x.fill();
    const cl = x.createLinearGradient(0, cy + R + 40, 0, H); cl.addColorStop(0, '#5b1f6e'); cl.addColorStop(1, '#220730'); x.fillStyle = cl; x.fillRect(0, cy + R + 40, 620, H);
    x.fillStyle = '#e9c46a'; x.fillRect(0, cy + R + 40, 620, 4);
    // the valance across the top
    x.fillStyle = '#41103a'; x.fillRect(0, 0, W, 16);
    for (let s = 0; s < W + 60; s += 60) { x.fillStyle = '#5d1a4f'; x.beginPath(); x.arc(s, 14, 30, 0, Math.PI); x.fill(); x.strokeStyle = '#e9c46a'; x.lineWidth = 3; x.beginPath(); x.arc(s, 14, 28, 0.15, Math.PI - 0.15); x.stroke(); }
    text(x, { left: 640, eyebrow: 'Basahan kita · tarot', eyeCol: '#f6d98b', name: from, nameFont: (sz) => `italic 400 ${sz}px ${SERIF}`, nameCol: '#fff1cc', nameGlow: 'rgba(233, 196, 106, .55)',
      line: 'sent a magic ✨', lineFont: (sz) => `italic 400 ${sz}px ${SERIF}`, lineCol: '#e9d5ff',
      sub: to ? `For ${to}. Pick three cards 🔮` : 'Pick three cards 🔮', subCol: 'rgba(247, 236, 255, .82)', foot: 'rgba(247, 236, 255, .45)' });
  },
  champ(x, { from, to, mine, ctx }) {
    const GOLD = '#ffc93c', RED = '#e63946', NAVY = '#0b1026', d = new Date(), NEW = d.getMonth() >= 6 ? d.getFullYear() + 1 : d.getFullYear(), OLD = NEW - 1;
    let seed = 11; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // the night over the rooftop: deep blue to a violet glow, stars, three fireworks
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#050818'); g.addColorStop(0.55, '#0f1650'); g.addColorStop(1, '#2a1d63'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    glow(x, 600, 600, 560, 'rgba(160, 80, 220, .32)');
    x.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { x.globalAlpha = 0.3 + r() * 0.7; x.beginPath(); x.arc(r() * W, r() * H * 0.72, 0.8 + r() * 1.4, 0, Math.PI * 2); x.fill(); }
    x.globalAlpha = 1;
    const fw = (cx, cy, rad, col) => {
      x.save(); x.translate(cx, cy); x.strokeStyle = col; x.fillStyle = col; x.lineCap = 'round'; x.lineWidth = 3; x.globalAlpha = 0.85;
      for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); x.beginPath(); x.moveTo(c * rad * 0.35, s * rad * 0.35); x.lineTo(c * rad, s * rad); x.stroke(); x.beginPath(); x.arc(c * rad * 1.13, s * rad * 1.13, 3.4, 0, Math.PI * 2); x.fill(); }
      x.restore();
    };
    fw(92, 112, 70, '#ff4d6d'); fw(586, 96, 58, '#4cc9f0'); fw(1124, 74, 44, GOLD);
    // the skyline along the bottom, its windows lit
    const towers = (base, tall, col, lit) => { for (let X = -10; X < W;) { const w = 50 + r() * 70, hh = 60 + r() * tall; x.fillStyle = col; x.fillRect(X, base - hh, w, hh + 200); x.fillStyle = 'rgba(255, 217, 138, .75)'; for (let wy = base - hh + 12; wy < base - 8; wy += 16) for (let wx = X + 8; wx < X + w - 10; wx += 12) if (r() < lit) x.fillRect(wx, wy, 5, 7); X += w + 4 + r() * 10; } };
    towers(H - 16, 170, '#1b2257', 0.25); towers(H + 12, 90, '#10153b', 0.4);
    const foot = x.createLinearGradient(0, H - 150, 0, H); foot.addColorStop(0, 'rgba(5, 8, 24, 0)'); foot.addColorStop(1, 'rgba(5, 8, 24, .82)'); x.fillStyle = foot; x.fillRect(620, H - 150, W - 620, 150); // the maker's mark stays readable
    // the poster: tonight's main event, the sender's photo, the new year in gold
    x.save(); x.translate(320, 320); x.rotate(-0.04);
    const pw = 360, ph = 452;
    shadow(x, 'rgba(0, 0, 0, .5)', 40, 18); x.fillStyle = NAVY; rr(x, -pw / 2, -ph / 2, pw, ph, 18); x.fill(); x.shadowColor = 'transparent';
    x.save(); rr(x, -pw / 2, -ph / 2, pw, ph, 18); x.clip();
    const pg = x.createLinearGradient(0, -ph / 2, 0, ph / 2); pg.addColorStop(0, '#1c2366'); pg.addColorStop(1, NAVY); x.fillStyle = pg; x.fillRect(-pw / 2, -ph / 2, pw, ph);
    x.fillStyle = 'rgba(255, 201, 60, .1)'; for (let k = 0; k < 22; k++) { const a = (k / 22) * Math.PI * 2; x.beginPath(); x.moveTo(0, 40); x.arc(0, 40, 560, a, a + Math.PI / 22); x.closePath(); x.fill(); }
    x.fillStyle = RED; x.fillRect(-pw / 2, -ph / 2, pw, 56);
    x.fillStyle = '#fff'; x.font = `900 25px ${PUNCH}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(`MAIN EVENT · ${NEW}`, 0, -ph / 2 + 30);
    photo(x, mine, -pw / 2 + 26, -ph / 2 + 78, pw - 52, 250, 12, ctx.fromPics[0]);
    x.lineWidth = 6; x.strokeStyle = RED; rr(x, -pw / 2 + 26, -ph / 2 + 78, pw - 52, 250, 12); x.stroke();
    x.font = `900 98px ${PUNCH}`; x.textBaseline = 'alphabetic'; x.lineJoin = 'round'; x.lineWidth = 12; x.strokeStyle = NAVY; x.strokeText(String(NEW), -40, ph / 2 - 28);
    x.fillStyle = GOLD; x.fillText(String(NEW), -40, ph / 2 - 28);
    x.restore();
    x.lineWidth = 6; x.strokeStyle = GOLD; rr(x, -pw / 2, -ph / 2, pw, ph, 18); x.stroke();
    x.restore();
    // Champ in front of the poster, gloves up (the same figure as the page)
    x.save(); x.translate(424, 330); x.scale(1.05, 1.05);
    const deg = Math.PI / 180, fur = '#a87a52', face = '#d6ab80';
    const el = (cx, cy, rx, ry, rot, col) => { x.fillStyle = col; x.beginPath(); x.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); x.fill(); };
    const P = (dd, col) => { x.fillStyle = col; x.fill(new Path2D(dd)); };
    el(33, 42, 21, 26, -22 * deg, fur); el(127, 42, 21, 26, 22 * deg, fur); el(34, 44, 12, 16, -22 * deg, '#e7b597'); el(126, 44, 12, 16, 22 * deg, '#e7b597');
    P('M54 120c0-14 11-24 26-24s26 10 26 24v32c0 13-11 21-26 21s-26-8-26-21z', fur); el(80, 134, 15, 18, 0, face);
    P('M62 170l-5 17h-13c-5 0-5 7 1 7h25l3-23z', fur); P('M98 170l5 17h13c5 0 5 7-1 7h-25l-3-23z', fur);
    P('M52 148h56l5 27c-10 4-22 4-30 1l-3-11-3 11c-8 3-20 3-30-1z', RED); x.fillStyle = GOLD; rr(x, 51, 144, 58, 9, 3); x.fill(); x.fillStyle = '#fff3c4'; rr(x, 73, 142.5, 14, 12, 2.5); x.fill();
    x.fillStyle = fur; x.beginPath(); x.arc(80, 64, 42, 0, Math.PI * 2); x.fill(); el(80, 76, 33, 27, 0, face);
    P('M115 41l17-7-4 9 5 6-18-1z', RED); P('M42 40c22-11 54-11 76 0l-1 10c-22-10-52-10-74 0z', RED);
    x.fillStyle = '#fff'; x.font = `900 9.5px ${PUNCH}`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(String(NEW), 80, 41.5);
    for (const ex of [61, 99]) {
      x.fillStyle = '#2a1a0c'; x.beginPath(); x.arc(ex, 69, 17.5, 0, Math.PI * 2); x.fill(); x.fillStyle = '#f0a81c'; x.beginPath(); x.arc(ex, 69, 14.5, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#120a04'; x.beginPath(); x.arc(ex, 70, 8.5, 0, Math.PI * 2); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(ex - 4.5, 64, 3.8, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(ex + 4, 74, 1.6, 0, Math.PI * 2); x.fill();
    }
    P('M76.5 87h7l-3.5 3.6z', '#4a2a18'); x.strokeStyle = '#4a2a18'; x.lineWidth = 3; x.lineCap = 'round'; x.stroke(new Path2D('M70 94q10 8 20 0'));
    const glove = (gx, gy, flip, rot) => {
      x.save(); x.translate(gx, gy); x.rotate(rot); if (flip) x.scale(-1, 1); x.translate(-24, -24); x.scale(0.48, 0.48); shadow(x, 'rgba(0, 0, 0, .35)', 8, 4);
      x.fillStyle = RED; x.fill(new Path2D('M20 60C11 40 19 16 43 10c21-5 43 4 46 27 2 15-3 27-13 35l-4 4H29z')); x.shadowColor = 'transparent';
      x.fillStyle = 'rgba(0, 0, 0, .17)'; x.fill(new Path2D('M21 61c9 9 32 13 55 11l-4 4H29z'));
      x.fillStyle = RED; x.fill(new Path2D('M31 64c-12 2-21-6-19-16 1-8 9-12 15-7 7 6 9 17 4 23z'));
      x.fillStyle = '#a51d2a'; x.fill(new Path2D('M28 74h45l-3 21H31z')); x.fillStyle = '#fff'; x.fill(new Path2D('M28.6 79h43.8l-.7 5H29.3z')); x.restore();
    };
    glove(34, 96, true, -0.28); glove(126, 92, false, 0.24);
    x.restore();
    x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    text(x, { left: 668, eyebrow: 'Countdown Champ · New Year', eyeCol: GOLD, name: from, nameFont: (sz) => `900 ${sz}px ${PUNCH}`, nameCol: '#fff',
      line: 'sent a magic ✨', lineSize: 60, lineFont: (sz) => `italic 700 ${sz}px ${SANS}`, lineCol: GOLD,
      sub: to ? `${to}, let's knock out ${OLD} 🥊` : `Let's knock out ${OLD} together 🥊`, subCol: 'rgba(255, 255, 255, .78)', foot: 'rgba(255, 255, 255, .45)' });
  },
  pareho(x, { from, to, pics, ctx }) {
    const HOT = '#ff2d87', GOLD = '#ffd23f', CYAN = '#19d3ff', DEEP = '#2b0b57';
    // the studio: violet, an LED wall, two spotlights
    const bg = x.createRadialGradient(330, 0, 40, 330, 0, 760); bg.addColorStop(0, '#5c1aa3'); bg.addColorStop(0.5, '#2c0a56'); bg.addColorStop(1, '#16052b'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255, 214, 120, .28)'; for (let yy = 12; yy < 230; yy += 20) for (let xx = 12; xx < W; xx += 20) { x.beginPath(); x.arc(xx, yy, 1.6, 0, Math.PI * 2); x.fill(); }
    [[-40, 0.42], [700, -0.42]].forEach(([bx, a]) => { x.save(); x.translate(bx + 160, -40); x.rotate(a); const g = x.createLinearGradient(0, 0, 0, 700); g.addColorStop(0, 'rgba(255, 255, 255, .2)'); g.addColorStop(1, 'rgba(255, 255, 255, 0)'); x.fillStyle = g; x.beginPath(); x.moveTo(-14, 0); x.lineTo(14, 0); x.lineTo(160, 700); x.lineTo(-160, 700); x.closePath(); x.fill(); x.restore(); });
    glow(x, 330, 430, 300, 'rgba(255, 45, 135, .3)');
    // the marquee sign
    x.save(); x.translate(330, 160);
    x.shadowColor = 'rgba(255, 45, 135, .6)'; x.shadowBlur = 40; x.fillStyle = '#25084c'; rr(x, -250, -112, 500, 224, 34); x.fill(); x.shadowBlur = 0;
    x.lineWidth = 7; x.strokeStyle = GOLD; rr(x, -250, -112, 500, 224, 34); x.stroke(); x.lineWidth = 6; x.strokeStyle = HOT; rr(x, -261, -123, 522, 246, 40); x.stroke();
    x.fillStyle = '#ffe996'; for (let k = 0; k < 26; k++) { const t = k / 26, px = -230 + t * 460; x.beginPath(); x.arc(px, -96, 4, 0, Math.PI * 2); x.arc(px, 96, 4, 0, Math.PI * 2); x.fill(); }
    x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.font = `900 78px ${PUNCH}`; x.fillStyle = HOT; x.fillText('PAREHO', 0, -4 + 5); x.fillStyle = '#fff'; x.fillText('PAREHO', 0, -4);
    x.font = `900 96px ${PUNCH}`; x.lineJoin = 'round'; x.lineWidth = 12; x.strokeStyle = DEEP; x.strokeText('TAYO?', 0, 86); x.fillStyle = HOT; x.fillText('TAYO?', 0, 92); x.fillStyle = GOLD; x.fillText('TAYO?', 0, 86);
    x.restore();
    // the two podiums
    const pod = (cx, img, p, ring, nm) => {
      x.save(); x.shadowColor = ring; x.shadowBlur = 30; x.fillStyle = ring; x.beginPath(); x.arc(cx, 420, 86, 0, Math.PI * 2); x.fill(); x.restore();
      x.save(); x.beginPath(); x.arc(cx, 420, 78, 0, Math.PI * 2); x.clip(); photo(x, img, cx - 78, 342, 156, 156, 0, p); x.restore();
      const g = x.createLinearGradient(0, 500, 0, 560); g.addColorStop(0, ring); g.addColorStop(1, '#1e0744'); x.fillStyle = g; rr(x, cx - 96, 500, 192, 60, 12); x.fill();
      x.font = `800 26px ${SANS}`; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(nm, cx, 528, 176);
    };
    pod(190, pics.me, ctx.fromPics[0], CYAN, from || 'Me'); pod(470, pics.you, ctx.toPics[0], HOT, to || 'You');
    x.font = `900 64px ${PUNCH}`; x.fillStyle = GOLD; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('&', 330, 424);
    text(x, { left: 668, eyebrow: 'Pareho Tayo? · Live game show', eyeCol: GOLD, name: from, nameFont: (sz) => `900 ${sz}px ${PUNCH}`, nameCol: '#fff',
      line: 'sent a magic ✨', lineSize: 60, lineFont: (sz) => `italic 700 ${sz}px ${SANS}`, lineCol: HOT,
      sub: to ? `${to}, gaano tayo kapareho? Laro tayo 🎮` : 'Gaano tayo kapareho? Laro tayo 🎮', subCol: 'rgba(255, 255, 255, .8)', foot: 'rgba(255, 255, 255, .5)' });
  },
  huli(x, { from, to, pics, ctx }) {
    const TAPE = '#ffd60a', RED = '#ff3355', PAPER = '#f4f1ea', DEEP = '#14203a';
    // a storm at night: bruised sky, clouds, rain, one bolt
    const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#2e3858'); bg.addColorStop(0.5, '#1a2238'); bg.addColorStop(1, '#0d1220'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    glow(x, 260, 40, 320, 'rgba(70, 84, 128, .7)'); glow(x, 900, 80, 300, 'rgba(60, 72, 110, .6)'); glow(x, 560, 0, 220, 'rgba(200, 215, 255, .18)');
    x.strokeStyle = 'rgba(207, 224, 255, .35)'; x.lineWidth = 1.6; x.lineCap = 'round';
    for (let i = 0; i < 140; i++) { const rx = (i * 97.3) % (W + 80) - 40, ry = (i * 53.7) % H, len = 14 + (i % 5) * 6; x.beginPath(); x.moveTo(rx, ry); x.lineTo(rx - len * 0.16, ry + len); x.stroke(); }
    x.strokeStyle = 'rgba(255, 255, 255, .9)'; x.lineWidth = 4; x.shadowColor = 'rgba(200, 220, 255, .9)'; x.shadowBlur = 24;
    x.beginPath(); x.moveTo(610, -10); x.lineTo(585, 80); x.lineTo(612, 86); x.lineTo(580, 190); x.stroke(); x.shadowBlur = 0;
    // the chismis card: SPOTTED! over a CCTV still, their photo and a hooded someone
    x.save(); x.translate(330, 330); x.rotate(-0.035);
    x.fillStyle = 'rgba(0, 0, 0, .45)'; rr(x, -238, -262, 488, 540, 12); x.fill();
    x.fillStyle = PAPER; rr(x, -250, -276, 488, 540, 12); x.fill();
    x.save(); x.rotate(-0.03); x.fillStyle = RED; rr(x, -122, -252, 240, 44, 4); x.fill();
    x.font = `900 22px ${PUNCH}`; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('BREAKING CHISMIS', -2, -229); x.restore();
    x.font = `900 92px ${PUNCH}`; x.fillStyle = DEEP; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText('SPOTTED!', -6, -112, 440);
    const px = -226, py = -86, pw = 440, ph = 300;
    x.save(); rr(x, px, py, pw, ph, 6); x.clip();
    x.fillStyle = '#0c0e16'; x.fillRect(px, py, pw, ph);
    photo(x, pics.you, px, py, pw / 2 - 1, ph, 0, ctx.toPics[0]);
    const hx = px + pw / 2 + 1, hw = pw / 2 - 1, hg = x.createLinearGradient(0, py, 0, py + ph); hg.addColorStop(0, '#232838'); hg.addColorStop(1, '#0d0f17'); x.fillStyle = hg; x.fillRect(hx, py, hw, ph);
    x.fillStyle = '#05060a'; x.beginPath(); x.ellipse(hx + hw / 2, py + ph * 0.42, hw * 0.3, ph * 0.33, 0, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.ellipse(hx + hw / 2, py + ph * 0.25, hw * 0.22, ph * 0.14, 0, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.ellipse(hx + hw / 2, py + ph * 1.02, hw * 0.54, ph * 0.32, 0, 0, Math.PI * 2); x.fill();
    x.font = `900 96px ${PUNCH}`; x.fillStyle = 'rgba(255, 255, 255, .86)'; x.textBaseline = 'middle'; x.fillText('?', hx + hw / 2, py + ph * 0.4);
    for (let yy = py; yy < py + ph; yy += 4) { x.fillStyle = 'rgba(0, 0, 0, .14)'; x.fillRect(px, yy, pw, 2); }
    x.fillStyle = RED; x.beginPath(); x.arc(px + 22, py + 22, 7, 0, Math.PI * 2); x.fill();
    x.font = '700 17px ui-monospace, Menlo, monospace'; x.fillStyle = '#fff'; x.textAlign = 'left'; x.fillText('REC · CAM 02', px + 36, py + 23);
    x.restore();
    x.font = `700 30px ${SANS}`; x.fillStyle = DEEP; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.fillText(`Nakita ka raw${to ? ', ' + to : ''}… 👀`, -6, 250, 440);
    x.restore();
    text(x, { left: 668, eyebrow: 'Huli Ka! · Breaking chismis', eyeCol: TAPE, name: from, nameFont: (sz) => `900 ${sz}px ${PUNCH}`, nameCol: '#fff',
      line: 'sent a magic ✨', lineSize: 60, lineFont: (sz) => `italic 700 ${sz}px ${SANS}`, lineCol: TAPE,
      sub: to ? `${to}, may ebidensya. Tingnan mo 👀` : 'May ebidensya. Tingnan mo 👀', subCol: 'rgba(255, 255, 255, .8)', foot: 'rgba(255, 255, 255, .5)' });
  },
  videoke(x, { from, to, mine, ctx }) {
    const GOLD = '#ffd23f', PINK = '#ff4fa3';
    // the sala: plum wall, bokeh, a string of bulbs
    const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#3a1458'); bg.addColorStop(1, '#12071f'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    glow(x, 120, 180, 220, 'rgba(255, 79, 163, .35)'); glow(x, 560, 120, 200, 'rgba(41, 211, 255, .25)'); glow(x, 320, 560, 260, 'rgba(255, 210, 63, .18)');
    x.strokeStyle = 'rgba(0, 0, 0, .6)'; x.lineWidth = 3; x.beginPath(); x.moveTo(-10, 30); x.quadraticCurveTo(330, 120, 650, 30); x.stroke();
    [['#ff4fa3', 'rgba(255, 79, 163, .55)'], ['#ffd23f', 'rgba(255, 210, 63, .55)'], ['#29d3ff', 'rgba(41, 211, 255, .55)']].forEach(([c, halo], k) => { for (let i = k; i < 9; i += 3) { const t = i / 8, bx = -10 + t * 660, by = 40 + 2 * t * (1 - t) * 90; glow(x, bx, by, 34, halo); x.fillStyle = c; x.beginPath(); x.ellipse(bx, by, 9, 12, 0, 0, Math.PI * 2); x.fill(); } });
    // the TV: a fat bezel, the blue screen, the singer's photo and song No. 143
    const tx = 54, ty = 118, tw = 540, th = 400;
    x.fillStyle = 'rgba(0, 0, 0, .5)'; rr(x, tx + 10, ty + 16, tw, th, 34); x.fill();
    const bz = x.createLinearGradient(tx, ty, tx + tw, ty + th); bz.addColorStop(0, '#3b3b44'); bz.addColorStop(0.6, '#121217'); x.fillStyle = bz; rr(x, tx, ty, tw, th, 34); x.fill();
    const sx = tx + 30, sy = ty + 30, sw = tw - 60, sh = th - 60;
    x.save(); rr(x, sx, sy, sw, sh, 26); x.clip();
    const sc = x.createRadialGradient(sx + sw / 2, sy + sh * 0.4, 20, sx + sw / 2, sy + sh * 0.4, sw * 0.8); sc.addColorStop(0, '#2f55ff'); sc.addColorStop(0.5, '#1b3fff'); sc.addColorStop(1, '#0a1670'); x.fillStyle = sc; x.fillRect(sx, sy, sw, sh);
    x.save(); x.translate(sx + 118, sy + sh / 2); x.rotate(-0.05); x.fillStyle = '#fff'; rr(x, -92, -122, 184, 244, 12); x.fill(); photo(x, mine, -84, -114, 168, 228, 8, ctx.fromPics[0]); x.restore();
    const big = (t, X, Y, size, col) => { x.font = `900 ${size}px ${PUNCH}`; x.lineJoin = 'round'; x.lineWidth = size * 0.16; x.strokeStyle = '#000'; x.fillStyle = '#000'; x.fillText(t, X + size * 0.05, Y + size * 0.06); x.strokeText(t, X, Y); x.fillStyle = col; x.fillText(t, X, Y); };
    x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    x.font = `800 28px ${SANS}`; x.fillStyle = '#fff'; x.fillText('No.', sx + 238, sy + 126);
    big('143', sx + 232, sy + 214, 104, GOLD);
    x.font = `700 26px ${SANS}`; x.fillStyle = '#cfe0ff'; x.fillText('🎤 reserved for', sx + 238, sy + 262); x.font = `800 34px ${SANS}`; x.fillStyle = '#fff'; x.fillText(to || 'you', sx + 238, sy + 302, sw - 250);
    for (let yy = sy; yy < sy + sh; yy += 5) { x.fillStyle = 'rgba(0, 0, 0, .12)'; x.fillRect(sx, yy, sw, 2); }
    x.fillStyle = 'rgba(255, 255, 255, .1)'; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + sw * 0.4, sy); x.lineTo(sx, sy + sh * 0.5); x.fill();
    x.restore();
    text(x, { left: 668, eyebrow: 'Videoke Para Sa’yo · No. 143', eyeCol: PINK, name: from, nameFont: (sz) => `900 ${sz}px ${PUNCH}`, nameCol: '#fff',
      line: 'sent a magic ✨', lineSize: 60, lineFont: (sz) => `italic 700 ${sz}px ${SANS}`, lineCol: GOLD,
      sub: to ? `A song for ${to}. Score it honestly 🎤` : 'A song for you. Score it honestly 🎤', subCol: 'rgba(255, 255, 255, .78)', foot: 'rgba(255, 255, 255, .5)' });
  },
  meme(x, { from, to, mine, ctx }) {
    const INK = '#111', YEL = '#ffd400', PINK = '#ff4fa3';
    // cream paper, halftone dots that fade toward the middle
    x.fillStyle = '#fbf6ea'; x.fillRect(0, 0, W, H);
    for (let yy = 7, r = 0; yy < H; yy += 14, r++) {
      const a = Math.abs(yy - H / 2) / (H / 2); if (a < 0.3) continue;
      x.fillStyle = `rgba(17, 17, 17, ${(0.12 * (a - 0.3) / 0.7).toFixed(3)})`;
      for (let xx = 7 + (r % 2) * 7; xx < W; xx += 14) { x.beginPath(); x.arc(xx, yy, 2.3, 0, Math.PI * 2); x.fill(); }
    }
    const sticker = (X, Y, rot, fill, txt, size, round = false) => {
      x.save(); x.translate(X, Y); x.rotate(rot); x.font = `900 ${size}px ${PUNCH}`;
      const w = round ? size * 1.55 : x.measureText(txt).width + size * 0.7, hh = round ? size * 1.55 : size * 1.25, rad = round ? w / 2 : 14;
      x.fillStyle = INK; rr(x, -w / 2 + 7, -hh / 2 + 7, w, hh, rad); x.fill();
      x.fillStyle = fill; rr(x, -w / 2, -hh / 2, w, hh, rad); x.fill(); x.lineWidth = 5; x.strokeStyle = INK; rr(x, -w / 2, -hh / 2, w, hh, rad); x.stroke();
      x.fillStyle = INK; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 0, size * 0.06); x.restore();
    };
    sticker(78, 116, -0.26, YEL, 'LOL', 54);
    sticker(566, 528, 0.2, '#8bea4a', 'W', 58);
    sticker(580, 104, 0.22, '#fff', '😂', 46, true);
    sticker(70, 530, 0.14, PINK, '💀', 40, true);
    // the first meme of the dump: the sender's photo with top and bottom captions
    x.save(); x.translate(320, 322); x.rotate(-0.045);
    const cw = 384, ch = 476;
    x.fillStyle = INK; rr(x, -cw / 2 + 14, -ch / 2 + 14, cw, ch, 22); x.fill();
    x.save(); rr(x, -cw / 2, -ch / 2, cw, ch, 22); x.clip();
    x.fillStyle = '#fff'; x.fillRect(-cw / 2, -ch / 2, cw, ch);
    photo(x, mine, -cw / 2, -ch / 2 + 54, cw, ch - 54, 0, ctx.fromPics[0]);
    x.fillStyle = YEL; x.fillRect(-cw / 2, -ch / 2, cw, 50); x.fillStyle = INK; x.fillRect(-cw / 2, -ch / 2 + 49, cw, 5);
    x.font = `800 21px ${SANS}`; x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText('MEME #1', -cw / 2 + 22, -ch / 2 + 26); x.textAlign = 'right'; x.fillText('1/5', cw / 2 - 22, -ch / 2 + 26);
    x.restore();
    x.lineWidth = 6; x.strokeStyle = INK; rr(x, -cw / 2, -ch / 2, cw, ch, 22); x.stroke();
    const cap = (t, y, size) => { x.font = `900 ${size}px ${PUNCH}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = size * 0.24; x.strokeStyle = '#000'; x.strokeText(t, 0, y); x.fillStyle = '#fff'; x.fillText(t, 0, y); };
    cap('POV:', -ch / 2 + 108, 64);
    cap('A MEME DUMP', ch / 2 - 104, 48);
    cap('ABOUT YOU', ch / 2 - 52, 48);
    x.restore();
    x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    text(x, { left: 668, eyebrow: 'Meme Tayo · meme dump', eyeCol: PINK, name: from, nameFont: (sz) => `900 ${sz}px ${PUNCH}`, nameCol: INK,
      line: 'sent a magic ✨', lineSize: 60, lineFont: (sz) => `italic 700 ${sz}px ${SANS}`, lineCol: PINK,
      sub: to ? `5 memes about ${to}. React honestly 😂` : '5 memes. React honestly 😂', subCol: 'rgba(17, 17, 17, .72)', foot: 'rgba(17, 17, 17, .45)' });
  },
  goats(x, { from, to, mine, ctx }) {
    const CREAM = '#fff3dc', GOLD = '#ffd23f', PARTY = ['#ff5d8f', '#4cc9f0', '#ffd23f', '#8ac926'];
    // the barn: planks, a warm glow behind the choir, a beam, string lights on a wire
    x.fillStyle = '#6e4226'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#5f381f'; for (let px = 60; px < W; px += 64) x.fillRect(px, 0, 4, H);
    glow(x, 320, 300, 520, 'rgba(255, 198, 120, .55)');
    const vig = x.createLinearGradient(0, 0, W, 0); vig.addColorStop(0, 'rgba(0, 0, 0, .35)'); vig.addColorStop(0.3, 'rgba(0, 0, 0, 0)'); vig.addColorStop(0.62, 'rgba(0, 0, 0, .05)'); vig.addColorStop(1, 'rgba(0, 0, 0, .5)');
    x.fillStyle = vig; x.fillRect(0, 0, W, H);
    x.fillStyle = '#3a2112'; x.fillRect(0, 0, W, 26);
    x.strokeStyle = '#241409'; x.lineWidth = 2; x.beginPath(); x.moveTo(-10, 30); x.quadraticCurveTo(320, 118, 650, 30); x.stroke();
    for (let k = 0; k < 9; k++) {
      const t = (k + 0.5) / 9, bx = (1 - t) ** 2 * -10 + 2 * (1 - t) * t * 320 + t * t * 650, by = (1 - t) ** 2 * 30 + 2 * (1 - t) * t * 118 + t * t * 30;
      shadow(x, PARTY[k % 4], 24, 0); x.fillStyle = PARTY[k % 4]; x.beginPath(); x.ellipse(bx, by + 11, 8, 11, 0, 0, Math.PI * 2); x.fill();
    }
    x.shadowColor = 'transparent';
    const fl = x.createLinearGradient(0, 486, 0, H); fl.addColorStop(0, '#8e5a37'); fl.addColorStop(1, '#5e361e'); x.fillStyle = fl; x.fillRect(0, 486, W, H - 486);
    // the sender's photo in the gold frame
    x.save(); x.translate(320, 236); x.rotate(-0.03);
    shadow(x, 'rgba(0, 0, 0, .45)', 34, 14); const gf = x.createLinearGradient(-110, -136, 110, 136); gf.addColorStop(0, '#ffe08a'); gf.addColorStop(0.45, '#c98a1b'); gf.addColorStop(0.6, '#ffd46b'); gf.addColorStop(1, '#a8690f');
    x.fillStyle = gf; rr(x, -112, -138, 224, 276, 18); x.fill(); x.shadowColor = 'transparent';
    photo(x, mine, -98, -124, 196, 248, 10, ctx.fromPics[0]);
    x.restore();
    // goats in party hats (the page's own goat, drawn from the same shapes)
    const goat = (X, Y, s, c, mouth) => {
      x.save(); x.translate(X, Y); x.scale(s / 120, s / 120); shadow(x, 'rgba(0, 0, 0, .35)', 16, 6);
      x.fillStyle = c.fur; x.beginPath(); x.ellipse(60, 132, 38, 26, 0, 0, Math.PI * 2); x.fill(); x.shadowColor = 'transparent';
      x.fillStyle = c.horn; x.fill(new Path2D('M45 31C41 15 31 9 24 13c8 2 13 9 15 20z')); x.fill(new Path2D('M75 31c4-16 14-22 21-18-8 2-13 9-15 20z'));
      for (const [ex, r] of [[22, -0.384], [98, 0.384]]) { x.fillStyle = c.fur2; x.beginPath(); x.ellipse(ex, 52, 19, 8.5, r, 0, Math.PI * 2); x.fill(); x.fillStyle = c.ear; x.beginPath(); x.ellipse(ex, 52, 12, 4, r, 0, Math.PI * 2); x.fill(); }
      x.fillStyle = c.fur; x.fill(new Path2D('M60 22c22 0 30 16 28 36-2 22-10 42-28 46-18-4-26-24-28-46-2-20 6-36 28-36z'));
      x.fillStyle = c.fur2; x.fill(new Path2D('M52 24c3-6 13-6 16 0-3 4-13 4-16 0z')); x.fill(new Path2D('M54 101c2 11 5 16 7 16 1-5 3-10 5-15z'));
      for (const ex of [47, 73]) { x.fillStyle = '#fff'; x.beginPath(); x.ellipse(ex, 56, 8.5, 7.5, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = '#1d1a1a'; rr(x, ex - 4.5, 54.3, 9, 3.6, 1.8); x.fill(); }
      x.fillStyle = c.muz; x.beginPath(); x.ellipse(60, 88, 16.5, 13, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#6b3b33'; for (const nx of [54, 66]) { x.beginPath(); x.ellipse(nx, 84, 2.4, 1.6, 0, 0, Math.PI * 2); x.fill(); }
      if (mouth) { x.fillStyle = '#4a1f1a'; x.beginPath(); x.ellipse(60, 98, 7, 5.5, 0, 0, Math.PI * 2); x.fill(); }
      x.save(); x.translate(60, 36); x.rotate(c.tilt); x.beginPath(); x.moveTo(0, -42); x.lineTo(17, 0); x.lineTo(-17, 0); x.closePath(); x.clip();
      x.fillStyle = c.h1; x.fillRect(-20, -45, 40, 48); x.strokeStyle = c.h2; x.lineWidth = 6; for (let k = -60; k < 40; k += 14) { x.beginPath(); x.moveTo(-25, k); x.lineTo(25, k + 30); x.stroke(); }
      x.restore(); x.restore();
    };
    goat(18, 262, 188, { fur: '#8b5a3c', fur2: '#6b4128', muz: '#d7aa8a', horn: '#eadbbd', ear: '#c28479', h1: '#4cc9f0', h2: '#fff', tilt: -0.14 }, true);
    goat(452, 276, 172, { fur: '#f6f1e7', fur2: '#ddd2c0', muz: '#f4c9c2', horn: '#cdb68d', ear: '#f0b3ad', h1: '#ff5d8f', h2: '#ffd23f', tilt: 0.12 }, true);
    goat(258, 362, 124, { fur: '#c3bdb6', fur2: '#a59f98', muz: '#f3d4cc', horn: '#e2d8c6', ear: '#e7b3ab', h1: '#ff8c42', h2: '#4cc9f0', tilt: -0.18 }, false);
    // hay bales in front
    for (const [bx, bw] of [[-10, 230], [218, 194], [420, 230]]) {
      shadow(x, 'rgba(0, 0, 0, .35)', 18, 8); x.fillStyle = '#e2ad40'; rr(x, bx, 478, bw, 112, 16); x.fill(); x.shadowColor = 'transparent';
      x.save(); rr(x, bx, 478, bw, 112, 16); x.clip(); x.strokeStyle = 'rgba(160, 100, 30, .35)'; x.lineWidth = 3; for (let k = bx - 120; k < bx + bw; k += 9) { x.beginPath(); x.moveTo(k, 590); x.lineTo(k + 40, 478); x.stroke(); }
      x.fillStyle = '#8a5a22'; x.fillRect(bx + bw * 0.2, 478, 10, 112); x.fillRect(bx + bw * 0.75, 478, 10, 112); x.restore();
    }
    x.font = `800 46px ${SANS}`; x.fillStyle = GOLD; x.fillText('♪', 150, 258); x.fillStyle = '#ff8fb1'; x.fillText('♫', 560, 262); x.fillStyle = CREAM; x.fillText('♪', 118, 206);
    text(x, { left: 660, eyebrow: 'Mehppy Birthday · goat choir', eyeCol: GOLD, name: from, nameFont: (sz) => `800 ${sz}px ${SANS}`, nameCol: CREAM,
      line: 'sent a magic ✨', lineSize: 60, lineFont: (sz) => `italic 700 ${sz}px ${SANS}`, lineCol: '#ff9ab8',
      sub: to ? `For ${to}. The goats are ready 🐐` : 'The goats are ready to sing 🐐', subCol: 'rgba(255, 243, 220, .82)', foot: 'rgba(255, 243, 220, .5)' });
  },
  arena(x, { from, to, mine, ctx }) {
    const RED = '#ef476f', BLUE = '#2563eb', INK = '#17202f';
    // the studio: white, a red glow at the left and a blue one over the sender, a grid that fades toward the mat
    const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.6, '#f6f7fb'); bg.addColorStop(1, '#e9eef6'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    glow(x, 80, 40, 430, 'rgba(239, 71, 111, .22)'); glow(x, 560, 30, 430, 'rgba(37, 99, 235, .2)');
    x.fillStyle = 'rgba(23, 32, 47, .05)'; for (let gx = 0; gx <= W; gx += 42) x.fillRect(gx, 0, 1, H); for (let gy = 0; gy <= H; gy += 42) x.fillRect(0, gy, W, 1);
    const fade = x.createLinearGradient(0, 160, 0, H); fade.addColorStop(0, 'rgba(246, 247, 251, 0)'); fade.addColorStop(1, 'rgba(238, 242, 248, 1)'); x.fillStyle = fade; x.fillRect(0, 0, W, H);
    // the ropes and the gold posts behind, the mat in front
    for (const ry of [236, 292, 348]) { x.fillStyle = 'rgba(239, 71, 111, .34)'; x.fillRect(44, ry, 270, 6); x.fillStyle = 'rgba(37, 99, 235, .34)'; x.fillRect(314, ry, 270, 6); }
    const post = x.createLinearGradient(0, 220, 0, 450); post.addColorStop(0, '#f8d36d'); post.addColorStop(1, '#d98d06'); x.fillStyle = post; rr(x, 34, 222, 14, 230, 7); x.fill(); rr(x, 580, 222, 14, 230, 7); x.fill();
    shadow(x, 'rgba(23, 32, 47, .14)', 26, 8); const mat = x.createLinearGradient(0, 430, 0, 610); mat.addColorStop(0, '#fbfcfe'); mat.addColorStop(1, '#e2e8f1'); x.fillStyle = mat; rr(x, 24, 436, 580, 168, 20); x.fill(); x.shadowColor = 'transparent';
    const tint = x.createLinearGradient(24, 0, 604, 0); tint.addColorStop(0, 'rgba(239, 71, 111, .2)'); tint.addColorStop(0.34, 'rgba(239, 71, 111, 0)'); tint.addColorStop(0.66, 'rgba(37, 99, 235, 0)'); tint.addColorStop(1, 'rgba(37, 99, 235, .2)');
    x.fillStyle = tint; rr(x, 24, 436, 580, 168, 20); x.fill();
    // the score strip of the page, both meters full before the first bell
    shadow(x, 'rgba(23, 32, 47, .1)', 22, 6); x.fillStyle = 'rgba(255, 255, 255, .92)'; rr(x, 44, 52, 540, 82, 20); x.fill(); x.shadowColor = 'transparent';
    x.strokeStyle = '#dfe4ec'; x.lineWidth = 1.5; rr(x, 44, 52, 540, 82, 20); x.stroke();
    x.font = `800 19px ${SANS}`; x.fillStyle = INK; x.fillText('100 HP', 66, 82); x.textAlign = 'right'; x.fillText('100 HP', 562, 82); x.textAlign = 'left';
    const bar = (X, w, a, b) => { x.fillStyle = '#edf1f6'; rr(x, X, 94, w, 18, 9); x.fill(); const g = x.createLinearGradient(X, 0, X + w, 0); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; rr(x, X, 94, w, 18, 9); x.fill(); };
    bar(66, 196, '#ff7a9a', RED); bar(366, 196, BLUE, '#60a5fa');
    x.fillStyle = '#fff'; rr(x, 280, 62, 68, 62, 14); x.fill(); x.strokeStyle = '#dfe4ec'; rr(x, 280, 62, 68, 62, 14); x.stroke();
    x.textAlign = 'center'; x.fillStyle = '#697386'; x.font = `800 12px ${SANS}`; spaced(x, 'ROUND', 314, 86, 1.6, 'center'); x.fillStyle = INK; x.font = `800 25px ${SANS}`; x.fillText('1/3', 314, 114); x.textAlign = 'left';
    // the corners: the red card is whoever opens the link (a question mark), the blue one is the sender
    const card = (X, Y, w, hh, rot, fill) => { x.save(); x.translate(X + w / 2, Y + hh / 2); x.rotate(rot); shadow(x, 'rgba(23, 32, 47, .26)', 34, 14); x.fillStyle = '#fff'; rr(x, -w / 2 - 12, -hh / 2 - 12, w + 24, hh + 24, 22); x.fill(); x.shadowColor = 'transparent'; fill(-w / 2, -hh / 2, w, hh); x.restore(); };
    card(66, 168, 196, 240, -0.07, (X, Y, w, hh) => {
      const g = x.createLinearGradient(X, Y, X + w, Y + hh); g.addColorStop(0, '#ff9ab3'); g.addColorStop(1, RED); x.fillStyle = g; rr(x, X, Y, w, hh, 14); x.fill();
      x.fillStyle = 'rgba(255, 255, 255, .95)'; x.font = `800 150px ${SANS}`; x.textAlign = 'center'; x.fillText('?', X + w / 2, Y + hh / 2 + 52); x.textAlign = 'left';
    });
    card(366, 168, 196, 240, 0.07, (X, Y, w, hh) => photo(x, mine, X, Y, w, hh, 14, ctx.fromPics[0]));
    // gloves up, the same mitt as the page
    const gl = (gx, gy, s, col, dark, flip) => {
      x.save(); x.translate(gx, gy); if (flip) { x.translate(s, 0); x.scale(-1, 1); } x.scale(s / 100, s / 100); shadow(x, 'rgba(23, 32, 47, .3)', 14, 6);
      x.fillStyle = col; x.fill(new Path2D('M20 60C11 40 19 16 43 10c21-5 43 4 46 27 2 15-3 27-13 35l-4 4H29z')); x.shadowColor = 'transparent';
      x.fillStyle = 'rgba(0, 0, 0, .17)'; x.fill(new Path2D('M21 61c9 9 32 13 55 11l-4 4H29z'));
      x.fillStyle = col; x.fill(new Path2D('M31 64c-12 2-21-6-19-16 1-8 9-12 15-7 7 6 9 17 4 23z'));
      x.fillStyle = dark; x.fill(new Path2D('M28 74h45l-3 21H31z')); x.fillStyle = '#fff'; x.fill(new Path2D('M28.6 79h43.8l-.7 5H29.3z'));
      x.strokeStyle = 'rgba(255, 255, 255, .62)'; x.lineWidth = 5; x.lineCap = 'round'; x.stroke(new Path2D('M42 19c11-4 25-1 31 9')); x.restore();
    };
    gl(206, 318, 96, RED, '#c9244c', false); gl(326, 318, 96, BLUE, '#1a46b8', true);
    // the VS medal
    shadow(x, 'rgba(17, 24, 39, .3)', 26, 10); x.fillStyle = '#fff'; x.beginPath(); x.arc(314, 250, 58, 0, Math.PI * 2); x.fill(); x.shadowColor = 'transparent';
    x.fillStyle = '#111827'; x.beginPath(); x.arc(314, 250, 48, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#fff'; x.font = `italic 800 42px ${SANS}`; x.textAlign = 'center'; x.fillText('VS', 312, 265); x.textAlign = 'left';
    text(x, { left: 650, eyebrow: 'Asaran Arena · punch battle', eyeCol: RED, name: from, nameFont: (sz) => `800 ${sz}px ${SANS}`, nameCol: INK,
      line: 'sent a magic ✨', lineSize: 60, lineFont: (sz) => `italic 700 ${sz}px ${SANS}`, lineCol: BLUE,
      sub: to ? `For ${to}. Step into the ring 🥊` : 'Step into the ring 🥊', subCol: 'rgba(23, 32, 47, .72)', foot: 'rgba(23, 32, 47, .42)' });
  },
  quiz(x, { from, to, mine, ctx }) {
    const ROUND = '"Lorcove Round", "Google Sans Flex", sans-serif', SCRIPT = '"Great Vibes", "Instrument Serif", cursive', TAU = Math.PI * 2;
    const bg = x.createRadialGradient(285, 300, 30, 420, 315, 900); bg.addColorStop(0, '#6a2259'); bg.addColorStop(0.42, '#2a0f33'); bg.addColorStop(1, '#12061a'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    // the sunburst behind the set, fading out toward the edges
    x.save(); x.translate(285, 300); x.fillStyle = 'rgba(255, 122, 47, .13)'; for (let i = 0; i < 24; i++) { x.rotate(TAU / 24); x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 980, 0, TAU / 48); x.closePath(); x.fill(); } x.restore();
    const fade = x.createRadialGradient(285, 300, 80, 285, 300, 700); fade.addColorStop(0, 'rgba(18, 6, 26, 0)'); fade.addColorStop(1, 'rgba(18, 6, 26, .96)'); x.fillStyle = fade; x.fillRect(0, 0, W, H);
    glow(x, 285, 660, 420, 'rgba(255, 61, 139, .3)'); glow(x, 1120, 30, 460, 'rgba(255, 122, 47, .15)'); grain(x, 0.05);
    // the arch of bulbs and its legs
    const bulb = (bx, by, on) => { shadow(x, 'rgba(255, 207, 74, .95)', on ? 18 : 6, 0); x.fillStyle = on ? '#fff1c6' : 'rgba(255, 211, 107, .55)'; x.beginPath(); x.arc(bx, by, 7, 0, TAU); x.fill(); };
    for (let i = 0; i <= 20; i++) { const a = Math.PI + (i / 20) * Math.PI; bulb(285 + Math.cos(a) * 248, 330 + Math.sin(a) * 268, i % 3 !== 1); }
    for (let k = 1; k <= 8; k++) { bulb(37, 330 + k * 34, k % 3 !== 1); bulb(533, 330 + k * 34, k % 3 !== 2); }
    x.shadowColor = 'transparent';
    // the old orange TV, rabbit ears and all, the host on screen
    x.save(); x.translate(285, 318); x.rotate(-0.035);
    x.lineCap = 'round'; x.strokeStyle = '#3a2430'; x.lineWidth = 5; x.beginPath(); x.moveTo(-14, -172); x.lineTo(-84, -246); x.moveTo(14, -172); x.lineTo(72, -240); x.stroke();
    x.fillStyle = '#ffcf4a'; for (const [ax, ay] of [[-84, -246], [72, -240]]) { x.beginPath(); x.arc(ax, ay, 7, 0, TAU); x.fill(); }
    shadow(x, 'rgba(0, 0, 0, .55)', 50, 24);
    const tv = x.createLinearGradient(0, -176, 0, 176); tv.addColorStop(0, '#ffa260'); tv.addColorStop(0.5, '#f26a26'); tv.addColorStop(1, '#c94a14'); x.fillStyle = tv; rr(x, -192, -176, 384, 352, 48); x.fill(); x.shadowColor = 'transparent';
    x.strokeStyle = 'rgba(255, 255, 255, .34)'; x.lineWidth = 3; rr(x, -186, -170, 372, 340, 43); x.stroke();
    x.fillStyle = '#3a1a14'; rr(x, -168, -154, 336, 252, 36); x.fill();
    photo(x, mine, -158, -144, 316, 232, 30, ctx.fromPics[0]);
    x.save(); rr(x, -158, -144, 316, 232, 30); x.clip();
    x.fillStyle = 'rgba(0, 0, 0, .08)'; for (let yy = -144; yy < 88; yy += 6) x.fillRect(-158, yy, 316, 2.4);
    const vg = x.createRadialGradient(0, -28, 90, 0, -28, 240); vg.addColorStop(0, 'rgba(0, 0, 0, 0)'); vg.addColorStop(1, 'rgba(0, 0, 0, .42)'); x.fillStyle = vg; x.fillRect(-158, -144, 316, 232);
    const gl = x.createLinearGradient(-158, -144, 40, 88); gl.addColorStop(0, 'rgba(255, 255, 255, .3)'); gl.addColorStop(0.42, 'rgba(255, 255, 255, 0)'); x.fillStyle = gl; x.fillRect(-158, -144, 316, 232);
    x.restore();
    for (const kx of [-142, -102]) { const kg = x.createRadialGradient(kx - 4, 129, 2, kx, 134, 16); kg.addColorStop(0, '#fff3dc'); kg.addColorStop(1, '#b98d5d'); x.fillStyle = kg; x.beginPath(); x.arc(kx, 134, 13, 0, TAU); x.fill(); }
    shadow(x, '#ff3b4f', 14, 0); x.fillStyle = '#ff3b4f'; x.beginPath(); x.arc(78, 134, 7, 0, TAU); x.fill(); x.shadowColor = 'transparent';
    x.fillStyle = '#fff3dc'; x.font = `800 22px ${ROUND}`; x.textBaseline = 'middle'; spaced(x, 'LIVE', 96, 135, 3); x.textBaseline = 'alphabetic';
    x.restore();
    // the lower third: tonight's contestant
    x.save(); shadow(x, 'rgba(0, 0, 0, .4)', 20, 8);
    const lt = x.createLinearGradient(0, 0, 500, 0); lt.addColorStop(0, '#ff3d8b'); lt.addColorStop(1, '#ff7a2f'); x.fillStyle = lt;
    x.beginPath(); x.moveTo(0, 520); x.lineTo(500, 520); x.lineTo(476, 604); x.lineTo(0, 604); x.closePath(); x.fill(); x.shadowColor = 'transparent';
    x.fillStyle = 'rgba(255, 255, 255, .88)'; x.font = `800 17px ${ROUND}`; spaced(x, 'TONIGHT’S CONTESTANT', 40, 548, 3.4);
    x.fillStyle = '#ffffff'; x.font = `italic 400 44px ${SERIF}`; x.fillText(clip(x, to || 'You', 420), 40, 591); x.restore();
    // the show's logo, top right
    x.save(); x.translate(600, 0); x.textAlign = 'left';
    x.save(); x.translate(4, 72); x.rotate(-0.12); x.font = `400 46px ${SCRIPT}`; x.fillStyle = '#fff6e6'; shadow(x, 'rgba(255, 122, 47, .7)', 14, 0); x.fillText('The', 0, 0); x.restore(); x.shadowColor = 'transparent';
    x.font = `900 64px ${PUNCH}`; const kn = 'KNOW-ME', kw = x.measureText(kn).width;
    [['#8f2a0a', 10], ['#c2410c', 7], ['#f0601a', 4], ['#ff9a4d', 2]].forEach(([c, d]) => { x.fillStyle = c; x.fillText(kn, 58, 124 + d); });
    shadow(x, 'rgba(0, 0, 0, .4)', 16, 8); x.fillStyle = '#fff6e6'; x.fillText(kn, 58, 124); x.shadowColor = 'transparent';
    const sx = 58 + kw + 16; x.fillStyle = '#e01f72'; rr(x, sx, 80, 118, 46, 8); x.fill(); x.fillStyle = '#ff5fa2'; rr(x, sx, 80, 118, 20, 8); x.fill(); x.fillStyle = '#e01f72'; x.fillRect(sx, 92, 118, 14);
    x.fillStyle = '#ffffff'; x.font = `800 26px ${ROUND}`; x.textBaseline = 'middle'; spaced(x, 'SHOW', sx + 59, 104, 5, 'center'); x.textBaseline = 'alphabetic';
    x.restore();
    text(x, { left: 600, eyebrow: 'Live tonight · five questions', eyeCol: '#ffcf4a', name: from, nameFont: (s) => `900 ${s}px ${PUNCH}`, nameCol: '#fff6e6', nameGlow: 'rgba(255, 122, 47, .85)',
      line: 'sent a magic ✨', lineFont: (s) => `800 ${s}px ${ROUND}`, lineCol: '#ffcf4a', lineGlow: 'rgba(255, 122, 47, .6)', lineSize: 60,
      sub: to ? `Think you know me, ${to}? 📺` : 'Think you know me? Tap to play 📺', subCol: 'rgba(255, 246, 230, .8)', foot: 'rgba(255, 246, 230, .45)' });
  },
  knockout(x, { from, to, pics, ctx }) {
    x.fillStyle = '#07070b'; x.fillRect(0, 0, W, H);
    glow(x, 40, 0, 560, 'rgba(255, 61, 110, .42)'); glow(x, 600, 0, 560, 'rgba(47, 123, 255, .38)'); glow(x, 300, 640, 400, 'rgba(255, 209, 102, .12)');
    grain(x, 0.06);
    const card = (img, cx, cy, rot, col, glowCol, p) => {
      x.save(); x.translate(cx, cy); x.rotate(rot);
      shadow(x, glowCol, 60, 0); x.fillStyle = col; rr(x, -128, -160, 256, 320, 22); x.fill(); x.shadowColor = 'transparent';
      photo(x, img, -118, -150, 236, 300, 16, p); x.restore();
    };
    card(pics.you, 180, 292, -0.08, '#ff3d6e', 'rgba(255, 61, 110, .7)', ctx.pics.you[0]);
    card(pics.me, 410, 352, 0.08, '#2f7bff', 'rgba(47, 123, 255, .7)', ctx.pics.me[0]);
    x.save(); x.translate(300, 318); x.rotate(-0.1); x.font = `italic 900 120px ${PUNCH}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = 'rgba(0, 0, 0, .5)'; x.fillText('VS', 0, 8); shadow(x, 'rgba(255, 209, 102, .75)', 40, 0); x.fillStyle = '#ffd166'; x.fillText('VS', 0, 0); x.restore(); x.shadowColor = 'transparent';
    text(x, { left: 590, eyebrow: 'Tonight’s main event', eyeCol: '#ffd166', name: from.toUpperCase(), nameFont: (s) => `900 ${s}px ${PUNCH}`, nameCol: '#ffffff', line: 'SENT A MAGIC ✨', lineFont: (s) => `900 ${s}px ${PUNCH}`, lineCol: '#ff3d6e', lineSize: 78,
      sub: to ? `${to}, step into the ring 🥊` : 'Step into the ring 🥊', subCol: 'rgba(255, 255, 255, .74)', foot: 'rgba(255, 255, 255, .45)' });
  },
};

/** The words on the right: eyebrow, the name, "sent a magic ✨", a line for the person it is for, the maker's mark. */
function text(x, o) {
  const L = o.left || 560, R = W - 64, max = R - L;
  x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  const eye = o.eyebrow.toUpperCase(), eyeW = () => [...eye].reduce((n, ch) => n + x.measureText(ch).width + 4.2, -4.2);
  let es = 23; x.font = `700 ${es}px ${SANS}`; while (eyeW() > max && es > 14) x.font = `700 ${--es}px ${SANS}`; // a long line shrinks rather than runs off the edge
  x.fillStyle = o.eyeCol; spaced(x, eye, L, 188, 4.2);
  let s = 132; x.font = o.nameFont(s); while (x.measureText(o.name).width > max && s > 58) { s -= 4; x.font = o.nameFont(s); }
  x.fillStyle = o.nameCol; if (o.nameGlow) shadow(x, o.nameGlow, 34, 0); x.fillText(clip(x, o.name, max), L - s * 0.03, 188 + 18 + s * 0.86); x.shadowColor = 'transparent';
  const ls = o.lineSize || Math.min(96, Math.max(70, s * 0.78)); x.font = o.lineFont(ls); x.fillStyle = o.lineCol; if (o.lineGlow) shadow(x, o.lineGlow, 26, 0); x.fillText(o.line, L, 188 + 18 + s * 0.86 + ls * 1.02); x.shadowColor = 'transparent';
  x.font = `500 29px ${SANS}`; x.fillStyle = o.subCol; x.fillText(clip(x, o.sub, max), L, 188 + 18 + s * 0.86 + ls * 1.02 + 62);
  x.font = `700 21px ${SANS}`; x.fillStyle = o.foot; spaced(x, 'MADE WITH LORCOVE', L, H - 52, 3.2);
}

function photo(x, img, X, Y, w, hh, r, p) {
  x.save(); rr(x, X, Y, w, hh, r); x.clip();
  if (img) {
    const f = (p && p.focal) || [0.5, 0.5], iw = img.naturalWidth, ih = img.naturalHeight, k = Math.max(w / iw, hh / ih), sw = w / k, sh = hh / k;
    const sx = Math.min(iw - sw, Math.max(0, f[0] * iw - sw / 2)), sy = Math.min(ih - sh, Math.max(0, f[1] * ih - sh / 2));
    x.drawImage(img, sx, sy, sw, sh, X, Y, w, hh);
  } else {
    const g = x.createLinearGradient(X, Y, X + w, Y + hh); g.addColorStop(0, '#d9c8d6'); g.addColorStop(1, '#8f7f9a'); x.fillStyle = g; x.fillRect(X, Y, w, hh);
    x.fillStyle = 'rgba(255, 255, 255, .55)'; x.beginPath(); x.arc(X + w / 2, Y + hh * 0.4, w * 0.16, 0, Math.PI * 2); x.fill(); x.beginPath(); x.ellipse(X + w / 2, Y + hh * 0.86, w * 0.34, hh * 0.24, 0, 0, Math.PI * 2); x.fill();
  }
  x.restore();
}

const load = (p) => new Promise((res) => { if (!p || !p.src) return res(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.decoding = 'async'; i.onload = () => res(i); i.onerror = () => res(null); i.src = p.src; });
function rr(x, X, Y, w, hh, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + hh, r); x.arcTo(X + w, Y + hh, X, Y + hh, r); x.arcTo(X, Y + hh, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
function glow(x, cx, cy, r, col) { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.fillRect(0, 0, W, H); }
function shadow(x, col, blur, dy) { x.shadowColor = col; x.shadowBlur = blur; x.shadowOffsetX = 0; x.shadowOffsetY = dy; }
function grain(x, a) { let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647); x.fillStyle = `rgba(255, 255, 255, ${a})`; for (let i = 0; i < 2600; i++) x.fillRect(rnd() * W, rnd() * H, 1.4, 1.4); x.fillStyle = `rgba(0, 0, 0, ${a})`; for (let i = 0; i < 2600; i++) x.fillRect(rnd() * W, rnd() * H, 1.4, 1.4); }
function petal(x, cx, cy, r, a, col) { x.save(); x.translate(cx, cy); x.rotate(a); x.globalAlpha = 0.75; x.fillStyle = col; x.beginPath(); x.moveTo(0, -r); x.bezierCurveTo(r * 0.9, -r * 0.6, r * 0.7, r * 0.7, 0, r); x.bezierCurveTo(-r * 0.7, r * 0.7, -r * 0.9, -r * 0.6, 0, -r); x.fill(); x.restore(); }
function bulbs(x, X, Y, w, hh, gap) {
  const dots = []; for (let t = gap / 2; t < w; t += gap) dots.push([X + t, Y + 2], [X + t, Y + hh - 2]); for (let t = gap * 1.5; t < hh - gap; t += gap) dots.push([X + 2, Y + t], [X + w - 2, Y + t]);
  for (const [bx, by] of dots) { shadow(x, 'rgba(255, 210, 120, .9)', 14, 0); x.fillStyle = '#ffe7a8'; x.beginPath(); x.arc(bx, by, 5.5, 0, Math.PI * 2); x.fill(); }
  x.shadowColor = 'transparent';
}
/** Letter-spaced words (canvas letterSpacing is not everywhere yet). */
function spaced(x, t, X, Y, gap, align = 'left') {
  const chars = [...t], width = chars.reduce((n, ch) => n + x.measureText(ch).width + gap, -gap), keep = x.textAlign; x.textAlign = 'left';
  let at = align === 'center' ? X - width / 2 : X; for (const ch of chars) { x.fillText(ch, at, Y); at += x.measureText(ch).width + gap; }
  x.textAlign = keep;
}
/** Fonts a design's picture needs besides the shared ones (loaded before drawing). */
const FONTS = { claw: ['400 100px "Great Vibes"', '800 100px "Lorcove Round"'], quiz: ['400 100px "Great Vibes"', '800 100px "Lorcove Round"'], sorry: ['800 100px "Lorcove Round"'], scanner: ['300 100px "Lorcove Wide"'], flight: ['800 100px "Lorcove Round"'] };
function clip(x, t, max) { if (x.measureText(t).width <= max) return t; let s = t; while (s.length > 1 && x.measureText(s + '…').width > max) s = s.slice(0, -1); return s.trimEnd() + '…'; }
