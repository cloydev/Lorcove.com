<?php
declare(strict_types=1);
/**
 * Plays Sorry Na? in headless Chrome, as a guest would, and keeps a screenshot of every step.
 *   php tests/e2e/fun-sorry.php [url] [outdir] [width] [height] [free]
 *   url: a design preview (default http://localhost/lorcove/templates/sorry-na) or a published link (use http:// locally)
 * Wipe the fog, the signs, the mood meter up to "super galit", the peace offerings, the heart mended in gold, the
 * rainbow, the pinky promise, the end. "free" makes the end panel as tall as a Free guest's, to check that the
 * last words stay above it.
 * One Chrome at a time on this machine: it waits for storage/browser.lock to be free, holds it, and lets it go.
 */
if (PHP_SAPI !== 'cli') exit;
require __DIR__ . '/Cdp.php';
$url = ($argv[1] ?? '') ?: 'http://localhost/lorcove/templates/sorry-na';
$out = ($argv[2] ?? '') ?: sys_get_temp_dir() . '/lorcove-fun-sorry'; $w = (int) (($argv[3] ?? '') ?: 390); $h = (int) (($argv[4] ?? '') ?: 844); $free = ($argv[5] ?? '') === 'free';
@mkdir($out, 0775, true);
array_map('unlink', glob("$out/*.png"));
$lock = dirname(__DIR__, 2) . '/storage/browser.lock';
for ($waited = 0; !clearstatcache(true, $lock) && is_file($lock); $waited += 5) {
    if ($waited === 0) echo 'Waiting for the browser: ', trim((string) @file_get_contents($lock)), "\n";
    if ($waited >= 900) exit("The browser is still taken after 15 minutes; try again later.\n");
    sleep(5);
}
file_put_contents($lock, 'tests/e2e/fun-sorry.php since ' . date('H:i:s'));
$b = new Cdp();
$failed = false;
try {
    $p = $b->newPage(null, $w, $h, $w < 900);
    $t0 = microtime(true);
    $p->goto($url); $p->sleep(2.5);
    $n = 0; $shot = function (string $name) use ($p, $out, &$n) { $n++; $f = sprintf('%s/%02d-%s.png', $out, $n, $name); $p->screenshot($f); echo "shot $f\n"; };
    $vis = fn(string $sel) => "(() => { const e = document.querySelector(" . json_encode($sel) . "); if (!e || e.disabled) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && cs.visibility !== 'hidden' && +cs.opacity > 0.9; })()";
    // press and hold with a pointer (holdOn listens for pointerdown / pointerup on the element)
    $press = fn(string $sel, bool $down) => $p->eval("(() => { const e = document.querySelector(" . json_encode($sel) . "), r = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent('" . ($down ? 'pointerdown' : 'pointerup') . "', { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); return true; })()");
    if ($free) $p->eval("document.head.append(Object.assign(document.createElement('style'), { textContent: '.pl-end { min-height: 46cqh; }' })); true");
    $shot('cover');
    $p->click('.pl-cover');
    $p->sleep(0.5); $shot('fog');
    $p->waitFor($vis('.so-hint'), 12, 'wipe hint'); $p->sleep(0.5); $shot('hint');
    // a finger wiping the glass: rows back and forth, a little at a time
    $rows = 9;
    for ($r = 0; $r < $rows; $r++) {
        $done = $p->eval("(() => document.querySelector('canvas.so-fog') === null || !document.querySelector('.so-hint') || document.querySelector('.so-hint').disabled)()");
        if ($done) { echo "fog finished after $r rows\n"; break; }
        $y = 0.2 + 0.7 * $r / ($rows - 1); $from = $r % 2 ? 0.92 : 0.08; $to = 1 - $from;
        $p->eval("(() => { const c = document.querySelector('canvas.so-fog'); if (!c) return 0; const b = c.getBoundingClientRect(); const at = (fx, fy) => ({ bubbles: true, cancelable: true, pointerId: 3, pointerType: 'touch', clientX: b.left + b.width * fx, clientY: b.top + b.height * fy });
          c.dispatchEvent(new PointerEvent('pointerdown', at($from, $y)));
          for (let i = 1; i <= 24; i++) c.dispatchEvent(new PointerEvent('pointermove', at($from + ($to - $from) * i / 24, $y + 0.03 * Math.sin(i / 3))));
          c.dispatchEvent(new PointerEvent('pointerup', at($to, $y))); return 1; })()");
        $p->sleep(0.32);
        if ($r === 3) $shot('wiping');
    }
    $p->sleep(1.4); $shot('clear');
    $p->sleep(2.2); $shot('sign-2');
    $p->waitFor($vis('.so-out .so-go'), 15, 'hmph'); $p->sleep(0.3); $shot('signs-done');
    $p->click('.so-out .so-go');
    $p->waitFor($vis('.so-meter .so-go'), 12, 'meter'); $p->sleep(0.3); $shot('meter');
    $p->eval("(() => { const r = document.querySelector('.so-range'); r.value = '3'; r.dispatchEvent(new Event('input', { bubbles: true })); return 1; })()");
    $p->sleep(0.25); $shot('galit-flash'); $p->sleep(0.9); $shot('galit');
    $p->eval("(() => { const r = document.querySelector('.so-range'); r.value = '4'; r.dispatchEvent(new Event('input', { bubbles: true })); return 1; })()");
    $p->sleep(0.3); $shot('crack'); $p->sleep(1.2); $shot('super-galit');
    $p->click('.so-meter .so-go');
    $p->sleep(0.8); $shot('reply');
    // offers: refuse, take, refuse, take, take, take (super galit needs four)
    $k = 0;
    foreach (['no', 'yes', 'no', 'yes', 'yes', 'yes'] as $say) {
        $p->waitFor($vis('.so-offers .so-yes'), 15, "offer $k"); $p->sleep(0.3);
        if ($k === 0 || $k === 3) $shot("offer-$k");
        $p->click(".so-offers .so-$say"); $k++;
        $p->sleep(0.75); if ($k === 2 || $k === 4) $shot("after-$k-$say");
    }
    $p->sleep(0.4); $shot('offers-done');
    $p->waitFor("!!document.querySelector('.so-mend') && " . $vis('.so-heart'), 15, 'heart'); $p->sleep(1.0); $shot('heart');
    $press('.so-heart', true); $p->sleep(1.1); $shot('mending'); $press('.so-heart', false);
    $p->sleep(0.45); $shot('let-go');
    $press('.so-heart', true); $p->sleep(2.9); $press('.so-heart', false);
    $p->sleep(0.3); $shot('mended'); $p->sleep(1.2); $shot('mended-gold');
    $p->waitFor($vis('.so-mend .so-go'), 12, 'look outside'); $shot('look-outside');
    $p->click('.so-mend .so-go');
    $p->sleep(1.3); $shot('up-rain'); $p->sleep(1.4); $shot('rainbow');
    $p->waitFor($vis('.so-clear .so-yes'), 15, 'bati na'); $p->sleep(0.3); $shot('bati');
    $p->click('.so-clear .so-yes'); $p->sleep(0.5); $shot('hearts');
    $p->waitFor($vis('.so-seal'), 15, 'pinky'); $p->sleep(0.3); $shot('pinky');
    $press('.so-seal', true); $p->sleep(0.9); $shot('hooking'); $p->sleep(1.1); $press('.so-seal', false);
    $p->sleep(0.9); $shot('promise');
    $p->waitFor("!!document.querySelector('.so-moments') || !!document.querySelector('.so-end')", 12, 'moments');
    $p->sleep(1.6); $shot('moments');
    $p->eval("Array.from({ length: 14 }).forEach(() => { const b = document.querySelector('.so-moments .st-next'); if (b) b.click(); })");
    $p->waitFor("!!document.querySelector('.so-end')", 20, 'end'); $p->sleep(2.4); $shot('end-words');
    $p->sleep(4.5); $shot('end');
    printf("walk took %.0fs\n", microtime(true) - $t0);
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
