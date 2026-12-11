<?php
declare(strict_types=1);
/**
 * Staff workflows through the real WaizEarn dashboard (Lorcove's pages run there in adapter mode: every request is signed
 * by WaizEarn's server), and forged requests against the staff API.
 *   php -d extension=gd tests/e2e/staff.php [lorcoveBase] [waizearnBase] [outDir]
 * Local only: uses WaizEarn's own localhost dev login, fixture accounts and the development mail outbox. What it changes
 * on a design (card picture, clip, music) and in the library is put back or deleted before it ends.
 */
require dirname(__DIR__, 2) . '/app/bootstrap.php';
require __DIR__ . '/Cdp.php';

use Lorcove\Core\Config;
use Lorcove\Core\Crypto;
use Lorcove\Core\DB;
use Lorcove\Domain\Library;
use Lorcove\Domain\Settings;

if (Config::isProduction()) exit("Local only.\n");
$base = rtrim($argv[1] ?? 'http://localhost/lorcove', '/');
$waiz = rtrim($argv[2] ?? 'http://localhost/_public_html', '/');
$out = $argv[3] ?? sys_get_temp_dir() . '/lorcove-staff';
@mkdir($out, 0777, true);
$root = dirname(__DIR__, 2);
$outbox = "$root/storage/mail-outbox";
$results = [];
$step = function (string $label, callable $fn) use (&$results) {
    try { $note = $fn(); $results[] = ['ok', $label, $note]; echo "PASS  $label" . ($note ? " — $note" : '') . "\n"; return $note; }
    catch (Throwable $e) { $results[] = ['fail', $label, $e->getMessage()]; echo "FAIL  $label — " . $e->getMessage() . "\n"; throw $e; }
};
$assert = function (bool $c, string $m) { if (!$c) throw new RuntimeException($m); };
DB::exec('DELETE FROM rate_limits'); // local counters from earlier runs
$run = (string) random_int(1000, 9999); // names what this run adds, so it can be found and removed

$http = function (string $method, string $url, ?string $body = null, array $headers = []) {
    $p = parse_url($url); $port = $p['port'] ?? 80;
    $headers[] = 'Host: ' . $p['host'] . ($port !== 80 ? ":$port" : '');
    $ctx = stream_context_create(['http' => ['method' => $method, 'ignore_errors' => true, 'timeout' => 30, 'follow_location' => 0, 'header' => implode("\r\n", $headers), 'content' => $body ?? '']]);
    $raw = (string) file_get_contents('http://127.0.0.1:' . $port . ($p['path'] ?? '/') . (isset($p['query']) ? '?' . $p['query'] : ''), false, $ctx);
    preg_match('#\s(\d{3})#', $http_response_header[0] ?? '', $m);
    return ['status' => (int) ($m[1] ?? 0), 'body' => $raw, 'json' => json_decode($raw, true), 'headers' => $http_response_header ?? []];
};
/** Plain-text part of the newest captured email to an address whose subject (and, if given, text) contains the needles. */
$mail = function (string $to, string $needle, ?string $says = null) use ($outbox): ?array {
    for ($i = 0; $i < 40; $i++) {
        $files = glob("$outbox/*.eml") ?: [];
        usort($files, fn($a, $b) => filemtime($b) <=> filemtime($a));
        foreach (array_slice($files, 0, 40) as $f) {
            $m = (string) file_get_contents($f);
            if (!str_contains($m, "X-Envelope-To: $to")) continue;
            preg_match('/^Subject: (.+)$/m', $m, $s);
            $subject = iconv_mime_decode(trim($s[1] ?? ''), ICONV_MIME_DECODE_CONTINUE_ON_ERROR, 'UTF-8');
            if (!str_contains((string) $subject, $needle)) continue;
            $text = '';
            if (preg_match('#Content-Type: text/plain.*?\r\n\r\n(.*?)(\r\n--|\z)#s', $m, $b)) $text = base64_decode(preg_replace('/\s+/', '', $b[1]));
            if ($says !== null && !str_contains($text, $says)) continue;
            preg_match('/^Reply-To: (.+)$/m', $m, $rt); preg_match('/^In-Reply-To: (.+)$/m', $m, $irt); preg_match('/^Message-ID: (.+)$/m', $m, $mid);
            preg_match('/^References: ([^\r\n]+(?:\r?\n[ \t][^\r\n]+)*)/m', $m, $refs); preg_match_all('/<[^<>\s]+>/', $refs[1] ?? '', $chain);
            return ['subject' => $subject, 'text' => $text, 'replyTo' => trim($rt[1] ?? ''), 'inReplyTo' => trim($irt[1] ?? ''), 'references' => $chain[0], 'id' => trim($mid[1] ?? ''), 'raw' => $m];
        }
        usleep(200000);
    }
    return null;
};
$api = fn(Page $p, string $method, string $path, ?array $body = null) => $p->eval('(async () => { const r = await fetch((document.documentElement.dataset.base || "") + ' . json_encode($path) . ', { method: ' . json_encode($method)
    . ', headers: { "Content-Type": "application/json", Accept: "application/json", "X-CSRF-Token": (document.querySelector("meta[name=csrf-token]") || {}).content || "" }' . ($body !== null ? ', body: JSON.stringify(' . json_encode($body, JSON_UNESCAPED_UNICODE) . ')' : '') . ' }); let d = null; try { d = await r.json(); } catch {} return { status: r.status, d }; })()');
$signIn = function (Page $p, string $email) use ($base) {
    $p->goto("$base/signin"); $p->type('#email', $email); $p->type('#password', 'lorcove-local-1');
    $p->click('form[action$="/signin"] button[type=submit]');
    $p->waitFor('location.pathname.endsWith("/studio")', 12, 'My Studio');
};

// Files the staff send: a card picture (wider than 4:5, so it has to be cut), a library picture, a clip and a song.
$jpeg = function (string $file, int $w, int $h, array $from, array $to) {
    $im = imagecreatetruecolor($w, $h);
    for ($y = 0; $y < $h; $y++) { $t = $y / ($h - 1); imageline($im, 0, $y, $w, $y, imagecolorallocate($im, ...array_map(fn($a, $b) => (int) round($a + ($b - $a) * $t), $from, $to))); }
    imagefilledellipse($im, (int) ($w * .5), (int) ($h * .45), (int) ($w * .4), (int) ($w * .4), imagecolorallocate($im, 255, 236, 250));
    imagejpeg($im, $file, 88);
};
$jpeg("$out/card.jpg", 1800, 1800, [111, 49, 236], [255, 150, 200]);
$jpeg("$out/library.jpg", 1400, 1000, [20, 12, 60], [120, 80, 220]);
copy("$root/public/assets/art/lilac-wishes/preview.mp4", "$out/clip.mp4");
copy("$root/public/assets/audio/music-lilac.m4a", "$out/song.m4a");

// What the run changes, to put back at the end.
$design = 'birthday-pop';
$designBefore = DB::one('SELECT card_image, card_video, default_music FROM templates WHERE id = :i', ['i' => $design]);
$musicBefore = Settings::get('templates.music', []);
$policyBefore = Settings::get('policy');
$ownBefore = array_map(fn($k) => Settings::get($k), array_combine($ownKeys = ['templates.defaults', 'plans.free', 'plans.own'], $ownKeys));

$b = new Cdp();
$exit = 0;
$testPage = null;
try {
    $w = $b->newPage($b->newContext(), 1440, 900, false); // the WaizEarn admin
    $dash = function (string $page, ?array $with = null) use ($w, $waiz) {
        // A page can be opened with something already chosen, the way the dashboard does it between its own pages.
        if ($with !== null) $w->eval('sessionStorage.setItem("lca-next", ' . json_encode(json_encode(['page' => $page, 'params' => $with])) . ')');
        $w->goto("$waiz/dashboard/index.php?page=lorcove-$page", 60);
        $w->waitFor('document.querySelector(".lca .page") && document.querySelector(".lca .page").children.length && !document.querySelector(".lca .page > .wait")', 25, "Lorcove › $page");
    };
    /** The topmost open window, or the page. */
    $scope = '([...document.querySelectorAll(".lca dialog[open]")].pop() || document.querySelector(".lca .page"))';
    /** Presses a button by its words (exact first, then the start), inside the topmost window or the page. Earlier messages are cleared first. */
    $tap = function (string $text, ?string $within = null) use ($w, $assert, $scope) {
        $w->eval('document.querySelectorAll(".lca .toast").forEach((t) => t.remove())');
        $s = $within ? 'document.querySelector(' . json_encode($within) . ')' : $scope;
        $r = $w->eval('(() => { const s = ' . $s . '; if (!s) return "no window"; const l = [...s.querySelectorAll("button, a.b")].filter((x) => !x.disabled && x.offsetParent !== null), t = ' . json_encode($text) . '; const b = l.find((x) => x.textContent.trim() === t || x.getAttribute("aria-label") === t) || l.find((x) => x.textContent.trim().startsWith(t)); if (!b) return "missing among: " + l.map((x) => x.textContent.trim()).filter(Boolean).slice(0, 14).join(" | "); b.scrollIntoView({ block: "center" }); b.click(); return "ok"; })()');
        $assert($r === 'ok', "button “{$text}”: $r");
    };
    /** Fills a labelled field in the topmost window or the page. */
    $set = function (string $label, string $value) use ($w, $assert, $scope) {
        $r = $w->eval('(() => { const f = [...' . $scope . '.querySelectorAll("label.f, div.f")].find((l) => l.firstElementChild && l.firstElementChild.textContent.trim() === ' . json_encode($label) . '); if (!f) return "missing"; const i = f.querySelector("input, select, textarea"); i.value = ' . json_encode($value) . '; i.dispatchEvent(new Event("input", { bubbles: true })); i.dispatchEvent(new Event("change", { bubbles: true })); return i.value === ' . json_encode($value) . ' ? "ok" : "the field did not take " + ' . json_encode($value) . '; })()');
        $assert($r === 'ok', "field “{$label}”: $r");
    };
    /** Waits until the topmost window or the page offers a button (a window redraws a moment after its message). */
    $offers = function (string $text, float $t = 12) use ($w, $scope) { $w->waitFor('[...' . $scope . '.querySelectorAll("button")].some((b) => b.textContent.trim() === ' . json_encode($text) . ')', $t, "button “{$text}”"); };
    $toast = function (string $text, float $t = 15) use ($w) { $w->waitFor('[...document.querySelectorAll(".lca .toast")].some((x) => x.textContent.includes(' . json_encode($text) . '))', $t, "message “{$text}”"); };
    /** Answers a question window: optional reason or note, then its main button. */
    $answer = function (string $title, ?string $text = null) use ($w) {
        $find = '[...document.querySelectorAll(".lca dialog.win[open]")].find((d) => d.querySelector("h2").textContent.includes(' . json_encode($title) . '))';
        $w->waitFor($find, 8, "window “{$title}”");
        if ($text !== null) $w->eval('(() => { const t = ' . $find . '.querySelector("textarea"); t.value = ' . json_encode($text) . '; })()');
        $w->eval($find . '.querySelector("button[type=submit]").click()');
        $w->waitFor('!' . $find, 6, "“{$title}” closes");
    };
    /** Waits for a drawer (side window) to show something other than its loading state. */
    $drawer = function (string $title) use ($w) { $w->waitFor('(() => { const d = [...document.querySelectorAll(".lca dialog.side[open]")].pop(); return d && d.querySelector("h2").textContent.includes(' . json_encode($title) . ') && !d.querySelector(".main > .wait"); })()', 15, "drawer “{$title}”"); };
    $closeWindow = fn() => $w->eval('[...document.querySelectorAll(".lca dialog[open]")].pop().querySelector("header button").click()');
    $inDrawer = fn(string $js) => $w->eval('(() => { const d = [...document.querySelectorAll(".lca dialog.side[open]")].pop(); ' . $js . ' })()');

    /* ── commission ───────────────────────────────────────── */
    $client = 'tita.baby' . $run . '@lorcove.test';
    $ref = null; $iid = 0;
    $step('visitor: custom request shows clear errors, then a reference', function () use ($b, $base, $client, $out, $assert, &$ref, &$iid) {
        $v = $b->newPage($b->newContext(), 390, 844, true);
        $v->goto("$base/custom");
        $v->eval('document.querySelector("form[data-inquiry]").requestSubmit()');
        $v->waitFor('document.querySelector(".form-summary")', 10, 'error summary');
        $n = $v->eval('document.querySelectorAll("[aria-invalid=true]").length');
        $assert($n >= 4 && $v->eval('document.activeElement.classList.contains("form-summary")') === true, "summary focus / $n invalid fields");
        $im = imagecreatetruecolor(300, 200); imagefill($im, 0, 0, imagecolorallocate($im, 200, 150, 160)); imagepng($im, "$out/peg.png");
        $v->type('#f-name', 'Tita Baby Reyes'); $v->type('#f-email', $client);
        $v->eval('(() => { const s = document.querySelector("#f-occasion"); s.value = "Wedding"; document.querySelector("#f-event_date").value = "2027-05-08"; })()');
        $v->type('#f-direction', 'Filipiniana garden wedding in Tagaytay, capiz and sampaguita, soft kundiman-style music. Burgundy and cream motif.');
        $v->upload('#f-files', ["$out/peg.png"]);
        $v->eval('document.querySelector("input[name=consent]").click()');
        $v->eval('document.querySelector("form[data-inquiry]").requestSubmit()');
        $v->waitFor('/\/custom\/thanks\//.test(location.pathname)', 15, 'thank-you page');
        $ref = (string) $v->eval('location.pathname.split("/").pop()');
        $assert(str_contains($v->text('main'), $ref), 'reference not shown');
        $v->screenshot("$out/inquiry-thanks.png");
        $iid = (int) DB::value('SELECT id FROM inquiries WHERE reference = :r', ['r' => $ref]);
        return "$n fields flagged, reference $ref";
    });
    $ack = null;
    $step('two emails are queued once each: acknowledgment and team alert', function () use ($mail, $client, &$ref, &$ack, &$iid, $assert) {
        $ack = $mail($client, 'We received your Lorcove inquiry');
        $assert($ack !== null && $ack['subject'] === "We received your Lorcove inquiry · $ref", 'acknowledgment subject: ' . ($ack['subject'] ?? 'none'));
        foreach (['Hi Tita', 'for your wedding', 'for May 8, 2027', "include $ref", 'contact@lorcove.com'] as $n) $assert(str_contains($ack['text'], $n), "acknowledgment misses “{$n}”: " . $ack['text']);
        $int = $mail('contact@lorcove.com', $ref);
        $assert($int !== null && $int['replyTo'] === $client, 'team alert Reply-To: ' . ($int['replyTo'] ?? 'none'));
        $assert((int) DB::value("SELECT COUNT(*) FROM mail_outbox WHERE related_id = :i AND related_type IN ('inquiry','inquiry_internal')", ['i' => $iid]) === 2, 'more than two messages');
        return $ack['subject'];
    });
    $step('WaizEarn admin: the search finds the request from another page and opens it with its file', function () use ($w, $waiz, $dash, $drawer, $ref, $assert, $out) {
        $w->goto("$waiz/api.php?action=dev_login", 60);
        $dash('overview');
        $w->type('.lca .find input', $ref);
        $hit = '[...document.querySelectorAll(".lca .hits button")].find((b) => b.textContent.includes(' . json_encode($ref) . '))';
        $w->waitFor($hit, 10, 'search result');
        $w->eval("$hit.click()");
        $w->waitFor('/lorcove-inquiries/.test(location.search)', 15, 'the requests page');
        $drawer('Tita Baby Reyes');
        $text = (string) $w->eval('[...document.querySelectorAll(".lca dialog.side[open]")].pop().innerText');
        $assert(str_contains($text, $ref) && str_contains($text, 'kundiman-style'), 'reference or brief missing');
        $file = $w->eval('(async () => { const a = [...document.querySelectorAll(".lca dialog.side[open] a.b")].find((x) => x.textContent.includes("peg.png")); const r = await fetch(a.href); const t = new Uint8Array(await r.arrayBuffer()); return { s: r.status, type: r.headers.get("content-type"), sig: [...t.slice(0, 4)] }; })()');
        $assert($file['s'] === 200 && $file['type'] === 'image/png' && $file['sig'] === [137, 80, 78, 71], 'file: ' . json_encode($file));
        $w->screenshot("$out/admin-inquiry.png");
        return 'overview → search → request with its reference image, through the signed adapter';
    });
    $step('status, quote, reply and a pasted client message, all in one thread', function () use ($w, $tap, $set, $toast, $answer, $offers, $inDrawer, $mail, $client, $ref, &$ack, $assert, &$iid) {
        $tap('Reviewing'); $answer('Move to “Reviewing”?', 'Checking the May calendar'); $toast('Moved'); $offers('Quoted');
        $tap('Quote'); $set('Price', '280'); $tap('Save as a draft'); $toast('Saved. Read it once more');
        $w->waitFor('[...document.querySelectorAll(".lca dialog.side[open] button")].some((b) => b.textContent.trim() === "Send it to the client")', 10, 'draft quote');
        $tap('Send it to the client'); $toast('The quote is on its way');
        $q = $mail($client, "Re: Your Lorcove inquiry · $ref", '$280.00');
        $assert($q !== null && str_contains($q['text'], '12 months'), 'quote email: ' . mb_substr($q['text'] ?? 'none', 0, 200));
        $assert($q['inReplyTo'] === $ack['id'], "quote is not threaded: {$q['inReplyTo']} vs {$ack['id']}");
        $assert(DB::value('SELECT status FROM inquiries WHERE id = :i', ['i' => $iid]) === 'quoted', 'status after the quote');
        $tap('Conversation');
        $inDrawer('const t = d.querySelector(".write textarea"); t.value = "Gold names are possible. We will show you two shades."; t.dispatchEvent(new Event("input", { bubbles: true }));');
        $tap('Send'); $toast('On its way');
        $r = $mail($client, "Re: Your Lorcove inquiry · $ref", 'Gold names are possible');
        // Each email answers the one before it, and carries the whole thread, oldest first.
        $assert($r !== null && $r['inReplyTo'] === $q['id'] && $r['references'] === [$ack['id'], $q['id']], 'reply thread: ' . json_encode($r ? [$r['inReplyTo'], $r['references']] : null));
        $inDrawer('const x = d.querySelector("details"); x.open = true; x.querySelector("textarea").value = "Yes please! We accept. Can the names be in gold?";');
        $tap('Add it'); $toast('Added');
        $w->waitFor('[...document.querySelectorAll(".lca dialog.side[open] .msg.them")].some((m) => m.textContent.includes("names be in gold"))', 10, 'client message in the thread');
        $tap('Accepted'); $answer('Move to “Accepted”?'); $toast('Moved'); $offers('In design');
        $tap('In design'); $answer('Move to “In design”?'); $toast('Moved');
        $assert(DB::value('SELECT status FROM inquiries WHERE id = :i', ['i' => $iid]) === 'designing', 'status at the end');
        return 'new → reviewing → quoted → accepted → designing; quote $280.00 and a reply threaded to the acknowledgment';
    });

    /* ── review proof ─────────────────────────────────────── */
    $designer = $b->newPage($b->newContext(), 1280, 900, false);
    $pid = null; $proofUrl = null;
    $step('designer prepares a draft with an uploaded photo', function () use ($designer, $signIn, $api, $out, &$pid, $assert) {
        $signIn($designer, 'studio@lorcove.test');
        $im = imagecreatetruecolor(900, 700); imagefill($im, 0, 0, imagecolorallocate($im, 120, 60, 80)); imagejpeg($im, "$out/couple2.jpg", 85);
        $b64 = base64_encode((string) file_get_contents("$out/couple2.jpg"));
        $up = $designer->eval('(async () => { const bin = Uint8Array.from(atob(' . json_encode($b64) . '), (c) => c.charCodeAt(0)); const fd = new FormData(); fd.append("file", new Blob([bin], { type: "image/jpeg" }), "couple2.jpg"); const r = await fetch((document.documentElement.dataset.base || "") + "/api/media", { method: "POST", headers: { "X-CSRF-Token": document.querySelector("meta[name=csrf-token]").content, Accept: "application/json" }, body: fd }); return r.json(); })()');
        $assert(!empty($up['ok']), 'upload: ' . json_encode($up));
        $r = $api($designer, 'POST', '/api/projects', ['templateId' => 'sampaguita-vow', 'draft' => ['fields' => ['partnerOne' => 'Baby', 'partnerTwo' => 'Ramon', 'ceremony' => ['tz' => 'Asia/Manila', 'local' => '2027-05-08T15:00'],
            'ceremonyVenue' => ['name' => 'Caleruega', 'address' => 'Nasugbu, Batangas', 'map' => '', 'hidden' => false], 'couplePhoto' => ['source' => 'upload', 'id' => $up['media']['id']]]]]);
        $assert($r['status'] === 201, 'project: ' . json_encode($r));
        $pid = $r['d']['project']['id'];
        return $pid;
    });
    /** Makes a private proof link in the request's Proofs part and returns it. */
    $makeProof = function () use ($w, $dash, $drawer, $tap, $set, $assert, &$pid, &$iid) {
        $dash('inquiries', ['id' => $iid]); $drawer('Tita Baby Reyes');
        $tap('Proofs'); $set('Page to show', $pid); $tap('Make the link');
        $w->waitFor('[...document.querySelectorAll(".lca dialog.win[open]")].some((d) => d.querySelector("h2").textContent === "The private link")', 10, 'the private link');
        $url = (string) $w->eval('[...document.querySelectorAll(".lca dialog.win[open]")].pop().querySelector("input").value');
        $assert(str_contains($url, '/proof/'), "proof url: $url");
        return $url;
    };
    $step('private proof: the client sees it (photo included), asks for changes; nothing is published', function () use ($b, $w, $makeProof, $closeWindow, $out, $assert, &$pid, &$proofUrl, &$iid) {
        $proofUrl = $makeProof();
        $w->screenshot("$out/admin-proof-link.png");
        $closeWindow();
        $c = $b->newPage($b->newContext(), 390, 844, true);
        $c->goto($proofUrl);
        $c->waitFor('document.querySelector("[data-proof-stage] .btn-open")', 10, 'proof stage');
        $c->click('[data-proof-stage] .btn-open');
        $c->waitFor('document.querySelector("[data-proof-stage]").dataset.state === "settled"', 12, 'proof opens');
        $img = $c->eval('(async () => { const i = [...document.querySelectorAll("[data-proof-blocks] img")].find((x) => x.src.includes("/proof/")); if (!i) return "no proof image"; const r = await fetch(i.src); return r.status; })()');
        $assert($img === 200, "uploaded photo in the proof: $img");
        $c->screenshot("$out/proof-client.png");
        $c->type('#note', 'Please make the names a little larger.');
        $c->eval('document.querySelector("button[value=changes]").click()');
        $c->waitFor('document.body.textContent.includes("asked for changes")', 10, 'decision recorded');
        $assert(DB::value('SELECT decision FROM proofs WHERE inquiry_id = :i ORDER BY id DESC LIMIT 1', ['i' => $iid]) === 'changes', 'decision not stored');
        $assert(!DB::value('SELECT l.id FROM links l JOIN projects p ON p.id = l.project_id WHERE p.public_id = :p', ['p' => $pid]), 'a proof decision published the page');
        return 'photo served through the proof link; decision recorded, project still unpublished';
    });
    $step('approve a second proof, then expired and closed links stop working', function () use ($b, $w, $makeProof, $closeWindow, $tap, $toast, $http, $assert, &$proofUrl) {
        $second = $makeProof(); $closeWindow();
        $c = $b->newPage($b->newContext(), 1280, 900, false);
        $c->goto($second); $c->eval('document.querySelector("button[value=accept]").click()');
        $c->waitFor('document.body.textContent.includes("approved this")', 10, 'approval');
        // Expired: the server clock is moved 15 days ahead for this request only (local test header).
        $late = $http('GET', $second, null, ['X-Lorcove-Test-Now: ' . gmdate('Y-m-d\TH:i:s\Z', time() + 15 * 86400)]);
        $assert($late['status'] === 410 && str_contains($late['body'], 'expired'), 'expired proof: ' . $late['status']);
        $w->eval('[...document.querySelectorAll(".lca dialog.side[open] .quote")].find((q) => q.textContent.includes("Wants changes")).setAttribute("data-first", "")');
        $tap('Close this link', '.lca dialog.side[open] .quote[data-first]'); $toast('The link is closed');
        $gone = $http('GET', $proofUrl);
        $assert($gone['status'] === 410 && str_contains($gone['body'], 'no longer available'), 'closed proof: ' . $gone['status']);
        return 'approved, expired → 410, closed → 410';
    });

    /* ── people & access ──────────────────────────────────── */
    $person = 'grant' . $run . random_int(10, 99) . '@lorcove.test';
    $u = $b->newPage($b->newContext(), 1280, 900, false);
    $tierOf = fn() => $api($u, 'GET', '/api/me/access')['d']['access']['tier'];
    $step('a new creator asks for access; staff give it with a reason and the request closes', function () use ($u, $w, $base, $person, $api, $dash, $tap, $toast, $answer, $mail, $assert, $tierOf) {
        $u->goto("$base/signup"); $u->type('#name', 'Grace Tan'); $u->type('#email', $person); $u->type('#password', 'a-long-test-pass-1'); $u->click('input[name=terms]'); $u->click('form button[type=submit]');
        $u->waitFor('location.pathname.endsWith("/studio")', 12, 'signed up');
        $r1 = $api($u, 'POST', '/api/access-requests', ['planId' => 'premium-monthly', 'message' => 'Debut invitations for my cousin']);
        $r2 = $api($u, 'POST', '/api/access-requests', ['planId' => 'premium-monthly', 'message' => 'again']);
        $assert($r1['status'] === 201 && $r2['d']['duplicate'] === true, 'request de-duplication');
        $dash('people');
        $w->eval('[...document.querySelectorAll(".lca li.report")].find((r) => r.textContent.includes(' . json_encode($person) . ')).setAttribute("data-ask", "")');
        $tap('Give 30 days', '.lca li.report[data-ask]');
        $title = "Give $person access?";
        $w->waitFor('document.querySelector(".lca dialog.win[open]")', 6, 'the question');
        $w->eval('document.querySelector(".lca dialog.win[open] button[type=submit]").click()');
        $w->waitFor('document.querySelector(".lca dialog.win[open] p.error").textContent.includes("Write a short reason")', 5, 'a reason is required');
        $answer($title, 'Beta tester for debut designs'); $toast('They have access');
        $assert($tierOf() === 'premium', 'creator tier: ' . $tierOf());
        $assert($mail($person, 'access is on') !== null, 'creator was not emailed');
        return "$person → premium, emailed, reason enforced";
    });
    $step('overlapping grants: Studio on top, ending Studio reveals Premium', function () use ($w, $tap, $set, $toast, $answer, $drawer, $person, $assert, $tierOf, $out) {
        $w->waitFor('!document.querySelector(".lca .page > .wait") && document.querySelector(".lca .page input[type=search]")', 15, 'the people page after the grant');
        $w->eval('(() => { const i = document.querySelector(".lca .page input[type=search]"); i.value = ' . json_encode($person) . '; })()');
        $tap('Find');
        $w->waitFor('[...document.querySelectorAll(".lca li.man")].some((r) => r.textContent.includes(' . json_encode($person) . '))', 12, 'search result');
        $w->eval('[...document.querySelectorAll(".lca li.man")].find((r) => r.textContent.includes(' . json_encode($person) . ')).click()');
        $drawer('Grace Tan');
        $set('Plan', 'studio'); $set('Days', '7');
        $tap('Give access'); $toast('Write a short reason first');
        $set('Reason, kept in the history', 'Trying satin variants'); $tap('Give access'); $toast('They have access');
        $assert($tierOf() === 'studio', 'tier after the Studio grant: ' . $tierOf());
        $drawer('Grace Tan');
        $w->waitFor('[...document.querySelectorAll(".lca dialog.side[open] li.line")].some((l) => /^Studio/.test(l.textContent.trim()) && [...l.querySelectorAll("button")].some((b) => b.textContent.trim() === "End"))', 10, 'the Studio grant');
        $w->screenshot("$out/admin-person.png");
        $w->eval('[...document.querySelectorAll(".lca dialog.side[open] li.line")].find((l) => /^Studio/.test(l.textContent.trim()) && l.querySelector("button")).setAttribute("data-studio", "")');
        $tap('End', '.lca dialog.side[open] li.line[data-studio]');
        $answer('End this access?', 'Test finished'); $toast('The access has ended');
        $assert($tierOf() === 'premium', 'tier after ending Studio: ' . $tierOf());
        return 'premium → studio → premium';
    });

    /* ── moderation ───────────────────────────────────────── */
    $step('guest report → removal: page and photo close, the owner cannot put it back', function () use ($b, $designer, $api, $w, $dash, $tap, $toast, $answer, $http, $out, $assert, &$pid) {
        $pub = $api($designer, 'POST', "/api/projects/$pid/publish", ['slug' => 'Baby-&-Ramon-' . random_int(100, 999), 'operationId' => 'op-' . bin2hex(random_bytes(8))]);
        $assert(in_array($pub['status'], [200, 201], true), 'publish: ' . json_encode($pub));
        $url = $pub['d']['publication']['url'];
        $g = $b->newPage($b->newContext(), 390, 844, true);
        $g->goto($url);
        $photo = (string) $g->eval('(() => { const i = [...document.querySelectorAll("img")].find((x) => x.src.includes("/media/")); return i ? i.src : ""; })()');
        $assert($photo !== '' && $http('GET', $photo)['status'] === 200, 'published photo');
        $g->eval('(() => { const b = document.querySelector("[data-report]"); b.scrollIntoView(); b.click(); })()');
        $g->waitFor('document.querySelector("#report-dialog[open]")', 6, 'report dialog');
        $g->eval('(() => { const f = document.querySelector("[data-report-form]"); (f.querySelector("[name=reason][value=privacy]") || {}).checked = true; if (f.reason && f.reason.tagName === "SELECT") f.reason.value = "privacy"; f.querySelector("[name=details]").value = "This shows my photo without permission."; })()');
        $g->eval('document.querySelector("[data-report-form] button[type=submit]:not([value=cancel])").click()');
        $g->waitFor('/Thank you/.test(document.querySelector("[data-report-form]").textContent)', 8, 'report sent');
        $dash('projects');
        $w->screenshot("$out/admin-moderation.png");
        $w->eval('[...document.querySelectorAll(".lca li.report")].find((r) => r.textContent.includes("without permission")).setAttribute("data-it", "")');
        $tap('Remove the page', '.lca li.report[data-it]');
        $answer('Remove this page?', 'Privacy complaint confirmed'); $toast('The page is removed');
        $gone = $http('GET', $url);
        $assert($gone['status'] === 410 && !str_contains($gone['body'], 'Ramon'), 'guest page after removal: ' . $gone['status']);
        $assert(in_array($http('GET', $photo)['status'], [404, 410], true), 'photo still served');
        $again = $api($designer, 'POST', "/api/projects/$pid/publish", ['slug' => 'Baby-again-' . random_int(100, 999), 'operationId' => 'op-' . bin2hex(random_bytes(8))]);
        $assert($again['status'] === 403, 'owner republished a removed page: ' . json_encode($again));
        $g->goto($url); $g->screenshot("$out/guest-removed.png");
        return 'page 410 with no names, photo closed, republish → 403';
    });

    /* ── library and designs ──────────────────────────────── */
    $items = [];
    $step('library: a picture, a clip and a song added in one go, with the rights confirmed', function () use ($w, $dash, $tap, $toast, $base, $http, $run, $out, $assert, $root, &$items) {
        $dash('library');
        $w->upload('.lca button.drop', ["$out/library.jpg", "$out/clip.mp4", "$out/song.m4a"]);
        $w->waitFor('document.querySelectorAll(".lca dialog.win[open] .new").length === 3', 10, 'three files to name');
        $w->eval('(() => { const names = ' . json_encode(["Test picture $run", "Test clip $run", "Test song $run"]) . '; [...document.querySelectorAll(".lca dialog.win[open] .new input")].forEach((i, n) => { i.value = names[n]; }); })()');
        $tap('Add'); $toast('Tick the box about the rights first');
        $w->eval('document.querySelector(".lca dialog.win[open] label.yes input").checked = true');
        $tap('Add'); $toast('3 files added', 60);
        $w->waitFor('!document.querySelector(".lca dialog.win[open]") && document.querySelector(".lca .page .lib")', 15, 'the library again');
        $w->waitFor('[...document.querySelectorAll(".lca article.item")].filter((a) => a.textContent.includes(' . json_encode($run) . ')).length === 3', 15, 'the three new items');
        $w->screenshot("$out/admin-library.png");
        foreach (DB::all('SELECT * FROM stock_media WHERE title LIKE :t', ['t' => "Test % $run"]) as $m) $items[$m['kind']] = $m;
        $assert(count($items) === 3 && $items['video']['poster_url'] && $items['audio']['duration_ms'] > 30000, 'stored: ' . json_encode(array_map(fn($m) => [$m['url'], $m['poster_url'], $m['duration_ms']], $items)));
        foreach ($items as $m) $assert(is_file("$root/public" . $m['url']) && $http('GET', $base . $m['url'])['status'] === 200, 'file not served: ' . $m['url']);
        $songs = $http('GET', "$base/api/stock?kind=audio&occasion=birthday")['json']['items'] ?? [];
        $assert(in_array($items['audio']['id'], array_column($songs, 'id'), true), 'the song is not offered in the editor');
        return 'picture ' . round($items['image']['bytes'] / 1024) . ' KB, clip with its still, song ' . round($items['audio']['duration_ms'] / 1000) . ' s, offered to creators';
    });
    $step('designs: the card gets its own picture (cut to 4:5) and clip, then its own music', function () use ($w, $dash, $drawer, $tap, $toast, $base, $http, $design, $api, $designer, $out, $assert, &$items, &$testPage) {
        $dash('templates');
        $w->click('.lca article.design[data-id="' . $design . '"] button.open');
        $drawer('Birthday Pop');
        $pick = fn(string $label) => $w->eval('[...document.querySelectorAll(".lca dialog.side[open] button")].find((b) => b.textContent.trim() === ' . json_encode($label) . ').setAttribute("data-pick", ' . json_encode($label) . ')');
        $pick('Upload a picture'); $w->upload('.lca [data-pick="Upload a picture"]', ["$out/card.jpg"]); $toast('The card has its new picture', 60);
        $card = DB::one('SELECT * FROM templates WHERE id = :i', ['i' => $design]);
        $assert(preg_match('/^[a-z0-9-]+\.(webp|jpg)$/', (string) $card['card_image']) === 1, 'card picture: ' . $card['card_image']);
        $size = getimagesize(dirname(__DIR__, 2) . '/public/media/library/' . $card['card_image']);
        $assert($size && abs($size[0] / $size[1] - 0.8) < 0.01, 'the picture is not 4:5: ' . json_encode($size));
        $gallery = $http('GET', "$base/templates")['body'];
        $assert(str_contains($gallery, $card['card_image']), 'the gallery does not show the new picture');
        $pick('Upload a clip'); $w->upload('.lca [data-pick="Upload a clip"]', ["$out/clip.mp4"]); $toast('The card has its new clip', 60);
        $clip = (string) DB::value('SELECT card_video FROM templates WHERE id = :i', ['i' => $design]);
        $assert(str_ends_with($clip, '.mp4') && str_contains($http('GET', "$base/templates")['body'], $clip), 'the gallery does not play the new clip: ' . $clip);
        $w->screenshot("$out/admin-design.png");
        $tap('No clip'); $toast('The card shows only its picture');
        $assert(DB::value('SELECT card_video FROM templates WHERE id = :i', ['i' => $design]) === 'none' && !is_file(dirname(__DIR__, 2) . "/public/media/library/$clip"), 'no clip: the old file is still there');
        // Music: new pages start with the song; a page made now keeps it.
        $w->eval('(() => { const s = [...document.querySelectorAll(".lca dialog.side[open] select")].pop(); s.value = ' . json_encode($items['audio']['id']) . '; s.dispatchEvent(new Event("change", { bubbles: true })); })()');
        $toast('New pages start with this track');
        $p = $api($designer, 'POST', '/api/projects', ['templateId' => $design, 'draft' => ['fields' => ['name' => 'Lola Nena']]]);
        $assert($p['status'] === 201 && ($p['d']['project']['draft']['fields']['music']['id'] ?? '') === $items['audio']['id'], 'a new page does not start with the song: ' . json_encode($p['d']['project']['draft']['fields']['music'] ?? $p));
        $testPage = $p['d']['project']['id'];
        // Everything back: the original picture and clip, the original music.
        $tap('Use the original', '.lca dialog.side[open] .parts section:nth-of-type(1)'); $toast('The original is back');
        $tap('Use the original', '.lca dialog.side[open] .parts section:nth-of-type(2)'); $toast('The original is back');
        $w->eval('(() => { const s = [...document.querySelectorAll(".lca dialog.side[open] select")].pop(); s.value = "music-parcel"; s.dispatchEvent(new Event("change", { bubbles: true })); })()');
        $toast('New pages start with this track');
        $now = DB::one('SELECT card_image, card_video, default_music FROM templates WHERE id = :i', ['i' => $design]);
        $assert($now['card_image'] === null && $now['card_video'] === null && $now['default_music'] === 'music-parcel', 'not back to the original: ' . json_encode($now));
        return "picture {$size[0]}×{$size[1]}, clip, no clip, music → a new page starts with the song; originals back";
    });
    $step('designs: the video, the paper, the 3D scene and the page effects every new page starts with; a page made before keeps its own', function () use ($w, $dash, $drawer, $tap, $toast, $base, $http, $design, $out, $assert, &$items) {
        $make = function () use ($http, $base, $design): string { // a visitor's "Create", without an account
            $page = $http('GET', "$base/templates"); preg_match('/name="csrf-token" content="([^"]+)"/', $page['body'], $m); $cookie = implode('; ', array_map(fn($h) => explode(';', trim(substr($h, 11)))[0], preg_grep('/^set-cookie:/i', $page['headers'])));
            $r = $http('POST', "$base/api/quick", json_encode(['template' => $design, 'names' => ['sender' => 'Nena']]), ['Content-Type: application/json', 'Accept: application/json', "X-CSRF-Token: {$m[1]}", "Cookie: $cookie", 'Origin: ' . preg_replace('#^(https?://[^/]+).*#', '$1', $base), 'User-Agent: Mozilla/5.0 (staff test)']);
            $url = $r['json']['data']['url'] ?? $r['json']['url'] ?? null; if (!$url) throw new RuntimeException('Create failed: ' . substr($r['body'], 0, 300)); return $url;
        };
        $html = fn(string $url) => $http('GET', str_replace('&', '%26', $url), null, ['User-Agent: Mozilla/5.0 (staff test)'])['body'];
        $before = $make(); $film = fn(string $h): string => preg_match('/"film":\{"source":"stock","id":"([^"]+)"/', $h, $m) ? $m[1] : '(none)'; $world = fn(string $h): string => preg_match('/class="g-root" data-paper="([a-z]+)"/', $h, $m) && preg_match('/"story":\{"look":"([a-z]+)"/', $h, $k) ? "{$k[1]} {$m[1]}" : '(none)'; $flies = fn(string $h): string => preg_match('/data-page="film"[^>]*data-burst="([a-z]+)"/', $h, $m) ? $m[1] : '(none)';
        $assert($film($html($before)) === 'clip-birthday', 'a Free page does not start with the standard video: ' . $film($html($before))); $was = $flies($html($before));
        $dash('templates', ['id' => $design]); $drawer('Birthday Pop');
        $row = '[...document.querySelectorAll(".lca dialog.side[open] .start")].find((x) => x.textContent.includes("Video or photo on the television"))';
        $choose = function (string $title) use ($w, $row, $toast): void {
            $w->eval($row . '.querySelector("button").click()'); $w->waitFor('document.querySelectorAll(".lca dialog.win[open] .shots .shot").length > 3', 8, 'the pictures and videos');
            $w->eval('document.querySelectorAll(".lca .toast").forEach((t) => t.remove())'); $w->eval('(() => { const d = [...document.querySelectorAll(".lca dialog.win[open]")].pop(), s = [...d.querySelectorAll(".shots .shot")].find((x) => x.title === ' . json_encode($title) . '); s.click(); [...d.querySelectorAll("button")].find((x) => x.textContent.trim() === "Use this").click(); })()'); $toast('New pages start with this');
        };
        $choose((string) $items['video']['title']);
        $effect = function (string $to) use ($w, $toast): void { $w->eval('document.querySelectorAll(".lca .toast").forEach((t) => t.remove())'); $w->eval('(() => { const p = [...document.querySelectorAll(".lca dialog.side[open] .page3")].find((x) => x.querySelector("b").textContent === "Video"), s = [...p.querySelectorAll("select")].pop(); s.value = ' . json_encode($to) . '; s.dispatchEvent(new Event("change", { bubbles: true })); })()'); $toast('Saved. Pages whose owner chose nothing follow this.'); };
        $world0 = $world($html($before)); $assert($world0 === 'tv party', "a Free page does not have the design's own scene and paper: $world0");
        $choose2 = function (string $label, string $to) use ($w, $toast): void { $w->eval('document.querySelectorAll(".lca .toast").forEach((t) => t.remove())'); $w->eval('(() => { const l = [...document.querySelectorAll(".lca dialog.side[open] label")].find((x) => x.textContent.startsWith(' . json_encode($label) . ')), s = l.querySelector("select") || document.getElementById(l.htmlFor); s.value = ' . json_encode($to) . '; s.dispatchEvent(new Event("change", { bubbles: true })); })()'); $toast('Saved. Pages whose owner chose nothing follow this.'); };
        $choose2('3D scene of the video', 'camera'); $choose2('What the pages are made of', 'pearl');
        $effect('butterflies'); $w->sleep(0.4); $w->screenshot("$out/admin-design-starts.png");
        $new = $html($make());
        $assert($film($new) === $items['video']['id'], 'a new page does not start with the new video: ' . $film($new));
        $assert($flies($new) === 'butterflies', 'a new page does not have the new effect: ' . $flies($new)); $assert($world($new) === 'camera pearl', 'a new page does not have the new scene and paper: ' . $world($new));
        $assert($film($html($before)) === 'clip-birthday', 'the page made before lost its video');
        // Back: the standard video, scene, paper and effect.
        $choose('Balloons and confetti'); $effect($was); $choose2('3D scene of the video', 'tv'); $choose2('What the pages are made of', 'party');
        $again = $html($make()); $assert($film($again) === 'clip-birthday' && $flies($again) === $was && $world($again) === 'tv party', 'not back to the standard');
        DB::exec("UPDATE projects p JOIN links l ON l.project_id = p.id SET p.deleted_at = NOW(), l.status = 'unpublished' WHERE l.slug LIKE 'from-nena-%'"); // the pages of this step
        return "video, scene, paper and effect set by staff on the next Free page; the older page kept clip-birthday";
    });
    $step('library: rename and hide; a song a page uses cannot be deleted, and deleting cleans up', function () use ($w, $dash, $drawer, $tap, $set, $toast, $answer, $base, $http, $api, $designer, $assert, $root, &$items, &$testPage) {
        $dash('library');
        $item = fn(string $id) => '[...document.querySelectorAll(".lca article.item")].find((a) => a.querySelector(".name b").textContent === ' . json_encode(DB::value('SELECT title FROM stock_media WHERE id = :i', ['i' => $id])) . ')';
        $w->eval($item($items['image']['id']) . '.setAttribute("data-it", "picture")');
        $tap('Change', '.lca article.item[data-it=picture]'); $drawer($items['image']['title']);
        $set('Name', $items['image']['title'] . ' renamed'); $set('Who can choose it', 'premium');
        $tap('Save'); $toast('Saved');
        $row = DB::one('SELECT title, tier FROM stock_media WHERE id = :i', ['i' => $items['image']['id']]);
        $assert($row['title'] === $items['image']['title'] . ' renamed' && $row['tier'] === 'premium', 'not saved: ' . json_encode($row));
        $w->waitFor('!document.querySelector(".lca dialog.side[open]")', 6, 'the drawer closes');
        $w->eval($item($items['image']['id']) . '.setAttribute("data-it", "picture")'); // the list was drawn again
        $tap('Hide ' . $row['title'], '.lca article.item[data-it=picture]'); $toast('Hidden. Pages that have it keep it.');
        $offered = array_column($http('GET', "$base/api/stock?kind=image")['json']['items'] ?? [], 'id');
        $assert(!in_array($items['image']['id'], $offered, true), 'a hidden picture is still offered');
        // The song is on the page made in the step before: it stays.
        $w->eval($item($items['audio']['id']) . '.setAttribute("data-it", "song")');
        $tap('Change', '.lca article.item[data-it=song]'); $drawer($items['audio']['title']);
        $tap('Delete'); $answer('Delete “' . $items['audio']['title'] . '”?'); $toast('It is on 1 page');
        $assert((bool) DB::value('SELECT 1 FROM stock_media WHERE id = :i', ['i' => $items['audio']['id']]), 'a song in use was deleted');
        $del = $api($designer, 'POST', "/api/projects/$testPage/delete", ['confirm' => 'delete']);
        $assert($del['status'] === 200, 'the test page could not be deleted: ' . json_encode($del)); $testPage = null;
        $tap('Delete'); $answer('Delete “' . $items['audio']['title'] . '”?'); $toast('Deleted');
        foreach (['image', 'video'] as $k) {
            $dash('library');
            $w->eval($item($items[$k]['id']) . '.setAttribute("data-it", "x")');
            $tap('Change', '.lca article.item[data-it=x]'); $drawer(DB::value('SELECT title FROM stock_media WHERE id = :i', ['i' => $items[$k]['id']]));
            $tap('Delete'); $answer('Delete “'); $toast('Deleted');
        }
        $left = DB::value('SELECT COUNT(*) FROM stock_media WHERE title LIKE :t', ['t' => '%' . substr($items['audio']['title'], -4) . '%']);
        // Windows finishes a delete only when every other program (a scanner, say) lets go of the file: give it a moment.
        for ($i = 0; $i < 20; $i++) { clearstatcache(); $files = array_filter(array_map(fn($m) => is_file("$root/public" . $m['url']) || ($m['poster_url'] && is_file("$root/public" . $m['poster_url'])), $items)); if (!$files) break; usleep(250000); }
        $music = json_encode([Settings::get('templates.music', []), Settings::get('templates.defaults', [])]);
        $assert((int) $left === 0 && !$files && !str_contains($music, $items['audio']['id']), "after deleting: $left rows, files " . json_encode($files) . ", music $music");
        return 'renamed to Premium, hidden from creators, delete refused while a page uses the song, then all three deleted with their files';
    });
    $step('overview: numbers, to-dos, the last 30 days and the team history in words; its shortcuts lead on', function () use ($w, $dash, $tap, $assert, $out, $run) {
        $dash('overview');
        $got = $w->eval('({ tiles: document.querySelectorAll(".lca .tile").length, charts: document.querySelectorAll(".lca figure.chart").length, designs: document.querySelectorAll(".lca .strip .mini").length, feed: [...document.querySelectorAll(".lca ul.feed li p")].slice(0, 14).map((l) => l.textContent).join(" | ") })');
        $assert($got['tiles'] === 4 && $got['charts'] === 2 && $got['designs'] >= 4, 'overview: ' . json_encode($got));
        // Who and what by name, also for things deleted since: never a raw id.
        foreach (["Admin deleted Test clip $run from the library", "Admin deleted Test picture $run renamed from the library", "Admin deleted Test song $run from the library"] as $line) $assert(str_contains($got['feed'], $line), "the history does not say “{$line}”: " . $got['feed']);
        $assert(!preg_match('/\blib-[a-z0-9]{8,}|birthday-pop|#\d/', $got['feed']), 'the history shows an id: ' . $got['feed']);
        $w->screenshot("$out/admin-overview.png");
        // Everything: the whole history, back to the reported page removed earlier in this run.
        $tap('Everything');
        $w->waitFor('document.querySelector(".lca [data-part=history] ul.feed li")', 20, 'the whole history');
        $all = (string) $w->eval('[...document.querySelectorAll(".lca [data-part=history] ul.feed li p")].map((l) => l.textContent).join(" | ")');
        $assert(str_contains($all, 'Admin removed the reported page') && str_contains($all, 'Admin gave access to') && str_contains($all, 'Admin changed the card clip of Birthday Pop'), 'the whole history misses this run: ' . mb_substr($all, 0, 600)); // the overview keeps only the last 14
        $dash('overview');
        $tap('Change a card');
        $w->waitFor('/lorcove-templates/.test(location.search) && document.querySelector(".lca h1").textContent === "Designs" && document.querySelector(".lca .designs")', 20, 'the designs page');
        return "{$got['tiles']} numbers, {$got['charts']} charts, {$got['designs']} designs; the history names people and things; “Everything” and “Change a card” lead on";
    });

    $step('settings: what Free includes and the price of a plan, shown on the site at once', function () use ($w, $dash, $tap, $set, $toast, $base, $http, $out, $assert) {
        $dash('settings');
        $set('Own photos on each page', '2'); $w->eval('[...document.querySelectorAll(".lca section.card")].find((c) => c.querySelector("h2") && c.querySelector("h2").textContent === "What Free includes").setAttribute("data-free", "")');
        $tap('Save', '.lca [data-free]'); $toast('Saved');
        $assert(str_contains($http('GET', "$base/pricing")['body'], '2 in each greeting'), 'the pricing page does not say 2 photos');
        $w->eval('[...document.querySelectorAll(".lca li.line")].find((l) => l.textContent.includes("Premium Weekly")).setAttribute("data-plan", "")');
        $tap('Change', '.lca [data-plan]'); $w->waitFor('document.querySelector(".lca dialog.win[open] textarea")', 6, 'the plan window');
        $w->eval('(() => { const i = document.querySelector(".lca dialog.win[open] input"); i.value = "one"; })()'); $tap('Save', '.lca dialog.win[open]'); $toast('Write the price as a number');
        $w->eval('(() => { const i = document.querySelector(".lca dialog.win[open] input"); i.value = "1.25"; })()'); $tap('Save', '.lca dialog.win[open]'); $toast('The site shows it now');
        $assert(str_contains($http('GET', "$base/pricing")['body'], '1.25'), 'the pricing page does not show the new price');
        $dash('settings'); $w->screenshot("$out/admin-settings-plans.png");
        Settings::forget('plans.free'); Settings::forget('plans.own');
        $assert(str_contains($http('GET', "$base/pricing")['body'], '3 in each greeting'), 'the standard is not back');
        return 'two photos and $1.25 on the pricing page; a word instead of a price is refused; standard back';
    });

    /* ── partner ──────────────────────────────────────────── */
    $step('partner: the signed WaizEarn total refreshes, shows on the site, and goes stale safely', function () use ($w, $dash, $tap, $toast, $base, $http, $out, $assert) {
        $dash('sponsorship');
        if ($w->eval('[...document.querySelectorAll(".lca button")].some((b) => b.textContent.trim() === "Approve and show it")')) { $tap('Approve and show it'); $toast('Approved'); $dash('sponsorship'); }
        $tap('Fetch it now'); $toast('Fetched');
        $dash('sponsorship'); $w->screenshot("$out/admin-partner.png");
        $page = $http('GET', "$base/templates");
        $assert((bool) preg_match('#<b>₱[\d,]+</b><small>paid out to WaizEarn members · as of [A-Z][a-z]+ \d+, \d{4}#u', $page['body'], $m), 'figure not on the gallery');
        $stale = $http('GET', "$base/templates", null, ['X-Lorcove-Test-Now: ' . gmdate('Y-m-d\TH:i:s\Z', time() + 5 * 86400)]);
        $assert(str_contains($stale['body'], '(latest confirmed figure)'), 'stale figure not labelled');
        $tap('Hide it'); $toast('Hidden');
        $hidden = $http('GET', "$base/templates");
        $assert(!str_contains($hidden['body'], 'paid out') && str_contains($hidden['body'], 'Sponsored by WaizEarn.com'), 'figure still shown after hiding');
        $dash('sponsorship'); $tap('Approve and show it'); $toast('Approved');
        return strip_tags($m[0]) . '; after 5 days it is dated; hidden → the name only';
    });
    $step('partner outage: an unreachable or unsigned source never breaks the page', function () use ($http, $waiz, $base, $assert) {
        $un = $http('GET', "$waiz/partner/lorcove-metric.php");
        $assert($un['status'] === 401 && !str_contains($un['body'], 'value'), 'unsigned metric request: ' . $un['status']);
        Config::set('waizearn.partner_url', 'http://127.0.0.1:9/none');
        $r = Lorcove\Domain\Sponsors::refreshMetric();
        $assert($r['ok'] === false, 'outage not reported');
        $assert($http('GET', "$base/templates")['status'] === 200, 'gallery during outage');
        return "unsigned → 401, outage → {$r['status']}, gallery still 200";
    });

    /* ── mail & settings ──────────────────────────────────── */
    $step('mail: a test stays in the development outbox, a wrong mailbox is refused politely', function () use ($dash, $tap, $set, $toast, $assert) {
        $dash('mail'); $tap('Send'); $toast('Kept here, not delivered');
        $dash('mail');
        $set('Outgoing server', 'smtp.invalid-host.example'); $set('Password', 'wrong');
        $tap('Connect'); $toast('Could not sign in', 40);
        $assert(Settings::get('mail.connection') === null, 'a failed connection was saved');
        return 'kept here; failed sign-in not saved';
    });
    $step('settings: the owner decides how long links stay; a page gets an agreed end date', function () use ($w, $dash, $tap, $toast, $answer, $assert) {
        $dash('settings'); $tap('Use these'); $answer('Use these times?'); $toast('Saved');
        $w->waitFor('document.querySelector(".lca .page").textContent.includes("Decided")', 10, 'decided');
        $dash('projects');
        $w->eval('[...document.querySelectorAll(".lca li.pg")].find((l) => [...l.querySelectorAll("button")].some((b) => b.textContent.trim() === "End date")).setAttribute("data-it", "")');
        $tap('End date', '.lca li.pg[data-it]');
        $w->waitFor('document.querySelector(".lca dialog.win[open] input[type=date]")', 6, 'the date');
        $w->eval('document.querySelector(".lca dialog.win[open] input[type=date]").value = "2028-05-08"');
        $answer('How long does it stay online?', 'One contracted year, renewed'); $toast('The end date is saved');
        $a = DB::one("SELECT * FROM audit_log WHERE action = 'project.hosting' ORDER BY id DESC LIMIT 1");
        $assert($a && $a['reason'] === 'One contracted year, renewed', 'the end date is not in the history');
        return 'policy and end date saved, both in the history';
    });

    /* ── forged staff requests ────────────────────────────── */
    $secret = Config::str('waizearn.staff_secret');
    $sign = function (string $action, string $bodyOrQuery, array $over = [], ?string $key = null) use ($secret) {
        $c = $over + ['iss' => Config::str('waizearn.staff_issuer', 'waizearn-dashboard'), 'aud' => 'lorcove-staff', 'sub' => 'waiz:admin:test1', 'name' => 'Test', 'role' => 'admin', 'iat' => time(), 'exp' => time() + 60,
            'jti' => Crypto::token(18), 'act' => $action, 'bh' => hash('sha256', $bodyOrQuery)];
        $c64 = Crypto::b64u(json_encode($c));
        return $c64 . '.' . Crypto::b64u(hash_hmac('sha256', $c64, $key ?? $secret, true));
    };
    $call = function (string $action, array $params, string $method = 'GET', array $over = [], ?string $token = null, ?string $sendBody = null) use ($http, $base, $sign) {
        $payload = $method === 'GET' ? http_build_query($params) : json_encode((object) $params);
        $t = $token ?? $sign($action, $payload, $over);
        return $http($method, "$base/api/staff/$action" . ($method === 'GET' && $payload !== '' ? "?$payload" : ''), $method === 'GET' ? null : ($sendBody ?? $payload), ['Content-Type: application/json', 'Accept: application/json', "X-Lorcove-Staff: $t"]);
    };
    $step('role matrix is enforced on the Lorcove side', function () use ($call, $assert) {
        DB::exec("DELETE FROM staff_members WHERE external_ref LIKE 'waiz:%:test%'");
        $now = Lorcove\Core\Clock::sql();
        foreach ([['waiz:manager:test-designer', 'designer'], ['waiz:manager:test-support', 'support']] as [$ref, $role]) DB::insert('staff_members', ['external_ref' => $ref, 'display_name' => $ref, 'role' => $role, 'status' => 'active', 'created_at' => $now, 'updated_at' => $now]);
        $as = fn(string $who) => ['sub' => "waiz:manager:test-$who", 'role' => 'manager'];
        $matrix = [];
        foreach ([
            ['owner', [], 'settings.get', 'GET', 200], ['owner', [], 'users.search', 'GET', 200],
            ['designer', $as('designer'), 'templates.list', 'GET', 200], ['designer', $as('designer'), 'library.list', 'GET', 200], ['designer', $as('designer'), 'users.search', 'GET', 403], ['designer', $as('designer'), 'access.grant', 'POST', 403], ['designer', $as('designer'), 'mail.connect', 'POST', 403], ['designer', $as('designer'), 'settings.policy', 'POST', 403],
            ['support', $as('support'), 'users.search', 'GET', 200], ['support', $as('support'), 'library.update', 'POST', 403], ['support', $as('support'), 'templates.card', 'POST', 403], ['support', $as('support'), 'mail.connect', 'POST', 403], ['support', $as('support'), 'sponsors.update', 'POST', 403], ['support', $as('support'), 'projects.hosting', 'POST', 403], ['support', $as('support'), 'staff.set', 'POST', 403],
        ] as [$who, $over, $action, $method, $want]) {
            $r = $call($action, ['x' => 1], $method, $over);
            $assert($r['status'] === $want, "$who $action → {$r['status']} (want $want): " . mb_substr($r['body'], 0, 160));
            $matrix[] = "$who:$action=$want";
        }
        $uid = (int) DB::value("SELECT id FROM users WHERE email = 'free@lorcove.test'");
        $r = $call('access.grant', ['userId' => $uid, 'tier' => 'studio', 'days' => 7, 'reason' => 'try'], 'POST', $as('support'));
        $assert($r['status'] === 403, 'support granted Studio: ' . $r['status']);
        $r = $call('users.search', [], 'GET', ['sub' => 'waiz:viewer:test9', 'role' => 'viewer']);
        $assert($r['status'] === 403, 'unknown dashboard role: ' . $r['status']);
        return count($matrix) . ' role checks, support cannot grant Studio, unknown role refused';
    });
    $step('forged, replayed, altered, expired and misdirected requests are refused', function () use ($call, $sign, $http, $base, $assert) {
        $got = [];
        $got['unsigned'] = $http('GET', "$base/api/staff/overview", null, ['Accept: application/json'])['status'];
        $got['wrong key'] = $call('overview', [], 'GET', [], $sign('overview', '', [], str_repeat('k', 40)))['status'];
        $t = $sign('overview', ''); $first = $call('overview', [], 'GET', [], $t)['status']; $got['replay'] = $call('overview', [], 'GET', [], $t)['status'];
        $assert($first === 200, "first use of a valid assertion: $first");
        $body = json_encode(['id' => 1, 'to' => 'closed']); $got['altered body'] = $call('inquiries.status', [], 'POST', [], $sign('inquiries.status', $body), json_encode(['id' => 2, 'to' => 'closed']))['status'];
        $got['expired'] = $call('overview', [], 'GET', ['iat' => time() - 400, 'exp' => time() - 340])['status'];
        $got['too long-lived'] = $call('overview', [], 'GET', ['exp' => time() + 3600])['status'];
        $got['other action'] = $call('overview', [], 'GET', [], $sign('templates.list', ''))['status'];
        $got['other audience'] = $call('overview', [], 'GET', ['aud' => 'someone-else'])['status'];
        foreach ($got as $k => $s) $assert($s === 401, "$k → $s");
        $get = $call('projects.unpublish', ['id' => 'x'], 'GET')['status'];
        $assert($get === 405, "write over GET → $get");
        return implode(', ', array_keys($got)) . ' → 401; write over GET → 405';
    });
    $step('signed uploads: the signature covers every field and every byte of every file', function () use ($http, $sign, $base, $out, $run, $assert) {
        // What WaizEarn's adapter signs for an upload: the fields as sorted JSON, then "\n<name>:<sha256>" for each file.
        $canon = function (array $fields, array $files) { ksort($fields); ksort($files); $s = json_encode($fields, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE); foreach ($files as $k => $f) $s .= "\n$k:" . hash('sha256', $f[2]); return $s; };
        $send = function (array $fields, array $files, string $token) use ($http, $base) {
            $bd = '----lc' . bin2hex(random_bytes(8)); $s = '';
            foreach ($fields as $k => $v) $s .= "--$bd\r\nContent-Disposition: form-data; name=\"$k\"\r\n\r\n$v\r\n";
            foreach ($files as $k => [$name, $type, $bytes]) $s .= "--$bd\r\nContent-Disposition: form-data; name=\"$k\"; filename=\"$name\"\r\nContent-Type: $type\r\n\r\n$bytes\r\n";
            return $http('POST', "$base/api/staff/library.upload", "$s--$bd--\r\n", ["Content-Type: multipart/form-data; boundary=$bd", 'Accept: application/json', "X-Lorcove-Staff: $token"]);
        };
        $fields = ['title' => "Signed $run", 'tier' => 'free', 'occasions' => '', 'mine' => '1'];
        $real = ['file' => ['signed.jpg', 'image/jpeg', (string) file_get_contents("$out/library.jpg")]];
        $other = ['file' => ['signed.jpg', 'image/jpeg', (string) file_get_contents("$out/card.jpg")]];
        $got = [];
        $got['another file'] = $send($fields, $other, $sign('library.upload', $canon($fields, $real)))['status'];
        $got['an added field'] = $send($fields + ['credit' => 'someone'], $real, $sign('library.upload', $canon($fields, $real)))['status'];
        $got['a changed tier'] = $send(['tier' => 'studio'] + $fields, $real, $sign('library.upload', $canon($fields, $real)))['status'];
        foreach ($got as $k => $s) $assert($s === 401, "$k → $s");
        $ok = $send($fields, $real, $sign('library.upload', $canon($fields, $real)));
        $assert($ok['status'] === 200 && !empty($ok['json']['data']['id']), 'a correctly signed upload: ' . $ok['status'] . ' ' . mb_substr($ok['body'], 0, 200));
        $id = $ok['json']['data']['id']; $body = json_encode(['id' => $id]);
        $del = $http('POST', "$base/api/staff/library.delete", $body, ['Content-Type: application/json', 'Accept: application/json', 'X-Lorcove-Staff: ' . $sign('library.delete', $body)]);
        $assert($del['status'] === 200, 'delete: ' . $del['status']);
        return implode(', ', array_keys($got)) . ' → 401; the signed one is stored, then deleted';
    });
} catch (Throwable $e) {
    $exit = 1;
    try { $w->screenshot("$out/fail.png"); echo 'dashboard at ' . $w->url() . ' errors: ' . implode(' | ', array_slice($w->errors(), 0, 4)) . "\n"; } catch (Throwable) {}
    fwrite(STDERR, $e->getMessage() . "\n");
} finally {
    DB::exec("DELETE FROM staff_members WHERE external_ref LIKE 'waiz:%:test%'"); // local test identities
    Settings::set('policy', $policyBefore, 'staff-test'); // leave the local example policy as it was
    // A stopped run leaves nothing behind: the design as it was, no test page, no test files in the library.
    $now = DB::one('SELECT card_image, card_video FROM templates WHERE id = :i', ['i' => $design]);
    foreach (['card_image', 'card_video'] as $k) if ($now[$k] && $now[$k] !== $designBefore[$k]) Library::forget($now[$k]);
    DB::update('templates', $designBefore, ['id' => $design]);
    Settings::set('templates.music', $musicBefore, 'staff-test');
    foreach ($ownBefore as $k => $v) $v === null ? Settings::forget($k) : Settings::set($k, $v, 'staff-test');
    if ($testPage) DB::exec('UPDATE projects SET deleted_at = NOW() WHERE public_id = :p', ['p' => $testPage]);
    foreach (DB::all('SELECT id FROM stock_media WHERE title LIKE :a OR title LIKE :b', ['a' => "Test % $run%", 'b' => "Signed $run"]) as $m) { try { Library::remove($m['id'], 'staff-test'); } catch (Throwable) {} }
    $b->close();
}
file_put_contents("$out/staff-results.json", json_encode($results, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
echo $exit ? "Stopped.\n" : 'Done: ' . count($results) . " checks. Screenshots in $out\n";
exit($exit);
