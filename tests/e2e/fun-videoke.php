<?php
declare(strict_types=1);
/**
 * Plays Videoke Para Sa'yo in headless Chrome, as a guest would, and keeps a screenshot of every step.
 * Dials a wrong key (ERR), then 1-4-3 and START, claps and swoons through the song, scores it (87, recount, 100), and reads the end.
 *   php tests/e2e/fun-videoke.php [url] [outdir] [width] [height]
 *   url: a design preview (default http://localhost/lorcove/templates/videoke-para-sayo) or a published link (use http:// locally)
 * One Chrome at a time on this machine: it waits for storage/browser.lock to be free, holds it, and lets it go.
 */
if (PHP_SAPI !== 'cli') exit;
require __DIR__ . '/Cdp.php';
$url = ($argv[1] ?? '') ?: 'http://localhost/lorcove/templates/videoke-para-sayo';
$out = ($argv[2] ?? '') ?: sys_get_temp_dir() . '/lorcove-fun-videoke'; $w = (int) (($argv[3] ?? '') ?: 390); $h = (int) (($argv[4] ?? '') ?: 844);
@mkdir($out, 0775, true);
array_map('unlink', glob("$out/*.png"));
$lock = dirname(__DIR__, 2) . '/storage/browser.lock';
for ($waited = 0; !clearstatcache(true, $lock) && is_file($lock); $waited += 5) {
    if ($waited === 0) echo 'Waiting for the browser: ', trim((string) @file_get_contents($lock)), "\n";
    if ($waited >= 900) exit("The browser is still taken after 15 minutes; try again later.\n");
    sleep(5);
}
file_put_contents($lock, 'tests/e2e/fun-videoke.php since ' . date('H:i:s'));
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
    $p->waitFor($vis('.vk-key[data-k="1"]'), 15, 'remote'); $p->sleep(0.6); $shot('dial');
    $p->eval("window.__lt = []; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask' }); } catch (e) {} true");
    $p->click('.vk-key[data-k="2"]'); $p->sleep(0.3); $shot('err');
    echo 'wrong key: ', $text('.vk-dial .vk-led'), ' | ', $text('.vk-hint'), "\n";
    $p->sleep(1.0);
    foreach (['1', '4', '3'] as $k) { $p->click(".vk-key[data-k=\"$k\"]"); $p->sleep(0.25); }
    $shot('dialed'); echo 'dialed: ', $text('.vk-dial .vk-led'), "\n";
    $p->waitFor($vis('.vk-start'), 5, 'start on'); $p->click('.vk-start');
    $p->sleep(1.2); $shot('tv-on'); echo 'tv: ', $text('.vk-now'), "\n";
    $p->waitFor($vis('.vk-rx'), 15, 'song'); $p->sleep(1.2); $shot('sing');
    $p->eval("[...document.querySelectorAll('.vk-rx')].forEach((b, i) => { for (let k = 0; k <= i; k++) b.click(); }); true"); $p->sleep(0.4); $shot('reacting');
    echo 'lyrics: ', $text('.vk-lyrics'), "\n";
    $p->waitFor($vis('.vk-next'), 25, 'score button'); $p->sleep(0.3); $shot('score-btn'); $p->click('.vk-next');
    $p->waitFor("(() => { const n = document.querySelector('.vk-num'); return !!n && n.textContent.includes('87'); })()", 15, 'first score'); $p->sleep(0.2); $shot('score-87');
    $p->waitFor("(() => { const n = document.querySelector('.vk-num'); return !!n && n.textContent.includes('100'); })()", 15, 'recount'); $p->sleep(1.0); $shot('score-100');
    echo 'score: ', $text('.vk-num'), ' | ', $text('.vk-word'), ' | ', $text('.vk-sub'), "\n";
    $p->waitFor($vis('.vk-go'), 10, 'next'); $p->click('.vk-go');
    $p->waitFor("!!document.querySelector('.vk-ebox')", 15, 'end'); $p->sleep(3.0); $shot('end-words'); $p->sleep(3.5); $shot('end');
    echo 'end: ', $text('.vk-ebox'), "\n";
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
