<?php
declare(strict_types=1);
/**
 * Plays Asaran Arena in headless Chrome, as a guest would, and keeps a screenshot of every step.
 *   php tests/e2e/fun-arena.php [url] [outdir] [width] [height]
 *   url: a design preview (default http://localhost/lorcove/templates/asaran-arena) or a published link (use http:// locally)
 * First match: real taps (jab ×3, a dodge on a wind-up, the counter, a tease, the special), then an in-page
 * autoplayer wins it. The rematch is lost on purpose (no punches), to see the other result. Then the truce and the
 * last words.
 * One Chrome at a time on this machine: it waits for storage/browser.lock to be free, holds it, and lets it go.
 */
if (PHP_SAPI !== 'cli') exit;
require __DIR__ . '/Cdp.php';
$url = ($argv[1] ?? '') ?: 'http://localhost/lorcove/templates/asaran-arena';
$out = ($argv[2] ?? '') ?: sys_get_temp_dir() . '/lorcove-fun-arena'; $w = (int) (($argv[3] ?? '') ?: 390); $h = (int) (($argv[4] ?? '') ?: 844);
@mkdir($out, 0775, true);
array_map('unlink', glob("$out/*.png"));
$lock = dirname(__DIR__, 2) . '/storage/browser.lock';
for ($waited = 0; !clearstatcache(true, $lock) && is_file($lock); $waited += 5) {
    if ($waited === 0) echo 'Waiting for the browser: ', trim((string) @file_get_contents($lock)), "\n";
    if ($waited >= 900) exit("The browser is still taken after 15 minutes; try again later.\n");
    sleep(5);
}
file_put_contents($lock, 'tests/e2e/fun-arena.php since ' . date('H:i:s'));
$b = new Cdp();
$failed = false;
try {
    $p = $b->newPage(null, $w, $h, $w < 900);
    $t0 = microtime(true);
    $p->goto($url); $p->sleep(2.5);
    $n = 0; $shot = function (string $name) use ($p, $out, &$n) { $n++; $p->screenshot(sprintf('%s/%02d-%s.png', $out, $n, $name)); };
    $vis = fn(string $sel) => "(() => { const e = document.querySelector(" . json_encode($sel) . "); if (!e || e.disabled) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); let a = e, o = 1; while (a) { o *= +getComputedStyle(a).opacity; a = a.parentElement; } return r.width > 0 && cs.visibility !== 'hidden' && o > 0.9; })()";
    $banner = fn(string $text) => "(() => { const b = document.querySelector('.ar-banner'); return !!b && b.textContent === " . json_encode($text) . " && +getComputedStyle(b).opacity > 0.6; })()";
    $tap = fn(string $sel) => $p->eval("(() => { const b = document.querySelector(" . json_encode($sel) . "); if (b) b.click(); return !!b; })()");
    $text = fn(string $sel) => $p->eval("(() => { const e = document.querySelector(" . json_encode($sel) . "); return e ? e.textContent.trim().replace(/\\s+/g, ' ') : ''; })()");

    $shot('cover');
    $p->click('.pl-cover');
    $p->sleep(1.15); $shot('title');
    $p->waitFor($vis('.ar-say'), 15, 'trash talk'); $p->sleep(0.45); $shot('trash-talk');
    $p->waitFor("document.querySelectorAll('.ar-modes.on li.ok').length >= 3", 15, 'modes'); $p->sleep(0.3); $shot('modes');
    $p->waitFor($banner('Round 1'), 20, 'round 1'); $shot('round-1');
    $p->waitFor("(() => { const b = document.querySelector('.ar-impact.fight'); return !!b && +getComputedStyle(b).opacity > 0.6; })()", 5, 'fight'); $shot('fight');
    // a frame counter and a long-task list while the match runs (measurement only)
    $p->eval("window.__lt = []; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask' }); } catch (e) {}
      window.__fr = 0; window.__gaps = []; window.__t0 = performance.now(); let last = performance.now();
      (function f(t) { window.__fr++; if (t - last > 50) window.__gaps.push(Math.round(t - last)); last = t; if (!window.__stopFr) requestAnimationFrame(f); })(performance.now()); true");
    $p->sleep(0.6);
    foreach ([0, 1, 2] as $k) { $p->click('.ar-btn.red'); if ($k === 2) { $p->sleep(0.1); $shot('jab-x3'); } else $p->sleep(0.45); }
    echo 'after three jabs: ', $text('.ar-combo'), ' · ', $text('.ar-stat.foe .ar-hpn'), "\n";
    $p->waitFor("!!document.querySelector('.ar-btn.blue.now')", 8, 'wind-up 1'); $shot('wind-up');
    $p->sleep(0.9); $shot('got-hit');
    $p->waitFor("!!document.querySelector('.ar-btn.blue.now')", 8, 'wind-up 2'); $tap('.ar-btn.blue'); $p->sleep(0.12); $shot('dodged');
    echo 'counter ready: ', $p->eval("document.querySelector('.ar-btn.red').classList.contains('counter')") ? 'yes' : 'NO', "\n";
    $p->sleep(0.2); $tap('.ar-btn.red'); $p->sleep(0.12); $shot('counter');
    $p->sleep(0.5); $tap('.ar-btn.dark'); $p->sleep(0.35); $shot('tease');
    for ($k = 0; $k < 10 && !$p->eval("document.querySelector('.ar-btn.gold').classList.contains('ready')"); $k++) { $tap('.ar-btn.red'); $p->sleep(0.45); }
    $p->sleep(0.1); $shot('special-ready');
    if ($p->eval("!!document.querySelector('.ar-impact.win')")) echo "round 1 already won before the special\n";
    else { $tap('.ar-btn.gold'); $p->sleep(0.2); $shot('special'); }
    // the rest of the first match: an autoplayer that dodges every wind-up, uses every special, jabs otherwise
    $p->eval("window.__auto = setInterval(() => { const q = (s) => document.querySelector(s); const pad = q('.ar-pad'); if (!pad || +getComputedStyle(pad).opacity < 0.5) return;
      if (q('.ar-btn.blue.now')) return q('.ar-btn.blue').click(); if (q('.ar-btn.gold.ready')) return q('.ar-btn.gold').click(); q('.ar-btn.red').click(); }, 230); true");
    $p->waitFor("(() => { const b = document.querySelector('.ar-impact.win'); return !!b && +getComputedStyle(b).opacity > 0.6; })()", 30, 'round won'); $shot('round-won');
    // a banner shows for about a second and a strong guest wins rounds fast: a later banner, or the result, also counts
    $later = fn(string ...$texts) => "(() => { if (document.querySelector('.ar-result')) return true; const b = document.querySelector('.ar-banner'); return !!b && " . json_encode($texts) . ".includes(b.textContent) && +getComputedStyle(b).opacity > 0.6; })()";
    $p->waitFor($later('Round 2', 'Final round'), 30, 'round 2'); $shot('round-2');
    $p->waitFor($later('Final round'), 40, 'final round'); $shot('final-round');
    $p->waitFor("!!document.querySelector('.ar-result')", 40, 'result');
    $p->eval("clearInterval(window.__auto); window.__stopFr = true; true");
    $perf = $p->eval("({ secs: +((performance.now() - window.__t0) / 1000).toFixed(1), frames: window.__fr, gaps: window.__gaps.slice(0, 20), long: window.__lt.slice(0, 20) })");
    printf("first match: %.1fs, %.0f frames/s, gaps over 50ms: %s, long tasks: %s\n", $perf['secs'], $perf['frames'] / max(1, $perf['secs']), json_encode($perf['gaps']), json_encode($perf['long']));
    $p->sleep(1.0); $shot('result-in'); $p->waitFor($vis('.ar-row'), 10, 'result buttons'); $p->sleep(0.7); $shot('result-won');
    echo 'result: ', $text('.ar-result .ar-rt'), ' | ', $text('.ar-final'), ' | ', $text('.ar-rounds'), "\n";
    $p->waitFor($vis('.ar-again'), 10, 'rematch button'); $p->click('.ar-again');
    $p->waitFor($banner('Round 1'), 20, 'rematch round 1'); $shot('rematch');
    // the rematch: no punches at all, so they win it
    $p->waitFor($banner('Final round'), 120, 'rematch final round'); $shot('rematch-final');
    $p->waitFor("!!document.querySelector('.ar-result')", 60, 'rematch result'); $p->waitFor($vis('.ar-row'), 12, 'rematch buttons'); $p->sleep(0.7); $shot('result-lost');
    echo 'rematch: ', $text('.ar-result .ar-rt'), ' | ', $text('.ar-final'), ' | ', $text('.ar-rounds'), "\n";
    $p->waitFor($vis('.ar-next'), 10, 'continue'); echo 'continue button: ', $text('.ar-next'), "\n"; $p->click('.ar-next');
    $p->waitFor("!!document.querySelector('.ar-end')", 20, 'truce');
    $p->sleep(1.3); $shot('truce-in'); $p->sleep(2.2); $shot('truce-heart');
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
