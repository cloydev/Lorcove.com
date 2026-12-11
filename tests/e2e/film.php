<?php
declare(strict_types=1);
/**
 * The film player (public/assets/js/renderer/scene.js) with a stand-in film: a plain card that swings down in
 * perspective, drawn here, so the true position of its corners is known in every frame. Proves that the live words stay
 * printed on the moving card, and that every way an opening can go wrong ends on the finished picture.
 *   php -d extension=gd tests/e2e/film.php [baseUrl] [outDir]      (needs ffmpeg; its files are removed afterwards)
 */
require dirname(__DIR__, 2) . '/app/bootstrap.php';
require __DIR__ . '/Cdp.php';

use Lorcove\Domain\Draft;
use Lorcove\Domain\Templates;

if (Lorcove\Core\Config::isProduction()) exit("Local only.\n");
$base = rtrim($argv[1] ?? 'http://localhost/lorcove', '/');
$out = $argv[2] ?? sys_get_temp_dir() . '/lorcove-film';
@mkdir($out, 0777, true);
$assert = function (bool $ok, string $what): void { if (!$ok) throw new RuntimeException($what); };
$results = [];
$step = function (string $label, callable $fn) use (&$results) {
    try { $note = $fn(); $results[] = 'ok'; echo "PASS  $label" . ($note ? " — $note" : '') . "\n"; }
    catch (Throwable $e) { $results[] = 'fail'; echo "FAIL  $label — " . $e->getMessage() . "\n"; throw $e; }
};

/* ── the stand-in film ── */
const FPS = 30, FRAMES = 48;
$art = LC_PUBLIC . '/assets/art/_film-test';
$clean = function () use ($art): void { foreach (glob("$art/{,f-portrait/,f-landscape/}*.*", GLOB_BRACE) ?: [] as $f) @unlink($f); @rmdir("$art/f-portrait"); @rmdir("$art/f-landscape"); @rmdir($art); };
$clean();
$quad = function (int $f, float $aspect): array { // a card hinged at its top edge, seen by a camera 4 units away
    $t = ($f - 1) / FPS; $a = deg2rad(80 * exp(-2.6 * $t) * cos(2 * M_PI * 1.1 * $t) * ($t < 1.5 ? 1 - ($t / 1.5) ** 3 : 0)); $yaw = deg2rad(16 * exp(-3 * $t) * ($t < 1.5 ? 1 - ($t / 1.5) ** 3 : 0));
    $w = 0.74 * ($aspect < 1 ? 1 : 0.36); $hh = $w * 0.66; $top = 0.1; $q = [];
    foreach ([[-$w / 2, 0], [$w / 2, 0], [$w / 2, $hh], [-$w / 2, $hh]] as [$x, $d]) {
        $y = $top + $d * cos($a); $z = $d * sin($a) + $x * sin($yaw); $xx = $x * cos($yaw); $k = 4 / (4 + $z * 3);
        array_push($q, round(0.5 + $xx * $k, 4), round(0.5 + $y * $k * $aspect, 4));
    }
    return $q;
};
foreach (['portrait' => [720, 1440, [360, 720, 1080]], 'landscape' => [1280, 720, [960, 1920]]] as $aspect => [$w, $h, $widths]) {
    mkdir("$art/f-$aspect", 0777, true);
    $quads = [];
    for ($f = 1; $f <= FRAMES; $f++) {
        $im = imagecreatetruecolor($w, $h); imagefill($im, 0, 0, imagecolorallocate($im, 24, 28, 54));
        $quads[] = $q = $quad($f, $w / $h); $p = []; foreach ($q as $i => $v) $p[] = (int) round($v * ($i % 2 ? $h : $w));
        imageantialias($im, true); imagefilledpolygon($im, $p, imagecolorallocate($im, 244, 235, 214)); imagepolygon($im, $p, imagecolorallocate($im, 190, 120, 40));
        imagepng($im, sprintf("%s/f-%s/f%04d.png", $art, $aspect, $f));
    }
    $cmd = fn(string $c) => exec("ffmpeg -y -loglevel error $c 2>&1", $o, $code) . ($code ? exit("ffmpeg: " . implode("\n", $o) . "\n") : '');
    $fw = $aspect === 'portrait' ? 720 : 1280;
    $cmd("-framerate " . FPS . " -start_number 1 -i \"$art/f-$aspect/f%04d.png\" -c:v libx264 -pix_fmt yuv420p -crf 20 -movflags +faststart \"$art/film--$aspect--$fw.mp4\"");
    foreach ($widths as $tw) foreach (['poster' => 1, 'still' => FRAMES] as $role => $f) $cmd(sprintf('-i "%s/f-%s/f%04d.png" -vf scale=%d:-2 -c:v libwebp -quality 85 "%s/%s--%s--%d.webp"', $art, $aspect, $f, $tw, $art, $role, $aspect, $tw));
    file_put_contents("$art/film--$aspect.json", json_encode(['fps' => FPS, 'frames' => FRAMES, 'faces' => ['settled' => $quads]])); // the paper's corners in every frame, as studio3d/render.php writes them
}

/* ── a design that uses it: checked and completed by the real compiler ── */
$def = json_decode((string) file_get_contents(LC_APP . '/templates/lilac-wishes.json'), true);
$def['art']['dir'] = '_film-test'; $def['variants'] = []; $def['effects'] = []; $def['align'] = 'center';
$def['scene'] = ['film' => ['aspect' => ['portrait' => 0.5, 'landscape' => 1.7778], 'width' => ['portrait' => 720, 'landscape' => 1280]],
    'focus' => ['portrait' => [0.08, 0.3, 0.84, 0.5], 'landscape' => [0.3, 0.3, 0.4, 0.5]], 'anchors' => [], 'ambient' => [],
    'slots' => ['card' => ['pose' => 'settled', 'tone' => 'paper', 'lines' => $def['scene']['slots']['card']['lines']]]];
$tmp = tempnam(sys_get_temp_dir(), 'lcf'); file_put_contents($tmp, json_encode($def));
$b = new Cdp(); $exit = 0;
try {
    $def = Templates::compile($tmp); $def['version'] = 1;
    $draft = Draft::sanitize($def, ['fields' => ['sender' => 'Ma. Concepción Ñiño-Dela Cruz']]);
    $boot = function ($p, string $extra = '') use ($def, $draft, $base): void {
        $p->goto("$base/help");
        $p->eval('(async () => {
            const src = document.querySelector("script[type=module]").src.replace(/\/js\/.*/, "/js/"), { Scene } = await import(src + "renderer/scene.js");
            await new Promise((r) => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = src.replace(/js\/$/, "css/guest.css"); l.onload = r; document.head.append(l); });
            document.body.innerHTML = \'<div class="g-root" style="position:fixed;inset:0;z-index:9"><section class="stage" id="t"></section></div>\';
            const t = ' . json_encode(Templates::client($def), JSON_UNESCAPED_UNICODE) . '; t.art.base = ' . json_encode(parse_url($base, PHP_URL_PATH) . '/assets/art/_film-test/') . ';
            ' . $extra . '
            window.S = new Scene(document.querySelector("#t"), { template: t, draft: ' . json_encode($draft, JSON_UNESCAPED_UNICODE) . ', media: { stock: {}, uploads: {} } });
            const el = S.slots.card; // four invisible points in the corners of the words: where the browser really puts them
            window.corners = () => { const r = S.scene.getBoundingClientRect(); return [...el.querySelectorAll("i.c")].flatMap((c) => { const b = c.getBoundingClientRect(); return [(b.left - r.left) / r.width, (b.top - r.top) / r.height]; }); };
            for (const s of ["left:0;top:0", "right:0;top:0", "right:0;bottom:0", "left:0;bottom:0"]) { const i = document.createElement("i"); i.className = "c"; i.style.cssText = "position:absolute;width:0;height:0;" + s; el.append(i); }
            window.seen = [];
            const print = S.print.bind(S); S.print = (i) => { print(i); seen.push([i, el.classList.contains("hidden") ? null : corners()]); };
            return true;
        })()');
    };
    $p = $b->newPage($b->newContext(), 360, 740);

    $step('closed: the first picture fills the phone and no words show', function () use ($p, $boot, $assert, $out) {
        $boot($p); $p->sleep(0.8);
        $r = $p->eval('(() => { const s = S.scene.getBoundingClientRect(), i = S.scene.querySelector(".poster"); return { w: s.width, h: s.height, shown: i.complete && i.naturalWidth > 0, words: getComputedStyle(S.slots.card).visibility }; })()');
        $assert($r['shown'] && $r['w'] >= 360 && $r['h'] >= 739 && $r['words'] === 'hidden', json_encode($r));
        $p->screenshot("$out/1-closed.png");
        return round($r['w']) . '×' . round($r['h']) . ' on 360×740';
    });

    $step('opening: the words stay on the moving card in every frame', function () use ($p, $assert, $quad, $out) {
        $p->eval('S.prepare().then(() => true)'); $p->sleep(0.6);
        $p->eval('(() => { S.open(); return true; })()');
        $p->sleep(0.42); $p->screenshot("$out/2-moving.png");
        $p->waitFor('S.state === "settled"', 8, 'settled');
        $seen = $p->eval('seen'); $worst = 0.0; $tilted = 0;
        foreach ($seen as [$i, $c]) {
            if (!$c) continue;
            $q = $quad(min(FRAMES, $i + 1), 0.5); $d = 0.0;
            foreach ($q as $k => $v) $d = max($d, abs($v - $c[$k]) * ($k % 2 ? 740 : 370));
            $worst = max($worst, $d);
            if (abs($q[4] - $q[2]) * 370 > 2) $tilted++; // really in perspective, not just sliding
        }
        $assert(count($seen) >= 20, 'only ' . count($seen) . ' frames printed'); $assert($tilted >= 8, "only $tilted frames in perspective"); $assert($worst < 1.6, sprintf('off by %.1f px', $worst));
        return sprintf('%d frames, %d in perspective, never more than %.1f px off the paper', count($seen), $tilted, $worst);
    });

    $step('settled: the sharp last picture, words upright and inside the card, film put away', function () use ($p, $assert, $quad, $out) {
        $p->sleep(0.6);
        $r = $p->eval('(() => ({ still: !S.still.classList.contains("off") && S.still.complete, film: S.video.classList.contains("off"), tf: S.slots.card.style.transform, c: corners(), text: S.slots.card.innerText }))()');
        $assert($r['still'] && $r['film'] && $r['tf'] === '', json_encode($r));
        foreach ($quad(FRAMES, 0.5) as $k => $v) $assert(abs($v - $r['c'][$k]) * 740 < 1.6, 'the words moved when the picture settled');
        $assert(mb_stripos($r['text'], 'Concepción') !== false, $r['text']);
        $p->screenshot("$out/3-settled.png");
        return str_replace("\n", ' / ', trim($r['text']));
    });

    $step('watch again, skip, and watch again', function () use ($p, $assert) {
        $p->eval('(() => { seen.length = 0; S.replay(); return true; })()');
        $p->waitFor('S.state === "opening" && seen.length > 4', 5, 'playing again');
        $p->eval('(() => { S.skip(); return true; })()');
        $assert($p->eval('S.state') === 'settled' && $p->eval('S.video.paused') === true, 'skip did not settle');
        $p->sleep(0.4); $p->eval('(() => { seen.length = 0; S.replay(); return true; })()');
        $p->waitFor('S.state === "settled" && seen.length > 15', 8, 'second replay');
        return 'skip ends on the finished card at once; replay plays to the end';
    });

    $step('a turned phone gets the wide picture', function () use ($p, $assert) {
        $p->viewport(780, 360, true, 2); $p->sleep(1.2);
        $r = $p->eval('(() => { const i = S.still; return { src: i.currentSrc, on: !i.classList.contains("off"), w: S.scene.getBoundingClientRect().width }; })()');
        $assert(str_contains($r['src'], '--landscape--') && $r['on'] && $r['w'] >= 640, json_encode($r));
        return basename($r['src']);
    });

    $step('no film (missing file): the finished card appears instead of a dead page', function () use ($b, $boot, $assert) {
        $x = $b->newPage($b->newContext(), 360, 740);
        $boot($x, 't.scene.film.width.portrait = 999;');
        $x->eval('(() => { window.t0 = performance.now(); S.open(); return true; })()');
        $x->waitFor('S.state === "settled"', 6, 'settled without a film');
        $ms = (int) $x->eval('performance.now() - t0');
        $assert($x->eval('!S.still.classList.contains("off") && getComputedStyle(S.slots.card).visibility === "visible"'), 'nothing to see');
        return "after $ms ms";
    });

    $step('reduced motion: no film is even downloaded', function () use ($b, $boot, $assert) {
        $x = $b->newPage($b->newContext(), 360, 740);
        $b->call('Emulation.setEmulatedMedia', ['features' => [['name' => 'prefers-reduced-motion', 'value' => 'reduce']]], $x->sid);
        $boot($x);
        $x->eval('S.prepare().then(() => S.settleNow()).then(() => true)'); $x->sleep(0.5);
        $assert($x->eval('S.state === "settled" && S.video === null && !S.still.classList.contains("off")') === true, 'a film was prepared');
        return 'only the finished picture';
    });
} catch (Throwable $e) {
    $exit = 1;
    if (!in_array('fail', $results, true)) echo 'FAIL  ', $e->getMessage(), ' (', basename($e->getFile()), ':', $e->getLine(), ")\n";
} finally {
    $b->close(); @unlink($tmp); $clean();
}
echo 'Done: ' . count(array_keys($results, 'ok', true)) . ' of ' . count($results) . ' checks. Screenshots in ' . $out . (is_dir($art) ? " (test art left behind: $art)" : '') . "\n";
exit($exit);
