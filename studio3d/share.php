<?php
declare(strict_types=1);
/**
 * The picture a chat shows when somebody pastes a link (Messenger, Facebook, Viber): the thing that waits to be opened in this
 * design (a camera, a television that is still off, a closed capiz window …; the wedding has its sealed envelope), with a red
 * "1" on it. Never a name: the words under the picture say who it is from.
 *   php -d extension=gd studio3d/share.php [design] [baseUrl]      writes public/assets/art/<design>/social-og.jpg (1200 × 630)
 * Needs the scene's pictures (finish.php), and for the envelope its parts (sprites.php).
 */
if (PHP_SAPI !== 'cli') exit;
require dirname(__DIR__) . '/app/bootstrap.php';
require dirname(__DIR__) . '/tests/e2e/Cdp.php';
if (Lorcove\Core\Config::isProduction()) exit("Local only.\n");
$only = $argv[1] ?? ''; $base = rtrim($argv[2] ?? 'http://localhost/lorcove', '/'); $art = LC_PUBLIC . '/assets/art';
// An envelope: its colour, the light behind it, what lies on its corners, where the scene is looked at, how dark the scene gets.
$envelope = ['sampaguita-vow' => ['#3f7f67', '255,250,236', 'flowers', '18% 30%', .02]];
// A scene: its folder; how near it is; the point of the picture that comes to which point of the card; the face that says "For you", its lettering, colour and size (of the face's height, and at most of its width); the red "1" (x, y); stars (x, y, size).
$scene = [
    'lilac-wishes' => ['camera', 1.0, [.50, 0], [.50, 0], 'aside', "400 1px 'Great Vibes'", '#5a4687', [.30, .34], [915, 8], [[110, 110, 58], [196, 236, 24], [96, 438, 34], [1064, 300, 60], [1010, 520, 28]]],
    'birthday-pop' => ['tv', 1.06, [.50, .50], [.50, .52], 'aside', "800 1px 'Lorcove Round'", '#c43a22', [.24, .21], [858, 76], [[120, 96, 54], [84, 420, 30], [1090, 330, 58], [1016, 540, 26]]],
    'paskong-parol' => ['capiz', 1.14, [.50, .46], [.50, .50], 'label', "400 1px 'Great Vibes'", '#f2d28c', [.86, .34], [872, 70], [[150, 120, 46], [1080, 420, 52], [120, 470, 28]]],
    'midnight-glow' => ['watch', 1.10, [.50, .48], [.50, .50], 'closed', "400 1px 'Great Vibes'", '#5b3c10', [.74, .34], [792, 52], [[150, 110, 62], [236, 236, 24], [128, 430, 36], [1050, 420, 60], [990, 560, 26]]],
    'ruby-season' => ['theatre', 1.12, [.50, .46], [.50, .50], 'label', "400 1px 'Great Vibes'", '#6f0d1b', [.84, .34], [866, 92], [[110, 150, 46], [1090, 470, 50], [88, 500, 26]]],
    'first-light' => ['hotair', 1.10, [.50, .46], [.50, .50], '', '', '', 0, [836, 78], [[150, 120, 56], [240, 300, 26], [1060, 330, 60], [980, 540, 28]]],
];
$one = fn(string $at) => "<div class=\"one\" style=\"$at\">1</div>";
$css = "html,body{margin:0;overflow:hidden}#og{position:fixed;inset:0;z-index:99999;overflow:hidden;background:#333}#og svg{position:absolute;filter:drop-shadow(0 0 9px rgba(255,224,150,.95))}"
    . "#og .one{position:absolute;width:146px;height:146px;border-radius:50%;background:radial-gradient(circle at 34% 26%,#ff8a7a,#f5362f 42%,#c8101c 78%,#9d0714);box-shadow:0 0 0 9px #fff,0 22px 34px -8px rgba(60,0,0,.62),inset 0 -10px 18px rgba(90,0,0,.45),inset 0 8px 14px rgba(255,190,180,.5);display:grid;place-items:center;color:#fff;font:800 98px/1 'Google Sans Flex',Arial,sans-serif;letter-spacing:-.05em;text-shadow:0 4px 6px rgba(100,0,0,.45);transform:rotate(5deg)}#og .one::after{content:'';position:absolute;left:24px;top:15px;width:62px;height:34px;border-radius:50%;background:linear-gradient(rgba(255,255,255,.78),rgba(255,255,255,0));transform:rotate(-24deg)}";
$star = fn(float $x, float $y, int $s, int $r = 0) => "<svg style=\"left:{$x}px;top:{$y}px;transform:rotate({$r}deg)\" width=\"$s\" height=\"$s\" viewBox=\"-50 -50 100 100\"><path d=\"M0-50C5-12 12-5 50 0 12 5 5 12 0 50-5 12-12 5-50 0-12-5-5-12 0-50z\" fill=\"#fff6d6\"/></svg>";
$b = new Cdp();
try {
    $p = $b->newPage($b->newContext(), 1200, 630, false); $p->viewport(1200, 630, false, 1); $p->goto("$base/help"); $path = parse_url($base, PHP_URL_PATH) . '/assets/art';
    foreach (array_keys($envelope + $scene) as $id) {
        if ($only !== '' && $only !== $id) continue; $wait = '';
        if (isset($envelope[$id])) {
            [$paper, $light, $deco, $at, $dark] = $envelope[$id]; $pic = "$path/$id/poster--landscape--1920.webp";
            $part = fn(string $n) => "<div class=\"part\"><img src=\"$path/story/$n.webp\"><i style=\"-webkit-mask:url($path/story/$n.webp) center/100% 100%;mask:url($path/story/$n.webp) center/100% 100%\"></i></div>";
            $html = "<style>$css#og .bg{position:absolute;inset:-40px;background:url($pic) $at/cover;filter:blur(7px) saturate(1.08)}#og .dim{position:absolute;inset:0;background:radial-gradient(60% 78% at 50% 52%,rgba($light,.62),rgba($light,.12) 58%,transparent 76%),rgba(12,6,30,$dark)}"
                . "#og .env{position:absolute;left:50%;top:50%;width:690px;height:483px;margin:-214px 0 0 -356px;transform:rotate(-5deg)}#og .env::before{content:'';position:absolute;inset:8% 2% -10%;border-radius:50%;background:radial-gradient(closest-side,rgba(20,8,0,.62),transparent)}#og .part{position:absolute;inset:0;isolation:isolate}#og .part img{position:absolute;inset:0;width:100%;height:100%;filter:brightness(1.09) contrast(1.04)}#og .part i{position:absolute;inset:0;background:$paper;mix-blend-mode:multiply}"
                . "#og .flap{position:absolute;inset:0;filter:drop-shadow(0 8px 8px rgba(40,20,4,.42))}#og .seal{position:absolute;left:50%;top:37.5%;width:214px;margin-left:-107px;filter:drop-shadow(0 9px 9px rgba(50,10,4,.4))}#og .d{position:absolute;width:300px}#og .d1{left:-128px;top:-112px;filter:drop-shadow(0 12px 12px rgba(40,20,0,.3))}#og .d2{right:-112px;bottom:-104px;width:250px;transform:rotate(180deg);filter:drop-shadow(0 -10px 12px rgba(40,20,0,.3))}</style>"
                . '<div id="og"><div class="bg"></div><div class="dim"></div>' . $star(120, 84, 62, 10) . $star(214, 196, 26) . $star(86, 400, 34) . $star(1010, 92, 40) . $star(1086, 330, 66, -8) . $star(985, 520, 28) . $star(300, 548, 34)
                . '<div class="env">' . $part('env-back') . $part('env-front') . '<div class="flap">' . $part('env-flap') . "</div><img class=\"d d1\" src=\"$path/story/deco-$deco.webp\"><img class=\"d d2\" src=\"$path/story/deco-$deco.webp\"><img class=\"seal\" src=\"$path/story/seal.webp\">" . $one('right:-50px;top:-30px') . '</div></div>';
        } else {
            [$dir, $near, [$fx, $fy], [$cx, $cy], $face, $font, $ink, $fill, $badge, $stars] = $scene[$id]; $pic = "$path/sets/$dir/poster--landscape--1920.webp"; $W = 1200 * $near; $H = $W * 9 / 16; $x = 1200 * $cx - $W * $fx; $y = 630 * $cy - $H * $fy; $x = min(0, max(1200 - $W, $x)); $y = min(0, max(630 - $H, $y)); $words = '';
            if ($face !== '') { // "For you", where the name will be
                $q = json_decode((string) file_get_contents("$art/sets/$dir/film--landscape.json"), true)['faces'][$face][0]; $px = fn(int $i) => [$x + $W * $q[$i * 2], $y + $H * $q[$i * 2 + 1]]; [$a, $bb, $c, $d] = [$px(0), $px(1), $px(2), $px(3)]; $mx = ($a[0] + $bb[0] + $c[0] + $d[0]) / 4; $my = ($a[1] + $bb[1] + $c[1] + $d[1]) / 4; $w = hypot($bb[0] - $a[0], $bb[1] - $a[1]); $hh = hypot($d[0] - $a[0], $d[1] - $a[1]); $turn = rad2deg(atan2($bb[1] - $a[1], $bb[0] - $a[0])); $size = min($hh * $fill[0], $w * $fill[1]);
                $words = sprintf('<div style="position:absolute;left:%.1fpx;top:%.1fpx;transform:translate(-50%%,-50%%) rotate(%.2fdeg);color:%s;font:%s;font-size:%.1fpx;line-height:1;white-space:nowrap">For you</div>', $mx, $my, $turn, $ink, $font, $size); $wait = 'await document.fonts.load(' . json_encode(str_replace('1px', '40px', $font)) . ');';
            }
            $html = "<style>$css#og .bg{position:absolute;left:{$x}px;top:{$y}px;width:{$W}px;height:{$H}px}#og .dim{position:absolute;inset:0;background:radial-gradient(74% 92% at 50% 48%,transparent 62%,rgba(12,4,24,.34))}</style><div id=\"og\"><img class=\"bg\" src=\"$pic\"><div class=\"dim\"></div>$words" . implode('', array_map(fn($s) => $star($s[0], $s[1], $s[2], $s[2] % 13 - 6), $stars)) . $one("left:{$badge[0]}px;top:{$badge[1]}px") . '</div>';
        }
        $p->eval('(async () => { document.body.innerHTML = ' . json_encode($html) . "; await document.fonts.load('800 98px \"Google Sans Flex\"'); $wait await Promise.all([...document.images].map((i) => i.decode())); const im = new Image(); im.src = " . json_encode($pic) . '; await im.decode(); return true; })()'); $p->sleep(0.4);
        $png = sys_get_temp_dir() . "/lc-$id-share.png"; $p->screenshot($png);
        exec('ffmpeg -y -loglevel error -i ' . escapeshellarg($png) . ' -vf "scale=1200:630,format=yuvj420p" -frames:v 1 -q:v 3 ' . escapeshellarg("$art/$id/social-og.jpg") . ' 2>&1', $o, $code); if ($code) exit(implode("\n", $o) . "\n");
        echo $id, ' ', round(filesize("$art/$id/social-og.jpg") / 1024), " KB\n";
    }
} finally { $b->close(); }
