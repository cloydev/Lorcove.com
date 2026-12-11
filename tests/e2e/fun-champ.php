<?php
declare(strict_types=1);
/**
 * Plays Countdown Champ in headless Chrome, as a guest would, and keeps a screenshot of every step.
 *   php tests/e2e/fun-champ.php [url] [outdir] [width] [height]
 *   url: a design preview (default http://localhost/lorcove/templates/countdown-champ) or a published link (use http:// locally)
 * Gloves on, ten punches on the bag (the tenth is the knockout), three fireworks, Finish, the fight poster.
 * One Chrome at a time on this machine: it waits for storage/browser.lock to be free, holds it, and lets it go.
 */
if (PHP_SAPI !== 'cli') exit;
require __DIR__ . '/Cdp.php';
$url = ($argv[1] ?? '') ?: 'http://localhost/lorcove/templates/countdown-champ';
$out = ($argv[2] ?? '') ?: sys_get_temp_dir() . '/lorcove-fun-champ'; $w = (int) (($argv[3] ?? '') ?: 390); $h = (int) (($argv[4] ?? '') ?: 844);
@mkdir($out, 0775, true);
array_map('unlink', glob("$out/*.png"));
$lock = dirname(__DIR__, 2) . '/storage/browser.lock';
for ($waited = 0; !clearstatcache(true, $lock) && is_file($lock); $waited += 5) {
    if ($waited === 0) echo 'Waiting for the browser: ', trim((string) @file_get_contents($lock)), "\n";
    if ($waited >= 900) exit("The browser is still taken after 15 minutes; try again later.\n");
    sleep(5);
}
file_put_contents($lock, 'tests/e2e/fun-champ.php since ' . date('H:i:s'));
$b = new Cdp();
$failed = false;
try {
    $p = $b->newPage(null, $w, $h, $w < 900);
    $t0 = microtime(true);
    $p->goto($url); $p->sleep(2.5);
    $n = 0; $shot = function (string $name) use ($p, $out, &$n) { $n++; $p->screenshot(sprintf('%s/%02d-%s.png', $out, $n, $name)); };
    $vis = fn(string $sel) => "(() => { const e = document.querySelector(" . json_encode($sel) . "); if (!e || e.disabled) return false; const r = e.getBoundingClientRect(); let a = e, o = 1; while (a) { o *= +getComputedStyle(a).opacity; a = a.parentElement; } return r.width > 0 && o > 0.9; })()";
    $text = fn(string $sel) => $p->eval("(() => { const e = document.querySelector(" . json_encode($sel) . "); return e ? e.textContent.trim().replace(/\\s+/g, ' ') : ''; })()");
    // a finger on the stage at (fx, fy) of its box: pointerdown on whatever is under that point
    $tap = fn(float $fx, float $fy) => $p->eval("(() => { const s = document.querySelector('.pl-stage').getBoundingClientRect(), x = s.left + s.width * $fx, y = s.top + s.height * $fy, t = document.elementFromPoint(x, y);"
        . " if (!t) return 'nothing'; t.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, isPrimary: true })); return String(t.className || t.tagName); })()");
    $still = fn(string $sel) => "(() => { const e = document.querySelector(" . json_encode($sel) . "); return !!e && e.getAnimations().every((a) => a.playState !== 'running'); })()";
    $shot('cover');
    $p->click('.pl-cover');
    $p->sleep(1.6); $shot('announcer');
    $p->waitFor("!!document.querySelector('.ch-card')", 10, 'challenger'); $p->sleep(1.0); $shot('challenger');
    $p->waitFor($vis('.ch-say'), 15, 'Champ talks'); $p->sleep(0.5); $shot('greet');
    $p->waitFor($vis('.ch-go'), 20, 'gloves on'); $p->sleep(0.2); $shot('gloves');
    $p->eval("window.__lt = []; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask' }); } catch (e) {} true");
    $p->click('.ch-go');
    $p->waitFor($vis('.ch-hint'), 10, 'the bag'); $p->waitFor($still('.ch-bag'), 5, 'bag settled'); $p->sleep(0.3); $shot('bag');
    echo 'announcer: ', $text('.ch-ann'), "\n";
    for ($k = 1; $k <= 9; $k++) {
        $hit = $tap(0.5, 0.62); if ($k === 1) echo "first tap landed on: $hit\n";
        if ($k === 3) { $p->sleep(0.12); $shot('punch'); }
        $p->sleep(0.28);
    }
    $p->sleep(0.5); echo 'bag says: ', $text('.ch-num:not(.gone)'), "\n"; $shot('one');
    $tap(0.5, 0.62); $p->sleep(0.45); $shot('ko');
    $p->waitFor("!!document.querySelector('.ch-ny')", 10, 'new year'); $p->sleep(1.2); $shot('new-year');
    echo 'board: ', $text('.ch-yr'), ' | badge: ', $text('.ch-hud small'), "\n";
    $p->waitFor("document.querySelector('.ch-hint span').textContent.includes('fireworks')", 12, 'fireworks hint'); $p->sleep(0.5); $shot('sky');
    foreach ([[0.28, 0.2], [0.72, 0.26], [0.5, 0.14]] as [$x, $y]) { $tap($x, $y); $p->sleep(0.35); }
    $p->sleep(0.45); $shot('fireworks');
    $p->waitFor($vis('.ch-go'), 6, 'finish'); $p->sleep(0.3); $shot('finish');
    $p->click('.ch-go');
    $p->waitFor("(document.querySelector('.ch-say') || {}).textContent.includes('champ')", 8, 'champ says'); $p->sleep(0.5); $shot('champ-says');
    $p->waitFor("!!document.querySelector('.ch-end')", 15, 'end'); $p->sleep(2.6); $shot('end-words'); $p->sleep(4.5); $shot('end');
    printf("walk took %.0fs · long tasks: %s\n", microtime(true) - $t0, json_encode($p->eval('window.__lt || []')));
    $errs = $p->errors(); echo 'errors: ', $errs ? json_encode($errs, JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT) : 'none', "\n";
    $failed = (bool) $errs;
} catch (Throwable $e) {
    $failed = true;
    echo 'FAIL ', $e->getMessage(), "\n";
    if (isset($p)) { $p->screenshot("$out/zz-fail.png"); echo 'errors: ', json_encode($p->errors(), JSON_UNESCAPED_SLASHES), "\n"; }
} finally {
    $b->close();
    @unlink($lock);
}
echo "screenshots: $out\n";
exit($failed ? 1 : 0);
