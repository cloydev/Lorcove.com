<?php
declare(strict_types=1);
/**
 * Flies Fly With Me in headless Chrome, as a guest would, and keeps a screenshot of every step.
 *   php tests/e2e/fun-flight.php [url] [outdir] [width] [height]
 *   url: a design preview (default http://localhost/lorcove/templates/fly-with-me) or a published link (use http:// locally)
 * Tries "Miss the flight" twice, then checks in; flips the day and the time; flips the board twice (Samgyup); taps a taken
 * seat and the sender's before the free window seat; types a pick-up place of its own and a note; opens the window shade;
 * skips through the in-flight movie; lands. On a Free guest link the passport must end above the end panel.
 * One Chrome at a time on this machine: it waits for storage/browser.lock to be free, holds it, and lets it go.
 */
if (PHP_SAPI !== 'cli') exit;
require __DIR__ . '/Cdp.php';
$url = ($argv[1] ?? '') ?: 'http://localhost/lorcove/templates/fly-with-me';
$out = ($argv[2] ?? '') ?: sys_get_temp_dir() . '/lorcove-fun-flight'; $w = (int) ($argv[3] ?? 390); $h = (int) ($argv[4] ?? 844);
@mkdir($out, 0775, true);
array_map('unlink', glob("$out/*.png"));
$lock = dirname(__DIR__, 2) . '/storage/browser.lock';
for ($waited = 0; !clearstatcache(true, $lock) && is_file($lock); $waited += 5) {
    if ($waited === 0) echo 'Waiting for the browser: ', trim((string) @file_get_contents($lock)), "\n";
    if ($waited >= 900) exit("The browser is still taken after 15 minutes; try again later.\n");
    sleep(5);
}
file_put_contents($lock, 'tests/e2e/fun-flight.php since ' . date('H:i:s'));
$b = new Cdp();
$failed = false;
try {
    $p = $b->newPage(null, $w, $h, $w < 900);
    $t0 = microtime(true);
    $p->goto($url); $p->sleep(2.5);
    $n = 0; $shot = function (string $name) use ($p, $out, &$n) { $n++; $p->screenshot(sprintf('%s/%02d-%s.png', $out, $n, $name)); };
    // shown: on screen, and it and every box around it faded in (a row fades in while its buttons keep opacity 1)
    $vis = fn(string $sel) => "(() => { const e = document.querySelector(" . json_encode($sel) . "); if (!e || !e.getBoundingClientRect().width) return false; let o = 1; for (let x = e; x; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.visibility === 'hidden') return false; o *= +cs.opacity; } return o > 0.9; })()";
    $say = fn(string $sel) => (string) $p->eval("document.querySelector(" . json_encode($sel) . ")?.textContent.trim() ?? '(none)'");
    // nothing may stick out of the phone: a scene wider or taller than the screen would let the page scroll sideways
    $spill = "(() => { const s = document.querySelector('.pl-stage .pl-scene:last-child') || document.querySelector('.pl-root'); const r = document.querySelector('.pl-root').getBoundingClientRect(); const bad = [...s.querySelectorAll('*')].filter((e) => { const b = e.getBoundingClientRect(); if (!b.width || getComputedStyle(e).position === 'fixed') return false; return b.right > r.right + 2 || b.left < r.left - 2; }).filter((e) => !e.closest('.fw-set, .fw-view, .fw-jetbox, .pl-fx, .fw-wing, .fw-land')); return bad.slice(0, 4).map((e) => e.className || e.tagName).join(' | ') || 'none'; })()";
    $shot('cover');
    echo 'cover: ', $say('.fw-cover .fw-sign b'), ' · ', $say('.fw-cv-by'), "\n";

    // 1 · arrivals: the board, the page, the sign; "Miss the flight" runs away
    $p->click('.pl-cover');
    $p->sleep(1.6); $shot('board');
    $p->waitFor($vis('.fw-yes'), 25, 'check in'); $p->sleep(0.8); $shot('arrivals');
    echo 'PA: ', $say('.fw-pa span'), "\n";
    foreach ([1, 2] as $k) { $p->click('.fw-no'); $p->sleep(0.9); echo "dodge $k: ", $say('.fw-bubble'), ' · button says ', $say('.fw-no span'), "\n"; }
    $shot('dodged'); echo 'spill: ', $p->eval($spill), "\n";
    $p->click('.fw-yes');

    // 2 · when
    $p->waitFor($vis('.fw-when .fw-go'), 15, 'when'); $p->sleep(1.4); $shot('when');
    $p->click('.fw-when .fw-dayrow .fw-chev.r'); $p->sleep(0.5);
    $p->click('.fw-when .fw-tcol:first-child .fw-chev.u'); $p->sleep(0.4);
    $p->click('.fw-when .fw-tcol:last-child .fw-chev.u'); $p->sleep(1.1); $shot('when-set');
    echo 'when: ', $say('.fw-mood'), ' · spill: ', $p->eval($spill), "\n";
    $p->click('.fw-when .fw-go');

    // 3 · where
    $p->waitFor($vis('.fw-where .fw-go'), 15, 'where'); $p->sleep(1.8); $shot('where');
    foreach ([1, 2] as $k) { $p->click('.fw-where .fw-chev.r'); $p->sleep(0.9); }
    $p->sleep(0.6); $shot('where-set');
    echo 'where: ', $say('.fw-dest .fw-pline'), ' · ', $say('.fw-dest .fw-dep-h span:last-child'), ' · spill: ', $p->eval($spill), "\n";
    $p->click('.fw-where .fw-go');

    // 4 · the seat
    $p->waitFor($vis('.fw-st.free'), 15, 'seat map'); $p->sleep(1); $shot('seat');
    $p->click('.fw-st.taken[data-id="1C"]'); $p->sleep(0.7); echo 'taken: ', $say('.fw-tip'), "\n";
    $p->click('.fw-st.taken[data-id="3A"]'); $p->sleep(0.7); echo 'taken: ', $say('.fw-tip'), "\n"; $shot('seat-taken');
    $p->click('.fw-st.me'); $p->sleep(0.7); echo 'mine: ', $say('.fw-tip'), "\n";
    $p->click('.fw-st.free'); $p->sleep(0.9); $shot('seat-mine'); echo 'mine: ', $say('.fw-tip'), ' · spill: ', $p->eval($spill), "\n";

    // 5 · where to meet
    $p->waitFor($vis('.fw-meetup .fw-way'), 15, 'signs'); $p->sleep(1.2); $shot('meet');
    $p->click('.fw-way[data-id="other"]'); $p->sleep(0.4);
    $p->type('.fw-meetup .fw-in', 'The café by the park'); $p->sleep(0.6); $shot('meet-other');
    echo 'spill: ', $p->eval($spill), "\n";
    $p->click('.fw-meetup .fw-go');

    // 6 · the boarding pass
    $p->waitFor($vis('.fw-desk .fw-go'), 15, 'pass'); $p->sleep(1.2); $shot('pass');
    echo 'pass: ', $p->eval("document.querySelector('.fw-bp').getAttribute('aria-label')"), "\n";
    $p->type('.fw-note', 'Window seat, I want the view 😘'); $p->sleep(0.5); $shot('pass-note');
    echo 'spill: ', $p->eval($spill), "\n";
    $p->click('.fw-desk .fw-go');

    // 7 · take-off
    $p->waitFor($vis('.fw-shade'), 15, 'shade'); $p->sleep(1.2); $shot('shade');
    $p->click('.fw-shade'); $p->sleep(1.6); $shot('roll');
    $p->sleep(2.4); $shot('rotate');
    $p->sleep(2.0); $shot('climb');
    $p->waitFor("/airborne/.test(document.querySelector('.fw-cap')?.textContent || '')", 20, 'airborne'); $p->sleep(0.8); $shot('airborne');
    echo 'hud: ', $p->eval("[...document.querySelectorAll('.fw-hud p')].map((x) => x.innerText.replace(/\\s+/g, ' ')).join(' | ')"), "\n";

    // 8 · the in-flight movie (only when there are at least two moments)
    $p->waitFor("!!document.querySelector('.fw-movie') || !!document.querySelector('.fw-pp')", 15, 'movie or landing');
    if ($p->eval("!!document.querySelector('.fw-movie')")) {
        $p->sleep(1.6); $shot('movie');
        $p->eval("Array.from({ length: 14 }).forEach(() => { const b = document.querySelector('.fw-movie .st-next'); if (b) b.click(); })");
    }

    // 9 · landed
    $p->waitFor("!!document.querySelector('.fw-pp')", 25, 'passport'); $p->sleep(2.2); $shot('stamp');
    $p->waitFor("!!document.querySelector('.fw-end .pl-end')", 25, 'end'); $p->sleep(3.5); $shot('end'); $p->sleep(2.5); $shot('end-panel');
    echo 'passport: ', $say('.fw-pp-arr'), ' · ', $say('.fw-pp-msg'), ' · ', $say('.fw-pp-sign'), "\n";
    // the passport must stay above the end panel (on a Free guest link that panel is half the phone)
    echo 'passport clear of the panel: ', $p->eval("(() => { const c = document.querySelector('.fw-pp').getBoundingClientRect(), e = document.querySelector('.fw-end .pl-end'); return e ? (c.bottom <= e.getBoundingClientRect().top + 1 ? 'yes' : 'NO (' + Math.round(c.bottom - e.getBoundingClientRect().top) + 'px under it)') : 'no panel'; })()"), "\n";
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
