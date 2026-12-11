<?php
declare(strict_types=1);
/**
 * Premium and Studio choices on the 3D designs: colours, lettering, own link, Studio effects, plan enforcement per option, CSV export.
 *   php -d extension=gd tests/e2e/studio.php [baseUrl] [outDir]
 * Signs in with the local fixture accounts created by bin/migrate.php --seed.
 */
require __DIR__ . '/Cdp.php';

$base = rtrim($argv[1] ?? 'http://localhost/lorcove', '/');
$out = $argv[2] ?? sys_get_temp_dir() . '/lorcove-studio';
@mkdir($out, 0777, true);
$step = function (string $label, callable $fn) {
    try { $note = $fn(); echo "PASS  $label" . ($note ? " — $note" : '') . "\n"; return $note; }
    catch (Throwable $e) { echo "FAIL  $label — " . $e->getMessage() . "\n"; throw $e; }
};
$assert = function (bool $cond, string $msg) { if (!$cond) throw new RuntimeException($msg); };
$signIn = function (Page $p, string $email) use ($base) {
    $p->goto("$base/signin");
    $p->type('#email', $email); $p->type('#password', 'lorcove-local-1');
    $p->click('form[action$="/signin"] button[type=submit]');
    $p->waitFor('location.pathname.slice((document.documentElement.dataset.base || "").length) === "/studio"', 12, 'My Studio after sign-in');
};
/** Runs fetch() inside the page with its own session and CSRF token. */
$call = fn(Page $p, string $method, string $path, array $body = null, array $headers = []) => $p->eval('(async () => { const r = await fetch((document.documentElement.dataset.base || "") + ' . json_encode($path) . ', { method: ' . json_encode($method)
    . ', headers: Object.assign({ "Content-Type": "application/json", Accept: "application/json", "X-CSRF-Token": (document.querySelector("meta[name=csrf-token]") || {}).content || "" }, ' . json_encode((object) $headers) . ')'
    . ($body !== null ? ', body: JSON.stringify(' . json_encode($body, JSON_UNESCAPED_UNICODE) . ')' : '') . ' }); const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch {} return { status: r.status, type: r.headers.get("content-type"), d, t: d ? "" : t.slice(0, 400) }; })()');
$setLocal = fn(Page $p, string $sel, string $v) => $p->eval("(() => { const i = document.querySelector(" . json_encode($sel) . "); i.value = " . json_encode($v) . "; i.dispatchEvent(new Event('change', { bubbles: true })); })()");

$b = new Cdp();
$exit = 0;
try {
    $s = $b->newPage($b->newContext(), 1280, 900, false);
    $link = null; $pid = null; $mine = 'mikaela-&-jose-' . bin2hex(random_bytes(2));

    $step('Studio account: evergreen colours, hand-script names and candlelight on the live stage', function () use ($s, $base, $signIn, $setLocal, $assert, $out) {
        $signIn($s, 'studio@lorcove.test');
        $s->goto("$base/create/sampaguita-vow");
        $s->waitFor('document.querySelector("#f-partnerOne") && document.querySelector("[data-stage]").dataset.state === "settled"', 12, 'editor');
        $s->type('#f-partnerOne', 'Mikaela'); $s->type('#f-partnerTwo', 'José');
        $setLocal($s, '#f-ceremony', '2027-06-12T15:30');
        $s->type('[data-field="ceremonyVenue"] input', 'Paoay Church');
        $s->click('#tab-style');
        $s->click('.swatch[aria-label="Evergreen"]');
        $s->eval('[...document.querySelectorAll("#panel-style .seg button")].find((x) => x.textContent === "Hand script").click()');
        $s->waitFor('getComputedStyle(document.querySelector("[data-root]")).getPropertyValue("--bg").trim() === "#0e2c24"', 6, 'evergreen page');
        $s->click('#tab-layers');
        $s->click('input[aria-label="Show Candlelight"]');
        $s->waitFor('document.querySelector("[data-stage] .vignette") && document.querySelector("canvas.fx-canvas")', 6, 'candlelight on the stage');
        $s->sleep(1.5);
        $s->screenshot("$out/editor-studio.png");
        $face = $s->eval('getComputedStyle(document.querySelector("[data-stage] .slot .ln.names")).fontFamily');
        $assert(str_contains($face, 'Great Vibes'), 'names are not in the hand script: ' . $face);
        return 'Evergreen, Great Vibes names, candlelight';
    });

    $step('choose an own link, publish, reload the editor: every choice is still there', function () use ($s, &$link, &$pid, $mine, $assert) {
        $s->click('[data-publish]');
        $s->waitFor('document.querySelector("dialog #f-slug")', 10, 'own link field');
        $s->eval('(() => { const i = document.querySelector("dialog #f-slug"); i.value = ' . json_encode(strtoupper($mine)) . '; i.dispatchEvent(new Event("input", { bubbles: true })); })()');
        $assert($s->eval('document.querySelector("dialog #f-slug").value') === $mine, 'the link is not kept in lower case');
        $s->waitFor('document.querySelector("dialog .slug-state.ok")', 10, 'link available');
        $s->eval('[...document.querySelectorAll("dialog footer .btn")].pop().click()');
        $s->waitFor('document.querySelector(".mk-done .mk-link")', 15, 'share view');
        $link = 'http://' . (string) $s->eval('document.querySelector(".mk-done .mk-link").textContent');
        $assert(str_ends_with($link, "/wedding/$mine/invitation"), "own link not used: $link");
        $pid = (string) $s->eval('location.pathname.split("/").pop()');
        $s->goto((string) $s->eval('location.origin + (document.documentElement.dataset.base || "")') . "/edit/$pid");
        $s->waitFor('document.querySelector("#tab-style")', 12, 'editor again');
        $s->click('#tab-style');
        $assert($s->eval('document.querySelector(".swatch[aria-label=\'Evergreen\']").getAttribute("aria-pressed")') === 'true', 'colours not kept');
        $s->click('#tab-layers');
        $assert($s->eval('!!document.querySelector("input[aria-label=\'Hide Candlelight\']")') === true, 'effect not kept');
        return $link;
    });

    $step('guest gets the chosen colours from the first paint, then candlelight after opening', function () use ($b, &$link, $assert, $out) {
        $g = $b->newPage($b->newContext(), 390, 844, true);
        $g->goto($link);
        $bg = $g->eval('getComputedStyle(document.querySelector(".g-root")).getPropertyValue("--bg").trim()');
        $assert($bg === '#0e2c24', 'page colour from the server: ' . $bg);
        $g->sleep(0.8);
        $g->screenshot("$out/guest-closed.png");
        $g->click('[data-open]');
        $g->waitFor('document.querySelector("#stage").dataset.state === "settled"', 12, 'settled');
        $g->waitFor('!!document.querySelector("#stage .vignette")', 6, 'candlelight');
        $g->sleep(1.5);
        $g->screenshot("$out/guest-settled.png");
        $names = $g->eval('document.querySelector("#stage .slot[data-slot=card]").innerText');
        $assert(str_contains($names, 'Mikaela') && str_contains($names, 'José'), 'names: ' . $names);
        $assert($g->errors() === [], 'console errors: ' . json_encode($g->errors()));
        return str_replace("\n", ' / ', $names);
    });

    $step('RSVP spreadsheet is available to Studio', function () use ($s, $call, &$pid, $assert) {
        $r = $call($s, 'GET', "/studio/projects/$pid/rsvps.csv");
        $assert($r['status'] === 200 && str_contains((string) $r['type'], 'text/csv'), 'CSV: ' . json_encode($r));
        return 'text/csv';
    });

    $step('Premium account: a Studio effect can be looked at, never saved', function () use ($b, $base, $signIn, $call, $assert, $out) {
        $p = $b->newPage($b->newContext(), 1280, 900, false);
        $signIn($p, 'premium@lorcove.test');
        $p->goto("$base/create/sampaguita-vow");
        $p->waitFor('document.querySelector("#tab-layers") && document.querySelector("[data-stage]").dataset.state === "settled"', 12, 'editor');
        $p->click('#tab-layers');
        $p->eval('[...document.querySelectorAll(".layer-list li")].find((li) => li.textContent.includes("Candlelight")).querySelector("button.btn").click()');
        $p->waitFor('document.querySelector(".toast.look") && document.querySelector("[data-stage] .vignette")', 8, 'a look at candlelight');
        $p->sleep(0.6);
        $p->screenshot("$out/premium-look.png");
        $p->waitFor('!document.querySelector(".toast.look") && !document.querySelector("[data-stage] .vignette")', 14, 'the look ends by itself');
        $mk = fn(array $more = []) => ['templateId' => 'sampaguita-vow', 'draft' => ['fields' => ['partnerOne' => 'A', 'partnerTwo' => 'B']] + $more];
        $c = $call($p, 'POST', '/api/projects', $mk(['theme' => ['palette' => 'evergreen']]));
        $assert($c['status'] === 201 && $c['d']['project']['draft']['theme']['palette'] === 'evergreen', 'Premium colours refused: ' . json_encode($c));
        $id = $c['d']['project']['id']; $draft = $c['d']['project']['draft']; $rev = $c['d']['project']['revision'];
        $draft['effects']['candlelight'] = true;
        $r = $call($p, 'PATCH', "/api/projects/$id/draft", ['draft' => $draft, 'baseRevision' => $rev]);
        $assert($r['status'] === 402 && $r['d']['error']['details']['needed'] === 'studio', 'Studio effect save: ' . json_encode($r));
        $draft['effects']['candlelight'] = false; $draft['theme']['palette'] = '<script>';
        $r2 = $call($p, 'PATCH', "/api/projects/$id/draft", ['draft' => $draft, 'baseRevision' => $rev]);
        $assert($r2['status'] === 200 && $r2['d']['draft']['theme']['palette'] === 'linen', 'unknown value not normalised: ' . json_encode($r2));
        return 'a look for 8 seconds; Studio effect → 402 studio; unknown value → the design\'s own';
    });

    $step('signed-out visitor cannot publish Premium colours or a Studio effect', function () use ($b, $base, $call, $assert) {
        $v = $b->newPage($b->newContext(), 390, 844, true);
        $v->goto("$base/create/lilac-wishes");
        $v->waitFor('document.querySelector("#f-sender")', 12, 'editor');
        $got = [];
        foreach (['Premium colours' => [['theme' => ['palette' => 'night']], 'premium'], 'Studio effect' => [['effects' => ['bokeh' => true]], 'studio'], 'just a name' => [[], null]] as $what => [$change, $need]) {
            $mk = $call($v, 'POST', '/api/projects', ['templateId' => 'lilac-wishes', 'draft' => ['fields' => ['sender' => 'Jeo']]]);
            $assert($mk['status'] === 201, 'create: ' . json_encode($mk));
            $d = array_replace_recursive($mk['d']['project']['draft'], $change);
            $r = $call($v, 'POST', '/api/projects/' . $mk['d']['project']['id'] . '/publish', ['draft' => $d, 'slug' => 'test-' . bin2hex(random_bytes(4)), 'operationId' => 'op-' . bin2hex(random_bytes(8))], ['X-Owner-Key' => $mk['d']['ownerKey']]);
            $assert($need ? ($r['status'] === 402 && $r['d']['error']['details']['needed'] === $need) : $r['status'] === 200, "$what: " . json_encode($r));
            if (!$need) $assert(preg_match('#/birthday/from-jeo-[a-z0-9]{4}/greeting$#', $r['d']['publication']['url']) === 1, 'Free chose its own link: ' . $r['d']['publication']['url']);
            $got[] = "$what → " . $r['status'];
        }
        return implode(', ', $got);
    });
    echo "Done. Screenshots in $out\n";
} catch (Throwable $e) {
    $exit = 1;
    fwrite(STDERR, $e->getMessage() . "\n");
} finally {
    $b->close();
}
exit($exit);
