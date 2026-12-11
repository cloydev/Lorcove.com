<?php
declare(strict_types=1);
/**
 * The Free plan through the real UI, at phone size: what anyone can change without paying, where it stops, and the
 * all-plans dialog that explains the rest.
 *   php -d extension=gd tests/e2e/free.php [baseUrl] [outDir]
 * Every Free upload is unlocked first by three short pages with ads (/unlock): the walk goes through them with a one-second
 * wait (the site's own settings are put back at the end). Uses the local fixture free@lorcove.test. Needs ffmpeg for the clip.
 */
require dirname(__DIR__, 2) . '/app/bootstrap.php';
require __DIR__ . '/Cdp.php';

use Lorcove\Core\Config;
use Lorcove\Core\DB;
use Lorcove\Domain\Settings;

if (Config::isProduction()) exit("Local only.\n");
$base = rtrim($argv[1] ?? 'http://localhost/lorcove', '/');
$out = $argv[2] ?? sys_get_temp_dir() . '/lorcove-free';
@mkdir($out, 0777, true);
$results = [];
$step = function (string $label, callable $fn) use (&$results) {
    try { $note = $fn(); $results[] = ['ok', $label, $note]; echo "PASS  $label" . ($note ? " — $note" : '') . "\n"; }
    catch (Throwable $e) { $results[] = ['fail', $label, $e->getMessage()]; echo "FAIL  $label — " . $e->getMessage() . "\n"; throw $e; }
};
$assert = function (bool $ok, string $what): void { if (!$ok) throw new RuntimeException($what); };

// Four recognisable photos and two short clips
$photos = [];
foreach ([[226, 107, 88], [88, 128, 190], [92, 150, 112], [200, 160, 70]] as $i => [$r, $g0, $b0]) {
    $im = imagecreatetruecolor(1200, 1500);
    for ($y = 0; $y < 1500; $y++) imageline($im, 0, $y, 1199, $y, imagecolorallocate($im, (int) ($r * (1 - $y / 4000)), (int) ($g0 * (1 - $y / 4000)), (int) ($b0 * (1 - $y / 4000))));
    imagefilledellipse($im, 600, 620, 420, 420, imagecolorallocate($im, 245, 232, 212));
    imagejpeg($im, $photos[] = str_replace('/', DIRECTORY_SEPARATOR, realpath($out) . "/photo$i.jpg"), 88);
}
$clip = str_replace('/', DIRECTORY_SEPARATOR, realpath($out) . '/clip.mp4');
exec("ffmpeg -y -loglevel error -f lavfi -i testsrc2=size=540x720:rate=24:duration=2 -c:v libx264 -pix_fmt yuv420p \"$clip\" 2>&1", $o, $code);
$hasClip = $code === 0;

// The pages with ads: one second each here; whatever the site had comes back in the end.
$ownUnlock = Settings::get('ads.unlock');
$unlockAs = fn(int $perPass = 1) => Settings::set('ads.unlock', ['enabled' => true, 'steps' => 3, 'wait' => 1, 'perPass' => $perPass, 'minutes' => 60, 'link' => '', 'code' => '', 'meta' => ''], 'tests/e2e/free.php');
$unlockAs(1);
/** From the dialog in the editor through the three pages and back: returns the time it took. */
$walk = function ($p, string $kind, ?string $shot = null) use ($assert) {
    $t0 = microtime(true);
    $p->waitFor('[...document.querySelectorAll("dialog.dlg h2")].some((x) => /unlock your ' . $kind . '/i.test(x.textContent))', 6, 'the pages are explained first');
    $p->sleep(0.7); // the sheet slides up; a tap during the slide lands beside the button
    if ($shot) $p->screenshot("$shot-ask.png");
    $p->click('dialog.dlg footer .btn:not(.secondary)');
    for ($k = 1; $k <= 3; $k++) {
        $p->waitFor('location.pathname.endsWith("/unlock/' . $k . '") && !!document.querySelector("[data-go]")', 15, "unlock page $k");
        $p->waitFor('!document.querySelector("[data-go]").hasAttribute("aria-disabled")', 10, "the wait on page $k");
        if ($shot && $k === 1) { $p->sleep(0.4); $p->screenshot("$shot-page1.png"); }
        $p->click('[data-go]');
        $p->sleep($k === 3 ? 1.6 : 1.1); // the page leaves after a short animation; asking while it goes loses the answer
    }
    $p->waitFor('[...document.querySelectorAll("dialog.dlg h2")].some((x) => /' . $kind . ' is unlocked/i.test(x.textContent))', 15, 'back in the editor, unlocked');
    $assert(!str_contains((string) $p->eval('location.search'), 'unlocked'), 'the address keeps ?unlocked');
    $p->sleep(0.8); // the same slide for the dialog that comes back
    return round(microtime(true) - $t0, 1);
};
$b = new Cdp();
$exit = 0;
$ready = 'document.querySelector("[data-stage]") && document.querySelector("[data-stage]").dataset.state === "settled" && document.querySelector(".ed-panels .ed-group")';
$path = '(location.pathname.slice((document.documentElement.dataset.base || "").length))';
$plans = 'document.querySelector("dialog.plans-dlg .pl-card")';
$title = fn($p) => (string) $p->eval('document.querySelector("dialog.plans-dlg header h2").textContent');
$closePlans = function ($p) use ($plans) { $p->click('dialog.plans-dlg footer .btn'); $p->waitFor("!$plans", 4, 'plans closed'); };
$see = function ($p, string $sel) { $p->eval('(() => { const e = document.querySelector(' . json_encode($sel) . '); if (e) e.scrollIntoView({ block: "center" }); })()'); $p->sleep(0.35); };
$sheet = function ($p) { if (!$p->eval('document.querySelector("#ed-inspector").classList.contains("open")')) { $p->click('.ed-mobilebar [data-open-sheet]'); $p->sleep(0.5); } };
try {
    $a = $b->newPage($b->newContext(), 360, 740);

    $step('signed out: only your name and pictures to edit; everything else is one list', function () use ($a, $base, $ready, $sheet, $assert, $out) {
        $a->goto("$base/create/lilac-wishes");
        $a->waitFor($ready, 15, 'editor');
        $sheet($a);
        $inputs = $a->eval('[...document.querySelectorAll("#panel-content input, #panel-content textarea, #panel-content select")].map((i) => i.id)');
        $assert($inputs === ['f-sender'], 'editable text: ' . json_encode($inputs));
        $rows = $a->eval('[...document.querySelectorAll(".ed-more .more-row b")].map((x) => x.textContent)');
        $assert(in_array('To (their name)', $rows, true) && in_array('Choose your own link', $rows, true) && in_array('Greeting', $rows, true) && in_array('Music', $rows, true), 'list: ' . json_encode($rows));
        $a->type('#f-sender', 'Jeo');
        $a->screenshot("$out/01-free-editor.png");
        return 'Your name + photo; list: ' . implode(', ', $rows);
    });

    $step('tapping "To" opens all plans: Free, Premium, Studio, one clear next step, the full comparison', function () use ($a, $plans, $title, $closePlans, $assert, $out) {
        $a->click('.ed-more .more-row');
        $a->waitFor($plans, 5, 'plans dialog');
        $a->sleep(0.4);
        $names = $a->eval('[...document.querySelectorAll(".pl-card h3")].map((x) => x.textContent)');
        $assert($names === ['Free', 'Premium', 'Studio'], json_encode($names));
        $assert($a->eval('document.querySelector(".pl-card.want").dataset.tier') === 'premium', 'the plan that has it is not marked');
        $assert($a->eval('document.querySelectorAll(".pl-card .btn:not(.secondary)").length') === 1, 'more than one main button');
        $assert((int) $a->eval('document.querySelectorAll(".pl-compare tbody tr").length') >= 14, 'comparison missing');
        $assert($a->eval('(() => { const b = document.querySelector("dialog.plans-dlg .body"); return b.scrollWidth <= b.clientWidth + 1; })()'), 'the dialog scrolls sideways at 360 px');
        $t = $title($a);
        $a->screenshot("$out/02-plans.png");
        $closePlans($a);
        return "“{$t}”";
    });

    $step('own photo without an account: three short pages with ads unlock it, then the picker opens on the same slot', function () use ($a, $photos, $assert, $path, $out, $walk) {
        $a->click('[data-field="photo"] [data-add="photo"]');
        $took = $walk($a, 'photo', "$out/03");
        $assert($a->eval('document.querySelector("#f-sender").value') === 'Jeo', 'the name typed before the pages did not come back');
        $a->upload('dialog.dlg footer .btn:not(.secondary)', [$photos[0]]);
        $a->waitFor('(() => { const t = document.querySelector("[data-field=photo] .tile-wrap .tile[aria-pressed=true] img"); return t && t.complete && t.naturalWidth > 0; })()', 20, 'photo chosen and visible');
        $assert(str_contains((string) $a->eval('document.querySelector("[data-field=photo] .hint").textContent'), 'unlock after 3 short pages'), 'the next upload is not explained');
        $assert(str_starts_with((string) $a->eval($path), '/edit/'), 'the greeting was not created');
        $src = (string) $a->eval('document.querySelector("[data-field=photo] .tile-wrap img").src');
        $bare = $a->eval('fetch(' . json_encode(strtok($src, '?')) . ').then((r) => r.status)');
        $assert($bare === 404, 'the photo opens without the signed address: ' . $bare);
        $a->sleep(0.5); $a->screenshot("$out/03-photo.png");
        return 'pages and back in ' . $took . ' s; greeting ' . $a->eval($path) . '; unsigned photo address → 404';
    });

    if ($hasClip) $step('own video without an account: the same pages, then the video', function () use ($a, $clip, $assert, $out, $walk, $sheet, $see) {
        $sheet($a); $see($a, '[data-field="photo"] [data-add="video"]');
        $a->click('[data-field="photo"] [data-add="video"]');
        $took = $walk($a, 'video');
        $a->upload('dialog.dlg footer .btn:not(.secondary)', [$clip]);
        $a->waitFor('document.querySelector("[data-field=photo] .tile-wrap .tile[aria-pressed=true] video")', 30, 'video chosen');
        $a->sleep(0.4); $a->screenshot("$out/04-video.png");
        return "pages and back in $took s; the video is on the greeting, no account";
    });

    $wedding = null;
    $step('a free wedding: names, date, place and four photos of your own; one pass unlocks four here, a fifth asks for the pages again', function () use ($b, $base, $ready, $sheet, $see, $photos, $walk, $unlockAs, $assert, $out, &$wedding) {
        $unlockAs(4);
        $w = $wedding = $b->newPage($b->newContext(), 360, 740);
        $w->goto("$base/create/sampaguita-vow");
        $w->waitFor($ready, 15, 'editor');
        $sheet($w);
        $w->type('#f-partnerOne', 'Marco'); $w->type('#f-partnerTwo', 'Isabel');
        $w->eval('(() => { const el = document.querySelector("#f-ceremony"); el.value = "2027-04-17T15:00"; el.dispatchEvent(new Event("change", { bubbles: true })); })()');
        $w->eval('(() => { const i = document.querySelector("[data-field=ceremonyVenue] input[type=text]"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, "Manila Cathedral"); i.dispatchEvent(new Event("input", { bubbles: true })); })()');
        $w->click('[data-field="couplePhoto"] [data-add="photo"]');
        $walk($w, 'photo');
        $w->upload('dialog.dlg footer .btn:not(.secondary)', [$photos[0]]);
        $w->waitFor('document.querySelector("[data-field=couplePhoto] .tile-wrap .tile[aria-pressed=true]")', 20, 'couple photo');
        $assert($w->eval('document.querySelector("#f-partnerOne").value') === 'Marco', 'the names did not come back from the pages');
        $sheet($w);
        foreach ([1, 2, 3] as $i) {
            $see($w, '[data-field="gallery"] [data-add="gallery"]');
            $w->upload('[data-field="gallery"] [data-add="gallery"]', [$photos[$i]]);
            $w->waitFor('document.querySelectorAll("[data-field=gallery] .tile img").length === ' . $i, 20, "gallery photo $i"); // the first one takes the place of the design's own pictures
        }
        $see($w, '[data-field="gallery"] [data-add="gallery"]');
        $w->click('[data-field="gallery"] [data-add="gallery"]');
        $w->waitFor('[...document.querySelectorAll("dialog.dlg h2")].some((x) => /unlock your photo/i.test(x.textContent))', 6, 'a fifth photo asks for the pages');
        $t = (string) $w->eval('document.querySelector("dialog.dlg h2").textContent');
        $w->click('dialog.dlg footer .btn.secondary'); $w->waitFor('!!document.querySelector("dialog.plans-dlg .pl-card")', 5, 'No ads with Premium opens the plans');
        $w->click('dialog.plans-dlg footer .btn'); $w->sleep(0.4);
        $unlockAs(1);
        $locked = $w->eval('[...document.querySelectorAll(".ed-more .more-row b")].map((x) => x.textContent)');
        $assert(in_array('RSVP', $locked, true) && in_array('Dress code', $locked, true), json_encode($locked));
        $w->screenshot("$out/05-wedding.png");
        return "4 photos of your own; fifth → “{$t}”";
    });

    $url = null;
    $step('publish the free wedding; a signed-out guest sees names, date, place and all photos, and no advert', function () use ($b, $wedding, $assert, $out, &$url) {
        $w = $wedding;
        $w->click('[data-close-sheet]'); $w->sleep(0.5);
        $w->click('.ed-mobilebar [data-publish]');
        $w->waitFor('document.querySelector("dialog.dlg .linkbox") && document.querySelector("dialog.dlg .linkbox").textContent.includes("-••••/")', 8, 'the link Free gets');
        $w->click('dialog.dlg footer .btn:not(.secondary)');
        $w->waitFor('document.querySelector(".mk-done .mk-link")', 15, 'share panel');
        $url = 'http://' . (string) $w->eval('document.querySelector(".mk-done .mk-link").textContent');
        $w->sleep(0.9); $w->screenshot("$out/06-share.png");
        $g = $b->newPage($b->newContext(), 360, 740);
        $g->goto($url);
        $g->waitFor('document.querySelector("[data-open]")', 10);
        $g->click('[data-open]');
        try { $g->waitFor('document.querySelector("#stage").dataset.state === "settled"', 25, 'opened'); }
        catch (Throwable $e) { echo "  stage: ", $g->eval('document.querySelector("#stage").dataset.state'), " ", json_encode($g->errors()), "\n"; $g->screenshot("$out/07-guest-stuck.png"); throw $e; }
        $g->eval('document.querySelectorAll(".g-sections img").forEach((i) => { i.loading = "eager"; })');
        try { $g->waitFor('(() => { const i = [...document.querySelectorAll(".g-sections img")].filter((x) => x.src.includes("/media/")); return new Set(i.map((x) => x.src.split("/media/")[1].split("/")[0])).size >= 4 && i.every((x) => x.complete && x.naturalWidth > 0); })()', 20, 'four photos on the page'); }
        catch (Throwable $e) { echo "  guest page images: ", json_encode($g->eval('[...document.querySelectorAll(".g-sections img")].map((x) => [x.src.split("/").slice(-3).join("/"), x.complete, x.naturalWidth])')), "\n"; throw $e; }
        $text = (string) $g->eval('document.body.innerText');
        foreach (['Marco', 'Isabel', 'Manila Cathedral', '17'] as $want) $assert(str_contains($text, $want), "missing on the page: $want");
        $assert(!$g->eval('!!document.querySelector(".g-sponsor")'), 'an advert on a wedding invitation');
        $g->screenshot("$out/07-guest.png");
        return $url;
    });

    $step('the private edit link brings the greeting back with its photos', function () use ($b, $wedding, $ready, $assert) {
        $key = (string) $wedding->eval('(() => { const i = [...document.querySelectorAll(".mk-key input")][0]; return i ? i.value : ""; })()');
        $assert(str_contains($key, '#k='), 'no private edit link');
        $n = $b->newPage($b->newContext(), 360, 740); // another phone
        $n->goto($key);
        $n->waitFor($ready, 15, 'editor from the private link');
        $assert($n->eval('document.querySelectorAll("[data-field=gallery] .tile img").length') === 3 && $n->eval('!!document.querySelector("[data-field=couplePhoto] .tile-wrap .tile[aria-pressed=true]")'), 'photos missing');
        $assert($n->eval('(() => { const i = document.querySelector("[data-field=couplePhoto] .tile-wrap img"); return i.complete && i.naturalWidth > 0; })()') || ($n->sleep(1.5) ?? $n->eval('document.querySelector("[data-field=couplePhoto] .tile-wrap img").naturalWidth > 0')), 'photo does not load');
        return 'opened in a third browser: 4 photos in place';
    });

    $step('the server refuses what the page does not offer', function () use ($b, $base, $ready, $assert) {
        $p = $b->newPage($b->newContext(), 360, 740);
        $p->goto("$base/create/lilac-wishes"); $p->waitFor($ready, 15, 'editor');
        $call = fn(string $path, array $body, string $key = '') => $p->eval('fetch((document.documentElement.dataset.base || "") + ' . json_encode($path) . ', { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", "X-CSRF-Token": document.querySelector("meta[name=csrf-token]").content' . ($key ? ', "X-Owner-Key": ' . json_encode($key) : '') . ' }, body: ' . json_encode(json_encode($body)) . ' }).then(async (r) => ({ s: r.status, d: await r.json() }))');
        $got = [];
        foreach (['To' => ['fields' => ['sender' => 'Jeo', 'recipient' => 'Lola']], 'greeting' => ['fields' => ['sender' => 'Jeo', 'greeting' => 'cheers']], 'music off' => ['fields' => ['sender' => 'Jeo', 'music' => ['source' => 'none']]], 'just a name' => ['fields' => ['sender' => 'Jeo']]] as $what => $draft) {
            $mk = $call('/api/projects', ['templateId' => 'lilac-wishes', 'draft' => $draft]);
            $r = $call('/api/projects/' . $mk['d']['project']['id'] . '/publish', ['slug' => 'free-' . bin2hex(random_bytes(4)), 'operationId' => 'op-' . bin2hex(random_bytes(8))], $mk['d']['ownerKey']);
            $assert($r['s'] === ($what === 'just a name' ? 200 : 402), "$what → {$r['s']}");
            $got[] = "$what → {$r['s']}";
        }
        return implode(', ', $got);
    });

    if ($hasClip) $step('signed in on Free: no email confirmation needed; each video unlocked by the pages, and the next one asks again', function () use ($b, $base, $ready, $sheet, $see, $clip, $walk, $assert, $out) {
        $f = $b->newPage($b->newContext(), 360, 740);
        $f->goto("$base/signin");
        $f->type('#email', 'free@lorcove.test'); $f->type('#password', 'lorcove-local-1');
        $f->click('form[action$="/signin"] button[type=submit]');
        $f->waitFor('location.pathname.endsWith("/studio")', 12, 'signed in');
        $f->goto("$base/create/lilac-wishes"); $f->waitFor($ready, 15, 'editor');
        $sheet($f);
        $f->type('#f-sender', 'Tita Baby');
        $f->click('[data-field="photo"] [data-add="video"]');
        $took = $walk($f, 'video', "$out/08-video");
        $f->upload('dialog.dlg footer .btn:not(.secondary)', [$clip]);
        $f->waitFor('document.querySelector("[data-field=photo] .tile-wrap .tile[aria-pressed=true] video")', 30, 'video chosen');
        $sheet($f); $see($f, '[data-field="photo"] [data-add="video"]');
        $f->click('[data-field="photo"] [data-add="video"]');
        $f->waitFor('[...document.querySelectorAll("dialog.dlg h2")].some((x) => /unlock your video/i.test(x.textContent))', 6, 'the next video asks for the pages again');
        $f->click('dialog.dlg footer .btn.secondary'); $f->waitFor('!!document.querySelector("dialog.plans-dlg .pl-card")', 5, 'plans'); $f->click('dialog.plans-dlg footer .btn'); $f->sleep(0.3);
        $see($f, '[data-field="photo"] .tile-wrap .tile-x');
        $f->click('[data-field="photo"] .tile-wrap .tile-x');
        $f->waitFor('document.querySelector("dialog.dlg .btn.coral")', 5, 'delete question');
        $f->click('dialog.dlg .btn.coral');
        $f->waitFor('!document.querySelector("[data-field=photo] .tile-wrap video")', 8, 'video gone');
        return "pages and back in $took s; the next video asks for the pages again";
    });
    else echo "SKIP  the free video (ffmpeg not found)\n";

    $errs = array_filter(array_merge($a->errors(), $wedding->errors()), fn($e) => !str_contains($e, '404')); // the unsigned photo address is refused on purpose
    echo $errs ? "Console errors:\n  " . implode("\n  ", $errs) . "\n" : "No unexpected console errors.\n";
} catch (Throwable $e) {
    $exit = 1;
} finally {
    $b->close();
    if ($ownUnlock === null) Settings::forget('ads.unlock'); else Settings::set('ads.unlock', $ownUnlock, 'tests/e2e/free.php');
}
file_put_contents("$out/free-results.json", json_encode($results, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
echo 'Done: ' . count(array_filter($results, fn($r) => $r[0] === 'ok')) . ' of ' . count($results) . " checks. Screenshots in $out\n";
exit($exit);
