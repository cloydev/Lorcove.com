<?php
declare(strict_types=1);
/**
 * The pictures in the Lorcove library: close views into the 3D scenes, without any card, in every size the site uses.
 *   php -d extension=gd studio3d/library.php [id] [passes]      writes public/assets/art/library/<id>--{360,720,1080,square}.webp
 * Titles, plans and occasions are in app/src/Domain/Seeder.php; a picture is listed there only when its files exist.
 */
if (PHP_SAPI !== 'cli') exit;
[$only, $passes] = [$argv[1] ?? '', (int) ($argv[2] ?? 220)];
$view = fn(string $off, string $cam, string $more = '') => "const p = s.pose; s.pose = (t) => { const a = p(t); for (const i of [$off]) a.on[i] = false; const c = a.cam; a.cam = { ...c, $cam }; $more return a; };";
$list = [ // id => scene, look, frame, camera shape, the view, birds in front of it: moment of the wing beat (1–12 from behind, 13–24 from the front, 25–36 from the side), size, x, y, turn, mirrored
    'photo-star' => ['parol', 'amber', 84, 'portrait', $view('3', 'p: [c.p[0], c.p[1], .02], tan: c.tan * .50')],
    'photo-ornaments' => ['parol', 'season', 84, 'landscape', $view('3', 'p: [1.45, c.p[1], .42], tan: c.tan * .62')],
    'photo-lantern' => ['bay', 'violet', 104, 'portrait', $view('', 'p: [.02, c.p[1], -.50], tan: c.tan * .86')],
    'photo-balloons' => ['parcel', 'coral', 66, 'portrait', $view('4', 'p: [.10, c.p[1], .52], tan: c.tan * .66')],
    'photo-flowers' => ['vow', 'seagreen', 1, 'portrait', $view('', 'p: [.16, c.p[1], -.30], tan: c.tan * .56')],
    'photo-clouds' => ['cloud', 'sky', 92, 'portrait', $view('1', 'p: [0, c.p[1], .62], tan: c.tan * .62')],
    'photo-ribbon' => ['lilac', 'lilac', 102, 'landscape', $view('', 'p: [.72, c.p[1], -.18], tan: c.tan * .58')],
    'photo-rings' => ['rings', 'gold', 8, 'portrait', $view('', 'p: [.05, c.p[1], .02], tan: c.tan * .98')],
    'photo-storybook' => ['book', 'ivory', 1, 'portrait', $view('', 'p: [-.16, c.p[1], .52], tan: c.tan * .62')],
    'photo-doves' => ['cloud', 'sky', 92, 'portrait', $view('1,2', 'p: [.30, c.p[1], .80], tan: c.tan * .78'), [[35, 300, 236, 250, 6, true], [29, 250, 842, 392, 0, false], [32, 470, 700, 800, 4, true], [26, 640, 330, 590, -8, false]]],
    'photo-parcel' => ['parcel', 'coral', 1, 'portrait', $view('', 'p: [0, c.p[1], -.78], tan: c.tan * .58')],
];
$out = dirname(__DIR__) . '/public/assets/art/library'; @mkdir($out, 0777, true); $q = fn(string $p) => '"' . str_replace('/', DIRECTORY_SEPARATOR, $p) . '"';
foreach ($list as $id => $one) {
    if ($only !== '' && $only !== $id) continue; [$scene, $look, $frame, $aspect, $js] = $one;
    $png = sys_get_temp_dir() . "/lc-$id.png";
    passthru(PHP_BINARY . ' -d extension=gd ' . escapeshellarg(__DIR__ . '/render.php') . " $scene still look=$look frame=$frame aspect=$aspect w=1080 h=1350 blur=0 passes=$passes " . escapeshellarg("set=$js") . ' out=' . escapeshellarg($png), $code); if ($code) exit("$id failed\n");
    if ($birds = $one[5] ?? []) {
        $im = imagecreatefrompng($png); imagealphablending($im, true);
        foreach ($birds as [$f, $w, $x, $y, $turn, $flip]) {
            $cut = sys_get_temp_dir() . "/lc-dove-$f-$w.png"; passthru(PHP_BINARY . ' -d extension=gd ' . escapeshellarg(__DIR__ . '/render.php') . " dove still frame=$f aspect=square w=$w h=$w blur=0 cutout=1 passes=" . min(150, $passes) . ' out=' . escapeshellarg($cut), $code); if ($code) exit("the bird $f failed\n");
            $b = imagecreatefrompng($cut); imagealphablending($b, false); // what is see-through is stored as black: make it white, or turning the bird would draw a dark line round it
            for ($i = 0; $i < $w; $i++) for ($j = 0; $j < $w; $j++) if ((imagecolorat($b, $i, $j) >> 24 & 127) > 118) imagesetpixel($b, $i, $j, 0x7FFAFAFC);
            if ($flip) imageflip($b, IMG_FLIP_HORIZONTAL); imagefilter($b, IMG_FILTER_BRIGHTNESS, 13); imagefilter($b, IMG_FILTER_COLORIZE, 0, 2, 9); imagesavealpha($b, true); $b = imagerotate($b, $turn, imagecolorallocatealpha($b, 255, 255, 255, 127)); imagecopy($im, $b, (int) ($x - imagesx($b) / 2), (int) ($y - imagesy($b) / 2), 0, 0, imagesx($b), imagesy($b));
        }
        imagepng($im, $png);
    }
    foreach ([360 => 'scale=360:-2', 720 => 'scale=720:-2', 1080 => 'scale=1080:-2', 'square' => 'crop=1080:1080,scale=300:300'] as $name => $vf) exec('ffmpeg -y -loglevel error -i ' . $q($png) . " -vf $vf:flags=lanczos -frames:v 1 -c:v libwebp -preset photo -quality 84 -compression_level 6 " . $q("$out/$id--$name.webp"));
    echo $id, ' ', round(filesize("$out/$id--720.webp") / 1024), " KB\n";
}
