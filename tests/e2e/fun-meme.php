<?php
declare(strict_types=1);
/**
 * Plays Meme Tayo in headless Chrome, as a guest would, and keeps a screenshot of every step.
 *   php tests/e2e/fun-meme.php [url] [outdir] [width] [height]
 *   url: a design preview (default http://localhost/lorcove/templates/meme-tayo) or a published link (use http:// locally)
 * Opens the dump, taps each meme's twist (the macro, nobody, reality, a tier, three stars), reacts to each, reads the verdict and the end.
 * One Chrome at a time on this machine: it waits for storage/browser.lock to be free, holds it, and lets it go.
 */
if (PHP_SAPI !== 'cli') exit;
require __DIR__ . '/Cdp.php';
$url = ($argv[1] ?? '') ?: 'http://localhost/lorcove/templates/meme-tayo';
$out = ($argv[2] ?? '') ?: sys_get_temp_dir() . '/lorcove-fun-meme'; $w = (int) (($argv[3] ?? '') ?: 390); $h = (int) (($argv[4] ?? '') ?: 844);
@mkdir($out, 0775, true);
array_map('unlink', glob("$out/*.png"));
$lock = dirname(__DIR__, 2) . '/storage/browser.lock';
for ($waited = 0; !clearstatcache(true, $lock) && is_file($lock); $waited += 5) {
    if ($waited === 0) echo 'Waiting for the browser: ', trim((string) @file_get_contents($lock)), "\n";
    if ($waited >= 900) exit("The browser is still taken after 15 minutes; try again later.\n");
    sleep(5);
}
file_put_contents($lock, 'tests/e2e/fun-meme.php since ' . date('H:i:s'));
$b = new Cdp();
$failed = false;
try {
    $p = $b->newPage(null, $w, $h, $w < 900);
    $t0 = microtime(true);
    $p->goto($url); $p->sleep(2.5);
    $n = 0; $shot = function (string $name) use ($p, $out, &$n) { $n++; $p->screenshot(sprintf('%s/%02d-%s.png', $out, $n, $name)); };
    $vis = fn(string $sel) => "(() => { const e = document.querySelector(" . json_encode($sel) . "); if (!e || e.disabled) return false; const r = e.getBoundingClientRect(); let a = e, o = 1; while (a) { o *= +getComputedStyle(a).opacity; a = a.parentElement; } return r.width > 0 && o > 0.9; })()";
    $text = fn(string $sel) => $p->eval("(() => { const e = document.querySelector(" . json_encode($sel) . "); return e ? e.textContent.trim().replace(/\\s+/g, ' ') : ''; })()");
    $ready = "(() => { const b = document.querySelector('.mm-rx.laughs'); return !!b && !b.disabled; })()";
    $card = fn(int $k) => "(() => { const t = document.querySelector('.mm-card .mm-tag b'); if (!t || !t.textContent.includes('#$k')) return false; const c = t.closest('.mm-card'); return c.getAnimations().every((a) => a.playState !== 'running'); })()";
    $shot('cover');
    $p->click('.pl-cover');
    $p->sleep(1.2); $shot('logo');
    $p->waitFor($vis('.mm-go'), 15, 'start'); $p->sleep(0.2); $shot('intro');
    $p->eval("window.__lt = []; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask' }); } catch (e) {} true");
    $p->click('.mm-go');
    // 1 · the macro
    $p->waitFor($card(1), 10, 'meme 1'); $p->sleep(0.5); $shot('m1');
    $p->click('.mm-body'); $p->sleep(1.0); $shot('m1-punch');
    $p->waitFor($ready, 8, 'reactions 1'); $p->click('.mm-rx.laughs'); $p->sleep(0.35); $shot('m1-react');
    // 2 · nobody
    $p->waitFor($card(2), 10, 'meme 2'); $p->sleep(0.4); $shot('m2');
    $p->click('.mm-body'); $p->sleep(1.3); $shot('m2-punch');
    $p->waitFor($ready, 8, 'reactions 2'); $p->click('.mm-rx.hearts');
    // 3 · expectation vs reality
    $p->waitFor($card(3), 10, 'meme 3'); $p->sleep(0.4); $shot('m3');
    $p->click('.mm-veil'); $p->sleep(1.2); $shot('m3-fried');
    $p->waitFor($ready, 8, 'reactions 3'); $p->click('.mm-rx.skulls');
    // 4 · the tier list
    $p->waitFor($card(4), 10, 'meme 4'); $p->sleep(0.4); $shot('m4');
    $p->click('.mm-row[data-t="B"]'); $p->sleep(0.6); $shot('m4-nope'); $p->sleep(1.9); $shot('m4-crown');
    $p->waitFor($ready, 8, 'reactions 4'); $p->click('.mm-rx.laughs');
    // 5 · rate your partner: three stars, which management fixes
    $p->waitFor($card(5), 10, 'meme 5'); $p->sleep(0.4); $shot('m5');
    $p->click('.mm-star:nth-child(3)'); $p->sleep(1.2); $shot('m5-err'); $p->sleep(1.9); $shot('m5-fixed');
    echo 'rating note: ', $text('.mm-note'), "\n";
    $p->waitFor($ready, 8, 'reactions 5'); $p->click('.mm-rx.hearts');
    $p->waitFor("!!document.querySelector('.mm-done')", 10, 'verdict'); $p->sleep(1.4); $shot('verdict');
    echo 'verdict: ', $text('.mm-done .mm-body'), ' | meter: ', $text('.mm-pct'), "\n";
    $p->waitFor("!!document.querySelector('.mm-end')", 15, 'end'); $p->sleep(2.4); $shot('end-words'); $p->sleep(4); $shot('end');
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
