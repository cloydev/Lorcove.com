<?php
declare(strict_types=1);
/**
 * The pictures the pages under the opening film are made of (this PC only; needs ffmpeg): doves, gold emblems, an envelope in
 * parts, a wax seal, the rod of a scroll, corner pieces, a sky lantern, a heart, two paper textures; and what makes every
 * design its own: satin bows, a birthday cake, velvet curtains, a veil, clouds, a parcel's twine, gold frames, pegs, flags …
 *   php -d extension=gd studio3d/sprites.php [name,name…] [--passes=180]      writes public/assets/art/story/<name>.webp
 *   php -d extension=gd studio3d/sprites.php light                            the light on the storybook's page, from its finished pictures
 * Each thing is rendered alone (cutout=1, scenes/props.js, bits.js and dove.js) and gets its soft shadow here, once.
 */
if (PHP_SAPI !== 'cli') exit;
$passes = 180; $want = [];
foreach (array_slice($argv, 1) as $a) { if (preg_match('/^--passes=(\d+)$/', $a, $m)) $passes = (int) $m[1]; else $want = array_merge($want, explode(',', $a)); }
$out = dirname(__DIR__) . '/public/assets/art/story'; @mkdir($out, 0777, true); $tmp = sys_get_temp_dir() . '/lc-sprites'; @mkdir($tmp, 0777, true);
$q = fn(string $p) => '"' . str_replace('/', DIRECTORY_SEPARATOR, $p) . '"';
$run = function (string $cmd): void { exec("$cmd 2>&1", $o, $code); if ($code !== 0) { echo $cmd, "\n", implode("\n", array_slice($o, -12)), "\n"; exit(1); } };
$render = function (string $args) use ($passes): void { passthru(PHP_BINARY . ' -d extension=gd ' . escapeshellarg(__DIR__ . '/render.php') . " $args passes=$passes cutout=1", $code); if ($code) exit("The renderer stopped.\n"); };
$kb = fn(string $f) => round(filesize($f) / 1024) . ' KB';
// name => [render width, render height, width on the page's file, shadow: how far it falls, how soft, how dark (of 1), webp quality]
$props = ['env-back' => [1000, 700, 860, 0, 0, 0, 86], 'env-front' => [1000, 700, 860, 0, 0, 0, 86], 'env-flap' => [1000, 700, 860, 4, 7, .34, 86], 'env-lining' => [1000, 700, 860, 0, 0, 0, 86], 'seal' => [420, 420, 220, 5, 8, .42, 88], 'rod' => [1356, 148, 1000, 5, 7, .46, 86],
    'deco-flowers' => [760, 760, 380, 13, 15, .36, 84], 'deco-pine' => [760, 760, 380, 13, 15, .38, 84], 'deco-party' => [760, 760, 380, 13, 15, .32, 84], 'deco-stars' => [760, 760, 380, 11, 12, .34, 84], 'lantern' => [500, 600, 250, 0, 0, 0, 86], 'puff' => [400, 400, 200, 0, 0, 0, 86]];
$bits = ['deco-hearts' => [760, 760, 380, 13, 15, .30, 84], 'deco-roses' => [760, 760, 380, 13, 15, .42, 84], 'deco-clouds' => [760, 760, 380, 11, 16, .20, 84], 'bow-lilac' => [1035, 900, 520, 9, 13, .40, 86], 'bow-blue' => [960, 880, 340, 6, 9, .34, 86], 'band-lilac' => [1310, 240, 720, 4, 6, .36, 84], 'bunting' => [1800, 480, 840, 8, 8, .30, 84],
    'cake' => [1044, 900, 560, 0, 0, 0, 88], 'twine' => [990, 900, 440, 8, 10, .46, 85], 'curtain' => [570, 904, 420, 0, 0, 0, 84], 'pelmet' => [1350, 300, 900, 9, 10, .50, 84], 'peg' => [200, 310, 60, 1, 2, .40, 88], 'cap' => [320, 400, 72, 0, 0, 0, 88], 'branch' => [1360, 400, 960, 8, 10, .40, 82],
    'candle' => [420, 960, 240, 0, 0, 0, 88], 'blanket' => [740, 920, 560, 0, 0, 0, 84], 'wing' => [700, 1000, 460, 5, 9, .26, 84], 'block-1' => [640, 640, 400, 0, 0, 0, 88], 'block-2' => [640, 640, 400, 0, 0, 0, 88], 'block-3' => [640, 640, 400, 0, 0, 0, 88],
    'bunch' => [640, 960, 400, 0, 0, 0, 87], 'big' => [780, 900, 560, 0, 0, 0, 86], 'slats' => [1080, 360, 720, 0, 0, 0, 80], 'roll' => [1400, 232, 960, 5, 7, .50, 84], 'gate' => [500, 1000, 400, 0, 0, 0, 86],
    'goldframe' => [900, 900, 460, 0, 0, 0, 86], 'lid-velvet' => [900, 1230, 560, 9, 13, .42, 86], 'locket' => [640, 800, 300, 4, 6, .34, 87], 'deco-pearls' => [760, 760, 380, 13, 15, .34, 84], 'dome-glass' => [900, 1000, 560, 0, 0, 0, 84], 'cameo' => [600, 640, 300, 4, 6, .30, 87], 'deco-blush' => [760, 760, 380, 13, 15, .34, 84], 'ring' => [1050, 350, 620, 5, 7, .24, 86], 'rosette' => [760, 900, 224, 5, 7, .38, 87], 'parol' => [800, 900, 256, 0, 0, 0, 87], 'rose' => [600, 600, 276, 6, 9, .44, 87], 'cloud-1' => [1300, 600, 700, 0, 0, 0, 80], 'cloud-2' => [1300, 600, 700, 0, 0, 0, 80], 'veil' => [716, 900, 500, 0, 0, 0, 76]];
foreach (['rings', 'heart', 'clock', 'pin', 'frame', 'quill', 'star', 'cross'] as $e) $props["em-$e"] = [760, 760, 400, 3, 3, .55, 86];
$all = [...array_keys($props), ...array_keys($bits), 'doves', 'paper', 'fibre', 'kraft', 'pane', 'light'];
foreach ($want ?: array_diff($all, ['light']) as $name) {
    $webp = "$out/$name.webp";
    if ($name === 'doves') { // twelve moments of a wing beat from three sides, in one picture: a row for each side
        $render("dove film w=448 h=448 out=" . escapeshellarg("$tmp/doves"));
        $run('ffmpeg -y -loglevel error -framerate 12 -start_number 1 -i ' . $q("$tmp/doves/f%04d.png") . ' -vf "format=rgba,scale=224:224:flags=lanczos,tile=12x3" -frames:v 1 -c:v libwebp -pix_fmt yuva420p -quality 84 -compression_level 6 ' . $q($webp));
    } elseif ($name === 'paper') { // the photographed cotton sheet, very light, without a seam (four mirrored quarters): it is multiplied onto the colour of a page
        $run('ffmpeg -y -loglevel error -i ' . $q(__DIR__ . '/textures/grain.jpg') . ' -filter_complex "format=gray,crop=700:700:60:60,scale=280:280:flags=lanczos,normalize=strength=1:smoothing=0,lutyuv=y=\'clip(246+(val-140)*0.20,205,255)\',split=4[a][b][c][d];[b]hflip[b1];[c]vflip[c1];[d]hflip,vflip[d1];[a][b1]hstack[t];[c1][d1]hstack[u];[t][u]vstack" -frames:v 1 -c:v libwebp -quality 62 -compression_level 6 ' . $q($webp));
    } elseif ($name === 'fibre') { // handmade paper with silk fibres, grey: it gives the plates of the doors their surface
        $render("props still frame=1 look=sheet w=720 h=720 out=" . escapeshellarg("$tmp/sheet.png"));
        $run('ffmpeg -y -loglevel error -i ' . $q("$tmp/sheet.png") . ' -filter_complex "format=gray,crop=620:620,scale=310:310:flags=lanczos,normalize=strength=1:smoothing=0,lutyuv=y=\'clip(128+(val-128)*0.82,20,236)\',split=4[a][b][c][d];[b]hflip[b1];[c]vflip[c1];[d]hflip,vflip[d1];[a][b1]hstack[t];[c1][d1]hstack[u];[t][u]vstack" -frames:v 1 -c:v libwebp -quality 66 -compression_level 6 ' . $q($webp));
    } elseif ($name === 'kraft') { // brown wrapping paper with its fibres, without a seam
        $render("bits still frame=1 look=kraft w=720 h=720 out=" . escapeshellarg("$tmp/kraft.png"));
        $run('ffmpeg -y -loglevel error -i ' . $q("$tmp/kraft.png") . ' -filter_complex "format=rgb24,lutrgb=r=val*0.80:g=val*0.655:b=val*0.49,crop=600:600,scale=220:220:flags=lanczos,split=4[a][b][c][d];[b]hflip[b1];[c]vflip[c1];[d]hflip,vflip[d1];[a][b1]hstack[t];[c1][d1]hstack[u];[t][u]vstack" -frames:v 1 -c:v libwebp -quality 72 -compression_level 6 ' . $q($webp));
    } elseif ($name === 'pane') { // one pane of capiz shell
        $run('ffmpeg -y -loglevel error -i ' . $q(__DIR__ . '/textures/capiz-texture.jpg') . ' -vf "crop=min(iw\,ih)*0.5:min(iw\,ih)*0.5,scale=240:240:flags=lanczos" -frames:v 1 -c:v libwebp -quality 74 -compression_level 6 ' . $q($webp));
    } elseif ($name === 'light') { // what the room does to the blank page: darker where a shadow lies. Laid over the picture in the book, it looks printed, and costs a phone nothing.
        $book = dirname(__DIR__) . '/public/assets/art/storybook';
        foreach (['portrait' => 720, 'landscape' => 1920] as $aspect => $w) {
            $im = imagecreatefromwebp("$book/still--$aspect--$w.webp"); $W = imagesx($im); $H = imagesy($im); $face = null; $motion = json_decode((string) file_get_contents("$book/film--$aspect.json"), true); $face = end($motion['faces']['settled']);
            $k = 4; $sw = intdiv($W, $k); $sh = intdiv($H, $k); $small = imagescale($im, $sw, $sh, IMG_BICUBIC); $o = imagecreatetruecolor($sw, $sh); imagealphablending($o, false); imagesavealpha($o, true); $inside = function (float $x, float $y) use ($face): float { $d = 1e9; for ($i = 0; $i < 4; $i++) { [$ax, $ay, $bx, $by] = [$face[$i * 2], $face[$i * 2 + 1], $face[($i * 2 + 2) % 8], $face[($i * 2 + 3) % 8]]; $d = min($d, (($bx - $ax) * ($y - $ay) - ($by - $ay) * ($x - $ax)) / hypot($bx - $ax, $by - $ay)); } return $d; };
            $max = 0; $lum = []; for ($y = 0; $y < $sh; $y++) for ($x = 0; $x < $sw; $x++) { $c = imagecolorat($small, $x, $y); $l = (.2126 * (($c >> 16) & 255) + .7152 * (($c >> 8) & 255) + .0722 * ($c & 255)) / 255; $lum[$y][$x] = $l; if ($inside(($x + .5) / $sw, ($y + .5) / $sh) > .02) $max = max($max, $l); }
            for ($y = 0; $y < $sh; $y++) for ($x = 0; $x < $sw; $x++) { $d = $inside(($x + .5) / $sw, ($y + .5) / $sh); $a = $d < -.004 ? 0 : min(1, ($d + .004) / .006) * max(0, 1 - $lum[$y][$x] / ($max * .985)) * .92; imagesetpixel($o, $x, $y, imagecolorallocatealpha($o, 58, 36, 14, (int) round(127 * (1 - min(1, $a))))); }
            imagepng($o, "$tmp/light.png"); $run('ffmpeg -y -loglevel error -i ' . $q("$tmp/light.png") . ' -vf "format=rgba,gblur=sigma=1.2" -frames:v 1 -c:v libwebp -pix_fmt yuva420p -quality 70 -compression_level 6 ' . $q("$book/light--$aspect.webp")); echo "light--$aspect ", $kb("$book/light--$aspect.webp"), "\n";
        }
        continue;
    } elseif (isset($props[$name]) || isset($bits[$name])) {
        [$w, $h, $ow, $fall, $soft, $dark, $quality] = $props[$name] ?? $bits[$name]; $png = "$tmp/$name.png"; $render((isset($props[$name]) ? 'props' : 'bits') . " still frame=1 look=$name w=$w h=$h out=" . escapeshellarg($png)); $s = $w / $ow; $sigma = $soft * $s; $dy = (int) round($fall * $s); $dx = (int) round($dy * .35);
        $shadow = $dark > 0 ? "[0:v]format=rgba,split=2[im][a];[a]alphaextract,gblur=sigma=$sigma,lutyuv=y=val*$dark" . "[m];color=c=0x2c1a08:s={$w}x$h,format=rgba[c];[c][m]alphamerge[sh];color=c=black@0:s={$w}x$h,format=rgba[e];[e][sh]overlay=$dx:$dy:format=auto[e1];[e1][im]overlay=0:0:format=auto," : '[0:v]format=rgba,';
        if ($name === 'veil') $shadow = '[0:v]format=rgba,split=3[c][a][l];[a]alphaextract[a1];[l]format=gray,lutyuv=y=\'clip(40+(val-70)*1.15,30,226)\'[l1];[a1][l1]blend=all_mode=multiply[m];[c]format=rgb24,lutrgb=r=\'clip(val*0.22+200,0,255)\':g=\'clip(val*0.22+200,0,255)\':b=\'clip(val*0.20+206,0,255)\'[w];[w][m]alphamerge,'; // tulle: white, and one sees more through it where it lies in a fold's shadow
        $run('ffmpeg -y -loglevel error -i ' . $q($png) . " -filter_complex \"{$shadow}scale=$ow:-2:flags=lanczos,format=yuva420p\" -frames:v 1 -c:v libwebp -quality $quality -compression_level 6 " . $q($webp));
    } else exit("No such picture: $name. There are: " . implode(', ', $all) . "\n");
    echo $name, ' ', implode('×', array_slice(getimagesize($webp), 0, 2)), ' ', $kb($webp), "\n";
}
