<?php
declare(strict_types=1);
/**
 * The gallery cover and the tall share picture (stories) of a design: the finished scene in that shape, with the template's
 * sample words printed on it by the site's own code, so a cover can never promise something the page does not do.
 * The wide picture a chat shows under a link (social-og.jpg) is made by share.php; only --only=og puts this scene in its place.
 *   php -d extension=gd studio3d/covers.php <scene> <template-id> [settled|closed] [passes] [look] [baseUrl] [--only=cover,og,story]
 * Seed the template first. "closed" shows it before it is opened, which suits a tied invitation better than its inside.
 * The share pictures are the same for everyone's link, so they always show the cover side and never a name: a design
 * whose card is always in view (a parol, a lantern) gets its words without the names its "Create" asks for.
 */
if (PHP_SAPI !== 'cli') exit;
require dirname(__DIR__) . '/app/bootstrap.php';
require dirname(__DIR__) . '/tests/e2e/Cdp.php';

use Lorcove\Domain\Draft;
use Lorcove\Domain\GuestView;
use Lorcove\Domain\Templates;

if (Lorcove\Core\Config::isProduction()) exit("Local only.\n");
$only = null; foreach ($argv as $i => $a) if (str_starts_with($a, '--only=')) { $only = explode(',', substr($a, 7)); unset($argv[$i]); } $argv = array_values($argv);
[, $scene, $id] = $argv + [null, null, null];
if (!$scene || !$id) exit("See the top of this file for how to use it.\n");
$gallery = ($argv[3] ?? 'settled') === 'closed' ? 'closed' : 'settled'; $passes = (int) ($argv[4] ?? 240); $look = $argv[5] ?? ''; $base = rtrim($argv[6] ?? 'http://localhost/lorcove', '/');
$php = PHP_BINARY . ' -d extension=gd'; $tmp = LC_PUBLIC . '/assets/art/_cover'; @mkdir($tmp, 0777, true);
$clean = function () use ($tmp): void { foreach (glob("$tmp/*") ?: [] as $f) @unlink($f); @rmdir($tmp); }; register_shutdown_function($clean);
$def = Templates::definition($id); $def['version'] = 1; $dir = $def['art']['dir'];
$words = $def['sample']['fields'] ?? []; unset($words['recipient']); // "To" is Premium, so a free cover does not show it
$drafts = ['cover' => Draft::sanitize($def, ['fields' => $words]), 'share' => Draft::sanitize($def, ['fields' => array_diff_key($words, array_flip(array_column($def['quick'] ?? [], 'field')))])];
$b = new Cdp(); $done = []; $teaser = str_contains((string) file_get_contents(__DIR__ . "/scenes/$scene.js"), "$scene.teaser =");
try {
    foreach (['cover' => ['landscape', 1080, 1350], 'og' => ['landscape', 1200, 630], 'story' => ['portrait', 1080, 1920]] as $name => [$shape, $w, $h]) {
        if ($only ? !in_array($name, $only, true) : $name === 'og') { $done[] = '-'; continue; }
        $png = sys_get_temp_dir() . "/lc-$id-$name.png"; $pose = $name === 'cover' ? $gallery : 'closed'; $lit = $name !== 'cover' && $teaser; $draft = $drafts[$name === 'cover' ? 'cover' : 'share'];
        passthru("$php " . escapeshellarg(__DIR__ . '/render.php') . " $scene cover aspect=$shape w=$w h=$h passes=$passes frame=" . ($pose === 'closed' && !$lit ? 1 : 0) . ($look !== '' ? " look=$look" : '') . ($lit ? ' teaser=1' : '') . ' out=' . escapeshellarg($png), $code); if ($code || !is_file($png)) exit("The picture $name failed.\n");
        $motion = json_decode((string) file_get_contents("$png.json"), true);
        if ($grade = (require __DIR__ . '/grades.php')[$dir] ?? '') { exec('ffmpeg -y -loglevel error -i ' . escapeshellarg($png) . ' -vf ' . escapeshellarg("format=gbrp,$grade") . ' -frames:v 1 ' . escapeshellarg("$png.graded.png") . ' 2>&1', $oo, $bad); if ($bad) exit(implode("\n", $oo)); rename("$png.graded.png", $png); }
        foreach (['poster', 'still'] as $role) copy($png, "$tmp/$role--portrait--$w.webp"); // Chrome reads the bytes, not the name
        copy("$png.json", "$tmp/film--portrait.json");
        $one = $def; $one['variants'] = []; $one['effects'] = []; $one['scene']['ambient'] = []; $one['scene']['film']['aspect'] = ['portrait' => $w / $h, 'landscape' => $w / $h]; $one['scene']['focus'] = ['portrait' => [0, 0, 1, 1], 'landscape' => [0, 0, 1, 1]];
        foreach (['portrait', 'landscape'] as $a) { $one = Templates::place($one, $a, $motion); $one['scene'][$a]['widths'] = [$w]; }
        $p = $b->newPage($b->newContext(), (int) ($w / 3), (int) ($h / 3), false); $p->viewport((int) ($w / 3), (int) ($h / 3), false, 3); $p->goto("$base/help"); $p->sleep(0.4);
        $p->eval('(async () => {
            const src = document.querySelector("script[type=module]").src.replace(/\/js\/.*/, "/js/"), { Scene } = await import(src + "renderer/scene.js"), { applyTheme } = await import(src + "renderer/content.js");
            await new Promise((r) => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = src.replace(/js\/$/, "css/guest.css"); l.onload = r; document.head.append(l); });
            const t = ' . json_encode(Templates::client($one), JSON_UNESCAPED_UNICODE) . '; t.art.base = ' . json_encode(parse_url($base, PHP_URL_PATH) . '/assets/art/_cover/') . '; const draft = ' . json_encode($draft, JSON_UNESCAPED_UNICODE) . ';
            document.documentElement.style.overflow = "hidden"; document.body.innerHTML = \'<div class="g-root" style="position:fixed;inset:0;z-index:9999"><section class="stage framed" id="t"></section></div>\'; applyTheme(document.querySelector(".g-root"), t, draft);
            Scene.prototype.currentAspect = () => "portrait";
            window.S = new Scene(document.querySelector("#t"), { template: t, draft, media: ' . json_encode(GuestView::media($def, $draft, null) ?: ['stock' => (object) [], 'uploads' => (object) []], JSON_FORCE_OBJECT) . ', mode: "proof" }); await document.fonts.ready; ' . ($pose === 'settled' ? 'await S.settleNow()' : 'S.applyStaticPose("closed")') . '; S.fit(); return true;
        })()');
        $p->sleep(0.9); $out = sys_get_temp_dir() . "/lc-$id-$name-words.png"; $p->screenshot($out); $done[] = $out; echo "$name ", implode('x', array_slice(getimagesize($out), 0, 2)), "\n";
    }
} finally { $b->close(); }
passthru("$php " . escapeshellarg(__DIR__ . '/finish.php') . ' ' . escapeshellarg($dir) . ' covers ' . implode(' ', array_map('escapeshellarg', $done)));
