<?php
declare(strict_types=1);
/**
 * Plays Basahan Kita in headless Chrome, as a guest would, and keeps a screenshot of every step.
 *   php tests/e2e/fun-tarot.php [url] [outdir] [width] [height] [free]
 *   url: a design preview (default http://localhost/lorcove/templates/basahan-kita) or a published link (use http:// locally)
 * The curtains, the skeptic, the deck riffled and fanned, three cards picked (past, present, future), a reshuffle
 * that insists, the 22nd card, the end. "free" makes the end panel as tall as a Free guest's, to check that the
 * last words stay above it.
 * One Chrome at a time on this machine: it waits for storage/browser.lock to be free, holds it, and lets it go.
 */
if (PHP_SAPI !== 'cli') exit;
require __DIR__ . '/Cdp.php';
$url = ($argv[1] ?? '') ?: 'http://localhost/lorcove/templates/basahan-kita';
$out = ($argv[2] ?? '') ?: sys_get_temp_dir() . '/lorcove-fun-tarot'; $w = (int) (($argv[3] ?? '') ?: 390); $h = (int) (($argv[4] ?? '') ?: 844); $mode = $argv[5] ?? '';
@mkdir($out, 0775, true);
array_map('unlink', glob("$out/*.png"));
$lock = dirname(__DIR__, 2) . '/storage/browser.lock';
for ($waited = 0; !clearstatcache(true, $lock) && is_file($lock); $waited += 5) {
    if ($waited === 0) echo 'Waiting for the browser: ', trim((string) @file_get_contents($lock)), "\n";
    if ($waited >= 900) exit("The browser is still taken after 15 minutes; try again later.\n");
    sleep(5);
}
file_put_contents($lock, 'tests/e2e/fun-tarot.php since ' . date('H:i:s'));
$b = new Cdp();
$failed = false;
try {
    $p = $b->newPage(null, $w, $h, $w < 900);
    $t0 = microtime(true);
    $p->goto($url); $p->sleep(2.5);
    $n = 0; $shot = function (string $name) use ($p, $out, &$n) { $n++; $p->screenshot(sprintf('%s/%02d-%s.png', $out, $n, $name)); };
    $vis = fn(string $sel) => "(() => { const e = document.querySelector(" . json_encode($sel) . "); if (!e || e.disabled) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); let a = e, o = 1; while (a) { o *= +getComputedStyle(a).opacity; a = a.parentElement; } return r.width > 0 && cs.visibility !== 'hidden' && o > 0.9; })()";
    if ($mode === 'free') $p->eval("document.head.append(Object.assign(document.createElement('style'), { textContent: '.pl-end { min-height: 46cqh; }' })); true");
    $shot('cover');
    $p->click('.pl-cover');
    $p->sleep(0.5); $shot('curtains'); $p->sleep(0.9); $shot('parting');
    $p->waitFor($vis('.bk-hello .bk-no'), 15, 'hello'); $p->sleep(0.3); $shot('hello');
    $p->click('.bk-hello .bk-no'); $p->sleep(1.0); $shot('skeptic');
    $p->click('.bk-hello .bk-yes');
    $p->waitFor($vis('.bk-deck'), 15, 'deck'); $p->sleep(0.6); $shot('deck');
    $p->click('.bk-deck'); $p->sleep(0.55); $shot('riffle');
    $p->waitFor("document.querySelectorAll('.bk-fc').length > 0 && " . $vis('.bk-fan'), 15, 'fan'); $p->sleep(0.9); $shot('fan');
    foreach ([2, 5, 8] as $k => $i) {
        $p->waitFor("(() => { const b = document.querySelectorAll('.bk-fc')[$i]; return !!b && !b.disabled; })()", 10, "card $i");
        $p->eval("document.querySelectorAll('.bk-fc')[$i].click(); true"); $p->sleep(0.3); if ($k === 0) $shot('flying'); $p->sleep(0.6);
    }
    $shot('picked');
    $p->sleep(2.2); $shot('past'); $p->sleep(3.6); $shot('present'); $p->sleep(4.0); $shot('future');
    $p->waitFor($vis('.bk-read .bk-again'), 30, 'reading done'); $p->sleep(0.3); $shot('destiny');
    $p->click('.bk-read .bk-again'); $p->sleep(1.2); $shot('turned'); $p->sleep(0.9); $shot('shell');
    $p->waitFor($vis('.bk-read .bk-accept'), 25, 'insist'); $p->sleep(0.3); $shot('insist');
    $p->click('.bk-read .bk-accept'); $p->sleep(0.8); $shot('melt');
    $p->waitFor("!!document.querySelector('.bk-xxii')", 15, 'xxii'); $p->sleep(0.6); $shot('xxii-in'); $p->sleep(1.4); $shot('xxii-flip');
    $p->waitFor($vis('.bk-xxii .bk-go'), 15, 'visions button'); $p->sleep(0.2); $shot('xxii');
    $p->click('.bk-xxii .bk-go');
    $p->waitFor("!!document.querySelector('.bk-moments') || !!document.querySelector('.bk-end')", 20, 'after');
    if ($p->eval("!!document.querySelector('.bk-moments')")) { $p->sleep(1.6); $shot('visions'); $p->eval("Array.from({ length: 14 }).forEach(() => { const b = document.querySelector('.bk-moments .st-next'); if (b) b.click(); })"); }
    $p->waitFor("!!document.querySelector('.bk-end')", 20, 'end'); $p->sleep(3.0); $shot('end-words');
    $p->sleep(5.0); $shot('end');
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
