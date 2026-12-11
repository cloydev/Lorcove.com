<?php
declare(strict_types=1);
/**
 * A live room, end to end: two phones play Pareho Tayo? at the same time.
 *   php tests/e2e/fun-live.php [outdir]
 * Makes a test account and publishes a Pareho Tayo? page on this machine's database, opens a live room the way the
 * editor's "Play it together" does (Live::open), then opens the creator's side (#k=) and the invite (?live=) in two
 * separate browser contexts, like two phones. Both see each other arrive; a reaction crosses over; they answer six
 * questions (the same on four, the "who" question counting from each side), pull the rope with different speeds, and
 * must see the same verdicts, the same winner and the same meter. Deletes the page at the end.
 * One Chrome at a time on this machine: it waits for storage/browser.lock to be free, holds it, and lets it go.
 */
if (PHP_SAPI !== 'cli') exit;
require dirname(__DIR__, 2) . '/app/bootstrap.php';
require __DIR__ . '/Cdp.php';

use Lorcove\Core\{DB, Request};
use Lorcove\Domain\{Live, Projects, Users};

$out = ($argv[1] ?? '') ?: sys_get_temp_dir() . '/lorcove-fun-live';
@mkdir($out, 0775, true);
array_map('unlink', glob("$out/*.png"));

// a page to play: a throwaway account's Pareho Tayo?, published
$req = fn() => new Request('POST', 'localhost', '/', [], [], [], ['REMOTE_ADDR' => '127.0.0.1'], []);
$user = Users::create('live-e2e-' . bin2hex(random_bytes(4)) . '@lorcove.test', bin2hex(random_bytes(12)), 'Live Test', null, true);
Users::actAs($user);
$made = Projects::create($req(), 'pareho-tayo', ['fields' => ['myName' => 'Paolo', 'yourName' => 'Bea']]);
Projects::publish($req(), $made['project']['public_id'], null, null, 'paolo-at-bea-live-' . bin2hex(random_bytes(3)), 'op-' . bin2hex(random_bytes(8)));
$project = DB::one('SELECT * FROM projects WHERE public_id = :p', ['p' => $made['project']['public_id']]);
$room = Live::open($project);
echo 'room ', $room['code'], ' · invite ', $room['invite'], "\n";

$lock = dirname(__DIR__, 2) . '/storage/browser.lock';
for ($waited = 0; !clearstatcache(true, $lock) && is_file($lock); $waited += 5) {
    if ($waited === 0) echo 'Waiting for the browser: ', trim((string) @file_get_contents($lock)), "\n";
    if ($waited >= 1500) exit("The browser is still taken after 25 minutes; try again later.\n");
    sleep(5);
}
file_put_contents($lock, 'tests/e2e/fun-live.php since ' . date('H:i:s'));
$b = new Cdp();
$failed = false;
$check = function (bool $ok, string $what) use (&$failed) { echo ($ok ? '  ok    ' : '  FAIL  '), $what, "\n"; if (!$ok) $failed = true; };
try {
    // two phones: separate contexts, so separate storage, like two people
    $A = $b->newPage($b->newContext(), 390, 844, true); // the creator ("me"), with the room's secret
    $B = $b->newPage($b->newContext(), 390, 844, true); // the one invited ("you")
    $pages = ['A' => $A, 'B' => $B];
    $n = 0; $shot = function (string $who, string $name) use ($pages, $out, &$n) { $n++; $pages[$who]->screenshot(sprintf('%s/%02d-%s-%s.png', $out, $n, $who, $name)); };
    // the newest scene's element (the one leaving is still there while scenes change)
    $helpers = "window.__q = (s) => { const sc = [...document.querySelectorAll('.pl-stage > .pl-scene')].pop(); return sc ? sc.querySelector(s) : null; };
      window.__vis = (s) => { const e = __q(s); if (!e || e.disabled) return false; const r = e.getBoundingClientRect(); let a = e, o = 1; while (a) { o *= +getComputedStyle(a).opacity; a = a.parentElement; } return r.width > 0 && o > 0.9; };
      window.__t = (s) => { const e = __q(s); return e ? e.textContent.trim().replace(/\\s+/g, ' ') : ''; }; true";
    $vis = fn(string $sel) => '__vis(' . json_encode($sel) . ')';
    $txt = fn(Page $p, string $sel) => (string) $p->eval('__t(' . json_encode($sel) . ')');
    $tap = fn(Page $p, string $sel) => $p->eval('(() => { const e = __q(' . json_encode($sel) . '); if (!e) return false; e.click(); return true; })()');
    $A->goto($room['host']); $B->goto($room['invite']);
    $A->sleep(2.0);
    foreach ($pages as $p) $p->eval($helpers);
    $check(!str_contains($A->url(), '#k='), 'the secret left the creator\'s address bar');
    $shot('A', 'cover'); $shot('B', 'cover');
    $A->click('.pl-cover'); $B->click('.pl-cover');
    // both arrive and see each other
    $here = "(() => { const s = __q('.pt-status'); return !!s && s.dataset.state === 'here'; })()";
    $A->waitFor($here, 25, 'the creator sees Bea'); $B->waitFor($here, 25, 'Bea sees the creator');
    $check($txt($A, '.pt-status') === '🔴 LIVE · Kasama mo si Bea', 'the creator\'s side: ' . $txt($A, '.pt-status'));
    $check($txt($B, '.pt-status') === '🔴 LIVE · Kasama mo si Paolo', 'the invited side: ' . $txt($B, '.pt-status'));
    $check(!$A->eval("!!document.querySelector('.lv-seat')"), 'a design made for two gives the creator a game, not the watch panel');
    // a reaction crosses over
    $A->click('.lv-pill'); $A->sleep(0.3); $A->click('.lv-tray [data-rx="ayie"]');
    $B->waitFor("!!document.querySelector('.lv-float')", 10, 'the reaction on the other phone');
    $check(true, 'a reaction from the creator floats up on the invited phone');
    $A->waitFor($vis('.pt-go'), 10, 'start A'); $B->waitFor($vis('.pt-go'), 10, 'start B');
    $shot('A', 'intro'); $shot('B', 'intro');
    $tap($A, '.pt-go'); $tap($B, '.pt-go');
    // six questions: the same on 1, 2 and 4; different on 3 and 5; on 6 ("who is clingier?") the creator says
    // "me" and Bea says "you": the same person, so the same answer
    $plan = [['a', 'a', true], ['b', 'b', true], ['a', 'b', false], ['a', 'a', true], ['b', 'a', false], ['a', 'b', true]];
    foreach ($plan as $k => [$ca, $cb, $want]) {
        $r = $k + 1;
        $round = "(() => __t('.pt-round') === 'Tanong $r / 6' && __vis('.pt-opt.a'))()";
        $A->waitFor($round, 20, "A: question $r"); $B->waitFor($round, 20, "B: question $r");
        $tap($A, ".pt-opt.$ca");
        if ($r === 1) { $A->sleep(0.6); $shot('A', 'waiting'); echo '  A while waiting: ', $txt($A, '.pt-say'), "\n"; }
        $tap($B, ".pt-opt.$cb");
        $verdict = "(() => { const v = __q('.pt-verdict'); return !!v && !v.hidden && v.textContent !== ''; })()";
        $A->waitFor($verdict, 15, "A: verdict $r"); $B->waitFor($verdict, 15, "B: verdict $r");
        $va = $txt($A, '.pt-verdict'); $vb = $txt($B, '.pt-verdict');
        $check($va === $vb && ($want ? $va === 'PAREHO! 💞' : $va === 'MAGKAIBA 😅'), "question $r: A “{$va}”, B “{$vb}”");
        if ($r === 1 || $r === 6) { $A->sleep(0.5); $shot('A', "q$r"); $shot('B', "q$r"); }
        $A->waitFor($vis('.pt-next'), 10, "A: next $r"); $B->waitFor($vis('.pt-next'), 10, "B: next $r");
        $tap($A, '.pt-next'); $tap($B, '.pt-next');
    }
    // Hila!: Bea taps faster
    $start = "(() => { const b = __q('.pt-hila'); return !!b && !b.disabled; })()";
    $A->waitFor($start, 40, 'A: the rope'); $B->waitFor($start, 40, 'B: the rope');
    $A->eval("window.__pull = setInterval(() => { const b = __q('.pt-hila'); if (b && !b.disabled) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }, 170); true");
    $B->eval("window.__pull = setInterval(() => { const b = __q('.pt-hila'); if (b && !b.disabled) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }, 105); true");
    $A->sleep(4); $shot('A', 'tug'); $shot('B', 'tug');
    $done = $vis('.pt-tug .pt-next');
    $A->waitFor($done, 25, 'A: the tug ends'); $B->waitFor($done, 25, 'B: the tug ends');
    foreach ($pages as $p) $p->eval('clearInterval(window.__pull); true');
    $ta = $txt($A, '.pt-sub') . ' ' . $txt($A, '.pt-score'); $tb = $txt($B, '.pt-sub') . ' ' . $txt($B, '.pt-score');
    $check($ta === $tb && str_contains($ta, 'Panalo si Bea'), "Hila!: A “{$ta}”, B “{$tb}”");
    $shot('A', 'tug-end'); $shot('B', 'tug-end');
    $tap($A, '.pt-tug .pt-next'); $tap($B, '.pt-tug .pt-next');
    // the meter
    $meter = $vis('.pt-res .pt-next');
    $A->waitFor($meter, 20, 'A: the meter'); $B->waitFor($meter, 20, 'B: the meter');
    $ma = $txt($A, '.pt-pct') . ' · ' . $txt($A, '.pt-stats'); $mb = $txt($B, '.pt-pct') . ' · ' . $txt($B, '.pt-stats');
    $check($ma === $mb && str_starts_with($ma, '67%'), "meter: A “{$ma}”, B “{$mb}”");
    $shot('A', 'meter'); $shot('B', 'meter');
    $tap($A, '.pt-res .pt-next'); $tap($B, '.pt-res .pt-next');
    $A->waitFor("!!document.querySelector('.pt-fin .pl-end')", 25, 'A: the end'); $B->waitFor("!!document.querySelector('.pt-fin .pl-end')", 25, 'B: the end');
    $A->sleep(1.5); $shot('A', 'end'); $shot('B', 'end');
    // what the creator's list says about it
    $B->sleep(1.0);
    $row = DB::one('SELECT summary FROM play_answers WHERE project_id = :p ORDER BY id DESC', ['p' => $project['id']]);
    $check(is_array($row) && str_contains((string) $row['summary'], 'matched you 4 of 6') && str_contains((string) $row['summary'], 'played live'), 'the creator reads: ' . ($row['summary'] ?? 'nothing'));
    foreach ($pages as $who => $p) { $errs = $p->errors(); $check(!$errs, "$who: " . ($errs ? json_encode($errs, JSON_UNESCAPED_SLASHES) : 'no errors')); }
} catch (Throwable $e) {
    $failed = true;
    echo 'FAIL ', $e->getMessage(), "\n";
    foreach (['A', 'B'] as $who) if (isset($pages[$who])) { $pages[$who]->screenshot("$out/zz-fail-$who.png"); echo "$who errors: ", json_encode($pages[$who]->errors(), JSON_UNESCAPED_SLASHES), "\n"; }
} finally {
    $b->close();
    @unlink($lock);
    try { Projects::delete($project, 'owner'); } catch (Throwable $e) { echo 'clean-up: ', $e->getMessage(), "\n"; }
}
echo "screenshots: $out\n";
exit($failed ? 1 : 0);
