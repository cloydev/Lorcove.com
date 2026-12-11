<?php
declare(strict_types=1);
/**
 * The moving preview a gallery card plays inside itself: the real page of a design with its sample names. The opening film
 * plays with the live words on it, the first page opens, then the storybook with the video inside and what flies out of it.
 * Recorded picture by picture on a clock of its own (timers, animations and films all follow it), so nothing can stutter.
 *   php -d extension=gd studio3d/previews.php <template-id> [baseUrl]      writes <art-dir>/preview.mp4 (480×600, silent, loops)
 */
if (PHP_SAPI !== 'cli') exit;
require dirname(__DIR__) . '/app/bootstrap.php';
require dirname(__DIR__) . '/tests/e2e/Cdp.php';

use Lorcove\Domain\GuestView;
use Lorcove\Domain\Story;
use Lorcove\Domain\Templates;
use Lorcove\Http\TemplateController;

if (Lorcove\Core\Config::isProduction()) exit("Local only.\n");
$id = $argv[1] ?? exit("See the top of this file for how to use it.\n"); $base = rtrim($argv[2] ?? 'http://localhost/lorcove', '/');
$def = Templates::definition($id); $art = LC_PUBLIC . '/assets/art/' . $def['art']['dir'];
$draft = TemplateController::previewPayload($id)['draft']; // the complete package, as in the full-screen preview
// The card is upright, but it shows the wide film: that is the camera of the card's own picture, so the clip starts where the picture is.
$one = $def; $L = $one['scene']['film']; foreach (['aspect', 'width', 'rest'] as $k) $one['scene']['film'][$k]['portrait'] = $L[$k]['landscape']; $q = $L['rest']['landscape']['settled']; $one['scene']['focus']['portrait'] = [($q[0] + $q[2] + $q[4] + $q[6]) / 4 - .225, 0, .45, 1]; $one['scene']['portrait'] = $one['scene']['landscape'];
foreach ($one['scene']['slots'] as &$sl) { $sl['rect']['portrait'] = $sl['rect']['landscape']; if (isset($sl['rectWithMedia']['landscape'])) $sl['rectWithMedia']['portrait'] = $sl['rectWithMedia']['landscape']; } unset($sl); if (isset($L['photo'])) $one['scene']['film']['photo']['rect']['portrait'] = $L['photo']['rect']['landscape'];
$dir = sys_get_temp_dir() . '/lc-preview-' . $id; @mkdir($dir); foreach (glob("$dir/*.png") ?: [] as $f) unlink($f);

$clock = <<<'JS'
(() => { // from now on time stands still; step(ms) moves it, and with it every timer, animation, frame and film
  let now = 1000, n = 1e9; const timers = new Map(), frames = new Map(), films = new Set(), real = window.setTimeout.bind(window), day = Date.now() - now, V = HTMLMediaElement.prototype;
  performance.now = () => now; Date.now = () => day + now;
  window.setTimeout = (f, ms, ...a) => { timers.set(++n, { at: now + Math.max(0, ms || 0), f, a }); return n; }; window.setInterval = (f, ms, ...a) => { timers.set(++n, { at: now + (ms || 4), f, a, every: Math.max(4, ms || 4) }); return n; }; window.clearTimeout = window.clearInterval = (i) => { timers.delete(i); };
  window.requestAnimationFrame = (f) => { frames.set(++n, f); return n; }; window.cancelAnimationFrame = (i) => { frames.delete(i); };
  V.play = function () { if (!this._on) { this._on = true; this._from = this.currentTime - now / 1000; films.add(this); Promise.resolve().then(() => this.dispatchEvent(new Event('playing'))); } return Promise.resolve(); };
  V.pause = function () { this._on = false; films.delete(this); }; Object.defineProperty(V, 'paused', { configurable: true, get() { return !this._on; } }); HTMLVideoElement.prototype.requestVideoFrameCallback = function (f) { this._cb = f; return 1; };
  const seek = (v, t) => new Promise((ok) => { const done = () => { v.removeEventListener('seeked', done); ok(); }; v.addEventListener('seeked', done); v.currentTime = t; real(done, 2500); });
  window.step = async (ms) => {
    now += ms;
    for (;;) { const due = [...timers].filter(([, t]) => t.at <= now).sort((a, b) => a[1].at - b[1].at)[0]; if (!due) break; const [i, t] = due; if (t.every) t.at += t.every; else timers.delete(i); t.f(...t.a); await null; }
    for (const v of [...films]) {
      const d = v.duration, fps = /\/library\//.test(v.currentSrc || v.src) ? 25 : 30; if (!(d > 0)) continue; let t = now / 1000 + v._from; const end = !v.loop && t >= d; if (v.loop) t %= d;
      const k = Math.min(Math.round(d * fps) - 1, Math.floor(t * fps + 1e-4)); await seek(v, (k + 0.5) / fps); const cb = v._cb; v._cb = null; if (cb) cb(now, { mediaTime: k / fps }); if (end) { v._on = false; films.delete(v); v.dispatchEvent(new Event('ended')); }
    }
    const run = [...frames.values()]; frames.clear(); run.forEach((f) => f(now)); for (let i = 0; i < 12; i++) await null;
    for (const a of document.getAnimations()) {
      if (a._own === undefined) { if (a.playState !== 'running') continue; a._own = now; a.pause(); } // what the page itself holds still stays still
      const t = now - a._own, end = a.effect.getComputedTiming().endTime; try { if (t >= end - 0.5) a.finish(); else a.currentTime = t; } catch { /* it has gone */ }
    }
    for (let i = 0; i < 12; i++) await null;
  };
})();
JS;
$b = new Cdp(null, null, '--use-angle=d3d11 --ignore-gpu-blocklist --autoplay-policy=no-user-gesture-required');
try {
    $p = $b->newPage($b->newContext(), 360, 450, false); $p->viewport(360, 450, false, 4 / 3); $p->goto("$base/help"); $p->sleep(0.3);
    $p->eval('(async () => {
        const src = document.querySelector("script[type=module]").src.replace(/\/js\/.*/, "/js/"), [{ Scene }, { applyTheme, renderBlocks, storyOf }, { startCountdowns }, { Story }] = await Promise.all(["scene", "content", "countdown", "story"].map((x) => import(src + "renderer/" + x + ".js")));
        for (const f of ["guest", "story"]) await new Promise((r) => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = src.replace(/js\/$/, `css/${f}.css`); l.onload = r; document.head.append(l); });
        const t = ' . json_encode(Templates::client($one), JSON_UNESCAPED_UNICODE) . ', draft = ' . json_encode($draft, JSON_UNESCAPED_UNICODE) . ', media = ' . json_encode(GuestView::media($def, $draft, null), JSON_FORCE_OBJECT | JSON_UNESCAPED_UNICODE) . ', book = ' . json_encode(Story::scene(Story::defaults($def)['look']), JSON_UNESCAPED_UNICODE) . ';
        document.documentElement.style.cssText = "overflow: hidden; scroll-behavior: auto"; document.body.classList.add("pv-open"); document.body.innerHTML = \'<div id="pg" style="position:fixed;inset:0;z-index:1;overflow:hidden"><div class="g-root opened g-flow"><section class="stage" id="t" style="height:450px;min-height:0"></section><div class="g-sections"><div class="g-col"></div></div></div></div>\';
        const root = document.querySelector(".g-root"), col = document.querySelector(".g-col"), pg = document.querySelector("#pg"); applyTheme(root, t, draft); col.append(...renderBlocks(t, draft, media, { interactive: true })); startCountdowns(col);
        const look = document.createElement("style"); look.textContent = "#t .slot { --u: .56cqw !important; gap: .4cqw !important } #t .print-photo { border-radius: .7cqw !important }"; document.head.append(look);
        class Wide extends Scene { currentAspect() { return "landscape"; } } window.S = new Wide(document.querySelector("#t"), { template: t, draft, media, mode: "preview" }); await document.fonts.ready; await S.prepare(true); const v = S.video; if (v.readyState < 4) await new Promise((r) => { v.oncanplaythrough = r; v.load(); }); S.fit();
        for (const im of document.images) { im.loading = "eager"; try { await im.decode(); } catch {} }
        window.tell = () => { window.L = new Story(col.parentElement, { template: t, draft, media, story: storyOf(t, draft), book, root: pg, low: false }).mount(); return L.leaves.map((p) => p.el.dataset.page + ":" + p.open).join(" "); };
        window.placeOf = (p) => { const r = (p.stage || p.leaf).getBoundingClientRect(); return pg.scrollTop + r.top - (p.stage ? 0 : Math.max(18, (450 - r.height) / 2)); };
        await new Promise((r) => setTimeout(r, 500)); return true;
    })()');
    $p->eval($clock . ' true;'); echo $id, ': ', $p->eval('tell()'), "\n";
    $n = 0;
    $shot = function (string $js = '') use ($p, &$n, $dir): void {
        $p->eval("(async () => { $js; await step(1000 / 30); return true; })()"); $file = sprintf('%s/%04d.png', $dir, ++$n);
        for ($try = 0; $try < 8; $try++) { // now and then the browser hands over a picture with a piece missing (pure black): take it again
            $p->screenshot($file); $im = imagecreatefrompng($file); $black = 0; for ($x = 8; $x < imagesx($im); $x += 24) for ($y = 8; $y < imagesy($im); $y += 24) $black += (imagecolorat($im, $x, $y) & 0xFFFFFF) === 0 ? 1 : 0;
            if ($black < 4) return; $p->sleep(0.08);
        }
        throw new RuntimeException("Picture $n keeps a black patch.");
    };
    $until = function (string $js, int $most) use ($p, $shot): void { for ($k = 0; $k < $most && !$p->eval($js); $k++) $shot(); if ($k === $most) echo "  still waiting for: $js\n"; };
    $glide = function (string $page, int $frames) use ($p, $shot): void { // the place is read again at every picture: a page may still be growing
        $from = (float) $p->eval('document.querySelector("#pg").scrollTop');
        for ($k = 1; $k <= $frames; $k++) { $t = $k / $frames; $e = $t < .5 ? 4 * $t ** 3 : 1 - (-2 * $t + 2) ** 3 / 2; $shot("const to = placeOf(L.leaves.find((x) => x.el.dataset.page === '$page')); document.querySelector('#pg').scrollTop = $from + (to - $from) * $e"); }
    };
    $first = (string) $p->eval('(L.leaves.find((p) => p.open !== "book" && p.leaf.offsetParent) || {}).el.dataset.page'); $book = (string) $p->eval('(L.leaves.find((p) => p.open === "book") || { el: { dataset: {} } }).el.dataset.page || ""');
    for ($k = 0; $k < 8; $k++) $shot(); // a breath before it opens
    $p->eval('S.open(); true;'); $until('S.state === "settled"', 170); for ($k = 0; $k < 18; $k++) $shot(); // time to read the card
    $glide($first, 26); $until("L.leaves.find((x) => x.el.dataset.page === '$first').state === 'open'", 100); for ($k = 0; $k < 14; $k++) $shot();
    if ($book !== '') { $glide($book, 32); $until('L.leaves.find((x) => x.open === "book").state === "open"', 130); }
    $hold = 54; $fade = 12;
    for ($k = 1; $k <= $hold; $k++) { // the video in the scene runs, the birds leave, and the clip ends where it began
        if ($k === $hold - $fade) $p->eval('(async () => { const im = new Image(); im.src = ' . json_encode('data:image/png;base64,' . base64_encode((string) file_get_contents("$dir/0001.png"))) . '; await im.decode(); im.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:10000;opacity:0"; document.body.append(im); window.back = im; return true; })()');
        $x = max(0, $k - ($hold - $fade)) / $fade; $shot($x > 0 ? "back.style.opacity = $x" : '');
    }
    foreach ($p->errors() as $e) echo '  console: ', is_string($e) ? $e : json_encode($e), "\n";
} finally { $b->close(); }
$out = "$art/preview.mp4"; $crf = 25; $q = fn(string $f) => '"' . str_replace('/', DIRECTORY_SEPARATOR, $f) . '"';
do { // light enough for phone data
    $o = []; $crf++;
    exec('ffmpeg -y -loglevel error -framerate 30 -i ' . $q("$dir/%04d.png") . ' -vf "scale=480:600:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -preset veryslow -crf ' . $crf . ' -profile:v high -level 3.1 -g 60 -bf 3 -x264-params aq-mode=3:aq-strength=0.8 -colorspace bt709 -color_primaries bt709 -color_trc iec61966-2-1 -movflags +faststart -an -map_metadata -1 ' . $q($out) . ' 2>&1', $o, $code);
    if ($code) exit(implode("\n", $o) . "\n"); clearstatcache();
} while (filesize($out) > 600 * 1024 && $crf < 33);
if (!getenv('KEEP')) { foreach (glob("$dir/*.png") ?: [] as $f) unlink($f); @rmdir($dir); }
printf("%s preview: %d pictures, %.1f s, %d KB (crf %d)\n", $id, $n, $n / 30, filesize($out) / 1024, $crf);
