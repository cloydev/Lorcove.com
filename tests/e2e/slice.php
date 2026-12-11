<?php
declare(strict_types=1);
/**
 * Acceptance test for a free greeting, driven through the real UI (Lilac Wishes by default).
 *   php tests/e2e/slice.php [baseUrl] [outDir] [lilac-wishes|birthday-pop|paskong-parol|midnight-glow|ruby-season]
 * Two isolated browser contexts: A creates and publishes, B is a separate signed-out browser.
 */
require __DIR__ . '/Cdp.php';

$base = rtrim($argv[1] ?? 'http://localhost/lorcove', '/');
$out = $argv[2] ?? sys_get_temp_dir() . '/lorcove-e2e';
define('T', $argv[3] ?? 'lilac-wishes');
define('OCC', ['lilac-wishes' => 'birthday', 'birthday-pop' => 'birthday', 'paskong-parol' => 'christmas', 'midnight-glow' => 'newyear', 'ruby-season' => 'holidays'][T] ?? exit("Free greetings only
"));
// The open-card area that shows the name (a design may also show it on its cover or on a second panel) and which of
// its template lines holds the name: the test taps that very line, as a person would.
$tdef = json_decode((string) file_get_contents(dirname(__DIR__, 2) . '/app/templates/' . T . '.json'), true);
foreach ($tdef['scene']['slots'] as $k => $s) {
    if ($k === 'cover') continue;
    foreach ($s['lines'] ?? [] as $i => $l) if (str_contains($l['text'], '{sender}')) { define('SLOT', $k); define('NAME_LINE', $i); break 2; } // on the Free plan the greeting says who it is from
}
defined('SLOT') || exit('No name line on ' . T . "\n");
$SLOT_SEL = '.slot[data-slot="' . SLOT . '"]';
@mkdir($out, 0777, true);
$NAME = 'Ma. Concepción Ñiño-Dela Cruz';
$results = [];
$step = function (string $label, callable $fn) use (&$results) {
    $t = microtime(true);
    try { $note = $fn(); $results[] = ['ok', $label, round(microtime(true) - $t, 2), $note]; echo "PASS  $label" . ($note ? " — $note" : '') . "\n"; }
    catch (Throwable $e) { $results[] = ['fail', $label, round(microtime(true) - $t, 2), $e->getMessage()]; echo "FAIL  $label — " . $e->getMessage() . "\n"; throw $e; }
};

$b = new Cdp();
$exit = 0;
try {
    $ctxA = $b->newContext();
    $a = $b->newPage($ctxA, 360, 740);
    $url = null;

    $step('A: gallery loads at 360px', function () use ($a, $base, $out) {
        $a->goto("$base/templates");
        $a->waitFor('document.querySelector(\'[data-preview="' . T . '"]\')');
        $a->eval('document.querySelector(".tc[data-template=\\"' . T . '\\"]").scrollIntoView({ block: "center" })'); // on a phone the card nearest the middle plays by itself
        $a->waitFor('document.querySelector(".tc[data-template=\\"' . T . '\\"]").classList.contains("is-on")', 6, 'card plays in place');
        $a->sleep(1.2);
        $p = $a->eval('(() => { const v = document.querySelector(".tc.is-on video"); return v ? Math.round(v.currentTime * 10) / 10 : "no clip"; })()');
        $a->screenshot("$out/01-gallery.png");
        return "the card plays its own preview ($p s in)";
    });
    $step('A: card opens the preview overlay, opening plays, tour runs', function () use ($a, $out) {
        $a->click('.tc-meta [data-preview="' . T . '"]');
        $a->waitFor('document.querySelector(".pv .stage")', 8, 'preview overlay');
        $a->waitFor('document.querySelector(".pv .stage[data-state=\'settled\']")', 10, 'settled preview');
        $a->sleep(0.4);
        $a->screenshot("$out/02-preview.png");
        $path = $a->eval('location.pathname.slice((document.documentElement.dataset.base || "").length)');
        if ($path !== '/templates/' . T) throw new RuntimeException("history URL is $path");
        $a->sleep(3.6);
        $scrolled = $a->eval('document.querySelector(".pv .pv-scroll").scrollTop');
        return "url=$path, auto-tour scrolled {$scrolled}px";
    });
    $step('A: Back closes the preview and restores the gallery', function () use ($a) {
        $a->eval('history.back()');
        $a->waitFor('!document.querySelector(".pv") && location.pathname.slice((document.documentElement.dataset.base || "").length) === "/templates"', 6, 'overlay closed');
        $focused = $a->eval('document.activeElement && document.activeElement.dataset.preview');
        return 'focus returned to ' . ($focused ?: 'nothing');
    });
    $step('A: Use this template opens the editor', function () use ($a, $base) {
        $a->click('.tc-meta [data-preview="' . T . '"]');
        $a->waitFor('document.querySelector(".pv .pv-cta a.btn")', 8);
        $a->click('.pv .pv-cta a.btn');
        $a->waitFor('location.pathname.slice((document.documentElement.dataset.base || "").length) === "/create/' . T . '" && document.querySelector("#f-sender")', 10, 'editor');
        if ($a->eval('!!document.querySelector("#f-recipient")')) throw new RuntimeException('"To" is offered on the Free plan');
        return 'Free plan: "Your name" to type, "To" listed under More with Premium';
    });
    $step('A: tapping the card focuses the name field; a line opens its own field; long ñ name fits', function () use ($a, $out, $NAME, $SLOT_SEL, $tdef) {
        $slot = "[data-stage] $SLOT_SEL.editable";
        $a->waitFor('document.querySelector(' . json_encode($slot) . ') && document.querySelector("[data-stage]").dataset.state === "settled"', 8, 'card on the stage');
        $a->sleep(0.3);
        $hit = $a->eval('(() => { const s = document.querySelector(' . json_encode($slot) . '); const r = s.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width/2, r.top + r.height/2); return e ? (e.className || e.tagName) + (e.closest(".slot") ? " (in slot)" : "") : "none"; })()');
        $a->click($slot);
        try { $a->waitFor('document.activeElement && document.activeElement.id === "f-sender"', 5, 'name focused'); }
        catch (Throwable $e) { $a->screenshot("$out/03-fail.png"); throw new RuntimeException($e->getMessage() . " (tap hit: $hit; active: " . $a->eval('document.activeElement && (document.activeElement.id || document.activeElement.className || document.activeElement.tagName)') . ')'); }
        $a->type('#f-sender', $NAME);
        $a->sleep(0.5);
        $a->click('[data-close-sheet]');
        $a->sleep(0.6);
        // Now that the name is on the card: tapping that very line opens its own field.
        $want = 'f-sender';
        $a->click("$slot .ln[data-src=\"" . NAME_LINE . '"]');
        $a->waitFor('document.activeElement && document.activeElement.id === ' . json_encode($want), 5, "$want focused by tapping its line");
        $a->click('[data-close-sheet]');
        $a->sleep(0.6);
        $text = $a->eval('document.querySelector(' . json_encode("[data-stage] $SLOT_SEL") . ').innerText');
        $fits = $a->eval('(() => { const s = document.querySelector(' . json_encode("[data-stage] $SLOT_SEL") . '); const k = [...s.children]; const h = k[k.length-1].offsetTop + k[k.length-1].offsetHeight - k[0].offsetTop; return h <= s.clientHeight + 1 && k.every(c => c.scrollWidth <= c.clientWidth + 1); })()');
        $a->screenshot("$out/03-editor.png");
        if (mb_stripos($text, 'ñiño') === false && mb_stripos($text, 'concepción') === false) throw new RuntimeException('name not on the card: ' . $text);
        if (!$fits) throw new RuntimeException('text overflows the slot');
        return 'card text: ' . str_replace("\n", ' / ', $text) . "; line tap → #$want";
    });
    $step('A: preview before saving shows the working draft', function () use ($a, $out, $SLOT_SEL) {
        $a->click('.ed-mobilebar [data-preview]');
        try { $a->waitFor('document.querySelector(".ed-preview .stage[data-state=\'settled\']")', 10, 'preview settled'); }
        catch (Throwable $e) {
            $a->screenshot("$out/04-fail.png");
            $diag = $a->eval('(() => { const st = document.querySelector(".ed-preview .stage"); return st ? "state=" + st.dataset.state + " layers=" + st.querySelectorAll(".layer").length : "no .ed-preview; active=" + (document.activeElement && (document.activeElement.className || document.activeElement.tagName)); })()');
            throw new RuntimeException($e->getMessage() . " ($diag; errors: " . implode(' | ', $a->errors()) . ')');
        }
        $txt = $a->eval('document.querySelector(' . json_encode(".ed-preview $SLOT_SEL") . ').innerText');
        $a->screenshot("$out/04-preview-unsaved.png");
        $a->click('.ed-preview .pv-bar .tool:last-child');
        $a->waitFor('!document.querySelector(".ed-preview")', 4);
        return str_replace("\n", ' / ', $txt);
    });
    $step('A: publish and get the share panel', function () use ($a, $out, &$url) {
        $a->click('.ed-mobilebar [data-publish]');
        $a->waitFor('document.querySelector("dialog.dlg footer .btn:not(.secondary)")', 6, 'publish dialog');
        $link = $a->eval('document.querySelector("dialog.dlg .linkbox").textContent'); // Free: the link is made, with a random ending
        if (!str_contains($link, '-••••/')) throw new RuntimeException('Free should not choose the link: ' . $link);
        $a->screenshot("$out/05-publish-dialog.png");
        $a->click('dialog.dlg footer .btn:not(.secondary)');
        $a->waitFor('document.querySelector(".mk-done .mk-link")', 12, 'share view');
        $url = 'http' . (str_starts_with($a->eval('location.protocol'), 'https') ? 's' : '') . '://' . $a->eval('document.querySelector(".mk-done .mk-link").textContent');
        $a->sleep(0.9);
        $a->screenshot("$out/06-share.png");
        if (!preg_match('#^https?://(' . OCC . '\.[^/]+|[^/]+(/[^/]+)?/' . OCC . ')/from-[a-z0-9-]+-[a-z0-9]{4}/greeting$#', $url)) throw new RuntimeException("unexpected url $url");
        return $url;
    });
    $step('A: copy link', function () use ($a) {
        $a->click('.mk-done [data-copy-link]');
        $a->sleep(0.4);
        return trim((string) $a->eval('document.querySelector(".mk-done [data-copy-link]").innerText'));
    });

    $ctxB = $b->newContext();
    $g = $b->newPage($ctxB, 360, 740);
    $step('B (second signed-out browser): link opens the greeting', function () use ($g, $out, &$url, $NAME) {
        $g->goto($url);
        $g->waitFor('document.querySelector("[data-open]")', 8);
        $cookies = $g->eval('document.cookie');
        $cover = $g->eval('(document.querySelector(".slot[data-slot=\'cover\']") || document.querySelector(".stage-cta .to")).innerText');
        // Before the tap there is only the cover.
        $below = (int) $g->eval('document.documentElement.scrollHeight - innerHeight');
        if ($below > 2) throw new RuntimeException("the page under the cover can be scrolled to before the tap ($below px)");
        // The server prints the words in the size they keep; the browser's own measuring may only touch it up.
        $g->sleep(0.8); $off = $g->eval('Math.max(0, ...[...document.querySelectorAll("#stage > .scene > .prints > .slot")].map((el) => Math.abs(+getComputedStyle(el).getPropertyValue("--fit0-p") / (+el.style.getPropertyValue("--fit") || 1) - 1)))');
        if ($off > 0.05) throw new RuntimeException('the words on the card change size by ' . round($off * 100) . '% after the first picture');
        $g->screenshot("$out/07-guest-cover.png");
        if (mb_stripos($cover, 'ñiño') === false && mb_stripos($cover, 'concepción') === false && stripos($cover, 'for you') === false) throw new RuntimeException('cover says neither who it is from nor "for you": ' . $cover);
        return 'cover: ' . str_replace("\n", ' / ', $cover) . '; cookies: ' . ($cookies === '' ? 'none' : $cookies);
    });
    $step('B: first tap opens it; greeting and countdown visible', function () use ($g, $out, $SLOT_SEL) {
        $g->click('[data-open]');
        $g->waitFor('document.querySelector("#stage").dataset.state === "settled"', 8, 'settled');
        $g->sleep(0.5);
        $card = $g->eval('document.querySelector(' . json_encode($SLOT_SEL) . ').innerText');
        $g->screenshot("$out/08-guest-open.png");
        if (mb_stripos($card, 'ñiño') === false && mb_stripos($card, 'concepción') === false) throw new RuntimeException('the opened card lacks the name: ' . $card);
        $days = $g->eval('document.querySelector("[data-u=d]") ? document.querySelector("[data-u=d]").textContent : "arrived"');
        return str_replace("\n", ' / ', $card) . "; countdown days=$days";
    });
    $step('B: without scripts there is only the cover too, and "Tap to open" leads to the pages', function () use ($b, &$url, $out) {
        $n = $b->newPage($b->newContext(), 360, 740, true); $b->call('Emulation.setScriptExecutionDisabled', ['value' => true], $n->sid);
        $n->goto($url); $n->sleep(0.6);
        if ((int) $n->eval('document.documentElement.scrollHeight - innerHeight') > 2) throw new RuntimeException('the pages show before the tap');
        $n->eval('location.hash = "content"; 0'); $n->sleep(0.6); // what the link does
        $shown = $n->eval('[...document.querySelectorAll(".g-sections, .g-foot")].map((x) => getComputedStyle(x).display !== "none" && x.getBoundingClientRect().height > 40)');
        $n->screenshot("$out/08a-no-scripts.png");
        if ($shown !== [true, true] || $n->eval('document.querySelector("[data-open]").getAttribute("href")') !== '#content') throw new RuntimeException('the pages stay hidden: ' . json_encode($shown));
        return 'cover only, then the plain pages';
    });
    $step('B: the pages open while scrolling; the 3D scene opens by itself and its video plays', function () use ($g, $out) {
        $g->waitFor('document.querySelectorAll(".leaf").length >= 3', 8, 'the pages');
        if ($g->eval('document.querySelectorAll(".stage-tools, .sound-opt").length')) throw new RuntimeException('the old round buttons are back');
        $n = (int) $g->eval('document.querySelectorAll(".leaf").length');
        for ($i = 0; $i < $n; $i++) {
            // a page behind the other tab: the guest presses that tab first
            $g->eval("(() => { const t = document.querySelectorAll('.leaf')[$i].closest('[role=tabpanel]'); if (t && t.hidden) document.getElementById(t.getAttribute('aria-labelledby')).click(); })()");
            $g->eval("(() => { const l = document.querySelectorAll('.leaf')[$i], s = l.querySelector('.stage.book') || l; window.scrollTo({ top: s.getBoundingClientRect().top + scrollY - (s === l ? innerHeight * 0.25 : 0), behavior: 'instant' }); })()");
            $g->waitFor("(() => { const l = document.querySelectorAll('.leaf')[$i]; return l.classList.contains('open'); })()", 16, 'page ' . ($i + 1) . ' to open');
            if ($g->eval("!!document.querySelectorAll('.leaf')[$i].querySelector('.stage.book')")) {
                $g->waitFor('document.querySelector(".stage.book").dataset.state === "settled"', 14, 'the 3D scene to open');
                $g->waitFor('(() => { const v = document.querySelector(".stage.book .print-photo video"); return v && !v.paused && v.currentTime > 0.2; })()', 12, 'the video in the scene to play');
                $g->screenshot("$out/08b-scene.png");
            }
        }
        $stuck = $g->eval('[...document.querySelectorAll(".leaf [class*=op-], .leaf .op, .leaf .env, .leaf .win, .leaf .dim, .leaf.shut")].length');
        if ($stuck) throw new RuntimeException("$stuck pieces of the openings were left behind");
        return "$n pages opened, the video in the scene plays";
    });
    $mine = $editUrl = null;
    $step('B: a name and Create at the end: their own greeting and its link to copy', function () use ($g, $out, &$mine, &$editUrl) {
        $g->eval('document.querySelector(".g-make").scrollIntoView({ block: "center" })');
        $g->sleep(0.4);
        $g->click('.g-make [type="submit"]'); // nothing typed yet: a clear message, nothing created
        $g->waitFor('!document.querySelector(".g-make .err").hidden', 4, 'empty-name message');
        $msg = $g->eval('document.querySelector(".g-make .err").textContent');
        $g->type('.g-make input[data-name="sender"]', 'Ghelee');
        if ($g->eval('document.querySelectorAll(".g-make .names input").length') !== 1) throw new RuntimeException('the form asks for more than one name');
        if ($g->eval('document.querySelectorAll(".g-make h2, .g-make img").length')) throw new RuntimeException('the card is not minimal any more');
        $g->screenshot("$out/09a-your-turn-form.png");
        $g->click('.g-make [type="submit"]');
        $g->waitFor('document.querySelector(".g-make.made .linkbox")', 12, 'own greeting link');
        $mine = 'http' . (str_starts_with($g->eval('location.protocol'), 'https') ? 's' : '') . '://' . trim((string) $g->eval('document.querySelector(".g-make.made .linkbox").textContent'));
        $editUrl = (string) $g->eval('(document.querySelector(".g-make.made [data-edit]") || { dataset: {} }).dataset.edit || ""');
        $g->sleep(0.7); $g->screenshot("$out/09-your-turn.png");
        if (!preg_match('#(/|//)' . OCC . '(\.[^/]+)?/from-ghelee-[a-z0-9]{4}/greeting$#', $mine)) throw new RuntimeException("unexpected link $mine");
        if (!str_contains($editUrl, '#k=')) throw new RuntimeException('no private edit link for a signed-out guest');
        $g->click('.g-make.made [data-copy-link]'); $g->sleep(0.4);
        $copied = trim((string) $g->eval('document.querySelector(".g-make.made [data-copy-link]").innerText'));
        return "\"$msg\" → $mine ($copied; + private edit link)";
    });
    $step('B: the new greeting opens for anyone and is from the new sender', function () use ($b, &$mine, $SLOT_SEL) {
        $c = $b->newPage($b->newContext(), 360, 740);
        $c->goto($mine);
        $c->waitFor('document.querySelector("[data-open]")', 8);
        $c->click('[data-open]');
        $c->waitFor('document.querySelector("#stage").dataset.state === "settled"', 10, 'settled');
        $text = $c->eval('document.querySelector(' . json_encode($SLOT_SEL) . ').innerText + " " + document.body.innerText');
        if (stripos($text, 'Ghelee') === false) throw new RuntimeException('new sender not shown');
        if (mb_stripos($text, 'Ñiño') !== false) throw new RuntimeException('the original recipient leaked into the new greeting');
        return 'signed-out third browser sees "Ghelee"; nothing of the original copied';
    });
    $step('B: the private link opens the editor for that page', function () use ($b, &$editUrl) {
        $e = $b->newPage($b->newContext(), 390, 844);
        $e->goto($editUrl);
        $e->waitFor('document.querySelector("#f-sender")', 15, 'editor');
        $val = $e->eval('document.querySelector("#f-sender").value');
        if ($val !== 'Ghelee') throw new RuntimeException("editor sender is \"$val\"");
        return 'editor opened with From = Ghelee';
    });
    $step('A: original link still intact', function () use ($a, &$url, $NAME) {
        $a->goto($url);
        $a->waitFor('document.querySelector("[data-open]")', 8);
        $text = $a->eval('document.querySelector(' . json_encode('.slot[data-slot="' . SLOT . '"]') . ').textContent');
        if (mb_stripos($text, 'ñiño') === false && mb_stripos($text, 'concepción') === false) throw new RuntimeException('original changed: ' . $text);
        return 'unchanged';
    });
    $errs = array_merge($a->errors(), $g->errors());
    echo $errs ? "Console errors:\n  " . implode("\n  ", $errs) . "\n" : "No console errors.\n";
} catch (Throwable $e) {
    $exit = 1;
} finally {
    $b->close();
}
file_put_contents("$out/slice-results.json", json_encode($results, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
exit($exit);
