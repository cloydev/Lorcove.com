<?php
declare(strict_types=1);
/**
 * The pictures of a Fun design, taken from the design itself (its cover, as the gallery preview draws it):
 *   gallery--gallery--{360,720,1080}.webp  the card in the gallery: the cover on a big screen rising from the bottom, in the design's own light (4:5)
 *   poster--portrait--360.webp             the cover alone, 360 × 720
 *   social-og.jpg                          the link picture js/play/picture.js draws, with no names and no faces (1200 × 630):
 *                                          what a private link, or a link without its own picture, shows in Messenger
 *   php -d extension=gd studio3d/fun-cards.php [template-id ...] [--base=http://localhost/lorcove]   (no id: every Fun design)
 * One Chrome at a time on this machine: it waits for storage/browser.lock to be free, holds it, and lets it go.
 */
if (PHP_SAPI !== 'cli') exit;
require dirname(__DIR__) . '/app/bootstrap.php';
require dirname(__DIR__) . '/tests/e2e/Cdp.php';

use Lorcove\Domain\Play;
use Lorcove\Domain\Templates;

if (Lorcove\Core\Config::isProduction()) exit("Local only.\n");
$base = 'http://localhost/lorcove'; $ids = [];
foreach (array_slice($argv, 1) as $a) { if (str_starts_with($a, '--base=')) $base = rtrim(substr($a, 7), '/'); else $ids[] = $a; }
if (!$ids) foreach (Templates::all(null, true) as $t) if (Play::is(Templates::definition($t['id']))) $ids[] = $t['id'];
if (!$ids) exit("No Fun designs.\n");
// How big the screen is on the card and how far from the top (px of a 720 × 900 card), when a cover keeps its title low.
$fit = ['kilig-knockout' => [430, 34]];

$lock = LC_STORAGE . '/browser.lock';
for ($waited = 0; !clearstatcache(true, $lock) && is_file($lock); $waited += 5) {
    if ($waited === 0) echo 'Waiting for the browser: ', trim((string) @file_get_contents($lock)), "\n";
    if ($waited >= 900) exit("The browser is still taken after 15 minutes; try again later.\n");
    sleep(5);
}
file_put_contents($lock, 'studio3d/fun-cards.php since ' . date('H:i:s') . ' (' . implode(', ', $ids) . ')');
$tmp = sys_get_temp_dir() . '/lc-fun-cards'; @mkdir($tmp);

$b = new Cdp();
try {
    foreach ($ids as $id) {
        $def = Templates::definition($id);
        if (!Play::is($def)) { echo "$id: not a Fun design, skipped\n"; continue; }
        $art = LC_PUBLIC . '/assets/art/' . $def['art']['dir'];
        @mkdir($art, 0775, true);
        $p = $b->newPage(null, 720, 900, false); $p->viewport(720, 900, false, 1.5);
        $p->goto("$base/templates/$id");
        $p->waitFor("!!document.querySelector('.pl-root .pl-cover')", 20, "$id cover");
        // 1 · the card: the cover as a screen in the design's own light
        $p->eval('window.TINT = ' . json_encode($def['art']['tint'] ?? '#cdb8ff') . '; window.FIT = ' . json_encode($fit[$id] ?? [500, 74]) . '; true');
        $p->eval(<<<'JS'
        (async () => {
          await document.fonts.ready;
          const root = document.querySelector('.pl-root');
          for (const im of root.querySelectorAll('img')) { im.loading = 'eager'; if (!im.hidden && im.getAttribute('src')) { try { await im.decode(); } catch {} } }
          const cs = getComputedStyle(root), frame = cs.getPropertyValue('--frame').trim() || cs.getPropertyValue('--bg').trim() || '#0b0a10';
          const card = document.createElement('div'); card.id = 'lc-card';
          card.style.cssText = `position:fixed;inset:0;z-index:2147483647;overflow:hidden;background:radial-gradient(46% 38% at 50% 52%, ${TINT}66, transparent 72%), ${frame}`;
          const [W, TOP] = FIT, H = Math.round(W * 19.5 / 9); // a phone's screen, cut by the bottom of the card
          root.style.cssText += `;position:absolute;left:50%;top:${TOP}px;width:${W}px;height:${H}px;margin:0;transform:translateX(-50%);border-radius:44px;`
            + 'box-shadow:0 0 0 8px rgba(8,8,12,.94),0 0 0 9px rgba(255,255,255,.18),0 -10px 120px rgba(0,0,0,.45),0 40px 90px rgba(0,0,0,.5)';
          const glass = document.createElement('i'); // a faint reflection across the glass
          glass.style.cssText = `position:absolute;left:50%;top:${TOP}px;width:${W}px;height:${H}px;transform:translateX(-50%);border-radius:44px;pointer-events:none;z-index:2;background:linear-gradient(115deg, rgba(255,255,255,.10), rgba(255,255,255,0) 32%, rgba(255,255,255,0) 70%, rgba(255,255,255,.05))`;
          card.append(root, glass); document.body.append(card);
          document.documentElement.style.overflow = 'hidden';
          return true;
        })()
        JS);
        $p->sleep(3.2); // the cover's own entrance (neon, bulbs, a first swing) settles
        $p->screenshot("$tmp/$id-card.png");
        $im = imagecreatefrompng("$tmp/$id-card.png");
        [$w, $h] = [imagesx($im), imagesy($im)];
        foreach ([1080, 720, 360] as $size) {
            $o = imagecreatetruecolor($size, (int) round($size * 1.25)); imagecopyresampled($o, $im, 0, 0, 0, 0, $size, (int) round($size * 1.25), $w, $h);
            imagewebp($o, "$art/gallery--gallery--$size.webp", $size === 360 ? 78 : 82);
        }
        // 2 · the poster: the cover alone, upright 1:2
        $p->eval("(() => { document.querySelector('#lc-card > i')?.remove(); const r = document.querySelector('.pl-root'); r.style.left = '0'; r.style.top = '0'; r.style.width = '450px'; r.style.height = '900px'; r.style.transform = 'none'; r.style.borderRadius = '0'; r.style.boxShadow = 'none'; return true; })()");
        $p->sleep(1.2);
        $p->screenshot("$tmp/$id-poster.png");
        $im = imagecreatefrompng("$tmp/$id-poster.png"); $o = imagecreatetruecolor(360, 720);
        imagecopyresampled($o, $im, 0, 0, 0, 0, 360, 720, (int) round(imagesy($im) / 2), imagesy($im));
        imagewebp($o, "$art/poster--portrait--360.webp", 80);
        // 3 · the link picture with nobody in it
        $jpeg = $p->eval(<<<'JS'
        (async () => {
          const d = JSON.parse(document.getElementById('lc-preview').textContent);
          const src = [...document.scripts].find((s) => /play-preview\.js/.test(s.src)).src.replace('play-preview.js', 'play/picture.js');
          const { linkPicture } = await import(src);
          const draft = structuredClone(d.draft); Object.assign(draft.fields, { myName: '', yourName: '', myPhotos: [], yourPhotos: [] });
          const blob = await linkPicture({ template: d.template, draft, media: d.media }, { quality: 0.9 });
          return await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
        })()
        JS);
        if (!is_string($jpeg) || !str_starts_with($jpeg, 'data:image/jpeg;base64,')) throw new RuntimeException("$id: no link picture");
        file_put_contents("$art/social-og.jpg", base64_decode(substr($jpeg, strpos($jpeg, ',') + 1)));
        foreach ($p->errors() as $e) echo "  $id console: ", is_string($e) ? $e : json_encode($e), "\n";
        $kb = fn(string $f) => round(filesize("$art/$f") / 1024) . ' KB';
        echo "$id: gallery ", $kb('gallery--gallery--720.webp'), ' · poster ', $kb('poster--portrait--360.webp'), ' · social-og ', $kb('social-og.jpg'), "\n";
        $b->call('Target.closeTarget', ['targetId' => $p->tid]);
    }
} finally {
    $b->close();
    @unlink($lock);
    foreach (glob("$tmp/*.png") ?: [] as $f) @unlink($f);
}
