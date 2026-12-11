<?php
declare(strict_types=1);
/**
 * Plays Kilig Scanner in headless Chrome, as a guest would, and keeps a screenshot of every step.
 *   php tests/e2e/fun-scanner.php [url] [outdir] [width] [height] [free|denial]
 *   url: a design preview (default http://localhost/lorcove/templates/kilig-scanner) or a published link (use http:// locally)
 * Power on, three symptoms ticked (none with "denial"), the thumb on the scanner (let go once), the analysis, the
 * gauge, the decoded name, the prescription, a second opinion, the capsule, the end. "free" makes the end panel as
 * tall as a Free guest's, to check that the last words stay above it.
 * One Chrome at a time on this machine: it waits for storage/browser.lock to be free, holds it, and lets it go.
 */
if (PHP_SAPI !== 'cli') exit;
require __DIR__ . '/Cdp.php';
$url = ($argv[1] ?? '') ?: 'http://localhost/lorcove/templates/kilig-scanner';
$out = ($argv[2] ?? '') ?: sys_get_temp_dir() . '/lorcove-fun-scanner'; $w = (int) (($argv[3] ?? '') ?: 390); $h = (int) (($argv[4] ?? '') ?: 844); $mode = $argv[5] ?? '';
@mkdir($out, 0775, true);
array_map('unlink', glob("$out/*.png"));
$lock = dirname(__DIR__, 2) . '/storage/browser.lock';
for ($waited = 0; !clearstatcache(true, $lock) && is_file($lock); $waited += 5) {
    if ($waited === 0) echo 'Waiting for the browser: ', trim((string) @file_get_contents($lock)), "\n";
    if ($waited >= 900) exit("The browser is still taken after 15 minutes; try again later.\n");
    sleep(5);
}
file_put_contents($lock, 'tests/e2e/fun-scanner.php since ' . date('H:i:s'));
$b = new Cdp();
$failed = false;
try {
    $p = $b->newPage(null, $w, $h, $w < 900);
    $t0 = microtime(true);
    $p->goto($url); $p->sleep(2.5);
    $n = 0; $shot = function (string $name) use ($p, $out, &$n) { $n++; $f = sprintf('%s/%02d-%s.png', $out, $n, $name); $p->screenshot($f); };
    $vis = fn(string $sel) => "(() => { const e = document.querySelector(" . json_encode($sel) . "); if (!e || e.disabled) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); let a = e, o = 1; while (a) { o *= +getComputedStyle(a).opacity; a = a.parentElement; } return r.width > 0 && cs.visibility !== 'hidden' && o > 0.9; })()";
    $press = fn(string $sel, bool $down) => $p->eval("(() => { const e = document.querySelector(" . json_encode($sel) . "), r = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent('" . ($down ? 'pointerdown' : 'pointerup') . "', { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); return true; })()");
    if ($mode === 'free') $p->eval("document.head.append(Object.assign(document.createElement('style'), { textContent: '.pl-end { min-height: 46cqh; }' })); true");
    $shot('cover');
    $p->click('.pl-cover');
    $p->sleep(0.35); $shot('power-on'); $p->sleep(1.6); $shot('terminal');
    $p->waitFor($vis('.ks-sym .ks-go'), 20, 'symptoms'); $p->sleep(0.3); $shot('symptoms');
    if ($mode !== 'denial') { foreach ([0, 2, 3] as $i) { $p->eval("document.querySelectorAll('.ks-row')[$i].click(); true"); $p->sleep(0.25); } $shot('ticked'); }
    $p->click('.ks-sym .ks-go'); $p->sleep($mode === 'denial' ? 1.3 : 0.6); $shot('logged');
    $p->waitFor($vis('.ks-pad'), 15, 'pad'); $p->sleep(0.4); $shot('pad');
    $press('.ks-pad', true); $p->sleep(0.9); $shot('scanning'); $press('.ks-pad', false); $p->sleep(0.5); $shot('let-go');
    $press('.ks-pad', true); $p->sleep(1.6); $shot('scanning-2'); $p->sleep(1.2); $press('.ks-pad', false);
    $p->sleep(0.5); $shot('scanned');
    $p->waitFor("!!document.querySelector('.ks-ana')", 15, 'analysis'); $p->sleep(1.2); $shot('analysis'); $p->sleep(1.6); $shot('gauge');
    $p->waitFor($vis('.ks-ana .ks-go'), 20, 'find the cause'); $p->sleep(0.2); $shot('overload');
    $p->click('.ks-ana .ks-go');
    $p->waitFor("!!document.querySelector('.ks-cause')", 15, 'cause'); $p->sleep(1.0); $shot('roll'); $p->sleep(1.8); $shot('card');
    $p->waitFor($vis('.ks-cause .ks-go'), 20, 'see prescription'); $p->sleep(0.2); $shot('decoded');
    $p->click('.ks-cause .ks-go');
    $p->waitFor($vis('.ks-rx .ks-second'), 25, 'rx'); $p->sleep(0.3); $shot('rx');
    $p->click('.ks-rx .ks-second'); $p->sleep(1.6); $shot('opinion');
    $p->waitFor($vis('.ks-rx .ks-take.two'), 20, 'after opinion'); $p->sleep(0.2); $shot('after-opinion');
    $p->click('.ks-rx .ks-take.two'); $p->sleep(0.9); $shot('capsule'); $p->sleep(1.2); $shot('capsule-2');
    $p->waitFor("!!document.querySelector('.ks-moments') || !!document.querySelector('.ks-end')", 20, 'moments');
    $p->sleep(1.6); $shot('moments');
    $p->eval("Array.from({ length: 14 }).forEach(() => { const b = document.querySelector('.ks-moments .st-next'); if (b) b.click(); })");
    $p->waitFor("!!document.querySelector('.ks-end')", 20, 'end'); $p->sleep(2.6); $shot('end-words');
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
