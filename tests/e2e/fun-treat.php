<?php
declare(strict_types=1);
/**
 * Plays Treat Ko! in headless Chrome, as a guest would, and keeps a screenshot of every step.
 *   php tests/e2e/fun-treat.php [url] [outdir] [width] [height]
 *   url: a design preview (default http://localhost/lorcove/templates/treat-ko) or a published link (use http:// locally)
 * The napkin, the menu, the three cloches (find the shrimp, the shuffle, the choice), the order pad, the bill
 * printed and paid, the end.
 * One Chrome at a time on this machine: it waits for storage/browser.lock to be free, holds it, and lets it go.
 */
if (PHP_SAPI !== 'cli') exit;
require __DIR__ . '/Cdp.php';
$url = ($argv[1] ?? '') ?: 'http://localhost/lorcove/templates/treat-ko';
$out = ($argv[2] ?? '') ?: sys_get_temp_dir() . '/lorcove-fun-treat'; $w = (int) (($argv[3] ?? '') ?: 390); $h = (int) (($argv[4] ?? '') ?: 844);
@mkdir($out, 0775, true);
array_map('unlink', glob("$out/*.png"));
$lock = dirname(__DIR__, 2) . '/storage/browser.lock';
for ($waited = 0; !clearstatcache(true, $lock) && is_file($lock); $waited += 5) {
    if ($waited === 0) echo 'Waiting for the browser: ', trim((string) @file_get_contents($lock)), "\n";
    if ($waited >= 900) exit("The browser is still taken after 15 minutes; try again later.\n");
    sleep(5);
}
file_put_contents($lock, 'tests/e2e/fun-treat.php since ' . date('H:i:s'));
$b = new Cdp();
$failed = false;
try {
    $p = $b->newPage(null, $w, $h, $w < 900);
    $t0 = microtime(true);
    $p->goto($url); $p->sleep(2.5);
    $n = 0; $shot = function (string $name) use ($p, $out, &$n) { $n++; $f = sprintf('%s/%02d-%s.png', $out, $n, $name); $p->screenshot($f); echo "shot $f\n"; };
    $vis = fn(string $sel) => "(() => { const e = document.querySelector(" . json_encode($sel) . "); if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && cs.visibility !== 'hidden' && +cs.opacity > 0.9; })()";
    $pick = "!!document.querySelector('.tr-cl.pick')";
    $shot('cover');
    $p->click('.pl-cover');
    $p->sleep(0.95); $shot('napkin');
    $p->sleep(1.6); $shot('hello');
    $p->waitFor($vis('.tr-seat .tr-go'), 15, 'lets eat'); $p->sleep(0.4); $shot('menu');
    $p->click('.tr-seat .tr-go');
    $p->sleep(1.1); $shot('cloches');
    $p->sleep(1.7); $shot('shrimp');
    $p->sleep(1.6); $shot('shuffle');
    foreach ([1 => true, 2 => false] as $round => $right) {
        $p->waitFor($pick, 30, "choose $round"); $p->sleep(0.5); $shot("choose-$round");
        $idx = $p->eval("(() => { const all = [...document.querySelectorAll('.tr-cl')], k = all.findIndex((c) => c.querySelector('.tr-food')); return " . ($right ? 'k' : '(k + 1) % 3') . "; })()");
        $p->eval("document.querySelectorAll('.tr-cl')[$idx].click()");
        echo "round $round: tapped cloche $idx (" . ($right ? 'right' : 'wrong') . ")\n";
        $p->sleep(0.7); $shot("lid-$round");
        $p->sleep(1.6); $shot("reveal-$round");
        $p->sleep(1.2); $shot("after-$round");
        $p->sleep(1.6); $shot("later-$round");
    }
    $p->waitFor($pick, 40, 'choose 3'); $p->sleep(0.3); $shot('choose-3');
    $p->eval("document.querySelectorAll('.tr-cl')[0].click()");
    $p->sleep(0.9); $shot('all-shrimp');
    $p->waitFor($vis('.tr-shells .tr-go'), 15, 'order for real'); $p->sleep(0.3); $shot('joke-lang');
    $p->click('.tr-shells .tr-go');
    $p->waitFor($vis('.tr-chip'), 10, 'the pad'); $p->sleep(0.9); $shot('pad');
    $p->click('.tr-chip[data-t="Samgyup"]'); $p->click('.tr-chip[data-t="Milk tea"]'); $p->click('.tr-chip[data-t="Shrimp, for real"]');
    $p->type('.tr-note', 'extra rice please');
    $p->sleep(0.4); $shot('ordered');
    $p->click('.tr-send');
    $p->sleep(0.5); $shot('tear');
    $p->sleep(1.4); $shot('printing');
    $p->sleep(2.6); $shot('printed');
    $p->sleep(0.9); $shot('paid');
    $p->waitFor($vis('.tr-after'), 15, 'ayie'); $p->sleep(0.2); $shot('ayie');
    $p->click('.tr-after');
    $p->waitFor("!!document.querySelector('.tr-moments') || !!document.querySelector('.tr-end')", 10, 'moments');
    $p->sleep(1.6); $shot('moments');
    $p->eval("Array.from({ length: 14 }).forEach(() => { const b = document.querySelector('.tr-moments .st-next'); if (b) b.click(); })");
    $p->waitFor("!!document.querySelector('.tr-end')", 20, 'end'); $p->sleep(1.6); $shot('end-words');
    $p->sleep(3.5); $shot('end');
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
