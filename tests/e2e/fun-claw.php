<?php
declare(strict_types=1);
/**
 * Plays Love Claw in headless Chrome, as a guest would, and keeps a screenshot of every step.
 *   php tests/e2e/fun-claw.php [url] [outdir] [width] [height]
 *   url: a design preview (default http://localhost/lorcove/templates/love-claw) or a published link (use http:// locally)
 * Three tokens: a capsule that slips, the plush heart, a capsule; then every prize opened, a coupon redeemed, the end.
 * One Chrome at a time on this machine: it waits for storage/browser.lock to be free, holds it, and lets it go.
 */
if (PHP_SAPI !== 'cli') exit;
require __DIR__ . '/Cdp.php';
$url = ($argv[1] ?? '') ?: 'http://localhost/lorcove/templates/love-claw';
$out = ($argv[2] ?? '') ?: sys_get_temp_dir() . '/lorcove-fun-claw'; $w = (int) ($argv[3] ?? 390); $h = (int) ($argv[4] ?? 844);
@mkdir($out, 0775, true);
array_map('unlink', glob("$out/*.png"));
$lock = dirname(__DIR__, 2) . '/storage/browser.lock';
for ($waited = 0; !clearstatcache(true, $lock) && is_file($lock); $waited += 5) {
    if ($waited === 0) echo 'Waiting for the browser: ', trim((string) @file_get_contents($lock)), "\n";
    if ($waited >= 900) exit("The browser is still taken after 15 minutes; try again later.\n");
    sleep(5);
}
file_put_contents($lock, 'tests/e2e/fun-claw.php since ' . date('H:i:s'));
$b = new Cdp();
$failed = false;
try {
    $p = $b->newPage(null, $w, $h, $w < 900);
    $t0 = microtime(true);
    $p->goto($url); $p->sleep(2.5);
    $n = 0; $shot = function (string $name) use ($p, $out, &$n) { $n++; $p->screenshot(sprintf('%s/%02d-%s.png', $out, $n, $name)); };
    $vis = fn(string $sel) => "(() => { const e = document.querySelector(" . json_encode($sel) . "); if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && cs.visibility !== 'hidden' && +cs.opacity > 0.9; })()";
    $hint = "document.querySelector('.cw-hint')?.textContent";
    // aim the claw: a touch on the glass of the game (not the cover's), at x across its width
    $aim = fn(float $x) => $p->eval("(() => { const g = document.querySelector('.pl-stage .cw-glass'), r = g.getBoundingClientRect(); g.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.left + r.width * $x, clientY: r.top + r.height * 0.5, pointerId: 1, pointerType: 'touch', isPrimary: true })); return true; })()");
    $ready = "(() => { const d = document.querySelector('.cw-dropbtn'); return !!d && !d.disabled; })()";
    $shot('cover');
    $p->click('.pl-cover');
    $p->waitFor($vis('.cw-start'), 12, 'insert coins'); $p->sleep(0.6); $shot('intro');
    $p->click('.cw-start');
    $p->waitFor($ready, 10, 'drop ready'); $p->sleep(0.5); $shot('machine');
    foreach ([[0.47, 'capsule (slips)'], [0.68, 'the plush'], [0.47, 'a capsule']] as $i => [$x, $what]) {
        $p->waitFor($ready, 30, 'token ' . ($i + 1));
        $aim($x); $p->sleep(1.2); $shot('aim-' . ($i + 1));
        $p->click('.cw-dropbtn'); $p->sleep(1.3); $shot('down-' . ($i + 1));
        $p->sleep(1.4); $shot('grab-' . ($i + 1));
        $p->waitFor("(() => { const d = document.querySelector('.cw-dropbtn'); return (d && !d.disabled) || !!document.querySelector('.cw-open'); })()", 30, 'after token ' . ($i + 1));
        echo 'token ', $i + 1, " at $x ($what): “", $p->eval($hint), '” · in the tray: ', $p->eval("document.querySelectorAll('.cw-won > *').length"), "\n";
    }
    $p->waitFor($vis('.cw-open'), 20, 'open your prizes'); $p->sleep(0.5); $shot('won');
    $p->click('.cw-open');
    $k = 0;
    while (true) {
        $p->waitFor("!!document.querySelector('.cw-capbtn:not([disabled])') || !!document.querySelector('.cw-grand')", 12, 'capsule or grand');
        if ($p->eval("!!document.querySelector('.cw-grand')")) break;
        $k++; $p->sleep(0.9); $shot("capsule-$k");
        $p->click('.cw-capbtn:not([disabled])'); $p->sleep(0.5); $shot("opening-$k");
        $p->waitFor($vis('.cw-reveal .cw-next'), 10, 'next'); $p->sleep(0.3); $shot("coupon-$k");
        $p->click('.cw-reveal .cw-next'); $p->sleep(0.3);
    }
    $p->sleep(2.6); $shot('grand');
    $p->waitFor($vis('.cw-grand .cw-next'), 12, 'use a coupon'); $shot('grand-done');
    $p->click('.cw-grand .cw-next');
    $p->waitFor($vis('.cw-rd-list'), 10, 'redeem'); $p->sleep(0.6); $shot('redeem');
    $p->click('.cw-rd'); $p->sleep(1.0); $shot('redeemed');
    $p->waitFor($vis('.cw-redeem .cw-next'), 10, 'continue'); $p->click('.cw-redeem .cw-next');
    $p->waitFor("!!document.querySelector('.cw-moments') || !!document.querySelector('.cw-end')", 10, 'moments');
    $p->sleep(1.5); $shot('moments');
    $p->eval("Array.from({ length: 14 }).forEach(() => { const b = document.querySelector('.cw-moments .st-next'); if (b) b.click(); })");
    $p->waitFor("!!document.querySelector('.cw-end')", 20, 'end'); $p->sleep(5); $shot('end'); $p->sleep(3); $shot('end-panel');
    // the last words must stay above the end panel (on a Free guest link that panel is half the phone)
    echo 'last words clear of the panel: ', $p->eval("(() => { const c = document.querySelector('.cw-ebox').getBoundingClientRect(), e = document.querySelector('.cw-end .pl-end'); return e ? (c.bottom <= e.getBoundingClientRect().top + 1 ? 'yes' : 'NO') : 'no panel'; })()"), "\n";
    printf("walk took %.0fs\n", microtime(true) - $t0);
    $errs = $p->errors(); echo 'errors: ', $errs ? json_encode($errs, JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT) : 'none', "\n";
    $failed = (bool) $errs;
} catch (Throwable $e) {
    $failed = true;
    echo 'FAIL ', $e->getMessage(), "\n";
    if (isset($p)) { $p->screenshot("$out/zz-fail.png"); echo 'errors: ', json_encode($p->errors(), JSON_UNESCAPED_SLASHES), "\n"; try { echo 'hint: ', $p->eval($hint), "\n"; } catch (Throwable) {} }
} finally {
    $b->close();
    @unlink($lock);
}
echo "screenshots: $out\n";
exit($failed ? 1 : 0);
