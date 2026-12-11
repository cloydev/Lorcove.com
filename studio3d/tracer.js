// Lorcove 3D films: a path tracer (WebGL2, runs on the graphics card inside Chrome) and the darkroom that develops its pictures.
// Every picture is the sum of many passes; each pass follows one ray of light per pixel, at its own moment inside the
// shutter time and from its own point on the lens, so soft focus and motion blur are real, not filters.
const MAT = { BRASS: 0, WIRE: 1, CORD: 2, PANE: 3, SHELL: 4, SATIN: 5, PAPER: 6, FOIL: 7, BULB: 8, WOOD: 9, LEAF: 10, LINEN: 11, PETAL: 12, STEM: 13, GLOSS: 14, EMIT: 15, WASHI: 16, WATER: 17, GLASS: 18, PEARL: 19, SILK: 20, CLOUD: 21, CLOTH: 22, FEATHER: 23, VELVET: 24, STEEL: 25, MATTE: 26 };
const MAXOBJ = 16, MAXSPH = 6, MAXQUAD = 12, MAXBULB = 40, MAXFAR = 32;

const QUAD_VS = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

const TRACE_FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
layout(location = 0) out vec4 oCol; layout(location = 1) out vec4 oAlb; layout(location = 2) out vec4 oNor;
#define PI 3.14159265359
uniform sampler2D uNodes, uTris, uAttr, uCapiz, uPaper, uWood, uLinen;
uniform vec2 uRes; uniform int uPass, uFrame, uBounces; uniform float uAlpha[9];
uniform vec3 uCamP, uCamR, uCamU, uCamF; uniform float uTan, uFocus, uLens;
uniform int uObjN, uRoot[${MAXOBJ}]; uniform vec4 uInv[${MAXOBJ * 3}];
uniform vec4 uSph[${MAXSPH}]; uniform vec3 uSphI[${MAXSPH}]; uniform int uSphN;
uniform vec3 uQc[${MAXQUAD}], uQu[${MAXQUAD}], uQv[${MAXQUAD}], uQn[${MAXQUAD}], uQl[${MAXQUAD}]; uniform float uQs[${MAXQUAD}], uQk[${MAXQUAD}]; uniform int uQuadN;
uniform vec4 uBulb[${MAXBULB}]; uniform int uBulbN; uniform vec3 uBulbI, uBulbL;
uniform vec4 uFar[${MAXFAR}]; uniform vec3 uFarI[${MAXFAR}]; uniform int uFarN; // distant lights, for their long reflections on water
uniform sampler2D uPlate; uniform vec4 uPlateAt; uniform float uPlateGain, uTime, uClear; uniform vec3 uPlateTint; uniform vec4 uInk[16]; uniform vec3 uPane[7], uRibbon, uZenith, uHorizon, uGround; uniform float uFilm;

/* ── numbers ── */
uint gS;
uint pcg() { uint s = gS; gS = s * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float rnd() { return float(pcg() >> 8) / 16777216.; }
uint mixh(uint a) { a ^= a >> 16; a *= 0x7feb352du; a ^= a >> 15; a *= 0x846ca68bu; a ^= a >> 16; return a; }
float even(int d) { uint h = mixh(uint(gl_FragCoord.x) + uint(gl_FragCoord.y) * 7919u + uint(d) * 1299709u + uint(uFrame) * 15485863u); return fract(float(h >> 8) / 16777216. + float(uPass) * uAlpha[d]); }
float h1(float n) { return fract(sin(n * 127.1 + 11.7) * 43758.5453); }
float h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1)), f.x), f.y), f.z); }
float lum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
vec2 disc(float a, float b) { a = 2. * a - 1.; b = 2. * b - 1.; if (a == 0. && b == 0.) return vec2(0); float r, t; if (abs(a) > abs(b)) { r = a; t = PI / 4. * (b / a); } else { r = b; t = PI / 2. - PI / 4. * (a / b); } return r * vec2(cos(t), sin(t)); }
void basis(vec3 n, out vec3 t, out vec3 b) { float s = n.z >= 0. ? 1. : -1., a = -1. / (s + n.z), c = n.x * n.y * a; t = vec3(1. + s * n.x * n.x * a, s * c, -s * n.x); b = vec3(c, s + n.y * n.y * a, -n.y); }
vec3 clampTo(vec3 c, float m) { float l = max(c.r, max(c.g, c.b)); return l > m ? c * (m / l) : c; }

/* ── finding what a ray meets ── */
vec4 tx(sampler2D s, int i) { return texelFetch(s, ivec2(i & 2047, i >> 11), 0); }
vec3 toObj(int o, vec3 p, float w) { vec4 q = vec4(p, w); return vec3(dot(uInv[o * 3], q), dot(uInv[o * 3 + 1], q), dot(uInv[o * 3 + 2], q)); }
vec3 toWorld(int o, vec3 n) { return uInv[o * 3].xyz * n.x + uInv[o * 3 + 1].xyz * n.y + uInv[o * 3 + 2].xyz * n.z; }
bool box(vec3 mn, vec3 mx, vec3 o, vec3 inv, float T, out float tn) { vec3 a = (mn - o) * inv, b = (mx - o) * inv, lo = min(a, b), hi = max(a, b); tn = max(max(lo.x, lo.y), max(lo.z, 0.)); return tn <= min(min(hi.x, hi.y), min(hi.z, T)); }
int gStack[32];
void trace(vec3 ro, vec3 rd, bool quick, inout float T, out int tri, out int obj, out vec2 bc) {
  tri = -1; obj = -1; bc = vec2(0);
  for (int o = 0; o < uObjN; o++) {
    int node = uRoot[o]; if (node < -900000) continue;
    vec3 O = toObj(o, ro, 1.), D = toObj(o, rd, 0.), S = mix(D, vec3(1e-9), vec3(lessThan(abs(D), vec3(1e-9)))), inv = 1. / S; int sp = 0;
    for (int it = 0; it < 3000; it++) {
      if (node >= 0) {
        int k = node * 4; vec4 a = tx(uNodes, k), b = tx(uNodes, k + 1), c = tx(uNodes, k + 2), d = tx(uNodes, k + 3);
        float t0, t1; bool h0 = box(a.xyz, b.xyz, O, inv, T, t0), h1 = box(c.xyz, d.xyz, O, inv, T, t1); int r0 = int(a.w), r1 = int(c.w);
        if (h0 && h1) { if (t1 < t0) { int s = r0; r0 = r1; r1 = s; } gStack[sp++] = r1; node = r0; continue; }
        if (h0) { node = r0; continue; } if (h1) { node = r1; continue; }
      } else {
        int code = -node - 1, first = code >> 3, n = code & 7;
        for (int q = 0; q < n; q++) {
          int i = (first + q) * 3; vec3 v0 = tx(uTris, i).xyz, e1 = tx(uTris, i + 1).xyz, e2 = tx(uTris, i + 2).xyz, pv = cross(D, e2); float det = dot(e1, pv);
          if (abs(det) < 1e-14) continue; float id = 1. / det; vec3 tv = O - v0; float u = dot(tv, pv) * id; if (u < 0. || u > 1.) continue;
          vec3 qv = cross(tv, e1); float v = dot(D, qv) * id; if (v < 0. || u + v > 1.) continue;
          float t = dot(e2, qv) * id; if (t > 1e-5 && t < T) { T = t; tri = first + q; obj = o; bc = vec2(u, v); if (quick) return; }
        }
      }
      if (sp == 0) break; node = gStack[--sp];
    }
  }
}
/** How much light gets from p along d to a lamp at this distance: nothing through solid things, tinted light through glass. */
vec3 reach(vec3 p, vec3 d, float dist) {
  vec3 k = vec3(1); int a, b; vec2 c; if (uClear <= 0.) { float T = dist; trace(p, d, true, T, a, b, c); return a >= 0 ? vec3(0) : k; }
  for (int i = 0; i < 7; i++) { float T = dist; trace(p, d, false, T, a, b, c); if (a < 0) return k; vec4 E = tx(uAttr, a * 4 + 3); if (int(E.x) != ${MAT.GLASS}) return vec3(0); k *= mix(vec3(1), sqrt(uInk[int(E.y)].rgb), uClear); p += d * (T + 4e-4); dist -= T + 4e-4; if (dist <= 0.) return k; }
  return vec3(0);
}

/* ── what things are made of ── */
struct Mat { vec3 kd, kt, kf, ks, emi, n, t; float ax, ay, fexp; bool nee, wet; };
/** Slope of the water: long swells, crossing wavelets and fine ripple, all moving. Far away the fine part becomes plain roughness. */
vec2 swell(vec2 p, float t, float d) {
  vec2 s = vec2(0); float fine = smoothstep(26., 5., d);
  for (int i = 0; i < 9; i++) { float f = float(i), a = -1.45 + sin(f * 2.4 + 1.) * .95, k = 1.3 * pow(1.52, f), amp = (i < 3 ? .020 : .026 * fine) * (1. - .05 * f); vec2 w = vec2(cos(a), sin(a)); float ph = dot(w, p) * k + t * sqrt(k) * 1.55 + f * 1.7 + .7 * sin(dot(vec2(-w.y, w.x), p) * k * .37 + f); s += w * amp * cos(ph); }
  vec3 q = vec3(p * 7., t * .9); s += fine * .050 * vec2(vnoise(q) - .5, vnoise(q + 17.) - .5); return s;
}
vec3 film(float c, float nm) { float o = 2. * 1.52 * nm * sqrt(1. - (1. - c * c) / 2.31); vec3 f = .5 - .5 * cos(2. * PI * o / vec3(640., 540., 455.)); return mix(vec3(lum(f)), f, .38); } // colours of mother-of-pearl
vec3 shell(vec2 uv, float lod) { return textureLod(uCapiz, uv, lod).rgb; }
void describe(int id, float tag, vec3 p, vec3 n, vec3 tg, vec2 uv, vec3 wo, float lodU, out Mat m) {
  m.kd = m.kt = m.kf = m.ks = m.emi = vec3(0); m.n = n; m.t = tg; m.ax = m.ay = .3; m.fexp = 7.; m.nee = m.wet = false;
  if (id == ${MAT.PANE} || id == ${MAT.SHELL}) {
    float a = h1(tag) * 6.283, s = sin(a), c = cos(a), k = id == ${MAT.PANE} ? 1.30 : 2.1; mat2 R = mat2(c, s, -s, c); vec2 q = (id == ${MAT.PANE} ? p.xz : uv) * k;
    vec2 w = R * q + vec2(h1(tag + 7.), h1(tag + 3.)) * 4.; float lod = lodU + log2(k), e = 1.5 / 1024. * exp2(max(lod, 0.));
    vec3 t = shell(w, lod); float l0 = lum(t), gx = lum(shell(w + vec2(e, 0), lod)) - l0, gy = lum(shell(w + vec2(0, e), lod)) - l0; vec2 g = (vec2(gx, gy) * R) / e * k; // slope of the shell's surface
    vec3 X = normalize(vec3(1, 0, 0) - n * n.x), Z = normalize(vec3(0, 0, 1) - n * n.z); if (id == ${MAT.SHELL}) { X = tg; Z = cross(n, tg); }
    m.n = normalize(n - .020 * (g.x * X + g.y * Z)); if (dot(m.n, wo) < .03) m.n = n;
    float nv = max(dot(m.n, wo), .02), own = .80 + .34 * h1(tag + 21.);
    vec3 tint = id == ${MAT.PANE} ? uPane[int(tag) & 7] : vec3(1., .93, .82);
    vec3 pass = pow(t, vec3(3.1)) * 1.35 * tint * own; // cloudy layers let less light through
    m.kt = pass * (id == ${MAT.PANE} ? .34 : .42); m.kf = pass * (id == ${MAT.PANE} ? .34 : .10); m.fexp = 9.;
    m.kd = t * mix(vec3(.42), vec3(1), tint) * (id == ${MAT.PANE} ? .26 : .40);
    vec3 f0 = vec3(.035) + uFilm * (id == ${MAT.PANE} ? .10 : .05) * film(nv, 330. + 260. * l0 + 90. * h1(tag + 5.)); m.ks = f0 + (1. - f0) * pow(1. - nv, 5.) * .8; m.ax = m.ay = .035;
    m.kd *= 1. - lum(m.ks);
  } else if (id == ${MAT.BRASS} || id == ${MAT.WIRE} || id == ${MAT.FOIL}) {
    float z = vnoise(p * 34.), y = vnoise(p * 9. + 4.), r = id == ${MAT.BRASS} ? .25 : id == ${MAT.WIRE} ? .33 : .30; r *= .72 + .7 * z;
    m.ks = id == ${MAT.BRASS} ? vec3(.91, .64, .31) : id == ${MAT.WIRE} ? vec3(.80, .54, .26) : vec3(.96, .70, .36); if (id != ${MAT.FOIL}) m.ks *= mix(.62, 1., smoothstep(.2, .62, y)); // a little age in the metal
    m.ax = m.ay = r * r; vec3 j = vec3(vnoise(p * 61.), vnoise(p * 61. + 9.), vnoise(p * 61. + 17.)) - .5; m.n = normalize(n + j * (id == ${MAT.FOIL} ? .07 : .05)); if (dot(m.n, wo) < .03) m.n = n;
    m.ks += (1. - m.ks) * pow(1. - max(dot(m.n, wo), 0.), 5.); m.nee = r > .36;
  } else if (id == ${MAT.PAPER}) {
    vec2 w = p.xz * .92 + .37; float lod = lodU, e = 1.2 / 1024. * exp2(max(lod, 0.)); vec3 t = textureLod(uPaper, w, lod).rgb; float l0 = lum(t), gx = lum(textureLod(uPaper, w + vec2(e, 0), lod).rgb) - l0, gy = lum(textureLod(uPaper, w + vec2(0, e), lod).rgb) - l0;
    float f = vnoise(p * vec3(70., 70., 160.)), fx = vnoise((p + vec3(.004, 0, 0)) * vec3(70., 70., 160.)) - f, fz = vnoise((p + vec3(0, 0, .004)) * vec3(70., 70., 160.)) - f;
    m.n = normalize(n - vec3(gx / e * .013 + fx * .07, 0, gy / e * .013 + fz * .07)); if (dot(m.n, wo) < .03) m.n = n;
    vec4 ink = uInk[int(tag)];
    if (ink.w > 3.5) { // a polished studio floor: soft, blurred reflections
      float nv = max(dot(n, wo), .02); m.kd = ink.rgb * .92; m.ks = vec3(.035 + .42 * pow(1. - nv, 4.)); m.ax = m.ay = .085; m.kd *= 1. - m.ks.r; return;
    }
    if (ink.w > 2.5) { // pearl board: a fine pressed grain with a soft metallic bloom
      float a = vnoise(p * 104.), b = vnoise(p * 104. + 13.), c = vnoise(p * 38.); m.n = normalize(n + (a - .5) * .36 * tg + (b - .5) * .36 * cross(n, tg) + (c - .5) * .12 * tg); if (dot(m.n, wo) < .03) m.n = n; float nv = max(dot(m.n, wo), .02);
      m.kd = ink.rgb * (.80 + .12 * a); m.ks = mix(vec3(.10), ink.rgb, .55) * .34 + .55 * pow(1. - nv, 5.); m.ax = m.ay = .20; m.nee = true; return;
    }
    if (ink.w > 1.5) t = vec3(clamp(l0 / .80, .86, 1.12)); // plain coloured card
    else if (ink.w > .5) { // coloured handmade paper: cloudy pulp and a few silk fibres; w = 0 is the photographed cream cotton sheet
      float g = clamp(l0 / .80, .7, 1.25), c = vnoise(p * vec3(3.1, 3.1, 4.7)) * .6 + vnoise(p * vec3(11., 11., 9.)) * .4; vec3 wp = p * 5.5 + 1.6 * vec3(vnoise(p * 3.), vnoise(p * 3. + 5.), vnoise(p * 3. + 9.));
      float s1 = smoothstep(.014, .004, abs(vnoise(wp) - .5)), s2 = smoothstep(.011, .003, abs(vnoise(wp * 1.7 + 31.) - .46)), s = (s1 * .9 + s2 * .6) * smoothstep(.38, .72, vnoise(p * 7. + 3.)), q = vnoise(p * vec3(120., 120., 150.)) * .6 + vnoise(p * vec3(260., 260., 300.)) * .4;
      t = vec3(g * (.70 + .52 * c) * (.72 + .56 * q)) + s * (.55 + .010 / max(lum(ink.rgb), .012)); m.n = normalize(m.n - vec3((q - .5) * .22, 0, (vnoise(p * vec3(120., 120., 150.) + 40.) - .5) * .22)); if (dot(m.n, wo) < .03) m.n = n;
    }
    m.kd = min(t * ink.rgb * (.965 + .05 * f), vec3(.93)); m.kt = ink.rgb * (ink.w < -.5 ? .24 : .035); if (ink.w < -.5) m.kd *= .80; m.ks = vec3(.030 + .16 * pow(1. - max(dot(m.n, wo), 0.), 5.)); m.ax = m.ay = .42; m.nee = true;
  } else if (id == ${MAT.SATIN}) {
    float th = sin(uv.x * 900. + 30. * vnoise(p * 30.)) * .015; m.n = normalize(n + cross(n, tg) * th + (vnoise(p * 22.) - .5) * .05 * tg); if (dot(m.n, wo) < .03) m.n = n; float nv = max(dot(m.n, wo), .02);
    float pale = 1. - .42 * lum(uRibbon); m.kd = (uRibbon * .60 + uRibbon * .35 * pow(1. - nv, 3.)) * pale; m.ks = uRibbon * .80 * pale + .030; m.ks += (1. - m.ks) * pow(1. - nv, 5.) * .35; m.ax = .10; m.ay = .34; m.kt = uRibbon * .06; m.nee = true; // threads run along the ribbon, so light streaks across it
  } else if (id == ${MAT.CORD}) {
    float s = sin(uv.y * 12.566 + uv.x * 420.); m.n = normalize(n + tg * s * .55); if (dot(m.n, wo) < .03) m.n = n; m.kd = vec3(.33, .21, .11) * (.55 + .45 * s * s); m.ks = vec3(.03); m.ax = m.ay = .4; m.nee = true;
  } else if (id == ${MAT.BULB}) {
    float c = max(dot(n, wo), 0.); m.emi = mix(uBulbL, vec3(lum(uBulbL)) * vec3(1.5, 1.25, .95), c * c * .35) * (.35 + .65 * c) * uBulb[int(tag)].w; m.ks = vec3(.05 + .5 * pow(1. - c, 5.)); m.ax = m.ay = .01; m.kd = vec3(.30, .22, .15);
  } else if (id == ${MAT.WOOD}) { // uv is in metres and the grain runs along u; tag tells one plank from another
    vec2 q = uv + .03 * vec2(vnoise(vec3(uv * 3., tag)), vnoise(vec3(uv * 3., tag + 4.))); float a = vnoise(vec3(q.x * 2.2, q.y * 34., tag * 3.)), b = vnoise(vec3(q.x * 9., q.y * 160., tag)), c = smoothstep(.30, .78, a * .7 + b * .3);
    m.kd = mix(vec3(.070, .030, .013), vec3(.230, .112, .048), c) * (.8 + .4 * vnoise(vec3(q * 1.3, tag + 9.))); m.n = normalize(n + (b - .5) * .18 * cross(n, tg)); if (dot(m.n, wo) < .03) m.n = n; m.ks = vec3(.040 + .5 * pow(1. - max(dot(m.n, wo), 0.), 5.)); m.ax = m.ay = .085 + .06 * b;
  } else if (id == ${MAT.EMIT}) { m.emi = uInk[int(tag)].rgb * uInk[int(tag)].w * mix(1.5, .55, uv.y);
  } else if (id == ${MAT.WASHI}) { // thin mulberry paper: long fibres show dark against the light behind it
    vec4 ink = uInk[int(tag)]; vec3 o = p + 5.3, wp = o * 11. + .9 * vec3(vnoise(o * 7.), vnoise(o * 7. + 5.), vnoise(o * 7. + 9.)); float c = vnoise(o * 4.3) * .55 + vnoise(o * 13.) * .45, s1 = smoothstep(.016, .004, abs(vnoise(wp) - .5)), s2 = smoothstep(.013, .003, abs(vnoise(wp * 2.3 + 31.) - .47)), g = .84 + .30 * c - .17 * max(s1, s2) * smoothstep(.50, .78, vnoise(o * 14. + 3.)) + .05 * vnoise(o * 70.);
    float f = vnoise(p * vec3(90., 90., 120.)); m.n = normalize(n + vec3(f - .5, 0, vnoise(p * vec3(90., 90., 120.) + 7.) - .5) * .12); if (dot(m.n, wo) < .03) m.n = n; m.kd = ink.rgb * .50 * g; m.kt = ink.rgb * .33 * g * g; m.kf = ink.rgb * .17 * g * g; m.fexp = 10.; m.ks = vec3(.03); m.ax = m.ay = .4; m.nee = true;
  } else if (id == ${MAT.CLOUD}) { // soft as cotton: light goes in and comes out again nearby
    vec3 c = uInk[int(tag)].rgb; float f = vnoise(p * 5.) * .6 + vnoise(p * 13.) * .4; m.n = normalize(n + (vec3(vnoise(p * 4.), vnoise(p * 4. + 9.), vnoise(p * 4. + 17.)) - .5) * .30); if (dot(m.n, wo) < .03) m.n = n; m.kd = c * (.72 + .05 * f); m.kt = c * vec3(.20, .19, .185); m.ks = vec3(.012); m.ax = m.ay = .6; m.nee = true;
  } else if (id == ${MAT.SILK}) { // sheer fabric: light comes through it, folds shine, edges gather colour
    vec4 ink = uInk[int(tag)]; float nv = max(dot(n, wo), .02), hem = smoothstep(.485, .499, abs(uv.y - .5)), weave = sin(uv.y * 700.) * .5 + .5; m.n = normalize(n + cross(n, tg) * (weave - .5) * .05); if (dot(m.n, wo) < .03) m.n = n;
    vec3 c = mix(ink.rgb, ink.rgb * 1.5 + .10, pow(1. - nv, 2.)); m.kd = c * .26; m.kt = c * (.30 + .20 * hem); m.kf = c * ink.w; m.fexp = 26.; m.ks = min(ink.rgb * 1.3 + .10, vec3(1)) * .34 + .45 * pow(1. - nv, 4.); m.ax = .09; m.ay = .30; m.nee = true;
  } else if (id == ${MAT.PEARL}) { // frosted iridescent plate: slow drifts of lilac, sky and rose under a hard clear coat; uInk[tag] is its middle colour
    vec3 ink = uInk[int(tag)].rgb; float q = vnoise(vec3(p.xz * .9, 2.)), a = smoothstep(-.9, 1.1, p.x * .75 + p.z * .55 + 1.1 * q - .5), b = smoothstep(.25, .85, vnoise(vec3(p.xz * 1.15 + 7., 5.))), c = smoothstep(.55, .95, vnoise(vec3(p.x * 2.2 - p.z * 2.2, p.x * .5 + p.z * .5, 9.))), nv = max(dot(n, wo), .02);
    vec3 col = mix(ink, vec3(.50, .77, 1.), a * .66); col = mix(col, vec3(1., .62, .88), b * .62 * (1. - a * .5)); col = mix(col, vec3(1.), c * .62); vec3 fl = film(nv, 300. + 260. * q + 170. * a);
    m.kd = min(col, vec3(.97)) * .70; m.kt = col * .16; m.ks = vec3(.045) + .20 * fl + (1. - .045) * pow(1. - nv, 5.) * mix(vec3(1), fl * 1.7, .5); m.ax = m.ay = .016; m.kd *= 1. - lum(m.ks);
  } else if (id == ${MAT.WATER}) {
    float d = uv.x; vec2 s = swell(p.xy, uTime, d); m.n = normalize(vec3(-s, 1.)); float nv = max(dot(m.n, wo), .01); m.ks = vec3(.02 + .98 * pow(1. - nv, 5.)); m.kd = vec3(.0016, .0046, .0105) * (1. - m.ks.r); m.ax = m.ay = mix(.046, .17, smoothstep(6., 45., d)); m.wet = true;
  } else if (id == ${MAT.LINEN}) {
    vec2 w = p.xz * .80 + .19; float lod = lodU, e = 1.2 / 1024. * exp2(max(lod, 0.)); vec3 t = textureLod(uLinen, w, lod).rgb; float l0 = lum(t), gx = lum(textureLod(uLinen, w + vec2(e, 0), lod).rgb) - l0, gy = lum(textureLod(uLinen, w + vec2(0, e), lod).rgb) - l0;
    m.n = normalize(n - vec3(gx / e, 0, gy / e) * .0105); if (dot(m.n, wo) < .03) m.n = n; m.kd = min(pow(t, vec3(1.25)) * uInk[5].rgb, vec3(.9)); m.ks = vec3(.02 + .10 * pow(1. - max(dot(m.n, wo), 0.), 4.)); m.ax = m.ay = .5; m.nee = true;
  } else if (id == ${MAT.CLOTH}) { // book cloth: the same weave, finer, in any colour (uInk[tag])
    vec2 w = p.xz * 1.15 + .23; float lod = lodU + .20, e = 1.2 / 1024. * exp2(max(lod, 0.)); vec3 t = textureLod(uLinen, w, lod).rgb; float l0 = lum(t), gx = lum(textureLod(uLinen, w + vec2(e, 0), lod).rgb) - l0, gy = lum(textureLod(uLinen, w + vec2(0, e), lod).rgb) - l0;
    m.n = normalize(n - vec3(gx / e, 0, gy / e) * .0190); if (dot(m.n, wo) < .03) m.n = n; m.kd = min(uInk[int(tag)].rgb * clamp(-.30 + 2.05 * l0, .25, 1.5), vec3(.92)); m.ks = vec3(.026 + .12 * pow(1. - max(dot(m.n, wo), 0.), 4.)); m.ax = m.ay = .38; m.nee = true;
  } else if (id == ${MAT.FEATHER}) { // white feathers: uv runs along and across; fine barbs, a pale shaft, light comes through thin ones. tag 1: the down of a body
    if (tag > .5 && tag < 1.5) { float a = vnoise(p * vec3(26., 34., 34.)), b = vnoise(p * vec3(60., 90., 90.) + 7.); m.n = normalize(n + (vec3(a, b, vnoise(p * 40. + 19.)) - .5) * .34); if (dot(m.n, wo) < .03) m.n = n; m.kd = vec3(.90, .895, .885) * (.86 + .10 * a + .06 * b); m.kt = vec3(.03); m.ks = vec3(.02); m.ax = m.ay = .6; m.nee = true; return; }
    float w = abs(uv.y - .5) * 2., barb = .5 + .5 * sin(uv.x * 210. + w * 120. + tag), shaft = smoothstep(.10, .02, w), split = smoothstep(.93, 1., vnoise(vec3(uv.x * 26. + w * 14., tag * 3., 2.)));
    m.n = normalize(n + tg * (barb - .5) * .10 + cross(n, tg) * shaft * .25 * sign(uv.y - .5)); if (dot(m.n, wo) < .03) m.n = n; vec3 c = mix(vec3(.93, .93, .925), vec3(.80, .805, .82), smoothstep(.40, .0, uv.x) * .5 + split * .25) * (.95 + .05 * barb) * (.965 + .035 * h1(tag)); m.kd = c * .72 + shaft * .03; m.kt = c * vec3(.205, .20, .19) * (1. - shaft * .6); m.ks = vec3(.028 + .10 * pow(1. - max(dot(m.n, wo), 0.), 5.)); m.ax = m.ay = .42; m.nee = true;
  } else if (id == ${MAT.PETAL}) { // uv runs along and across the petal; tag makes each one a little different
    float v = abs(uv.y - .5) * 2., vein = .5 + .5 * cos(uv.y * 46. + sin(uv.x * 7.) * .8), base = smoothstep(.30, .02, uv.x); m.n = normalize(n + cross(n, tg) * (vein - .5) * .10 * (1. - v)); if (dot(m.n, wo) < .03) m.n = n;
    float ti = floor(tag / 1000.); vec3 c; // tag 1000 × (ink + 1) + its own number: a petal in the colour of uInk[ink], deeper toward the heart, light through it richer still
    if (ti > .5) { vec3 k = uInk[int(ti) - 1].rgb; c = mix(k, k * k * vec3(1.02, .92, .95), base * .55) * (.95 + .05 * vein) * (.94 + .06 * h1(tag)); m.kd = c * .74; m.kt = c * c * vec3(.24, .21, .21); }
    else { c = mix(vec3(.96, .95, .91), vec3(.84, .86, .52), base * .75) * (.95 + .05 * vein) * (.95 + .05 * h1(tag)); m.kd = c * .74; m.kt = c * vec3(.22, .21, .16); }
    m.ks = vec3(.03 + .30 * pow(1. - max(dot(m.n, wo), 0.), 5.)); m.ax = m.ay = .26; m.nee = true;
  } else if (id == ${MAT.GLOSS}) { // latex, enamel: deep colour under a clear shine; w is how much light comes through
    vec4 ink = uInk[int(tag)]; m.kd = ink.rgb * (.62 - .30 * ink.w); m.kt = ink.rgb * mix(vec3(1), ink.rgb, .5) * ink.w * .62; m.ks = vec3(.042 + .9 * pow(1. - max(dot(n, wo), 0.), 5.)); m.ax = m.ay = .014; m.kd *= 1. - m.ks.r;
  } else if (id == ${MAT.VELVET}) { // a deep pile: dark when you look into it, bright along every fold that turns away (uInk[tag])
    vec3 c = uInk[int(tag)].rgb; float nv = max(dot(n, wo), .02), f = .5 * vnoise(p * 2.7) + .3 * vnoise(p * 12.) + .2 * vnoise(p * 70.), rim = pow(1. - nv, 2.4);
    m.n = normalize(n + (vec3(vnoise(p * 95.), vnoise(p * 95. + 7.), vnoise(p * 95. + 13.)) - .5) * .34); if (dot(m.n, wo) < .03) m.n = n; m.kd = min(c * (.30 + .42 * f) + c * rim * 1.9 + vec3(.012) * rim, vec3(.9)); m.ks = vec3(.012); m.ax = m.ay = .6; m.nee = true;
  } else if (id == ${MAT.STEEL}) { // polished metal in any colour; w is how rough it is
    vec4 ink = uInk[int(tag)]; float r = ink.w * (.75 + .6 * vnoise(p * 31.)); m.ks = ink.rgb * mix(.91, 1., smoothstep(.2, .62, vnoise(p * 8. + 3.))); m.ax = m.ay = max(r * r, .004); m.n = normalize(n + (vec3(vnoise(p * 57.), vnoise(p * 57. + 9.), vnoise(p * 57. + 17.)) - .5) * .035); if (dot(m.n, wo) < .03) m.n = n; m.ks += (1. - m.ks) * pow(1. - max(dot(m.n, wo), 0.), 5.); m.nee = r > .36;
  } else if (id == ${MAT.MATTE}) { // plastic or lacquer with a soft sheen; w is how rough it is
    vec4 ink = uInk[int(tag)]; float f = vnoise(p * 150.); m.n = normalize(n + (vec3(f, vnoise(p * 150. + 7.), vnoise(p * 150. + 13.)) - .5) * .05); if (dot(m.n, wo) < .03) m.n = n; m.ks = vec3(.042 + .55 * pow(1. - max(dot(m.n, wo), 0.), 5.)); m.kd = ink.rgb * (.95 + .03 * f) * (1. - m.ks.r); m.ax = m.ay = ink.w; m.nee = ink.w > .12;
  } else if (id == ${MAT.STEM}) {
    m.kd = mix(vec3(.16, .25, .07), vec3(.26, .30, .12), vnoise(p * 20.)); m.kt = vec3(.02, .04, .01); m.ks = vec3(.04 + .3 * pow(1. - max(dot(n, wo), 0.), 5.)); m.ax = m.ay = .16;
  } else { // leaf: uv along and across; dark and glossy, with paler veins
    float a = abs(uv.y - .5) * 2., mid = smoothstep(.060, .015, a), s = fract(uv.x * 7.5 - a * 1.5), side = smoothstep(.10, .02, min(s, 1. - s)) * smoothstep(.95, .4, a), g = .75 + .5 * vnoise(p * 9. + tag);
    m.n = normalize(n + cross(n, tg) * (side * .12 + mid * .2) * sign(uv.y - .5) + (vnoise(p * 40.) - .5) * .06); if (dot(m.n, wo) < .03) m.n = n;
    m.kd = mix(vec3(.040, .115, .034), vec3(.12, .20, .07), max(mid, side * .45)) * g; m.kt = vec3(.07, .15, .025) * g * (1. - .5 * mid); m.ks = vec3(.045 + .5 * pow(1. - max(dot(m.n, wo), 0.), 5.)); m.ax = m.ay = .085;
  }
}
float lam(vec3 v, float ax, float ay) { return (sqrt(1. + (ax * ax * v.x * v.x + ay * ay * v.y * v.y) / max(v.z * v.z, 1e-8)) - 1.) * .5; }
vec3 specF(Mat m, vec3 wo, vec3 wi) {
  vec3 b = cross(m.n, m.t), h = normalize(wo + wi), H = vec3(dot(h, m.t), dot(h, b), dot(h, m.n)), O = vec3(dot(wo, m.t), dot(wo, b), dot(wo, m.n)), I = vec3(dot(wi, m.t), dot(wi, b), dot(wi, m.n));
  if (O.z <= 0. || I.z <= 0.) return vec3(0); vec3 q = vec3(H.x / m.ax, H.y / m.ay, H.z); float s = dot(q, q), D = 1. / (PI * m.ax * m.ay * s * s); return m.ks * D / ((1. + lam(O, m.ax, m.ay)) * (1. + lam(I, m.ax, m.ay)) * 4. * O.z);
}
vec3 lit(Mat m, vec3 ng, vec3 wo, vec3 wi, bool small) { // how much of the light from wi goes on towards wo; the glint of a small light is always found this way
  float c = dot(m.n, wi), g = dot(ng, wi); if (c * g <= 0.) return vec3(0);
  if (c > 0.) { vec3 f = m.kd * c / PI; if (m.nee || (small && m.ax > .02)) f += specF(m, wo, wi); return f; }
  return m.kt * -c / PI + m.kf * (m.fexp + 1.) / (2. * PI) * pow(max(dot(wi, -wo), 0.), m.fexp);
}
vec3 visibleNormal(vec3 V, float ax, float ay, vec2 u) {
  vec3 h = normalize(vec3(ax * V.x, ay * V.y, V.z)); float l = dot(h.xy, h.xy); vec3 A = l > 0. ? vec3(-h.y, h.x, 0.) / sqrt(l) : vec3(1, 0, 0), B = cross(h, A); float r = sqrt(u.x), p = 2. * PI * u.y, x = r * cos(p), y = r * sin(p), s = .5 * (1. + h.z);
  y = (1. - s) * sqrt(max(0., 1. - x * x)) + s * y; vec3 n = x * A + y * B + sqrt(max(0., 1. - x * x - y * y)) * h; return normalize(vec3(ax * n.x, ay * n.y, max(0., n.z)));
}

/* ── light ── */
vec3 sky(vec3 o, vec3 d) { // a photographed view far away, or a soft gradient
  if (uPlateGain > 0. && d.y > .02) { vec3 q = o + d * ((uPlateAt.w - o.y) / d.y); vec2 uv = vec2((q.x - uPlateAt.x) / uPlateAt.z + .5, .5 - (q.z - uPlateAt.y) / (uPlateAt.z / 1.5)); if (uv.y < .62 && uv.y > -.6) return textureLod(uPlate, vec2(uv.x, max(uv.y, .01)), 3.).rgb * uPlateTint * uPlateGain; }
  return d.z > 0. ? mix(uHorizon, uZenith, smoothstep(0., .5, d.z)) : mix(uHorizon * .6, uGround, smoothstep(0., .22, -d.z)); }
float beam(int i, float c) { return uQs[i] >= 1. ? 1. : smoothstep(uQs[i], mix(uQs[i], 1., .6), c); }
/** One light is chosen, in proportion to what each would give here, and only that one costs a ray. */
vec3 direct(vec3 P, vec3 ng, Mat m, vec3 wo, int depth, float pick) {
  float ws = 0., R = 0.; vec3 C = vec3(0), W = vec3(0), c, wi;
  #define TRY(DIST) { float w = lum(c); if (w > 0.) { ws += w; if (pick * ws < w) { C = c / w; W = wi; R = DIST; pick = pick * ws / w; } else pick = (pick * ws - w) / (ws - w); } }
  for (int i = 0; i < uSphN; i++) {
    vec3 to = uSph[i].xyz - P; float d2 = dot(to, to), d = sqrt(d2); vec3 w = to / d, t, b; basis(w, t, b); vec2 u = disc(rnd(), rnd()) * min(uSph[i].w, d * .5); vec3 q = to + u.x * t + u.y * b; float dd = length(q); wi = q / dd;
    c = lit(m, ng, wo, wi, false) * uSphI[i] / max(d2, 4e-4); TRY(dd)
  }
  for (int i = 0; i < uQuadN; i++) {
    vec3 q = uQc[i] + uQu[i] * (2. * rnd() - 1.) + uQv[i] * (2. * rnd() - 1.) - P; float d2 = dot(q, q), dd = sqrt(d2); wi = q / dd; float cl = -dot(wi, uQn[i]); if (cl <= 0.) continue;
    c = lit(m, ng, wo, wi, uQk[i] > .5) * uQl[i] * (beam(i, cl) * cl * 4. * length(uQu[i]) * length(uQv[i]) / d2); TRY(dd)
  }
  if (m.wet) for (int i = 0; i < uFarN; i++) { vec3 q = uFar[i].xyz + uFar[i].w * (vec3(rnd(), rnd(), rnd()) * 2. - 1.) - P; float d2 = dot(q, q), dd = sqrt(d2); wi = q / dd; c = lit(m, ng, wo, wi, true) * uFarI[i] / d2; TRY(dd) }
  if (depth < 2) for (int i = 0; i < uBulbN; i++) {
    if (uBulb[i].w <= 0.) continue; vec3 q = uBulb[i].xyz - P; float d2 = dot(q, q); if (d2 > .5) continue; float dd = sqrt(d2); wi = q / dd; c = lit(m, ng, wo, wi, false) * uBulbI * uBulb[i].w / max(d2, 9e-4) * (1. - smoothstep(.2, .5, d2)); TRY(dd - .021)
  }
  if (ws <= 0. || R <= 0.) return vec3(0);
  vec3 o = P + ng * (dot(W, ng) > 0. ? 3e-4 : -3e-4); return C * ws * reach(o, W, R - 4e-4);
}
/** Lamps and soft boxes seen in a polished surface. */
vec3 seen(vec3 o, vec3 d, bool sharp, inout float T) {
  vec3 L = vec3(0);
  for (int i = 0; i < uSphN; i++) { vec3 q = o - uSph[i].xyz; float b = dot(q, d), c = dot(q, q) - uSph[i].w * uSph[i].w, e = b * b - c; if (e <= 0.) continue; float t = -b - sqrt(e); if (t > 1e-3 && t < T) { T = t; L = uSphI[i] / (PI * uSph[i].w * uSph[i].w); } }
  for (int i = 0; i < uQuadN; i++) { float c = -dot(d, uQn[i]); if (c <= 0. || (uQk[i] > .5 && !sharp)) continue; float t = dot(uQc[i] - o, uQn[i]) / dot(d, uQn[i]); if (t < 1e-3 || t > T) continue; vec3 q = o + d * t - uQc[i]; if (abs(dot(q, uQu[i])) > dot(uQu[i], uQu[i]) || abs(dot(q, uQv[i])) > dot(uQv[i], uQv[i])) continue; T = t; L = uQl[i] * beam(i, c); }
  return L;
}

void main() {
  gS = mixh(uint(gl_FragCoord.x) * 1973u + uint(gl_FragCoord.y) * 9277u + uint(uPass) * 26699u + uint(uFrame) * 104729u) | 1u;
  float g = sqrt(-2. * log(max(even(0), 1e-5))) * .46, ga = 2. * PI * even(1); vec2 px = (gl_FragCoord.xy + clamp(g, 0., 1.4) * vec2(cos(ga), sin(ga))) / uRes * 2. - 1.; px.x *= uRes.x / uRes.y;
  vec3 dir = uCamF + uTan * (px.x * uCamR + px.y * uCamU), fp = uCamP + dir * uFocus; vec2 l = disc(even(2), even(3)) * uLens; vec3 ro = uCamP + l.x * uCamR + l.y * uCamU, rd = normalize(fp - ro);
  float lodU = log2(2. * uTan * uFocus / uRes.y * 1024.) - .6;
  vec3 L = vec3(0), thr = vec3(1); float alpha = 0.; bool mirror = false, sharp = false; oAlb = vec4(0); oNor = vec4(0);
  int clear = 0;
  for (int b = 0; b < uBounces; b++) {
    float T = 1e6; int tri, obj; vec2 bc; trace(ro, rd, false, T, tri, obj, bc);
    if (mirror) { float S = T; vec3 e = seen(ro, rd, sharp, S); if (S < T) { L += clampTo(thr * e, b + clear < 2 ? 30. : 6.); break; } }
    if (tri < 0) { if (b + clear > 0) L += clampTo(thr * sky(ro, rd), 4.); break; }
    vec4 A = tx(uAttr, tri * 4), B = tx(uAttr, tri * 4 + 1), C = tx(uAttr, tri * 4 + 2), E = tx(uAttr, tri * 4 + 3); vec3 e1 = tx(uTris, tri * 3 + 1).xyz, e2 = tx(uTris, tri * 3 + 2).xyz; float w0 = 1. - bc.x - bc.y;
    vec3 no = normalize(A.xyz * w0 + B.xyz * bc.x + C.xyz * bc.y), go = normalize(cross(e1, e2)), po = toObj(obj, ro + rd * T, 1.), wo = toObj(obj, -rd, 0.);
    vec2 ua = vec2(A.w, B.w), ub = vec2(C.w, tx(uTris, tri * 3).w), uc = vec2(tx(uTris, tri * 3 + 1).w, tx(uTris, tri * 3 + 2).w), uv = ua * w0 + ub * bc.x + uc * bc.y, d1 = ub - ua, d2 = uc - ua;
    if (int(E.x) == ${MAT.GLASS} && clear < 12) { // light bends on the way in and on the way out, and takes on colour inside
      vec3 ink = uInk[int(E.y)].rgb; bool inside = dot(no, wo) < 0.; vec3 gn = dot(go, wo) < 0. ? -go : go, n1 = inside ? -no : no; if (dot(n1, gn) < 0.) n1 = gn; if (inside) thr *= pow(ink, vec3(T * uInk[int(E.y)].w));
      vec3 N = normalize(toWorld(obj, n1)), G = normalize(toWorld(obj, gn)); float c = clamp(dot(N, -rd), .001, 1.), eta = inside ? 1.48 : 1. / 1.48, k = 1. - eta * eta * (1. - c * c), ct = k > 0. ? sqrt(k) : 0., F = k <= 0. ? 1. : .037 + .963 * pow(1. - (inside ? ct : c), 5.), pr = k <= 0. ? 1. : (clear == 0 ? max(F, .30) : clamp(F, .05, 1.));
      if (b == 0 && clear == 0) { alpha = 1.; oAlb = vec4(ink * .8, 1); oNor = vec4(N, T / uFocus); }
      vec3 P = ro + rd * T; if (rnd() < pr) { vec3 f = film(c, 360. + 120. * vnoise(po * 3.)); rd = reflect(rd, N); if (dot(rd, G) <= 0.) rd = reflect(rd, G); thr *= F / pr * (inside ? vec3(1) : mix(vec3(1), f * 1.9, .42)); ro = P + G * 3e-4; } else { rd = normalize(eta * rd + (eta * c - ct) * N); if (dot(rd, G) >= 0.) rd = normalize(rd - G * (dot(rd, G) + .02)); thr *= (1. - F) / (1. - pr); ro = P - G * 3e-4; }
      mirror = sharp = true; clear++; b--; continue;
    }
    if (dot(go, wo) < 0.) go = -go; if (dot(no, go) < 0.) no = -no; if (dot(no, wo) < .02) no = normalize(no + go * .4);
    vec3 tg = e1 * d2.y - e2 * d1.y; tg -= no * dot(tg, no); if (dot(tg, tg) < 1e-14) { vec3 q; basis(no, tg, q); } else tg = normalize(tg);
    if (int(E.x) == ${MAT.WATER}) uv.x = T;
    Mat m; describe(int(E.x), E.y, po, no, tg, uv, wo, lodU + (b > 0 ? 2. : 0.), m);
    vec3 P = ro + rd * T, ng = normalize(toWorld(obj, go)); wo = -rd; m.n = normalize(toWorld(obj, m.n)); m.t = toWorld(obj, m.t); m.t = normalize(m.t - m.n * dot(m.t, m.n));
    if (b == 0) { alpha = 1.; oAlb = vec4(min(m.kd + m.kt + m.kf + m.ks * .6 + m.emi, vec3(1)), 1); oNor = vec4(m.n, T / uFocus); }
    if (b == 0 || mirror) L += clampTo(thr * m.emi, b == 0 ? 60. : 8.);
    L += clampTo(thr * direct(P, ng, m, wo, b, b == 0 ? even(8) : rnd()), b == 0 ? (m.wet ? 3.2 : 40.) : 5.);
    if (b == uBounces - 1) break;
    float pS = lum(m.ks), pD = lum(m.kd), pT = lum(m.kt), pF = lum(m.kf); if (b == 0 && !m.nee) pS = max(pS, .30 * (pD + pT + pF)); // a faint mirror still deserves a share of the rays, or its highlights sparkle
    float sum = pS + pD + pT + pF; if (sum < 1e-4) break;
    float pick = (b == 0 ? even(4) : rnd()) * sum, u1 = b == 0 ? even(5) : rnd(), u2 = b == 0 ? even(6) : rnd(); vec3 t, q;
    if (pick < pS) {
      vec3 bt = cross(m.n, m.t), O = vec3(dot(wo, m.t), dot(wo, bt), dot(wo, m.n)); if (O.z <= 0.) break; vec3 h = visibleNormal(O, m.ax, m.ay, vec2(u1, u2)), I = reflect(-O, h); if (I.z <= 0.) break;
      rd = m.t * I.x + bt * I.y + m.n * I.z; if (dot(rd, ng) <= 0.) break; thr *= m.ks / (1. + lam(I, m.ax, m.ay)) * sum / pS; mirror = !m.nee; sharp = m.ax <= .02;
    } else if (pick < pS + pD) { basis(m.n, t, q); vec2 d = disc(u1, u2); rd = normalize(t * d.x + q * d.y + m.n * sqrt(max(0., 1. - dot(d, d)))); if (dot(rd, ng) <= 0.) break; thr *= m.kd * sum / pD; mirror = false; }
    else if (pick < pS + pD + pT) { basis(-m.n, t, q); vec2 d = disc(u1, u2); rd = normalize(t * d.x + q * d.y - m.n * sqrt(max(0., 1. - dot(d, d)))); if (dot(rd, ng) >= 0.) break; thr *= m.kt * sum / pT; mirror = false; }
    else { basis(-wo, t, q); float c = pow(max(u1, 1e-6), 1. / (m.fexp + 1.)), s = sqrt(1. - c * c), a = 2. * PI * u2; rd = t * s * cos(a) + q * s * sin(a) - wo * c; if (dot(rd, ng) >= 0.) break; thr *= m.kf * sum / pF; mirror = false; }
    if (b > 1) { float k = clamp(max(thr.r, max(thr.g, thr.b)), .08, 1.); if (rnd() > k) break; thr /= k; }
    ro = P + ng * (dot(rd, ng) > 0. ? 3e-4 : -3e-4);
  }
  if (!(dot(L, L) < 1e9)) L = vec3(0); if (!(dot(oNor, oNor) < 1e9)) oNor = vec4(0, -1, 0, 1); if (!(dot(oAlb, oAlb) < 1e9)) oAlb = vec4(.5); // one broken number would spread over half the picture
  oCol = vec4(L, alpha);
}`;

/* ── the darkroom ── */
const SMOOTH_FS = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D uCol, uAlb, uNor; uniform float uN, uStep, uK; uniform bool uFirst; layout(location = 0) out vec4 o;
float lum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
vec4 col(ivec2 p) { vec4 c = texelFetch(uCol, p, 0); if (uFirst) { c.rgb = c.rgb / uN; c.a = 0.; } return c; }
void main() { // keeps edges, texture and highlights; only takes the grain out of flat light
  ivec2 p = ivec2(gl_FragCoord.xy), sz = textureSize(uCol, 0); vec4 c = col(p); vec3 a0 = texelFetch(uAlb, p, 0).rgb / uN; vec4 n0 = texelFetch(uNor, p, 0) / uN; float l0 = log2(lum(c.rgb) + .02), k[3] = float[3](.375, .25, .0625), ws = 0.; vec3 s = vec3(0);
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    ivec2 q = clamp(p + ivec2(x, y) * int(uStep), ivec2(0), sz - 1); vec4 d = col(q); vec3 a = texelFetch(uAlb, q, 0).rgb / uN; vec4 n = texelFetch(uNor, q, 0) / uN; float l = log2(lum(d.rgb) + .02);
    vec3 da = a - a0; vec4 dn = n - n0; float w = k[abs(x)] * k[abs(y)] * exp(-dot(da, da) * 260. - dot(dn.xyz, dn.xyz) * 14. - dn.w * dn.w * 9000. - (l - l0) * (l - l0) * uK); if (!(w > 0.) || !(dot(d.rgb, d.rgb) < 1e9)) continue; s += d.rgb * w; ws += w;
  }
  o = vec4(ws > 0. ? s / ws : vec3(0), 1.);
}`;

const BACK_FS = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D uPhoto; uniform vec2 uRes; uniform vec3 uCamP; uniform float uTan, uBlur, uGain, uLift; uniform vec4 uPlane, uGlowAt; uniform vec3 uGrade, uTop, uMid, uLow, uGlow; uniform float uPaint; layout(location = 0) out vec4 o;
void main() { // the view outside, far out of focus, or a painted evening with one soft light in it
  if (uPaint > .5) { vec2 q = gl_FragCoord.xy / uRes, a = vec2((q.x - .5) * uRes.x / uRes.y, q.y); vec3 c = mix(mix(uLow, uMid, smoothstep(0., .52, q.y)), uTop, smoothstep(.45, 1.05, q.y)); float d = length((a - uGlowAt.xy) / uGlowAt.zw); o = vec4(c + uGlow * exp(-d * d * 1.6) + uGlow * .35 * exp(-d * 1.2), 1.); return; }
  vec2 p = gl_FragCoord.xy / uRes * 2. - 1.; p.x *= uRes.x / uRes.y; float D = uPlane.w - uCamP.y; vec2 w = vec2(uCamP.x, uCamP.z) + p * uTan * D, sz = vec2(textureSize(uPhoto, 0)); float W = uPlane.z, H = W * sz.y / sz.x; vec3 s = vec3(0);
  for (int i = 0; i < 560; i++) { float r = sqrt((float(i) + .5) / 560.), a = float(i) * 2.399963; vec2 q = w + r * uBlur * vec2(cos(a), sin(a)); vec2 uv = vec2((q.x - uPlane.x) / W + .5, .5 - (q.y - uPlane.y) / H); vec3 c = textureLod(uPhoto, uv, 2.).rgb; float l = max(c.r, max(c.g, c.b)); s += c * (1. + 14. * pow(l, 3.)); }
  o = vec4(pow(s / 560., vec3(uLift)) * uGrade * uGain, 1.);
}`;

const SPARK_VS = `#version 300 es
precision highp float; layout(location = 0) in vec4 aPos; layout(location = 1) in vec4 aCol; out vec4 vCol; out vec2 vAt; out float vR; uniform vec2 uRes;
void main() { gl_Position = vec4(aPos.xy, 0., 1.); gl_PointSize = aPos.z * 2. + 4.; vCol = aCol; vR = aPos.z; vAt = aPos.xy * vec2(uRes.x / uRes.y, 1.); }`;
const SPARK_FS = `#version 300 es
precision highp float; in vec4 vCol; in vec2 vAt; in float vR; out vec4 o;
void main() { // a small lamp far out of focus: an even disc, a slightly brighter rim, cut by the lens towards the corners
  vec2 q = (gl_PointCoord - .5) * vec2(2., -2.) * (vR + 2.) / vR; float r = length(q), aa = 1.3 / vR, m = smoothstep(1. + aa, 1. - aa, r), e = length(q + vAt * .34); m *= smoothstep(1.17 + aa * 2., 1.17 - aa * 2., e);
  float rim = .80 + .42 * smoothstep(.70, .97, r) - .022 * cos(r * 22.); vec3 c = vCol.rgb * rim; c.r *= 1. + .10 * smoothstep(.8, 1., r); o = vec4(c * m * vCol.a, 0.);
}`;

const JOIN_FS = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D uCol, uAcc, uBack; uniform float uN; uniform bool uCut; layout(location = 0) out vec4 o;
void main() { ivec2 p = ivec2(gl_FragCoord.xy); float a = texelFetch(uAcc, p, 0).a / uN; if (uCut) { o = vec4(a > .004 ? texelFetch(uCol, p, 0).rgb / a : vec3(.80), 1.); return; } o = vec4(texelFetch(uCol, p, 0).rgb + texelFetch(uBack, p, 0).rgb * (1. - a), 1.); }`;
const DOWN_FS = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D uTex; uniform vec2 uPx; uniform bool uFirst; layout(location = 0) out vec4 o;
vec3 s(vec2 uv) { vec3 c = textureLod(uTex, uv, 0.).rgb; return uFirst ? c / (1. + max(c.r, max(c.g, c.b)) * .02) : c; }
void main() { vec2 uv = gl_FragCoord.xy * uPx * 2., d = uPx; vec3 c = s(uv) * .125; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { if (x == 0 && y == 0) continue; c += s(uv + vec2(x, y) * d * 2.) * (x == 0 || y == 0 ? .0625 : .03125); } for (int y = -1; y <= 1; y += 2) for (int x = -1; x <= 1; x += 2) c += s(uv + vec2(x, y) * d) * .125; o = vec4(c, 1.); }`;
const UP_FS = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D uTex, uBase; uniform vec2 uPx; uniform float uMix; layout(location = 0) out vec4 o;
void main() { vec2 uv = gl_FragCoord.xy * uPx, d = uPx * 2.2; vec3 c = vec3(0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += textureLod(uTex, uv + vec2(x, y) * d, 0.).rgb * float((2 - abs(x)) * (2 - abs(y))) / 16.; o = vec4(mix(textureLod(uBase, uv, 0.).rgb, c, uMix), 1.); }`;
const PRINT_FS = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D uHdr, uBloom; uniform vec2 uRes; uniform float uBloomK, uExposure, uContrast, uSat, uVignette, uFrame; uniform vec3 uWarm; uniform float uVivid; layout(location = 0) out vec4 o;
vec3 vivid(vec3 c) { // keeps clean, bright colours clean: for product-like scenes (Khronos PBR Neutral)
  float x = min(c.r, min(c.g, c.b)), off = x < .08 ? x - 6.25 * x * x : .04; c -= off; float p = max(c.r, max(c.g, c.b)), s = .76; if (p >= s) { float d = 1. - s, np = 1. - d * d / (p + d - s); c *= np / p; c = mix(c, vec3(np), 1. - 1. / (.15 * (p - np) + 1.)); }
  float l = dot(c, vec3(.2126, .7152, .0722)); c = max(l + uSat * (c - l), 0.); c = pow(c, vec3(1. / 2.2)); return mix(c, c * c * (3. - 2. * c), clamp(uContrast - 1., 0., 1.));
}
vec3 curve(vec3 x) { vec3 a = x * x, b = a * a; return 15.5 * b * a - 40.14 * b * x + 31.96 * b - 6.868 * a * x + .4298 * a + .1191 * x - .00232; }
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 uv = gl_FragCoord.xy / uRes, c = uv * 2. - 1.; vec3 v = mix(texture(uHdr, uv).rgb, texture(uBloom, uv).rgb, uBloomK) * uExposure * uWarm; v *= 1. - uVignette * smoothstep(.35, 1.5, length(c * vec2(.9, .8)));
  if (uVivid > .5) { v = vivid(v); o = vec4(clamp(v, 0., 1.) + (h(gl_FragCoord.xy + uFrame * 17.) + h(gl_FragCoord.xy * 1.7 + uFrame * 5.) - 1.) / 255., 1.); return; }
  v = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104) * max(v, 1e-6); // AgX: bright light turns pale instead of garish
  v = curve(clamp((log2(v) + 12.47393) / 16.5, 0., 1.)); float l = dot(v, vec3(.2126, .7152, .0722)); v = pow(max(v, 0.), vec3(uContrast)); l = dot(v, vec3(.2126, .7152, .0722)); v = l + uSat * (v - l);
  v = mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116) * v;
  o = vec4(clamp(v, 0., 1.) + (h(gl_FragCoord.xy + uFrame * 17.) + h(gl_FragCoord.xy * 1.7 + uFrame * 5.) - 1.) / 255., 1.);
}`;

class Tracer {
  constructor(scene, w, h, pictures) {
    this.s = scene; this.w = w; this.h = h;
    const cv = this.cv = document.createElement('canvas'); cv.width = w; cv.height = h; document.body.append(cv);
    const gl = this.gl = cv.getContext('webgl2', { powerPreference: 'high-performance', preserveDrawingBuffer: true, antialias: false, alpha: false });
    if (!gl || !gl.getExtension('EXT_color_buffer_float') || !gl.getExtension('EXT_float_blend')) throw new Error('This browser cannot use the graphics card for floating point pictures.');
    gl.getExtension('OES_texture_float_linear'); const dbg = gl.getExtension('WEBGL_debug_renderer_info'); this.card = gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    gl.bindVertexArray(this.vao = gl.createVertexArray());
    const t0 = performance.now(), tree = this.tree = buildTree(scene.shapes), t1 = performance.now(), up = (n, k) => Math.ceil(n / k) * k;
    // shapes that change during the film (scene.live) sit behind the fixed ones and are rebuilt for every picture, at a few moments inside the shutter time
    this.live = scene.live || []; this.liveRoots = []; this.copies = this.live.length ? scene.copies || 4 : 0; this.nodeBase = up(tree.nodes.length / 16, 512); this.triBase = up(tree.tris.length, 2048);
    this.room = this.live.length ? { nodes: up(scene.room * this.copies, 512), tris: up(scene.room * this.copies, 2048) } : { nodes: 0, tris: 0 };
    this.cells = {
      nodes: (d, n) => d.set(n),
      tris: (d, list) => list.forEach((t, i) => { const o = i * 12; for (let k = 0; k < 3; k++) { d[o + k] = t[k]; d[o + 4 + k] = t[3 + k] - t[k]; d[o + 8 + k] = t[6 + k] - t[k]; } d[o + 3] = t[21]; d[o + 7] = t[22]; d[o + 11] = t[23]; }),
      attr: (d, list) => list.forEach((t, i) => { const o = i * 16; d.set([t[9], t[10], t[11], t[18], t[12], t[13], t[14], t[19], t[15], t[16], t[17], t[20], t[24], t[25], 0, 0], o); }),
    };
    const pack = (texels, fn, data) => { const d = new Float32Array(up(texels, 2048) * 4); fn(d, data); return this.tex(2048, d.length / 8192, gl.RGBA32F, d); };
    this.nodes = pack((this.nodeBase + this.room.nodes) * 4, this.cells.nodes, tree.nodes); this.tris = pack((this.triBase + this.room.tris) * 3, this.cells.tris, tree.tris); this.attr = pack((this.triBase + this.room.tris) * 4, this.cells.attr, tree.tris);
    this.pTrace = this.prog(QUAD_VS, TRACE_FS); this.pSmooth = this.prog(QUAD_VS, SMOOTH_FS); this.pBack = this.prog(QUAD_VS, BACK_FS); this.pSpark = this.prog(SPARK_VS, SPARK_FS); this.pJoin = this.prog(QUAD_VS, JOIN_FS); this.pDown = this.prog(QUAD_VS, DOWN_FS); this.pUp = this.prog(QUAD_VS, UP_FS); this.pPrint = this.prog(QUAD_VS, PRINT_FS);
    this.info = { triangles: tree.tris.length, treeMs: Math.round(t1 - t0), shaderMs: Math.round(performance.now() - t1), card: this.card };
    this.pic = Object.fromEntries(Object.entries(pictures).map(([k, im]) => [k, this.photo(im, k === 'back')]));
    this.acc = this.target([gl.RGBA32F, gl.RGBA32F, gl.RGBA32F], w, h); this.a = this.target([gl.RGBA16F], w, h); this.b = this.target([gl.RGBA16F], w, h); this.back = this.target([gl.RGBA16F], w, h); this.hdr = this.target([gl.RGBA16F], w, h);
    this.mips = []; for (let i = 1; i <= 7; i++) { const a = Math.max(2, w >> i), b = Math.max(2, h >> i); this.mips.push([this.target([gl.RGBA16F], a, b, true), this.target([gl.RGBA16F], a, b, true)]); }
    this.sparks = gl.createBuffer();
    const x = (() => { let v = 1.1; for (let i = 0; i < 60; i++) v = (1 + v) ** (1 / 10); return v; })(); this.alpha = Array.from({ length: 9 }, (_, i) => (1 / x) ** (i + 1) % 1);
  }
  tex(w, h, fmt, data, linear) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, gl.RGBA, fmt === gl.RGBA16F ? gl.HALF_FLOAT : gl.FLOAT, data || null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, linear ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, linear ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
  photo(im, clamp) { const gl = this.gl, t = gl.createTexture(), w = clamp ? gl.CLAMP_TO_EDGE : gl.MIRRORED_REPEAT; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, w], [gl.TEXTURE_WRAP_T, w]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
  target(fmts, w, h, linear) { const gl = this.gl, f = gl.createFramebuffer(), tex = fmts.map((x) => this.tex(w, h, x, null, linear)); gl.bindFramebuffer(gl.FRAMEBUFFER, f); tex.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('No picture buffer'); return { f, tex, w, h }; }
  prog(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('Shader: ' + gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Shader link: ' + gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace(/\[0\]$/, ''); u[k] = [gl.getUniformLocation(p, a.name), a.type, a.size]; }
    return { p, u };
  }
  /** Sets uniforms by name; numbers, vectors, arrays of vectors and textures. */
  use(pr, vals) {
    const gl = this.gl; gl.useProgram(pr.p); let unit = 0;
    for (const [k, v] of Object.entries(vals)) {
      const e = pr.u[k]; if (!e || (Array.isArray(v) && !v.length)) continue; const [loc, type] = e, flat = Array.isArray(v) ? v.flat(2) : v;
      if (type === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(loc, unit++); }
      else if (type === gl.INT || type === gl.BOOL) Array.isArray(v) ? gl.uniform1iv(loc, flat) : gl.uniform1i(loc, +v);
      else if (type === gl.FLOAT) Array.isArray(v) ? gl.uniform1fv(loc, flat) : gl.uniform1f(loc, v);
      else gl[{ [gl.FLOAT_VEC2]: 'uniform2fv', [gl.FLOAT_VEC3]: 'uniform3fv', [gl.FLOAT_VEC4]: 'uniform4fv' }[type]](loc, flat);
    }
  }
  draw(target) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.f : null); gl.viewport(0, 0, target ? target.w : this.w, target ? target.h : this.h); gl.drawArrays(gl.TRIANGLES, 0, 3); }

  /** One moment of the film. shutter is in seconds and centred on t. */
  begin(t, shutter, frame) { const gl = this.gl; this.t = t; this.shutter = shutter; this.frame = frame; this.n = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, this.acc.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.still = this.s.pose(t); this.refresh(); }
  refresh() {
    const gl = this.gl, k = this.shutter ? this.copies : Math.min(1, this.copies), nodes = [], tris = []; this.liveRoots = []; if (!k) return;
    for (let j = 0; j < k; j++) { const tr = buildTree(this.live.map((l) => l.make(this.t + ((j + .5) / k - .5) * this.shutter)), this.nodeBase + nodes.length / 16, this.triBase + tris.length); for (const v of tr.nodes) nodes.push(v); for (const v of tr.tris) tris.push(v); this.liveRoots.push(tr.roots); }
    const n = nodes.length / 16, m = tris.length; if (n > this.room.nodes || m > this.room.tris) throw new Error(`The changing shapes need more room: ${n} of ${this.room.nodes} nodes, ${m} of ${this.room.tris} triangles`);
    const put = (tex, row, texels, fn, data) => { const H = Math.ceil(texels / 2048), d = new Float32Array(2048 * H * 4); fn(d, data); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, 2048, H, gl.RGBA, gl.FLOAT, d); };
    put(this.nodes, this.nodeBase / 512, n * 4, this.cells.nodes, nodes); put(this.tris, this.triBase * 3 / 2048, m * 3, this.cells.tris, tris); put(this.attr, this.triBase * 4 / 2048, m * 4, this.cells.attr, tris);
  }
  pass() {
    const gl = this.gl, s = this.s, i = this.n, k = this.liveRoots.length, rnd = (n) => (n * 0.6180339887 + .31) % 1, at = this.t + ((k > 1 ? (i % k + rnd(Math.floor(i / k))) / k : rnd(i)) - .5) * this.shutter, q = this.shutter ? s.pose(at) : this.still, c = q.cam, R = this.tree.roots.slice();
    if (k) this.live.forEach((l, j) => { R[l.obj] = this.liveRoots[i % k][j]; });
    if (R.length > MAXOBJ || q.place.length !== R.length) throw new Error(`${R.length} objects, ${q.place.length} places, room for ${MAXOBJ}`);
    const inv = q.place.flatMap((m) => M.inv(m)), quads = q.quads;
    this.use(this.pTrace, {
      uNodes: this.nodes, uTris: this.tris, uAttr: this.attr, uCapiz: this.pic.capiz, uPaper: this.pic.paper, uWood: this.pic.wood || this.pic.paper, uLinen: this.pic.linen || this.pic.paper,
      uRes: [this.w, this.h], uPass: i, uFrame: this.frame, uBounces: s.bounces || 6, uAlpha: this.alpha, uCamP: c.p, uCamR: [1, 0, 0], uCamU: [0, 0, 1], uCamF: [0, 1, 0], uTan: c.tan, uFocus: c.focus, uLens: c.lens,
      uObjN: R.length, uRoot: R.map((r, k) => (q.on[k] === false ? -999999 : r)), uInv: inv, uSphN: q.lamps.length, uSph: q.lamps.map((l) => [...l.at, l.r]), uSphI: q.lamps.map((l) => V.mul(l.rgb, l.watt / (4 * Math.PI))),
      uQuadN: quads.length, uQc: quads.map((l) => l.c), uQu: quads.map((l) => l.u), uQv: quads.map((l) => l.v), uQn: quads.map((l) => l.n), uQl: quads.map((l) => l.l), uQs: quads.map((l) => l.s), uQk: quads.map((l) => (l.small ? 1 : 0)),
      uBulbN: q.bulbs.length, uBulb: q.bulbs, uBulbL: s.bulb.rgb.map((v) => v * s.bulb.gain), uBulbI: s.bulb.rgb.map((v) => v * s.bulb.gain * Math.PI * s.bulb.r ** 2),
      uFarN: (q.far || []).length, uFar: (q.far || []).map((l) => [...l.at, l.r]), uFarI: (q.far || []).map((l) => V.mul(l.rgb, l.watt)), uTime: q.clock || 0, uClear: s.clear || 0, uPlate: this.pic.back, uPlateAt: [...s.back.at, s.back.width, s.back.far], uPlateGain: s.back.mirror || 0, uPlateTint: s.back.tint,
      uPane: s.look.panes || [], uInk: s.look.inks, uRibbon: s.look.ribbon, uZenith: s.sky.zenith, uHorizon: s.sky.horizon, uGround: s.sky.ground, uFilm: s.pearl,
    });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); this.draw(this.acc); gl.disable(gl.BLEND); this.n++;
  }
  /** Adds passes and waits for the card, so the computer stays usable and the driver never times out. */
  passes(n) { const gl = this.gl, t = performance.now(), px = new Float32Array(4); for (let i = 0; i < n; i++) { this.pass(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.acc.f); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px); } const e = gl.getError(); if (e) throw new Error('Graphics error ' + e); return Math.round((performance.now() - t) / n); }

  /** Takes the last grain out, adds the view outside, the glow of the lens and the colour of the print. */
  develop({ clean = 3, cutout = false } = {}) {
    const gl = this.gl, s = this.s, q = this.still, c = q.cam, N = this.n, [col, alb, nor] = this.acc.tex, g = s.grade; gl.disable(gl.BLEND);
    let src = col, dst = this.a; const steps = [1, 2, 4, 8, 16].slice(0, clean);
    if (!steps.length) steps.push(0);
    steps.forEach((st, i) => { this.use(this.pSmooth, { uCol: src, uAlb: alb, uNor: nor, uN: N, uStep: st, uK: clean ? g.keep * (1 + i * .8) : 1e6, uFirst: i === 0 }); this.draw(dst); src = dst.tex[0]; dst = dst === this.a ? this.b : this.a; });
    this.use(this.pBack, { uPhoto: this.pic.back, uRes: [this.w, this.h], uCamP: c.p, uTan: c.tan, uBlur: s.back.blur, uGain: s.back.gain, uLift: s.back.lift, uPlane: [...s.back.at, s.back.width, s.back.far], uGrade: s.back.tint, uPaint: s.back.paint ? 1 : 0, uTop: (s.back.paint || [[0, 0, 0]])[0], uMid: (s.back.paint || [0, [0, 0, 0]])[1], uLow: (s.back.paint || [0, 0, [0, 0, 0]])[2], uGlow: V.mul(s.back.glow || [0, 0, 0], q.sun ? q.sun[1] : 1), uGlowAt: q.sun ? [s.back.glowAt[0], q.sun[0], ...s.back.glowAt.slice(2)] : s.back.glowAt || [0, .5, 1, 1] }); this.draw(this.back);
    const pxu = this.h / (2 * c.tan * c.focus), sp = q.sparks.map((l) => { const d = l.at[1] - c.p[1], r = Math.max((l.least || 1.2) * this.w / 720, c.lens * (d - c.focus) / d * pxu * s.back.bokeh * (l.soft === undefined ? 1 : l.soft)), own = l.r * c.focus / d * pxu, k = Math.min(1.5, (own / r) ** 2); return [(l.at[0] - c.p[0]) / (d * c.tan * this.w / this.h), (l.at[2] - c.p[2]) / (d * c.tan), r, 0, ...V.mul(l.rgb, l.gain * k * l.on), 1]; });
    if (sp.length) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.sparks); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sp.flat()), gl.DYNAMIC_DRAW); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); }
      this.use(this.pSpark, { uRes: [this.w, this.h] }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindFramebuffer(gl.FRAMEBUFFER, this.back.f); gl.viewport(0, 0, this.w, this.h); gl.drawArrays(gl.POINTS, 0, sp.length); gl.disable(gl.BLEND); gl.disableVertexAttribArray(0); gl.disableVertexAttribArray(1);
    }
    this.use(this.pJoin, { uCol: src, uAcc: col, uBack: this.back.tex[0], uN: N, uCut: cutout }); this.draw(this.hdr);
    gl.bindTexture(gl.TEXTURE_2D, this.hdr.tex[0]); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    let from = this.hdr; this.mips.forEach(([d], i) => { this.use(this.pDown, { uTex: from.tex[0], uPx: [1 / from.w, 1 / from.h], uFirst: i === 0 }); this.draw(d); from = d; });
    let up = this.mips[this.mips.length - 1][0]; for (let i = this.mips.length - 2; i >= 0; i--) { const [d, u] = this.mips[i]; this.use(this.pUp, { uTex: up.tex[0], uBase: d.tex[0], uPx: [1 / u.w, 1 / u.h], uMix: g.spread }); this.draw(u); up = u; }
    this.use(this.pPrint, { uHdr: this.hdr.tex[0], uBloom: up.tex[0], uRes: [this.w, this.h], uBloomK: g.bloom, uExposure: g.exposure, uContrast: g.contrast, uSat: g.saturation, uVignette: g.vignette, uWarm: g.warm, uVivid: g.vivid ? 1 : 0, uFrame: this.frame % 64 }); this.draw(null);
    return cutout ? this.cut() : this.cv.toDataURL('image/png');
  }

  /** The print with its background taken away, as a PNG with transparency. */
  cut() {
    const gl = this.gl, w = this.w, h = this.h, px = new Float32Array(w * h * 4), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(this.cv, 0, 0); const im = g.getImageData(0, 0, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.acc.f); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, px); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) im.data[(y * w + x) * 4 + 3] = Math.round(255 * Math.min(1, px[((h - 1 - y) * w + x) * 4 + 3] / this.n));
    g.putImageData(im, 0, 0); return c.toDataURL('image/png');
  }

  /** Where a flat rectangle of an object lies in the picture: top left, top right, bottom right, bottom left, 0…1, y down. side -1 is the back. */
  quadAt(t, obj, [x0, zt, x1, zb, y], side = 1, when = null) {
    if (when && !when(t)) return null;
    const q = this.s.pose(t), m = q.place[obj], c = q.cam, face = V.unit(M.dir(m, [0, -side, 0])); if (side < 0) [x0, x1] = [x1, x0]; const mid = M.at(m, [(x0 + x1) / 2, y, (zt + zb) / 2]); if (V.dot(face, V.unit(V.sub(c.p, mid))) < .06 || q.on[obj] === false) return null;
    return [[x0, zt], [x1, zt], [x1, zb], [x0, zb]].flatMap(([x, z]) => { const p = V.sub(M.at(m, [x, y, z]), c.p); return [.5 + p[0] / (p[1] * c.tan * this.w / this.h) / 2, .5 - p[2] / (p[1] * c.tan) / 2].map((v) => +v.toFixed(4)); });
  }

  /** The edge of something that stands in front of the paper (an envelope's mouth), in picture shares: what is below it is hidden. */
  edgeAt(t, pts) { const c = this.s.pose(t).cam; return pts.flatMap((w) => { const p = V.sub(w, c.p); return [.5 + p[0] / (p[1] * c.tan * this.w / this.h) / 2, .5 - p[2] / (p[1] * c.tan) / 2].map((v) => +v.toFixed(3)); }); }

  /** Where every lamp is in the picture just taken, so the page can let them twinkle: [x, y, radius in picture widths, red, green, blue]. Lamps that something covers are left out. */
  lampsIn() {
    const gl = this.gl, q = this.still, c = q.cam, w = this.w, h = this.h, px = new Float32Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, this.acc.f); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, px);
    const at = (p) => { const d = V.sub(p, c.p); return [.5 + d[0] / (d[1] * c.tan * w / h) / 2, .5 - d[2] / (d[1] * c.tan) / 2, d[1]]; }, cover = (x, y) => (x < 0 || y < 0 || x >= 1 || y >= 1 ? 1 : px[(Math.floor((1 - y) * h) * w + Math.floor(x * w)) * 4 + 3] / this.n), n = (v) => +v.toFixed(4);
    const far = q.sparks.map((l) => { const [x, y, d] = at(l.at), r = Math.max(1.2, c.lens * (d - c.focus) / d * h / (2 * c.tan * c.focus) * this.s.back.bokeh) / w; return { x, y, r, l }; }).filter(({ x, y, r }) => ![[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => cover(x + a * r, y + b * r * w / h) > .03));
    return { bulbs: q.bulbs.map((b) => at(b).slice(0, 2).map(n)), far: far.map(({ x, y, r, l }) => [n(x), n(y), n(r), ...l.rgb.map((v) => Math.round(255 * Math.min(1, v) ** .4545))]) };
  }
}

/** A soft box: where it stands, what it looks at, its size in metres, its power in watts. */
function softBox(at, look, w, h, watt, rgb, spread = 180) {
  const n = V.unit(V.sub(look, at)), u = V.unit(V.cross(n, [0, 0, 1])), v = V.cross(u, n); return { c: at, u: V.mul(u, w / 2), v: V.mul(v, h / 2), n, l: V.mul(rgb, watt / (Math.PI * w * h)), s: spread >= 180 ? 1 : Math.cos(rad(spread / 2)) };
}
