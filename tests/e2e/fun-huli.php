<?php
declare(strict_types=1);
/**
 * Plays Huli Ka! in headless Chrome, as a guest would, and keeps a screenshot of every step.
 * Watches the sky darken, reads the group chat, answers the evidence, taps ENHANCE three times, sees the hood come off and the storm clear, and reads the end.
 *   php tests/e2e/fun-huli.php [url] [outdir] [width] [height]
 *   url: a design preview (default http://localhost/lorcove/templates/huli-ka) or a published link (use http:// locally)
 * One Chrome at a time on this machine: it waits for storage/browser.lock to be free, holds it, and lets it go.
 */
if (PHP_SAPI !== 'cli') exit;
require __DIR__ . '/Cdp.php';
$url = ($argv[1] ?? '') ?: 'http://localhost/lorcove/templates/huli-ka';
$out = ($argv[2] ?? '') ?: sys_get_temp_dir() . '/lorcove-fun-huli'; $w = (int) (($argv[3] ?? '') ?: 390); $h = (int) (($argv[4] ?? '') ?: 844);
@mkdir($out, 0775, true);
array_map('unlink', glob("$out/*.png"));
$lock = dirname(__DIR__, 2) . '/storage/browser.lock';
for ($waited = 0; !clearstatcache(true, $lock) && is_file($lock); $waited += 5) {
    if ($waited === 0) echo 'Waiting for the browser: ', trim((string) @file_get_contents($lock)), "\n";
    if ($waited >= 900) exit("The browser is still taken after 15 minutes; try again later.\n");
    sleep(5);
}
file_put_contents($lock, 'tests/e2e/fun-huli.php since ' . date('H:i:s'));
$b = new Cdp();
$failed = false;
try {
    $p = $b->newPage(null, $w, $h, $w < 900);
    $t0 = microtime(true);
    $p->goto($url); $p->sleep(2.5);
    $n = 0; $shot = function (string $name) use ($p, $out, &$n) { $n++; $p->screenshot(sprintf('%s/%02d-%s.png', $out, $n, $name)); };
    $vis = fn(string $sel) => "(() => { const e = document.querySelector(" . json_encode($sel) . "); if (!e || e.disabled) return false; const r = e.getBoundingClientRect(); let a = e, o = 1; while (a) { o *= +getComputedStyle(a).opacity; a = a.parentElement; } return r.width > 0 && o > 0.9; })()";
    $text = fn(string $sel) => $p->eval("(() => { const e = document.querySelector(" . json_encode($sel) . "); return e ? e.textContent.trim().replace(/\\s+/g, ' ') : ''; })()");
    $shot('cover');
    $p->click('.pl-cover');
    $p->waitFor($vis('.hk-gloom .hk-go'), 15, 'gloom'); $p->sleep(0.4); $shot('gloom');
    $p->eval("window.__lt = []; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask' }); } catch (e) {} true");
    echo 'gloom: ', $text('.hk-t1'), ' | ', $text('.hk-t2'), "\n";
    $p->click('.hk-gloom .hk-go');
    $p->sleep(2.4); $shot('chat-typing');
    $p->waitFor($vis('.hk-gc .hk-go'), 20, 'chat'); $p->sleep(0.3); $shot('chat');
    echo 'chat: ', $text('.hk-gc-list'), "\n";
    $p->click('.hk-gc .hk-go');
    $p->waitFor($vis('.hk-pick'), 15, 'evidence'); $p->sleep(0.8); $shot('evidence');
    $p->click('.hk-pick[data-pick="hindi"]'); $p->sleep(0.4); $shot('defense');
    echo 'defense: ', $text('.hk-say'), "\n";
    for ($k = 1; $k <= 3; $k++) {
        $p->waitFor($vis('.hk-enh'), 10, "enhance $k"); $p->click('.hk-enh'); $p->sleep(0.3); $shot("enhance-$k-scan"); $p->sleep(0.8); $shot("enhance-$k");
    }
    $p->waitFor("!!document.querySelector('.hk-reveal')", 10, 'reveal'); $p->sleep(1.2); $shot('reveal');
    echo 'reveal: ', $text('.hk-reveal'), "\n";
    $p->waitFor($vis('.hk-ev .hk-go'), 15, 'not guilty'); $p->sleep(1.0); $shot('not-guilty');
    echo 'after: ', $text('.hk-line2'), ' | ', $text('.hk-stamp'), "\n";
    $p->click('.hk-ev .hk-go');
    $p->waitFor("!!document.querySelector('.hk-end')", 15, 'end'); $p->sleep(3.5); $shot('end-words'); $p->sleep(3.5); $shot('end');
    echo 'end: ', $text('.hk-ebox'), "\n";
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
