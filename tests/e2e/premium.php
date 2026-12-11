<?php
declare(strict_types=1);
/**
 * Accounts, Premium from a team grant (there is no free trial), wedding editor, uploads, RSVP, privacy and expiry.
 *   php -d extension=gd tests/e2e/premium.php [baseUrl] [outDir]
 * Uses only local fixtures and the local development mail outbox.
 */
require dirname(__DIR__, 2) . '/app/bootstrap.php';
require __DIR__ . '/Cdp.php';

use Lorcove\Core\{Config, DB};
use Lorcove\Domain\Access;

if (Config::isProduction()) exit("Local only.
");

$base = $argv[1] ?? 'http://localhost/lorcove';
$out = $argv[2] ?? sys_get_temp_dir() . '/lorcove-premium';
@mkdir($out, 0777, true);
$outbox = dirname(__DIR__, 2) . '/storage/mail-outbox';
$email = 'couple' . random_int(10000, 99999) . '@lorcove.test';
$results = [];
$step = function (string $label, callable $fn) use (&$results) {
    $t = microtime(true);
    try { $note = $fn(); $results[] = ['ok', $label, round(microtime(true) - $t, 2), $note]; echo "PASS  $label" . ($note ? " — $note" : '') . "\n"; return $note; }
    catch (Throwable $e) { $results[] = ['fail', $label, round(microtime(true) - $t, 2), $e->getMessage()]; echo "FAIL  $label — " . $e->getMessage() . "\n"; throw $e; }
};
$assert = function (bool $cond, string $msg) { if (!$cond) throw new RuntimeException($msg); };

// A JPEG carrying an EXIF segment with a recognisable secret, to prove metadata is stripped.
$jpg = "$out/couple.jpg";
$im = imagecreatetruecolor(1200, 900);
imagefilledrectangle($im, 0, 0, 1200, 900, imagecolorallocate($im, 214, 196, 170));
imagefilledellipse($im, 600, 420, 420, 420, imagecolorallocate($im, 120, 70, 90));
imagejpeg($im, $jpg, 88);
$raw = file_get_contents($jpg);
$payload = "Exif\0\0SECRET-GPS-14.5896N-120.9747E";
file_put_contents($jpg, substr($raw, 0, 2) . "\xFF\xE1" . pack('n', strlen($payload) + 2) . $payload . substr($raw, 2));

$fetch = function (string $url, array $headers = []) {
    // *.localhost resolves in browsers but not in PHP's resolver on Windows: use loopback + Host.
    $p = parse_url($url);
    $port = $p['port'] ?? 80;
    $headers[] = 'Host: ' . $p['host'] . ($port !== 80 ? ':' . $port : '');
    $target = 'http://127.0.0.1:' . $port . ($p['path'] ?? '/') . (isset($p['query']) ? '?' . $p['query'] : '');
    $ctx = stream_context_create(['http' => ['ignore_errors' => true, 'timeout' => 10, 'header' => implode("\r\n", $headers)]]);
    $body = file_get_contents($target, false, $ctx);
    return [$http_response_header[0] ?? '', (string) $body, $http_response_header ?? []];
};

$b = new Cdp();
$exit = 0;
try {
    $ctx = $b->newContext();
    $u = $b->newPage($ctx, 1280, 900, false);
    $link = null; $projectId = null;

    $step('sign up with email and password', function () use ($u, $base, $email, $assert) {
        $u->goto("$base/signup?next=/create/sampaguita-vow");
        $u->type('#name', 'Jeo Santos'); $u->type('#email', $email); $u->type('#password', 'a-long-test-pass-1');
        $u->click('input[name=terms]');
        $u->click('form button[type=submit]');
        $u->waitFor('location.pathname.slice((document.documentElement.dataset.base || "").length) === "/create/sampaguita-vow"', 12, 'redirect to the editor');
        $u->waitFor('document.querySelector("[data-notice].free:not([hidden])") && document.querySelector("#f-partnerOne")', 10, 'editor on the Free plan');
        return $email . ' · the wedding opens on the Free plan: names, date and place';
    });

    $step('confirmation email arrives in the local outbox and verifies', function () use ($u, $base, $outbox, $email, $assert) {
        $url = null;
        for ($i = 0; $i < 30 && !$url; $i++) {
            foreach (array_reverse(glob("$outbox/*.eml") ?: []) as $f) {
                $m = (string) file_get_contents($f);
                if (!str_contains($m, "X-Envelope-To: $email")) continue;
                foreach (preg_split('/--lc-[a-z0-9]+/', $m) as $part) {
                    if (!str_contains($part, 'text/plain')) continue;
                    $bodyText = base64_decode(preg_replace('/\s+/', '', explode("\r\n\r\n", $part, 2)[1] ?? ''));
                    if (preg_match('#https?://\S+/verify/[A-Za-z0-9_-]+#', $bodyText, $mm)) { $url = $mm[0]; break 2; }
                }
            }
            usleep(300000);
        }
        $assert($url !== null, 'no verification email captured');
        $u->goto($url);
        $u->waitFor('location.pathname.slice((document.documentElement.dataset.base || "").length) === "/studio"', 10);
        return 'link used once: ' . preg_replace('#/verify/.*#', '/verify/…', $url);
    });

    $step('no free trial is offered; a team grant turns Premium on', function () use ($u, $base, $email, $assert) {
        $before = $u->eval('fetch((document.documentElement.dataset.base || "") + "/api/me/access").then(r => r.json()).then(d => d.access)');
        $assert($before['tier'] === 'free' && !array_key_exists('trial', $before), 'unexpected starting state: ' . json_encode($before));
        $assert(!$u->eval('!!document.querySelector("[data-start-trial]")'), 'a trial button is still in the studio');
        $gone = $u->eval('fetch((document.documentElement.dataset.base || "") + "/api/trials", {method:"POST", headers:{"Content-Type":"application/json","X-CSRF-Token":document.querySelector("meta[name=csrf-token]").content}, body:"{}"}).then(r => r.status)');
        $assert((int) $gone === 404, "POST /api/trials answered $gone");
        $id = (int) DB::value('SELECT id FROM users WHERE email = :e', ['e' => $email]);
        Access::staffGrant($id, 'premium', 7, 'staff:e2e', 'owner', 'end-to-end walk', 'e2e-' . $id);
        $u->goto("$base/studio");
        $u->waitFor('document.querySelector(".st-plan .tier.premium")', 10, 'premium active');
        return 'no trial button, POST /api/trials → 404; a 7-day team grant shows Premium';
    });

    $step('wedding editor: names, date, venue, save', function () use ($u, $base, $assert) {
        $u->goto("$base/create/sampaguita-vow");
        $u->waitFor('document.querySelector("#f-partnerOne")', 10);
        $u->type('#f-partnerOne', 'Jeo'); $u->type('#f-partnerTwo', 'Ghelee');
        $u->eval('(() => { const el = document.querySelector("#f-ceremony"); el.value = "2027-02-14T15:00"; el.dispatchEvent(new Event("change", {bubbles:true})); })()');
        $set = fn(string $label, string $v) => $u->eval('(() => { const f = document.querySelector("[data-field=ceremonyVenue]"); const i = f.querySelector(\'[aria-label$="' . $label . '"]\'); const p = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; p.call(i, ' . json_encode($v) . '); i.dispatchEvent(new Event("input", {bubbles:true})); })()');
        $set('Place', 'San Agustin Church'); $set('Address', 'General Luna St, Intramuros, Manila');
        $u->sleep(0.3);
        $u->click('[data-save]');
        $u->waitFor('document.querySelector("[data-status]").innerText.includes("Saved")', 10, 'saved');
        return trim($u->text('[data-stage] .slot[data-slot="card"]')) ? str_replace("\n", ' / ', trim($u->text('[data-stage] .slot[data-slot="card"]'))) : 'saved';
    });

    $step('upload a photo: progress, stored, selected, EXIF stripped', function () use ($u, $jpg, $assert, $out) {
        $u->upload('[data-field="couplePhoto"] .tile.upload', [$jpg]);
        $u->waitFor('[...document.querySelectorAll("[data-field=couplePhoto] .tile")].some(t => t.getAttribute("aria-pressed") === "true" && t.querySelector("img") && t.querySelector("img").src.includes("/m/"))', 15, 'upload selected');
        $u->sleep(1.6);
        $u->screenshot("$out/editor-wedding.png");
        $id = $u->eval('(() => { const t = [...document.querySelectorAll("[data-field=couplePhoto] .tile")].find(t => t.getAttribute("aria-pressed") === "true"); return t.querySelector("img").src.match(/\/m\/([^/]+)\//)[1]; })()');
        $dir = dirname(__DIR__, 2) . '/storage/media/' . $id;
        foreach (glob("$dir/*") ?: [] as $f) $assert(!str_contains((string) file_get_contents($f), 'SECRET-GPS'), 'EXIF survived in ' . basename($f));
        return count(glob("$dir/*") ?: []) . ' WebP variants, no EXIF';
    });

    $step('enable RSVP and publish to the readable wedding link', function () use ($u, $assert, &$link, &$projectId, $out) {
        $u->eval('(() => { const row = [...document.querySelectorAll(".toggle-row")].find(r => r.innerText.includes("Collect RSVPs")); const i = row.querySelector("input"); i.checked = true; i.dispatchEvent(new Event("change", {bubbles:true})); })()');
        $u->sleep(1.8);
        $u->click('.ed-actions [data-publish]');
        $u->waitFor('document.querySelector("dialog.dlg .slug-state.ok")', 8, 'slug available');
        $u->click('dialog.dlg footer .btn:not(.secondary)');
        $u->waitFor('document.querySelector(".mk-done .mk-link")', 15, 'share panel');
        $u->sleep(1);
        $u->screenshot("$out/share-wedding.png");
        $link = 'http://' . (string) $u->eval('document.querySelector(".mk-done .mk-link").textContent');
        $projectId = (string) $u->eval('location.pathname.split("/").pop()');
        $assert((bool) preg_match('#^http://(wedding\.[^/]+|[^/]+(/[^/]+)?/wedding)/jeo-&-ghelee(-\w+)?/invitation$#', $link), "unexpected link $link");
        return $link;
    });

    $step('guest (signed out) sees the invitation; the link preview says who is getting married', function () use ($fetch, &$link, $assert) {
        [$st, $html, $h] = $fetch($link);
        $assert(str_contains($st, '200'), $st);
        $assert(str_contains($html, 'San Agustin Church') && str_contains($html, 'Ghelee'), 'missing event details');
        preg_match('#<meta property="og:title" content="([^"]*)"#', $html, $m);
        $assert(str_contains(html_entity_decode($m[1]), 'Jeo & Ghelee are getting married'), 'OG title: ' . $m[1]);
        $assert((bool) preg_match('#<meta property="og:image" content="http[^"]+/social-og\.jpg#', $html), 'no picture for the link preview');
        $assert(str_contains($html, 'noindex'), 'guest page is indexable');
        $assert(!preg_grep('/^set-cookie/i', $h), 'guest page sets a cookie');
        [$st2, $ics] = $fetch(str_replace('/invitation', '/calendar.ics', $link));
        $assert(str_contains($st2, '200') && str_contains($ics, 'DTSTART:20270214T070000Z') && str_contains($ics, 'San Agustin Church'), 'calendar file wrong');
        return 'og:title="' . $m[1] . '", noindex, no cookies, ICS 15:00 Manila = 07:00Z';
    });

    $ctx2 = $b->newContext();
    $g = $b->newPage($ctx2, 390, 844);
    $step('guest RSVP by a link straight to it: reply, confirmation, private correction', function () use ($g, &$link, $assert, $out) {
        $g->goto("$link#rsvp");
        $g->waitFor('(() => { const f = document.querySelector("form[data-rsvp]"), l = f && f.closest(".leaf"); return !!l && l.classList.contains("open"); })()', 20, 'the reply page to open');
        $assert((bool) $g->eval('(() => { const r = document.querySelector("#rsvp").getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; })()'), 'the link does not lead to the reply page');
        $g->type('form[data-rsvp] [name=name]', 'Ana Cruz');
        $g->eval('document.querySelector(\'form[data-rsvp] [name=attending][value=yes]\').click()');
        $g->eval('(() => { const s = document.querySelector("form[data-rsvp] [name=partySize]"); s.value = "2"; s.dispatchEvent(new Event("change", {bubbles:true})); })()');
        $g->type('form[data-rsvp] [name=message]', 'So happy for you both!');
        $g->click('form[data-rsvp] [type=submit]');
        $g->waitFor('!document.querySelector("[data-rsvp-done]").hidden', 8, 'RSVP confirmation');
        $g->screenshot("$out/rsvp-done.png");
        $first = $g->text('[data-rsvp-done]');
        $g->eval('[...document.querySelectorAll("[data-rsvp-done] button")][0].click()');
        $g->eval('document.querySelector(\'form[data-rsvp] [name=attending][value=no]\').click()');
        $g->click('form[data-rsvp] [type=submit]');
        $g->waitFor('document.querySelector("[data-rsvp-done]").innerText.includes("cannot come")', 8, 'corrected reply');
        return str_replace("\n", ' ', $first) . ' → corrected to “cannot come”';
    });

    $step('host sees the reply; CSV export is a Studio feature', function () use ($u, $base, &$projectId, $assert) {
        $u->goto("$base/studio/projects/$projectId");
        $u->waitFor('document.querySelector("#rsvps")', 8);
        $t = $u->text('#rsvps');
        $assert(str_contains($t, 'Ana Cruz') && str_contains($t, 'Not coming'), 'reply missing: ' . $t);
        $csv = $u->eval('fetch(location.pathname + "/rsvps.csv").then(r => r.status)');
        $assert((int) $csv === 402, "CSV export returned $csv for Premium");
        return 'Ana Cruz listed; CSV export → 402 for Premium';
    });

    $step('hide the venue and republish: absent everywhere public', function () use ($u, $base, &$projectId, &$link, $fetch, $assert) {
        $u->goto("$base/edit/$projectId");
        $u->waitFor('document.querySelector("[data-field=ceremonyVenue]")', 10);
        $u->eval('(() => { const f = document.querySelector("[data-field=ceremonyVenue]"); const i = f.querySelector(".toggle-row input"); i.checked = true; i.dispatchEvent(new Event("change", {bubbles:true})); })()');
        $u->sleep(2);
        $u->click('.ed-actions [data-publish]');
        $u->waitFor('document.querySelector("dialog.dlg footer .btn:not(.secondary)")', 8);
        $u->sleep(0.6);
        $u->click('dialog.dlg footer .btn:not(.secondary)');
        $u->waitFor('document.querySelector(".mk-done")', 15);
        [$st, $html] = $fetch($link);
        [, $ics] = $fetch(str_replace('/invitation', '/calendar.ics', $link));
        $assert(!str_contains($html, 'San Agustin') && !str_contains($html, 'Intramuros'), 'hidden venue still in HTML');
        $assert(!str_contains($ics, 'LOCATION') && !str_contains($ics, 'San Agustin'), 'hidden venue still in calendar');
        return 'venue absent from HTML, embedded data, and calendar file';
    });

    $step('the grant ends to the minute, then the draft is read-only (injected server clock)', function () use ($u, $base, $assert, &$projectId) {
        $acc = $u->eval('fetch((document.documentElement.dataset.base || "") + "/api/me/access").then(r => r.json()).then(d => d.access)');
        $end = new DateTimeImmutable($acc['endsAt']);
        $at = function (DateTimeImmutable $t) use ($u, $base) {
            $u->headers(['X-Lorcove-Test-Now' => $t->format('Y-m-d\TH:i:s\Z')]);
            $u->goto("$base/api/me/access");
            return json_decode((string) $u->eval('document.body.innerText'), true)['access'];
        };
        $a3 = $at($end->modify('-1 minute')); $a4 = $at($end->modify('+1 minute'));
        $assert($a3['tier'] === 'premium' && $a4['tier'] === 'free' && $a4['status'] === 'expired', 'grant expiry wrong');
        $u->goto("$base/edit/$projectId");
        $u->waitFor('document.querySelector("[data-notice]:not([hidden])")', 10, 'read-only notice');
        $notice = $u->text('[data-notice]');
        $assert(str_contains($notice, 'read-only'), 'expected the read-only explanation, got: ' . $notice);
        $save = $u->eval('fetch((document.documentElement.dataset.base || "") + "/api/projects/' . $projectId . '/draft", {method:"PATCH", headers:{"Content-Type":"application/json","X-CSRF-Token":document.querySelector("meta[name=csrf-token]").content}, body: JSON.stringify({draft:{fields:{partnerOne:"X"}}, baseRevision: 99})}).then(r => r.status)');
        $assert((int) $save === 402, "expired save returned $save");
        $u->headers([]);
        return 'Premium ends with the grant; draft read-only ("' . mb_substr($notice, 0, 70) . '…"), save → 402';
    });

    $step('published link survives the expired plan', function () use ($fetch, &$link, $assert) {
        [$st, $html] = $fetch($link, ['X-Lorcove-Test-Now: ' . gmdate('Y-m-d\TH:i:s\Z', time() + 30 * 86400)]);
        $assert(str_contains($st, '200') && str_contains($html, 'Ghelee'), "guest page: $st");
        return 'still live 30 days later (hosting policy: 365 days)';
    });

    $errs = array_values(array_filter(array_merge($u->errors(), $g->errors()), fn($e) => !str_contains($e, '402') && !str_contains($e, '409') && !str_contains($e, '/api/trials')));
    echo $errs ? "Console errors:\n  " . implode("\n  ", $errs) . "\n" : "No unexpected console errors.\n";
} catch (Throwable $e) {
    $exit = 1;
    try { $u->screenshot("$out/fail.png"); echo 'at ' . $u->url() . ' errors: ' . implode(' | ', $u->errors()) . "\n"; } catch (Throwable) {}
} finally {
    $b->close();
}
file_put_contents("$out/premium-results.json", json_encode($results, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
exit($exit);
