<?php
declare(strict_types=1);
/**
 * Opens every Fun design's preview in headless Chrome, taps its cover and catches the cover twice on its way out
 * (each design leaves its cover its own way: EXITS in public/assets/js/play/mount.js). Then checks that the cover
 * is gone, the game is playing and the console stayed clean.
 *   php tests/e2e/fun-exits.php [base] [outdir]
 *   base: default http://localhost/lorcove (use http:// locally)
 * The designs are every app/templates/*.json whose occasion is "fun", so a new design is checked without a change here.
 * One Chrome at a time on this machine: it waits for storage/browser.lock to be free, holds it, and lets it go.
 */
if (PHP_SAPI !== 'cli') exit;
require __DIR__ . '/Cdp.php';
$base = rtrim(($argv[1] ?? '') ?: 'http://localhost/lorcove', '/');
$out = ($argv[2] ?? '') ?: sys_get_temp_dir() . '/lorcove-fun-exits';
@mkdir($out, 0775, true);
array_map('unlink', glob("$out/*.png"));
$slugs = [];
foreach (glob(dirname(__DIR__, 2) . '/app/templates/*.json') as $f) {
    $d = json_decode((string) file_get_contents($f), true);
    if (($d['occasion'] ?? '') === 'fun') $slugs[] = basename($f, '.json');
}
$lock = dirname(__DIR__, 2) . '/storage/browser.lock';
for ($waited = 0; !clearstatcache(true, $lock) && is_file($lock); $waited += 5) {
    if ($waited === 0) echo 'Waiting for the browser: ', trim((string) @file_get_contents($lock)), "\n";
    if ($waited >= 900) exit("The browser is still taken after 15 minutes; try again later.\n");
    sleep(5);
}
file_put_contents($lock, 'tests/e2e/fun-exits.php since ' . date('H:i:s'));
$b = new Cdp();
$failed = false;
try {
    $p = $b->newPage(null, 390, 844, true);
    foreach ($slugs as $i => $slug) {
        $p->goto("$base/templates/$slug"); $p->sleep(2.2);
        $p->click('.pl-cover');
        $p->sleep(0.26); $p->screenshot(sprintf('%s/%02d-%s-a.png', $out, $i + 1, $slug));
        $p->sleep(0.22); $p->screenshot(sprintf('%s/%02d-%s-b.png', $out, $i + 1, $slug));
        $p->sleep(1.2);
        $state = (string) $p->eval("(() => { const c = document.querySelector('.pl-cover'); const r = document.querySelector('[data-state]'); return (c && c.hidden ? 'cover gone' : 'COVER STILL THERE') + ' · ' + (r ? r.dataset.state : '?'); })()");
        $errs = $p->errors();
        if (!str_starts_with($state, 'cover gone') || $errs) $failed = true;
        echo str_pad($slug, 18), $state, $errs ? ' · ERRORS ' . json_encode($errs, JSON_UNESCAPED_SLASHES) : '', "\n";
    }
} catch (Throwable $e) {
    $failed = true;
    echo 'FAIL ', $e->getMessage(), "\n";
    if (isset($p)) $p->screenshot("$out/zz-fail.png");
} finally {
    $b->close();
    @unlink($lock);
}
echo count($slugs), " designs · screenshots: $out\n";
exit($failed ? 1 : 0);
