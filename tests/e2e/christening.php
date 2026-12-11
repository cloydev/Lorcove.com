<?php
declare(strict_types=1);
/**
 * A Free christening on First Light, at phone size: the child, parents, date, church and a portrait in the editor; the
 * link Free gets (the child's name and a random ending); a signed-out guest opens the 3D opening and reads it all.
 *   php -d extension=gd tests/e2e/christening.php [baseUrl] [outDir]
 */
require dirname(__DIR__, 2) . '/app/bootstrap.php';
require __DIR__ . '/Cdp.php';

use Lorcove\Core\Config;

if (Config::isProduction()) exit("Local only.\n");
$base = rtrim($argv[1] ?? 'http://localhost/lorcove', '/');
$out = $argv[2] ?? sys_get_temp_dir() . '/lorcove-christening';
@mkdir($out, 0777, true);
$assert = function (bool $ok, string $what): void { if (!$ok) throw new RuntimeException($what); };
$results = [];
$step = function (string $label, callable $fn) use (&$results) {
    try { $note = $fn(); $results[] = ['ok', $label, $note]; echo "PASS  $label" . ($note ? " — $note" : '') . "\n"; }
    catch (Throwable $e) { $results[] = ['fail', $label, $e->getMessage()]; echo "FAIL  $label — " . $e->getMessage() . "\n"; throw $e; }
};

$im = imagecreatetruecolor(1200, 1500);
for ($y = 0; $y < 1500; $y++) imageline($im, 0, $y, 1199, $y, imagecolorallocate($im, 210 - intdiv($y, 20), 190 - intdiv($y, 25), 160));
imagejpeg($im, $photo = str_replace('/', DIRECTORY_SEPARATOR, realpath($out) . '/portrait.jpg'), 88);

$ready = 'document.querySelector("[data-stage]") && document.querySelector("[data-stage]").dataset.state === "settled" && document.querySelector(".ed-panels .ed-group")';
$b = new Cdp();
$exit = 0; $e = null; $g = null; $url = null;
try {
    $step('editor: the child, parents, date, church and a portrait on the Free plan', function () use ($b, $base, $ready, $photo, $assert, $out, &$e) {
        $e = $b->newPage($b->newContext(), 360, 740);
        $e->goto("$base/create/first-light");
        $e->waitFor($ready, 15, 'editor');
        if (!$e->eval('document.querySelector("#ed-inspector").classList.contains("open")')) { $e->click('.ed-mobilebar [data-open-sheet]'); $e->sleep(0.5); }
        $e->type('#f-childName', 'Ma. Concepción Ñiño');
        $e->type('#f-parents', 'Jeo & Ghelee');
        $e->eval('(() => { const el = document.querySelector("#f-ceremony"); el.value = "2027-02-14T10:00"; el.dispatchEvent(new Event("change", { bubbles: true })); })()');
        $e->eval('(() => { const i = document.querySelector("[data-field=church] input[type=text]"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, "San Agustin Church"); i.dispatchEvent(new Event("input", { bubbles: true })); })()');
        $e->upload('[data-field="portrait"] [data-add="photo"]', [$photo]);
        $e->waitFor('document.querySelector("[data-field=portrait] .tile-wrap .tile[aria-pressed=true]")', 20, 'portrait chosen');
        $locked = $e->eval('[...document.querySelectorAll(".ed-more .more-row b")].map((x) => x.textContent)');
        $assert(in_array('Music', $locked, true) && in_array('Choose your own link', $locked, true), 'Premium parts offered on Free: ' . json_encode($locked));
        $e->screenshot("$out/01-editor.png");
        return 'Premium only, listed under More: ' . implode(', ', $locked);
    });

    $step('publish: Free gets the child\'s name and a random ending', function () use (&$e, $assert, $out, &$url) {
        $e->click('[data-close-sheet]'); $e->sleep(0.5);
        $e->click('.ed-mobilebar [data-publish]');
        $e->waitFor('document.querySelector("dialog.dlg .linkbox") && document.querySelector("dialog.dlg .linkbox").textContent.includes("-••••/")', 8, 'the link Free gets');
        $e->click('dialog.dlg footer .btn:not(.secondary)');
        $e->waitFor('document.querySelector(".mk-done .mk-link")', 15, 'share panel');
        $url = 'http://' . (string) $e->eval('document.querySelector(".mk-done .mk-link").textContent');
        $assert((bool) preg_match('~/christening/concepcion-christening-[a-z0-9]{4,}/invitation$~', $url), "link: $url");
        $e->sleep(0.9); $e->screenshot("$out/02-share.png");
        return $url;
    });

    $step('a signed-out guest: the 3D opening, then the child, parents, date, church and portrait', function () use ($b, &$url, $assert, $out, &$g) {
        $g = $b->newPage($b->newContext(), 360, 740);
        $g->goto($url);
        $g->waitFor('document.querySelector("[data-open]")', 10, 'cover');
        $assert(str_contains((string) $g->eval('document.querySelector("#stage").innerText'), 'Concepción'), 'the name is not on the cover');
        $g->screenshot("$out/03-cover.png");
        $g->click('[data-open]');
        $g->waitFor('document.querySelector("#stage").dataset.state === "settled"', 15, 'opened');
        $g->eval('document.querySelectorAll("img[loading=lazy]").forEach((i) => { i.loading = "eager"; })');
        $g->waitFor('[...document.querySelectorAll("img")].some((x) => x.src.includes("/media/") && x.complete && x.naturalWidth > 0)', 15, 'the portrait');
        $text = (string) $g->eval('document.body.innerText');
        foreach (['Concepción', 'Jeo & Ghelee', 'San Agustin Church', 'February 14, 2027'] as $want) $assert(str_contains($text, $want), "missing on the page: $want");
        $assert(!$g->eval('!!document.querySelector(".g-sponsor")'), 'an advert on a christening invitation');
        $g->sleep(0.5); $g->screenshot("$out/04-guest.png");
        return 'name, parents, church, date and portrait shown; no advert';
    });

    $errs = array_merge($e->errors(), $g->errors());
    echo $errs ? "Console errors:\n  " . implode("\n  ", $errs) . "\n" : "No console errors.\n";
    if ($errs) $exit = 1;
} catch (Throwable $x) {
    $exit = 1;
    if ($e) $e->screenshot("$out/fail-editor.png");
    if ($g) $g->screenshot("$out/fail-guest.png");
} finally {
    $b->close();
}
echo 'Done: ' . count(array_filter($results, fn($r) => $r[0] === 'ok')) . ' of ' . count($results) . " checks. Screenshots in $out\n";
exit($exit);
