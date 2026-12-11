<?php
declare(strict_types=1);
/**
 * Renders a 3D opening on this PC's graphics card, inside a private headless Chrome. Nothing is installed or uploaded.
 *   php studio3d/render.php lilac still frame=84 out=still.png w=360 h=720 passes=64
 *   php -d extension=gd studio3d/render.php lilac sheet frames=1,12,24,40,60,84 out=sheet.png w=240 h=480 passes=32
 *   php studio3d/render.php lilac film  out=frames/ w=720 h=1440 passes=112 look=ruby aspect=portrait
 *   php studio3d/render.php lilac quads out=quads.json aspect=landscape
 *   php studio3d/render.php lilac cover out=cover.png w=1080 h=1350 aspect=landscape   (also writes cover.png.json; see covers.php)
 * cutout=1 leaves everything behind the thing transparent (sprites: see sprites.php). A stopped film picks up where it was. clean=0…5 is how strongly the last grain is taken out.
 */
if (PHP_SAPI !== 'cli') exit;
require dirname(__DIR__) . '/tests/e2e/Cdp.php';
ini_set('memory_limit', '1G');
[, $scene, $mode] = $argv + [null, null, null];
if (!$scene || !in_array($mode, ['still', 'sheet', 'film', 'quads', 'cover'], true) || !is_file(__DIR__ . "/scenes/$scene.js")) exit("See the top of this file for how to use it.\n");
$o = ['frame' => 0, 'frames' => '1,14,22,30,40,84', 'out' => 'out.png', 'w' => 360, 'h' => 720, 'passes' => 64, 'look' => '', 'aspect' => 'portrait', 'clean' => 3, 'first' => 1, 'last' => 0, 'angle' => 'vulkan', 'blur' => 1, 'teaser' => 0, 'set' => '', 'cutout' => 0];
foreach (array_slice($argv, 3) as $a) { [$k, $v] = explode('=', $a, 2) + [1 => '']; if (!array_key_exists($k, $o)) exit("Unknown option $k\n"); $o[$k] = is_int($o[$k]) ? (int) $v : $v; }

$photo = fn(string $name): string => 'data:image/jpeg;base64,' . base64_encode((string) file_get_contents(__DIR__ . "/textures/$name.jpg"));
$js = 'const SCENES = {};' . implode("\n", array_map(fn($f) => file_get_contents(__DIR__ . "/$f.js"), ['geometry', 'tracer', 'things', "scenes/$scene"]));
$b = new Cdp(null, null, ($o['angle'] === 'vulkan' ? '--use-angle=vulkan --enable-features=Vulkan' : '--use-angle=' . $o['angle']) . ' --ignore-gpu-blocklist --disable-gpu-watchdog --force_high_performance_gpu');
try {
    $p = $b->newPage($b->newContext(), 400, 400, false);
    $p->eval($js . '; window.ready = true;');
    $need = $p->eval('SCENES[' . json_encode($scene) . '].pictures');
    $meta = $p->eval('(async () => {
        const pics = {}, plain = document.createElement("canvas"); plain.width = plain.height = 4; const pen = plain.getContext("2d"); pen.fillStyle = "#e6e0d4"; pen.fillRect(0, 0, 4, 4); for (const k of ["capiz", "paper", "back"]) pics[k] = plain;
        for (const [k, src] of Object.entries(' . json_encode(array_map($photo, $need ?: []), JSON_FORCE_OBJECT) . ')) { const im = new Image(); im.src = src; await im.decode(); pics[k] = im; }
        const s = SCENES[' . json_encode($scene) . '](' . json_encode(array_filter(['look' => $o['look'], 'aspect' => $o['aspect']])) . '); ' . ($o['set'] !== '' ? "((s) => { {$o['set']} })(s);" : '') . '
        ' . ($o['teaser'] ? 'SCENES[' . json_encode($scene) . '].teaser(s);' : '') . '
        window.R = new Tracer(s, ' . $o['w'] . ', ' . $o['h'] . ', pics); return { ...R.info, fps: s.fps, frames: s.frames, shutter: s.shutter };
    })()');
    echo json_encode($meta, JSON_UNESCAPED_SLASHES), "\n";
    $last = $meta['frames'];
    $whole = function (string $file): bool { // a busy graphics card now and then returns a picture with a piece missing (pure black)
        $im = function_exists('imagecreatefrompng') ? @imagecreatefrompng($file) : null; if (!$im) return true; $n = $all = 0; for ($x = 4; $x < imagesx($im); $x += 20) for ($y = 4; $y < imagesy($im); $y += 20) { $all++; $n += (imagecolorat($im, $x, $y) & 0xFFFFFF) === 0 ? 1 : 0; } return $n < $all * 0.004;
    };
    $again = function () use ($b, $argv): never { // the graphics card dropped this page: a new browser carries on (a film goes on where it was)
        $n = (int) getenv("LC_TRY"); $b->close(); if ($n > 9) exit("The graphics card keeps failing. Close other heavy programs and run this again.\n"); putenv("LC_TRY=" . ($n + 1)); echo "once more\n"; sleep(3);
        passthru(PHP_BINARY . " -d extension=gd " . implode(" ", array_map("escapeshellarg", $argv)), $code); exit($code);
    };
    $take = function (int $f, string $file) use ($p, $o, $meta, $last, $whole, $again): void {
        $t0 = microtime(true); $still = $f === 1 || $f === $last || !$o['blur'];
        $p->eval(sprintf('R.begin(%F, %F, %d)', ($f - 1) / $meta['fps'], $still ? 0 : $meta['shutter'], $f));
        try { for ($n = 0; $n < $o['passes']; $n += 4) $ms = $p->eval('R.passes(' . min(4, $o['passes'] - $n) . ')'); } catch (RuntimeException $e) { echo $e->getMessage(), "
"; $again(); }
        $png = $p->eval('R.develop({ clean: ' . $o['clean'] . ($o['cutout'] ? ', cutout: true' : '') . ' })'); $tmp = "$file.part"; file_put_contents($tmp, base64_decode(substr($png, strpos($png, ',') + 1))); if (!$o['cutout'] && !$whole($tmp)) { @unlink($tmp); $again(); } @unlink($file); rename($tmp, $file);
        printf("frame %d  %.1f s  (%d ms a pass)\n", $f, microtime(true) - $t0, $ms);
    };
    if ($mode === 'still' || $mode === 'cover') $take($o['frame'] ?: $last, $o['out']);
    elseif ($mode === 'film') {
        $dir = rtrim($o['out'], '/\\'); @mkdir($dir, 0777, true);
        for ($f = $o['first']; $f <= ($o['last'] ?: $last); $f++) { $file = sprintf('%s/f%04d.png', $dir, $f); if (!is_file($file)) $take($f, $file); }
    } elseif ($mode === 'sheet') {
        $list = array_map('intval', explode(',', $o['frames'])); $cols = min(count($list), $o['w'] > $o['h'] ? 3 : 6); $rows = (int) ceil(count($list) / $cols);
        $sheet = imagecreatetruecolor($cols * ($o['w'] + 8), $rows * ($o['h'] + 8));
        foreach ($list as $i => $f) { $take($f, $tmp = $o['out'] . '.one.png'); $im = imagecreatefrompng($tmp); imagecopy($sheet, $im, ($i % $cols) * ($o['w'] + 8), intdiv($i, $cols) * ($o['h'] + 8), 0, 0, $o['w'], $o['h']); unlink($tmp); }
        imagepng($sheet, $o['out']);
    }
    if ($mode === 'quads' || $mode === 'cover') {
        $quads = $p->eval('Object.fromEntries(Object.entries(R.s.print).map(([pose, p]) => [pose, Array.from({ length: ' . $last . ' }, (_, i) => R.quadAt(i / R.s.fps, ...p))]))');
        $mask = $p->eval('R.s.hide ? Array.from({ length: ' . $last . ' }, (_, i) => { const e = R.s.hide(i / R.s.fps); return e ? R.edgeAt(i / R.s.fps, e) : null; }) : null');
        $p->eval(sprintf('R.begin(%F, 0, %d)', ($last - 1) / $meta['fps'], $last)); $p->eval('R.passes(24)'); $lamps = $p->eval('R.lampsIn()');
        file_put_contents($o['out'] . ($mode === 'cover' ? '.json' : ''), json_encode(['fps' => $meta['fps'], 'frames' => $last, 'faces' => $quads] + ($mask ? ['mask' => $mask] : []) + ($lamps['bulbs'] || $lamps['far'] ? ['lamps' => $lamps] : [])));
        echo 'faces ', implode(' ', array_keys($quads)), ' card ', json_encode(end($quads['settled'])), ' lamps ', count($lamps['bulbs']), '+', count($lamps['far']), "\n";
    }
} finally { $b->close(); }
