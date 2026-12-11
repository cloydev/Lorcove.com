<?php
declare(strict_types=1);
/**
 * The short videos a storybook starts with: real camera moves through our own 3D scenes, without any card, that loop
 * (this PC only; needs ffmpeg).
 *   php -d extension=gd studio3d/clips.php <id> [frames folder] [passes]     renders, then writes public/assets/art/library/<id>.mp4 and <id>--{poster,square}.webp
 *   php -d extension=gd studio3d/clips.php <id> sheet out.png                four small pictures of it, to judge a change
 * A stopped render goes on where it was. Titles, plans and occasions are in app/src/Domain/Seeder.php. Staff can give a design
 * another video in the dashboard.
 */
if (PHP_SAPI !== 'cli') exit;
$T = 5; $fps = 25;
// Every view starts from the finished scene (frame time "at") and lets it live: w runs round once while the film plays, so it ends where it began.
$loop = fn(float $at, string $js) => "const p = s.pose, T = $T; s.fps = $fps; s.frames = T * $fps; s.shutter = .45 / $fps; s.live = s.live || []; s.pose = (t) => { const w = 2 * Math.PI * t / T, a = p($at), c = a.cam, S = Math.sin, C = Math.cos; $js return a; };";
$list = [ // id => scene, look, shape of its camera, what moves; fade: seconds that run into the beginning, for things that do not come back by themselves
    'clip-wedding' => ['rings', 'gold', 'portrait', '', 0],
    'clip-christening' => ['cloud', 'sky', 'portrait', $loop(3.0, 'a.on[1] = false; const hang = (g) => M.mul(M.mul(M.move(0, 0, 1.9), M.turn(1.2 * S(w), 2.6 * S(w), 5 * S(w + .8))), M.move(0, 0, -1.9)); a.place[2] = M.mul(hang(), a.place[2]); a.place[3] = M.move(.12 * S(w), 0, .03 * C(w)); a.place[4] = M.move(-.12 * S(w), 0, .03 * C(w)); a.sun = [a.sun[0], a.sun[1] * (.95 + .07 * C(w))]; a.cam = { ...c, p: [.20 * S(w), c.p[1], .58 + .09 * C(w)], tan: c.tan * (.66 - .02 * C(w)) };'), 0],
    'clip-birthday' => ['parcel', 'coral', 'portrait', $loop(3.2, 'a.on[4] = false; a.place = a.place.map((m, i) => (i < 6 ? m : M.mul(M.move(.05 * S(w + i * 1.7), 0, .075 * S(w + i * 2.3)), m))); a.cam = { ...c, p: [.10 + .24 * S(w), c.p[1], .46 + .10 * C(w)], tan: c.tan * (.70 - .02 * C(w)), focus: 10.35, lens: .085 };'), 0.8],
    'clip-christmas' => ['parol', 'amber', 'portrait', $loop(2.8, 'a.on[3] = false; const sw = M.mul(M.move(0, 0, 2.1), M.mul(M.turn(.8 * S(w), 1.2 * S(w + .6), 6 * S(w)), M.move(0, 0, -2.1))); for (const i of [0, 1, 2]) a.place[i] = M.mul(sw, a.place[i]); a.bulbs = a.bulbs.map((b, i) => [...M.at(sw, b.slice(0, 3)), .40 + .60 * Math.max(0, S(w * 2 - i * .62))]); a.lamps = a.lamps.map((l) => ({ ...l, at: M.at(sw, l.at), watt: l.watt * (.94 + .06 * S(w * 3)) })); a.cam = { ...c, p: [.24 * S(w), c.p[1], .02 + .10 * C(w)], tan: c.tan * (.54 - .015 * C(w)) };'), 0],
    'clip-newyear' => ['bay', 'violet', 'portrait', $loop(3.5, 'const bob = M.mul(M.move(0, 0, .020 * S(w * 2)), M.turn(1.4 * S(w), 1.6 * C(w), 0)); a.place[1] = M.mul(bob, a.place[1]); a.place[3] = M.mul(bob, a.place[3]); a.clock = 4 + t; a.lamps = a.lamps.map((l) => ({ ...l, watt: l.watt * (.95 + .05 * S(w * 4)) })); a.cam = { ...c, p: [.16 * S(w), c.p[1], -.50 + .05 * C(w)], tan: c.tan * (.86 - .015 * C(w)) };'), 0.8],
];
[, $id, $dir, $out] = $argv + [null, '', '', '']; if (!isset($list[$id])) exit('Choose one: ' . implode(', ', array_keys($list)) . "\n"); [$scene, $look, $aspect, $js, $fade] = $list[$id];
$q = fn(string $p) => '"' . str_replace('/', DIRECTORY_SEPARATOR, $p) . '"'; $art = dirname(__DIR__) . '/public/assets/art/library'; $more = (int) round($fade * $fps);
if ($more) $js .= " s.frames += $more;";
$render = fn(string $args) => PHP_BINARY . ' -d extension=gd ' . escapeshellarg(__DIR__ . '/render.php') . " $scene $args look=$look aspect=$aspect" . ($js !== '' ? ' ' . escapeshellarg("set=$js") : '');
if ($dir === 'sheet') { passthru($render('sheet frames=1,32,63,94 w=360 h=450 passes=40 out=' . escapeshellarg($out))); exit; }
$dir = $dir ?: sys_get_temp_dir() . "/lc-$id"; $passes = (int) ($out ?: 84);
passthru($render("film w=720 h=900 passes=$passes out=" . escapeshellarg($dir)), $code); $n = $T * $fps + $more; $have = count(glob("$dir/f[0-9]*.png") ?: []); if ($code || $have < $n) { echo "Only $have of $n frames. Run this again.\n"; exit(1); }
$vf = $more ? "split[a][b];[a]trim=start_frame=$more,setpts=PTS-STARTPTS[m];[b]trim=end_frame=$more,setpts=PTS-STARTPTS[h];[m][h]xfade=transition=fade:duration=$fade:offset=" . number_format($T - $fade, 3, '.', '') . ',' : ''; // the beginning fades in over the end
$crf = 23;
do { // light enough for phone data
    $crf++; $o = [];
    exec("ffmpeg -y -loglevel error -framerate $fps -start_number 1 -i " . $q("$dir/f%04d.png") . " -filter_complex \"[0:v]format=gbrp,$vf" . "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[out]\" -map \"[out]\" -an -c:v libx264 -preset veryslow -crf $crf -profile:v high -level 4.0 -g 50 -x264-params aq-mode=3 -colorspace bt709 -color_primaries bt709 -color_trc iec61966-2-1 -movflags +faststart " . $q("$art/$id.mp4") . ' 2>&1', $o, $code); if ($code) exit(implode("\n", array_slice($o, -10)) . "\n");
    clearstatcache();
} while (filesize("$art/$id.mp4") > 620 * 1024 && $crf < 31);
foreach (['poster' => 'scale=720:-2', 'square' => 'crop=720:720,scale=300:300'] as $name => $f) exec('ffmpeg -y -loglevel error -i ' . $q("$art/$id.mp4") . " -vf $f:flags=lanczos -frames:v 1 -c:v libwebp -quality 82 -compression_level 6 " . $q("$art/$id--$name.webp"));
echo $id, ' ', round(filesize("$art/$id.mp4") / 1024), " KB\n";
