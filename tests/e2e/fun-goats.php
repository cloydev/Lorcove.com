<?php
declare(strict_types=1);
/**
 * Plays Mehppy Birthday in headless Chrome, as a guest would, and keeps a screenshot of every step.
 *   php tests/e2e/fun-goats.php [url] [outdir] [width] [height]
 *   url: a design preview (default http://localhost/lorcove/templates/mehppy-birthday) or a published link (use http:// locally)
 * The barn doors, the booking slip, the baton, conducting the choir (25 taps), the MEH, the cake: a wish held down, three candles, the baby goat; the end.
 * One Chrome at a time on this machine: it waits for storage/browser.lock to be free, holds it, and lets it go.
 */
if (PHP_SAPI !== 'cli') exit;
require __DIR__ . '/Cdp.php';
$url = ($argv[1] ?? '') ?: 'http://localhost/lorcove/templates/mehppy-birthday';
$out = ($argv[2] ?? '') ?: sys_get_temp_dir() . '/lorcove-fun-goats'; $w = (int) (($argv[3] ?? '') ?: 390); $h = (int) (($argv[4] ?? '') ?: 844);
@mkdir($out, 0775, true);
array_map('unlink', glob("$out/*.png"));
$lock = dirname(__DIR__, 2) . '/storage/browser.lock';
for ($waited = 0; !clearstatcache(true, $lock) && is_file($lock); $waited += 5) {
    if ($waited === 0) echo 'Waiting for the browser: ', trim((string) @file_get_contents($lock)), "\n";
    if ($waited >= 900) exit("The browser is still taken after 15 minutes; try again later.\n");
    sleep(5);
}
file_put_contents($lock, 'tests/e2e/fun-goats.php since ' . date('H:i:s'));
$b = new Cdp();
$failed = false;
try {
    $p = $b->newPage(null, $w, $h, $w < 900);
    $t0 = microtime(true);
    $p->goto($url); $p->sleep(2.5);
    $n = 0; $shot = function (string $name) use ($p, $out, &$n) { $n++; $p->screenshot(sprintf('%s/%02d-%s.png', $out, $n, $name)); };
    $vis = fn(string $sel) => "(() => { const e = document.querySelector(" . json_encode($sel) . "); if (!e || e.disabled) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); let a = e, o = 1; while (a) { o *= +getComputedStyle(a).opacity; a = a.parentElement; } return r.width > 0 && cs.visibility !== 'hidden' && o > 0.9; })()";
    $text = fn(string $sel) => $p->eval("(() => { const e = document.querySelector(" . json_encode($sel) . "); return e ? e.textContent.trim().replace(/\\s+/g, ' ') : ''; })()");
    $btn = fn(string $label) => "(() => { const b = [...document.querySelectorAll('.gt-go')].find((x) => x.textContent.includes(" . json_encode($label) . ")); if (!b) return false; let a = b, o = 1; while (a) { o *= +getComputedStyle(a).opacity; a = a.parentElement; } return o > 0.9; })()";
    $tapStage = "(() => { const s = document.querySelector('.gt-stage'); if (!s) return false; const r = s.getBoundingClientRect(); const x = r.left + r.width * (0.3 + Math.random() * 0.4), y = r.top + r.height * 0.8;
      s.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, isPrimary: true })); return true; })()";
    $shot('cover');
    $p->click('.pl-cover');
    $p->sleep(1.1); $shot('doors'); $p->sleep(1.6); $shot('lights');
    $p->waitFor($vis('.gt-say'), 15, 'hello'); $p->sleep(0.5); $shot('hello');
    $p->waitFor($btn('Okay'), 20, 'booking'); $p->sleep(0.2); $shot('booking');
    $p->eval("[...document.querySelectorAll('.gt-go')].find((x) => x.textContent.includes('Okay')).click(); true");
    $p->waitFor($btn('baton'), 20, 'baton'); $p->sleep(0.2); $shot('baton');
    $p->eval("[...document.querySelectorAll('.gt-go')].find((x) => x.textContent.includes('baton')).click(); true");
    $p->waitFor($vis('.gt-lyric'), 10, 'lyric');
    $p->eval("window.__lt = []; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask' }); } catch (e) {} true");
    $p->sleep(0.4); $shot('ready-to-conduct');
    for ($k = 0; $k < 25; $k++) {
        $p->eval($tapStage);
        if (in_array($k, [2, 14, 18, 24], true)) { $p->sleep(0.12); $shot("note-" . ($k + 1)); $p->sleep(0.2); } else $p->sleep(0.36);
    }
    echo 'lyric at the end: ', $text('.gt-lyric'), "\n";
    $p->waitFor("!!document.querySelector('.gt-meh')", 10, 'meh'); $p->sleep(0.4); $shot('meh');
    $p->waitFor("!!document.querySelector('.gt-cake')", 25, 'cake'); $p->waitFor("(() => { const t = document.querySelector('.gt-hint'); return !!t && t.textContent.includes('wish') && +getComputedStyle(t).opacity > 0.3; })()", 15, 'wish hint'); $p->sleep(0.3); $shot('cake');
    $p->eval("(() => { const c = document.querySelector('.gt-cake'); const r = c.getBoundingClientRect(); c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 2, isPrimary: true })); return true; })()");
    $p->sleep(0.9); $shot('wishing'); $p->sleep(1.15);
    $p->eval("(() => { const c = document.querySelector('.gt-cake'); c.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 2, isPrimary: true })); return true; })()");
    $p->waitFor("(() => { const t = document.querySelector('.gt-hint'); return !!t && t.textContent.includes('candles'); })()", 8, 'candle hint'); $p->sleep(0.4); $shot('wished');
    foreach ([0, 1, 2] as $k) { $p->click(".gt-candle:nth-child(" . ($k + 1) . ")"); $p->sleep(0.45); if ($k === 0) $shot('one-out'); }
    $p->sleep(0.3); $shot('lights-out'); $p->sleep(1.6); $shot('baby-jumps'); $p->sleep(0.9); $shot('eating');
    $p->waitFor("(() => { const t = document.querySelector('.gt-say'); return !!t && t.textContent.includes('Sorry') && +getComputedStyle(t).opacity > 0.9; })()", 15, 'sorry goats'); $shot('sorry-goats');
    $p->waitFor("!!document.querySelector('.gt-end')", 25, 'end'); $p->sleep(2.6); $shot('end-words'); $p->sleep(4.5); $shot('end');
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
