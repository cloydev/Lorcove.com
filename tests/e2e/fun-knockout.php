<?php
declare(strict_types=1);
/**
 * Plays Kilig Knockout in headless Chrome, as a guest would, and keeps a screenshot of every step.
 *   php tests/e2e/fun-knockout.php [url] [outdir] [width] [height]
 *   url: a design preview (default http://localhost/lorcove/templates/kilig-knockout) or a published link (use http:// locally)
 * The one who opens it fights in the red corner as "you", the sender in the blue as "me": the walk-out shows both, the
 * guest punches (and dodges when a move is coming) until the fight is decided, then the result, then the end with both faces.
 * One Chrome at a time on this machine: it waits for storage/browser.lock to be free, holds it, and lets it go.
 */
if (PHP_SAPI !== 'cli') exit;
require __DIR__ . '/Cdp.php';
$url = ($argv[1] ?? '') ?: 'http://localhost/lorcove/templates/kilig-knockout';
$out = ($argv[2] ?? '') ?: sys_get_temp_dir() . '/lorcove-fun-knockout'; $w = (int) (($argv[3] ?? '') ?: 390); $h = (int) (($argv[4] ?? '') ?: 844);
@mkdir($out, 0775, true);
array_map('unlink', glob("$out/*.png"));
$lock = dirname(__DIR__, 2) . '/storage/browser.lock';
for ($waited = 0; !clearstatcache(true, $lock) && is_file($lock); $waited += 5) {
    if ($waited === 0) echo 'Waiting for the browser: ', trim((string) @file_get_contents($lock)), "\n";
    if ($waited >= 900) exit("The browser is still taken after 15 minutes; try again later.\n");
    sleep(5);
}
file_put_contents($lock, 'tests/e2e/fun-knockout.php since ' . date('H:i:s'));
$b = new Cdp();
$failed = false;
try {
    $p = $b->newPage(null, $w, $h, $w < 900);
    $t0 = microtime(true);
    $p->goto($url); $p->sleep(2.5);
    $n = 0; $shot = function (string $name) use ($p, $out, &$n) { $n++; $p->screenshot(sprintf('%s/%02d-%s.png', $out, $n, $name)); };
    $vis = fn(string $sel) => "(() => { const e = document.querySelector(" . json_encode($sel) . "); if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && cs.visibility !== 'hidden' && +cs.opacity > 0.05; })()";
    $say = fn(string $sel) => $p->eval("(document.querySelector(" . json_encode($sel) . ")?.textContent || '').replace(/\\s+/g, ' ').trim()");
    $shot('cover');
    echo 'cover corners: ', $say('.ko-cv-side.you'), ' | ', $say('.ko-cv-side.me'), "\n";
    $p->click('.pl-cover');
    $p->waitFor($vis('.ko-go'), 15, 'the walk-out'); $p->sleep(0.6); $shot('walkout');
    echo 'walk-out: red ', $say('.ko-fc.you'), ' · blue ', $say('.ko-fc.me'), ' · button ', $say('.ko-go'), "\n";
    $p->click('.ko-go');
    $p->waitFor("!!document.querySelector('.ko-fight .ko-dodge')", 12, 'the ring'); $p->sleep(1.6); $shot('ring');
    // punch: a press on the ring, away from the buttons; dodge whenever a move is telegraphed
    $punch = "(() => { const s = document.querySelector('.ko-fight'); if (!s) return 'gone'; const r = s.getBoundingClientRect(); for (let i = 0; i < 3; i++) s.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: r.left + r.width * (0.35 + Math.random() * 0.3), clientY: r.top + r.height * 0.42 })); const d = document.querySelector('.ko-dodge'); if (d && d.classList.contains('ready')) d.click(); const k = document.querySelector('.ko-kiss'); if (k && !k.hidden) k.click(); return 'ok'; })()";
    $start = microtime(true); $shots = 0;
    while (microtime(true) - $start < 90) {
        if ($p->eval("!!document.querySelector('.ko-result .ko-next')")) break;
        $p->eval($punch); $p->sleep(0.28);
        if ($shots < 3 && microtime(true) - $start > 4 + $shots * 6) { $shots++; $shot("fight-$shots"); }
    }
    $p->waitFor($vis('.ko-result .ko-next'), 20, 'the result'); $p->sleep(1.2); $shot('result');
    echo 'result: ', $say('.ko-win'), ' · fight took ', round(microtime(true) - $start), "s\n";
    $p->click('.ko-result .ko-next');
    $p->waitFor("!!document.querySelector('.ko-end .ko-sign')", 20, 'the end'); $p->sleep(3.5); $shot('end');
    $faces = $p->eval("[...document.querySelectorAll('.ko-faces .ko-face2')].map((f) => f.className.replace('ko-face2', '').trim() + ':' + (f.querySelector('img') ? 'photo' : 'none')).join(' ')");
    echo 'end: faces ', $faces, ' · ', $say('.ko-sign'), "\n";
    if (!preg_match('/you:photo/', (string) $faces) || !preg_match('/me:photo/', (string) $faces)) { echo "FAIL: both faces belong at the end\n"; $failed = true; }
    if (!str_contains($say('.ko-sign'), 'Paolo')) { echo "FAIL: the end is signed by the sender\n"; $failed = true; }
    echo 'walk took ', round(microtime(true) - $t0), "s\n";
    $errors = $p->errors();
    echo 'errors: ', $errors ? implode(' | ', array_map(fn($e) => is_string($e) ? $e : json_encode($e), $errors)) : 'none', "\n";
    if ($errors) $failed = true;
} catch (Throwable $e) {
    echo 'FAILED: ', $e->getMessage(), "\n"; $failed = true;
    try { if (isset($p)) $p->screenshot("$out/99-failed.png"); } catch (Throwable) {}
} finally {
    $b->close();
    @unlink($lock);
}
echo "screenshots: $out\n";
exit($failed ? 1 : 0);
