<?php
declare(strict_types=1);
/**
 * Plays The Know-Me Show in headless Chrome, as a guest would, and keeps a screenshot of every step.
 *   php tests/e2e/fun-quiz.php [url] [outdir] [width] [height]
 *   url: a design preview (default http://localhost/lorcove/templates/know-me-show) or a published link (use http:// locally)
 * Q1 right, Q2 "Cut two" then right, Q3 "Crowd vote" then wrong, Q4 right, Q5 the clock runs out: 3/5. The right answers are
 * the design's defaults (chicken, call, time, beach, me); on a published page whose owner changed them the count differs.
 * One Chrome at a time on this machine: it waits for storage/browser.lock to be free, holds it, and lets it go.
 */
if (PHP_SAPI !== 'cli') exit;
require __DIR__ . '/Cdp.php';
$url = ($argv[1] ?? '') ?: 'http://localhost/lorcove/templates/know-me-show';
$out = ($argv[2] ?? '') ?: sys_get_temp_dir() . '/lorcove-fun-quiz'; $w = (int) ($argv[3] ?? 390); $h = (int) ($argv[4] ?? 844);
@mkdir($out, 0775, true);
array_map('unlink', glob("$out/*.png"));
$lock = dirname(__DIR__, 2) . '/storage/browser.lock';
for ($waited = 0; !clearstatcache(true, $lock) && is_file($lock); $waited += 5) {
    if ($waited === 0) echo 'Waiting for the browser: ', trim((string) @file_get_contents($lock)), "\n";
    if ($waited >= 900) exit("The browser is still taken after 15 minutes; try again later.\n");
    sleep(5);
}
file_put_contents($lock, 'tests/e2e/fun-quiz.php since ' . date('H:i:s'));
$b = new Cdp();
$failed = false;
try {
    $p = $b->newPage(null, $w, $h, $w < 900);
    $t0 = microtime(true);
    $p->goto($url); $p->sleep(2.5);
    $n = 0; $shot = function (string $name) use ($p, $out, &$n) { $n++; $p->screenshot(sprintf('%s/%02d-%s.png', $out, $n, $name)); };
    $vis = fn(string $sel) => "(() => { const e = document.querySelector(" . json_encode($sel) . "); if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && cs.visibility !== 'hidden' && +cs.opacity > 0.9; })()";
    $hint = "document.querySelector('.qz-hint')?.textContent ?? '(gone)'";
    $open = "(() => { const t = [...document.querySelectorAll('.qz-a')]; return t.length === 4 && t.filter((x) => !x.disabled).length >= 2 && +getComputedStyle(t[3]).opacity > 0.95; })()";
    $shot('cover');
    $p->click('.pl-cover');
    $p->waitFor($vis('.qz-go'), 15, 'let’s play'); $p->sleep(0.6); $shot('opening');
    $p->click('.qz-go');
    $plan = [['chicken', null], ['call', 'cut'], ['words', 'crowd'], ['beach', null], [null, null]];
    foreach ($plan as $i => [$pick, $life]) {
        $q = $i + 1;
        $p->waitFor($open, 20, "question $q");
        $p->sleep(0.9); $shot("q$q");
        echo "Q$q: ", $p->eval("document.querySelector('.qz-ask').textContent"), "\n";
        if ($life) {
            $p->eval("[...document.querySelectorAll('.qz-life')][" . ($life === 'cut' ? 0 : 1) . "].click()"); $p->sleep(1.3); $shot("q$q-$life");
            echo "  $life: ", $p->eval($hint), " · ", $p->eval("[...document.querySelectorAll('.qz-a')].map((t) => t.dataset.id + (t.disabled ? ' (gone)' : '') + (t.querySelector('.qz-pct').textContent ? ' ' + t.querySelector('.qz-pct').textContent : '')).join(' | ')"), "\n";
        }
        if ($pick) {
            $p->click(".qz-a[data-id=\"$pick\"]"); $p->sleep(0.5); $shot("q$q-lock");
            $p->sleep(1.3); $shot("q$q-reveal");
        } else {
            $p->sleep(10.5); $shot("q$q-low");
            $p->waitFor("/^It was/.test(document.querySelector('.qz-hint')?.textContent || '') || !!document.querySelector('.qz-result')", 12, 'time up'); $p->sleep(0.2); $shot("q$q-late");
        }
        echo '  → ', $p->eval($hint), ' · points ', $p->eval("document.querySelector('.qz-pts b')?.textContent ?? '(gone)'"), "\n";
    }
    $p->waitFor($vis('.qz-result .qz-next'), 25, 'results'); $p->sleep(0.4); $shot('results');
    echo 'results: ', $p->eval("document.querySelector('.qz-flap b').textContent + '/5 · ' + document.querySelector('.qz-rank').textContent + ' · ' + document.querySelector('.qz-total').textContent"), "\n";
    $p->click('.qz-result .qz-next');
    $p->waitFor($vis('.qz-review .qz-next'), 10, 'review'); $p->sleep(1.2); $shot('review');
    $p->click('.qz-review .qz-next');
    $p->waitFor("!!document.querySelector('.qz-moments') || !!document.querySelector('.qz-end')", 10, 'moments');
    $p->sleep(1.5); $shot('moments');
    $p->eval("Array.from({ length: 14 }).forEach(() => { const b = document.querySelector('.qz-moments .st-next'); if (b) b.click(); })");
    $p->waitFor("!!document.querySelector('.qz-end')", 20, 'end'); $p->sleep(5); $shot('end'); $p->sleep(2.5); $shot('end-panel');
    // the certificate must stay above the end panel (on a Free guest link that panel is half the phone)
    echo 'certificate clear of the panel: ', $p->eval("(() => { const c = document.querySelector('.qz-cert').getBoundingClientRect(), e = document.querySelector('.qz-end .pl-end'); return e ? (c.bottom <= e.getBoundingClientRect().top + 1 ? 'yes' : 'NO') : 'no panel'; })()"), "\n";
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
