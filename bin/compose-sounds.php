<?php
declare(strict_types=1);
/**
 * The small sounds of the pages (a leaf turning, a seal and a letter, doors, wings, a photo landing, a shimmer) and of the
 * 3D scenes (a camera, a television, a sliding window, a watch, a curtain, a burner, candles, a ticket, a balloon, lift doors, neon …), made from noise and
 * sine waves: no samples, nobody else's recording. They are heard only while the guest has the music on.
 *   php -d memory_limit=1G bin/compose-sounds.php [name]      writes public/assets/audio/fx-<name>.m4a (AAC, needs ffmpeg)
 */
if (PHP_SAPI !== 'cli') exit;
const SR = 44100;
mt_srand(7);
$rnd = fn(): float => mt_rand() / mt_getrandmax() * 2 - 1;
$bell = fn(float $x, float $mid, float $wide): float => exp(-(($x - $mid) / $wide) ** 2);

/** Noise through a band that can move: $mid(t) its frequency, $q how narrow it is, $env(t) how loud. */
$air = function (array &$b, float $at, float $sec, callable $mid, float $q, callable $env) use ($rnd): void {
    $lo = $ba = 0.0; $n = (int) ($sec * SR); $o = (int) ($at * SR);
    for ($i = 0; $i < $n; $i++) { $t = $i / SR; $f = 2 * sin(M_PI * min(9000.0, $mid($t)) / SR); $hi = $rnd() - $lo - $q * $ba; $ba += $f * $hi; $lo += $f * $ba; if (isset($b[$o + $i])) $b[$o + $i] += $ba * $env($t); }
};
/** A struck glass or bell: a few partials that die away. */
$ping = function (array &$b, float $at, float $f, float $vel, float $tau) use (&$ping): void {
    $o = (int) ($at * SR); foreach ([[1, 1, 1], [2.01, .42, .62], [3.02, .20, .40], [5.4, .10, .18]] as [$r, $l, $d]) { $w = 2 * M_PI * $f * $r / SR; if ($f * $r > 15000) continue; $n = (int) (min(3.5, $tau * $d * 6) * SR); for ($i = 0; $i < $n && isset($b[$o + $i]); $i++) $b[$o + $i] += sin($w * $i) * $vel * $l * exp(-$i / SR / ($tau * $d)) * min(1, $i / 60); }
};
$thump = function (array &$b, float $at, float $f, float $vel, float $tau): void { $o = (int) ($at * SR); $p = 0.0; for ($i = 0; $i < $tau * 6 * SR && isset($b[$o + $i]); $i++) { $t = $i / SR; $p += 2 * M_PI * $f * (1 + 1.4 * exp(-$t * 38)) / SR; $b[$o + $i] += sin($p) * $vel * exp(-$t / $tau); } };

/** A note that can change its height and its loudness; $h are its overtones (1 = only the note itself). */
$tone = function (array &$b, float $at, float $sec, callable $f, callable $env, array $h = [1]): void {
    $o = (int) ($at * SR); $p = 0.0; $n = (int) ($sec * SR); for ($i = 0; $i < $n && isset($b[$o + $i]); $i++) { $t = $i / SR; $p += 2 * M_PI * $f($t) / SR; $v = 0; foreach ($h as $k => $l) $v += $l * sin($p * ($k + 1)); $b[$o + $i] += $v * $env($t); }
};

$make = [
    // a heavy leaf is lifted, rushes past and lands; two thinner ones follow
    'turn' => [1.7, function (array &$b) use ($air, $bell, $thump): void {
        foreach ([[0, 1.0], [.20, .62], [.38, .50]] as [$at, $k]) { $air($b, $at, .75, fn($t) => 700 + 3300 * $t / .75, .62, fn($t) => $k * (.10 * $bell($t, .10, .05) + .30 * $bell($t, .36, .13)) * (.72 + .28 * sin($t * 260))); $air($b, $at + .50, .22, fn($t) => 2100, .9, fn($t) => $k * .36 * exp(-$t * 34)); $thump($b, $at + .53, 120, .10 * $k, .045); }
    }],
    // the seal gives way with a soft crack, the flap opens, the letter slides out
    'letter' => [2.5, function (array &$b) use ($air, $bell, $thump): void {
        $air($b, .04, .09, fn($t) => 3600, .5, fn($t) => .60 * exp(-$t * 90)); $air($b, .085, .07, fn($t) => 2300, .6, fn($t) => .42 * exp(-$t * 80)); $thump($b, .05, 190, .22, .03);
        $air($b, .20, .70, fn($t) => 1200 + 1500 * $t, .7, fn($t) => .17 * $bell($t, .30, .16) * (.7 + .3 * sin($t * 190))); $air($b, .95, 1.35, fn($t) => 1700 + 900 * sin($t * 2.2), .55, fn($t) => .19 * $bell($t, .55, .34) * (.66 + .34 * sin($t * 320 + 3 * sin($t * 9))));
    }],
    // two doors: a low breath of air and three notes of glass as the light comes through
    'doors' => [3.0, function (array &$b) use ($air, $bell, $ping, $thump): void {
        $thump($b, .02, 92, .34, .10); $air($b, 0, 1.7, fn($t) => 260 + 520 * sin(min(1, $t / 1.5) * M_PI), .7, fn($t) => .42 * $bell($t, .70, .42)); foreach ([[.42, 1046.5, .085], [.60, 1318.5, .075], [.78, 1568.0, .070], [1.02, 2093.0, .050]] as [$at, $f, $v]) $ping($b, $at, $f, $v, .62);
    }],
    // the storybook: the cover lifts, leaves turn in the air, a slow run of glass notes climbs out of it
    'book' => [4.6, function (array &$b) use ($air, $bell, $ping, $thump): void {
        $thump($b, .06, 105, .26, .07); $air($b, .05, 1.2, fn($t) => 520 + 900 * $t, .7, fn($t) => .26 * $bell($t, .55, .30)); for ($i = 0; $i < 7; $i++) $air($b, .55 + $i * .125, .62, fn($t) => 900 + 2900 * $t / .62 + 160 * $i, .60, fn($t) => (.19 - .012 * $i) * $bell($t, .30, .11) * (.72 + .28 * sin($t * (250 + 14 * $i))));
        foreach ([587.33, 739.99, 880.0, 1108.73, 1174.66, 1479.98, 1760.0, 2349.32] as $i => $f) $ping($b, .62 + $i * .135, $f, .070 - .004 * $i, .90);
    }],
    // many wings at once, beating nine times a second and drawing away
    'wings' => [3.4, function (array &$b) use ($air): void {
        for ($k = 0; $k < 7; $k++) { $rate = 7.6 + 1.05 * $k; $ph = $k * 1.7; $air($b, $k * .11, 2.7, fn($t) => 480 + 170 * $k + 260 * $t, .85, fn($t) => .20 * max(0, sin(2 * M_PI * $rate * $t + $ph)) ** 2.2 * min(1, $t * 5) * exp(-$t * (1.05 + .08 * $k))); }
    }],
    // a print lands on paper
    'drop' => [.34, function (array &$b) use ($air, $thump): void { $thump($b, .01, 150, .30, .030); $air($b, .008, .16, fn($t) => 1900, .8, fn($t) => .34 * exp(-$t * 46)); }],
    // light on glass: short high notes in no hurry
    'shine' => [2.8, function (array &$b) use ($ping): void { $n = [1567.98, 2093.0, 2637.02, 3135.96, 2349.32, 3520.0, 2793.83, 4186.0, 3135.96]; foreach ($n as $i => $f) $ping($b, .02 + $i * .085 + .05 * sin($i * 4.1), $f, .050 - .003 * $i, .55); }],
    // an instant camera: the shutter, the flash, the motor that pushes the photo out, and a glint
    'camera' => [3.3, function (array &$b) use ($air, $ping, $thump, $tone): void {
        $air($b, .04, .06, fn($t) => 4300, .5, fn($t) => .34 * exp(-$t * 130)); $thump($b, .04, 260, .16, .014); $air($b, .10, .05, fn($t) => 3100, .5, fn($t) => .26 * exp(-$t * 120)); $air($b, .46, .30, fn($t) => 1500 - 2600 * min(.4, $t), .9, fn($t) => .40 * exp(-$t * 22)); $thump($b, .46, 120, .20, .03);
        $run = fn($t) => min(1, $t * 9) * min(1, max(0, 1.62 - $t) * 9); $tone($b, .72, 1.64, fn($t) => 118 + 10 * min(1, $t * 4), fn($t) => .055 * $run($t) * (.75 + .25 * sin(2 * M_PI * 31 * $t)), [1, .7, .5, .35, .25]); $air($b, .72, 1.64, fn($t) => 2300 + 260 * sin(2 * M_PI * 29 * $t), .55, fn($t) => .13 * $run($t) * (.6 + .4 * sin(2 * M_PI * 58 * $t))); $thump($b, 2.36, 170, .20, .02); $air($b, 2.36, .07, fn($t) => 2600, .6, fn($t) => .36 * exp(-$t * 90)); foreach ([2093.0, 2637.02, 3135.96] as $i => $f) $ping($b, 2.46 + $i * .085, $f, .05, .42);
    }],
    // an old television: the knob, the tube wakes with a crackle, a little tune
    'tv' => [3.4, function (array &$b) use ($air, $ping, $thump, $tone): void {
        $air($b, .03, .05, fn($t) => 2700, .5, fn($t) => .30 * exp(-$t * 110)); $thump($b, .03, 180, .18, .02); $tone($b, .10, 1.1, fn($t) => 60, fn($t) => .10 * min(1, $t * 12) * exp(-$t * 3.2), [1, .6, .4, .3]); $tone($b, .12, .8, fn($t) => 900 + 5200 * min(1, $t * 1.6), fn($t) => .020 * exp(-$t * 5)); $air($b, .12, 1.0, fn($t) => 5200, 1.0, fn($t) => .24 * min(1, $t * 14) * exp(-$t * 3.4) * (.7 + .3 * sin(2 * M_PI * 43 * $t)));
        foreach ([[.92, 783.99], [1.06, 1046.5], [1.20, 1318.51], [1.34, 1567.98], [1.62, 1318.51], [1.76, 1567.98], [1.76, 2093.0]] as [$at, $f]) { $ping($b, $at, $f, .075, .40); $tone($b, $at, .20, fn($t) => $f / 2, fn($t) => .022 * exp(-$t * 14), [1, 0, .5, 0, .25]); }
    }],
    // two wooden panels slide apart, shells tinkle in the warm air
    'window' => [3.8, function (array &$b) use ($air, $bell, $ping, $thump): void {
        foreach ([0, .10] as $k => $at) { $air($b, $at, 1.35, fn($t) => 420 + 140 * sin(2 * M_PI * 2.2 * $t + $k), .45, fn($t) => .34 * $bell($t, .62, .36) * (.62 + .38 * sin(2 * M_PI * (19 + 4 * $k) * $t) ** 2)); $thump($b, $at + 1.22, 128, .24, .05); $air($b, $at + 1.22, .10, fn($t) => 900, .7, fn($t) => .30 * exp(-$t * 60)); }
        mt_srand(11); for ($i = 0; $i < 34; $i++) { $t = .75 + 2.3 * (mt_rand() / mt_getrandmax()) ** 1.4; $ping($b, $t, 2400 + 3000 * mt_rand() / mt_getrandmax(), .018 + .020 * mt_rand() / mt_getrandmax(), .10); } foreach ([587.33, 880.0, 1174.66, 1479.98] as $i => $f) $ping($b, .95 + $i * .17, $f, .060, .95);
    }],
    // a pocket watch: the catch, the lid, its ticking, three soft strokes of a bell
    'watch' => [4.4, function (array &$b) use ($air, $bell, $ping, $thump): void {
        $air($b, .04, .05, fn($t) => 5200, .4, fn($t) => .34 * exp(-$t * 140)); $ping($b, .05, 3729.31, .050, .12); $air($b, .10, .7, fn($t) => 1400 + 900 * $t, .6, fn($t) => .10 * $bell($t, .30, .16)); $ping($b, .78, 2489.02, .075, .26); $thump($b, .78, 240, .12, .02);
        for ($i = 0; $i < 13; $i++) { $k = $i % 2 ? .75 : 1; $air($b, .95 + $i * .20, .035, fn($t) => $k > .9 ? 5600 : 4300, .30, fn($t) => .34 * $k * exp(-$t * 210) * (1 - $i / 18)); $ping($b, .95 + $i * .20, $k > .9 ? 4698.6 : 4186.0, .010, .03); } foreach ([[1.5, 1046.5], [2.1, 1318.51], [2.7, 1567.98]] as [$at, $f]) { $ping($b, $at, $f, .085, 1.15); $ping($b, $at, $f / 2, .030, 1.4); }
    }],
    // a velvet curtain: rings run along the rail, heavy cloth gathers, and a small fanfare of bells
    'curtain' => [3.8, function (array &$b) use ($air, $bell, $ping, $thump): void {
        $air($b, 0, 2.0, fn($t) => 520 + 900 * sin(min(1, $t / 1.9) * M_PI), .85, fn($t) => .44 * $bell($t, .85, .46) * (.74 + .26 * sin(2 * M_PI * 6.5 * $t))); mt_srand(5); for ($i = 0; $i < 22; $i++) { $t = .10 + 1.35 * $i / 22; $ping($b, $t, 2900 + 1700 * mt_rand() / mt_getrandmax(), .013, .05); } $thump($b, 1.46, 78, .34, .16); $thump($b, 1.70, 98, .30, .16); foreach ([[1.46, 523.25], [1.58, 659.26], [1.70, 783.99], [1.84, 1046.5], [1.84, 1318.51], [1.84, 1567.98]] as [$at, $f]) $ping($b, $at, $f, .070, .85);
    }],
    // the burner of a balloon breathes twice, then the open air
    'balloon' => [4.4, function (array &$b) use ($air, $bell, $ping): void {
        foreach ([[.05, 1.05, 1], [1.30, .55, .6]] as [$at, $len, $k]) $air($b, $at, $len + .5, fn($t) => 330 + 150 * sin($t * 9), 1.25, fn($t) => .52 * $k * min(1, $t * 11) * ($t < $len ? 1 : exp(-($t - $len) * 16)) * (.86 + .14 * sin(2 * M_PI * 23 * $t))); $air($b, 1.6, 2.6, fn($t) => 900 + 420 * sin($t * 1.7), .8, fn($t) => .10 * $bell($t, 1.2, .7)); foreach ([[1.55, 587.33], [1.80, 739.99], [2.05, 880.0], [2.30, 1174.66], [2.62, 1479.98], [2.94, 1760.0]] as [$at, $f]) $ping($b, $at, $f, .058, 1.0);
    }],
    // candles are blown out
    'blow' => [2.0, function (array &$b) use ($air, $bell, $ping): void {
        $air($b, 0, .85, fn($t) => 1900 - 1100 * min(1, $t * 1.5), 1.0, fn($t) => .50 * $bell($t, .30, .17)); for ($i = 0; $i < 5; $i++) $air($b, .16 + $i * .085, .14, fn($t) => 700 - 1500 * $t, .8, fn($t) => .20 * exp(-$t * 34)); foreach ([1318.51, 1567.98, 2093.0, 2637.02] as $i => $f) $ping($b, .86 + $i * .075, $f, .060, .42);
    }],
    // a balloon bursts, and its air is gone
    'pop' => [1.5, function (array &$b) use ($air, $ping, $thump): void {
        $air($b, .005, .10, fn($t) => 1700, .45, fn($t) => 1.0 * exp(-$t * 70)); $air($b, .005, .30, fn($t) => 4600 - 6000 * $t, .7, fn($t) => .42 * exp(-$t * 26)); $thump($b, .004, 170, .50, .030); $air($b, .10, .7, fn($t) => 2600 + 900 * sin($t * 40), .9, fn($t) => .10 * exp(-$t * 6)); foreach ([1567.98, 2093.0, 2637.02, 3135.96] as $i => $f) $ping($b, .20 + $i * .07, $f, .055, .40);
    }],
    // a bamboo blind is pulled up: slat after slat knocks on the roll
    'blind' => [3.0, function (array &$b) use ($air, $bell, $thump): void {
        mt_srand(23); for ($i = 0; $i < 34; $i++) { $t = .08 + 2.0 * ($i / 34) ** .92; $k = .55 + .45 * mt_rand() / mt_getrandmax(); $f = 620 + 420 * mt_rand() / mt_getrandmax(); $air($b, $t, .07, fn($x) => $f * 2.3, .22, fn($x) => .20 * $k * exp(-$x * 95)); $thump($b, $t, $f * .55, .075 * $k, .016); } $air($b, 0, 2.2, fn($t) => 1500, .8, fn($t) => .10 * $bell($t, 1.0, .7)); $thump($b, 2.16, 120, .26, .05);
    }],
    // an old lift: its bell, then two heavy doors
    'gate' => [3.3, function (array &$b) use ($air, $bell, $ping, $thump): void {
        $ping($b, .02, 1318.51, .15, .85); $ping($b, .02, 1975.53, .05, .60); $air($b, .42, 1.6, fn($t) => 260 + 90 * sin($t * 5), .55, fn($t) => .34 * $bell($t, .74, .42) * (.80 + .20 * sin(2 * M_PI * 24 * $t))); $thump($b, .42, 92, .24, .05); $thump($b, 1.88, 80, .32, .07); $air($b, 1.88, .12, fn($t) => 1400, .7, fn($t) => .24 * exp(-$t * 50)); foreach ([659.26, 830.61, 987.77, 1318.51] as $i => $f) $ping($b, 1.20 + $i * .16, $f, .045, .9);
    }],
    // neon: it crackles, catches, and hums
    'neon' => [2.6, function (array &$b) use ($air, $ping, $tone): void {
        foreach ([[.22, .05], [.42, .10], [.62, .05], [.78, .14], [1.02, .06], [1.18, .07]] as [$at, $len]) { $air($b, $at, $len + .03, fn($t) => 4200, .6, fn($t) => .34 * ($t < $len ? 1 : 0) * (.4 + .6 * abs(sin(2 * M_PI * 60 * $t)))); $tone($b, $at, $len + .02, fn($t) => 120, fn($t) => .05, [1, .6, .5, .4, .3, .2]); } $tone($b, 1.30, 1.2, fn($t) => 120, fn($t) => .030 * min(1, $t * 20) * exp(-$t * 1.6), [1, .5, .4, .25, .2]); foreach ([1174.66, 1760.0, 2349.32] as $i => $f) $ping($b, 1.30 + $i * .06, $f, .050, .60);
    }],
    // a big lamp is switched on, and off it goes looking
    'spot' => [3.4, function (array &$b) use ($air, $bell, $ping, $thump): void {
        $thump($b, .10, 110, .42, .05); $air($b, .10, .10, fn($t) => 1900, .6, fn($t) => .55 * exp(-$t * 60)); mt_srand(3); for ($i = 0; $i < 46; $i++) { $t = .35 + $i * .030; $air($b, $t, .05, fn($x) => 2100, .7, fn($x) => (.05 + .10 * $i / 46) * exp(-$x * 70)); $thump($b, $t, 190, .022 + .030 * $i / 46, .02); } $thump($b, 1.78, 74, .40, .16); $air($b, 1.78, .9, fn($t) => 5200, .9, fn($t) => .30 * exp(-$t * 5)); foreach ([523.25, 659.26, 783.99, 1046.5, 1318.51] as $f) $ping($b, 1.78, $f, .055, .95);
    }],
    // the stub of a ticket is torn off
    'tear' => [1.1, function (array &$b) use ($air, $bell, $thump): void {
        $air($b, 0, .60, fn($t) => 2100 + 2300 * $t + 500 * sin(2 * M_PI * 37 * $t), .40, fn($t) => .56 * $bell($t, .26, .14) * (.40 + .60 * sin(2 * M_PI * 47 * $t) ** 2)); $air($b, .47, .06, fn($t) => 3600, .5, fn($t) => .60 * exp(-$t * 90)); $thump($b, .47, 200, .08, .02);
    }],
];
$out = dirname(__DIR__) . '/public/assets/audio';
foreach ($make as $name => [$sec, $fn]) {
    if (isset($argv[1]) && $argv[1] !== $name) continue;
    $b = array_fill(0, (int) ($sec * SR), 0.0); $fn($b); $n = count($b); $peak = max(array_map('abs', $b)) ?: 1; $pcm = '';
    foreach ($b as $i => $v) { $fade = min(1, ($n - $i) / (SR * .12)); $pcm .= pack('v', ((int) round(tanh($v / $peak * 1.1) * .70 * $fade * 32767)) & 0xFFFF); }
    $wav = sys_get_temp_dir() . "/lc-fx-$name.wav"; file_put_contents($wav, 'RIFF' . pack('V', 36 + strlen($pcm)) . 'WAVEfmt ' . pack('VvvVVvv', 16, 1, 1, SR, SR * 2, 2, 16) . 'data' . pack('V', strlen($pcm)) . $pcm);
    // a little room around it
    exec('ffmpeg -y -loglevel error -i ' . escapeshellarg($wav) . ' -af "aecho=0.8:0.5:37|61|89:0.16|0.11|0.07,highpass=f=60" -c:a aac -b:a 64k -movflags +faststart ' . escapeshellarg("$out/fx-$name.m4a") . ' 2>&1', $o, $code); @unlink($wav); if ($code) exit(implode("\n", $o) . "\n");
    echo $name, ' ', round(filesize("$out/fx-$name.m4a") / 1024), " KB\n";
}
