<?php
declare(strict_types=1);
/**
 * Turns a rendered 3D opening into the files a template ships (this PC only; needs ffmpeg).
 *   php studio3d/finish.php <art-dir> <portrait|landscape> <folder> [suffix] [--crf=22]
 * The folder comes from studio3d/render.php: f0001.png … (the film), first.png and last.png (sharp closed and
 * finished pictures) and quads.json (where the paper lies, so the page can print the live words on it).
 * Writes into public/assets/art/<art-dir>/: the film, "poster" (closed) and "still" (finished) in every width.
 *   php studio3d/finish.php <art-dir> covers <cover.png> <og.png> <story.png>
 * Writes the gallery covers and the two pictures used when a link is shared.
 */
if (PHP_SAPI !== 'cli') exit;
$crf = 22; $args = [];
foreach (array_slice($argv, 1) as $a) { if (preg_match('/^--crf=(\d+)$/', $a, $m)) $crf = (int) $m[1]; else $args[] = $a; }
[$dir, $what, $from] = $args + [null, null, null];
if (!$dir || !$what || !$from) exit("See the top of this file for how to use it.\n");
$art = dirname(__DIR__) . "/public/assets/art/$dir"; $grade = (require __DIR__ . '/grades.php')[$dir] ?? ''; if ($grade !== '') $grade = "format=gbrp,$grade,"; if ($what === 'covers') $grade = ''; // covers.php did it before the words were printed
@mkdir($art, 0777, true);
$run = function (string $cmd): void { exec("$cmd 2>&1", $o, $code); if ($code !== 0) { echo $cmd, "\n", implode("\n", array_slice($o, -12)), "\n"; exit(1); } };
$q = fn(string $p) => '"' . str_replace('/', DIRECTORY_SEPARATOR, $p) . '"';
$kb = fn(string $f) => round(filesize($f) / 1024) . ' KB';
$picture = function (string $png, string $base, array $widths) use ($run, $q, $art, $kb, $grade): void {
    foreach ($widths as $w) {
        $out = "$art/$base--$w.webp";
        $run('ffmpeg -y -loglevel error -i ' . $q($png) . " -vf \"{$grade}scale=$w:-2:flags=lanczos\" -frames:v 1 -c:v libwebp -preset photo -quality " . ($w >= 1080 ? 80 : 84) . ' -compression_level 6 ' . $q($out));
        echo basename($out), ' ', $kb($out), "\n";
    }
};

if ($what === 'covers') {
    [, , $cover, $og, $story] = $args; // "-" keeps that picture as it is
    if ($cover !== '-') $picture($cover, 'gallery--gallery', [360, 720, 1080]);
    foreach ([[$og, 'social-og.jpg', 1200], [$story, 'social-story.jpg', 1080]] as [$png, $name, $w]) {
        if ($png === '-') continue;
        $run('ffmpeg -y -loglevel error -i ' . $q($png) . " -vf \"scale=$w:-2:flags=lanczos,format=yuvj420p\" -frames:v 1 -q:v 3 " . $q("$art/$name"));
        echo $name, ' ', $kb("$art/$name"), "\n";
    }
    exit;
}

$suffix = $args[3] ?? ''; $w = getimagesize("$from/f0001.png")[0]; $n = count(glob("$from/f[0-9]*.png") ?: []);
$motion = json_decode((string) file_get_contents("$from/quads.json"), true, 64, JSON_THROW_ON_ERROR);
if ($n !== $motion['frames']) exit("The film has $n frames, expected {$motion['frames']}. Render the rest first.\n");
$film = "$art/film$suffix--$what--$w.mp4"; // sRGB pictures, tagged as such, so the film and the still after it match
$run("ffmpeg -y -loglevel error -framerate {$motion['fps']} -start_number 1 -i " . $q("$from/f%04d.png") . " -vf \"{$grade}scale=out_color_matrix=bt709:out_range=tv,format=yuv420p\""
    . " -c:v libx264 -preset veryslow -crf $crf -profile:v high -level 4.1 -g $n -bf 3 -x264-params aq-mode=3:aq-strength=0.9 -colorspace bt709 -color_primaries bt709 -color_trc iec61966-2-1 -movflags +faststart -an " . $q($film));
echo basename($film), " $n frames ", $kb($film), "\n";
$widths = $what === 'portrait' ? [360, 720, 1080] : [960, 1920];
$picture("$from/first.png", "poster$suffix--$what", $widths);
$picture("$from/last.png", "still$suffix--$what", $widths);
if ($suffix === '') file_put_contents("$art/film--$what.json", json_encode($motion)); // every look moves the same way
