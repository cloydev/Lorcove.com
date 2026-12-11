<?php
declare(strict_types=1);
/**
 * Composes and renders Lorcove's six original instrumental loops, offline, from arithmetic alone:
 * no samples, no third-party melodies, no service. Every note is written below.
 *
 *   php -d memory_limit=2G -d opcache.enable_cli=1 -d opcache.jit_buffer_size=128M -d opcache.jit=tracing bin/compose-audio.php [id]
 *
 * Output: public/assets/audio/{id}.m4a (AAC, needs ffmpeg) + {id}.json with the exact duration.
 * Then run: php bin/migrate.php --seed   (the library lists a track only when its file exists)
 */
if (PHP_SAPI !== 'cli') exit;
const SR = 44100;
$outDir = dirname(__DIR__) . '/public/assets/audio';
@mkdir($outDir, 0775, true);

function hz(string $n): float
{
    static $s = ['C' => 0, 'D' => 2, 'E' => 4, 'F' => 5, 'G' => 7, 'A' => 9, 'B' => 11];
    preg_match('/^([A-G])([#b]?)(-?\d)$/', $n, $m) || throw new RuntimeException("Bad note $n");
    $midi = 12 * ((int) $m[3] + 1) + $s[$m[1]] + ($m[2] === '#' ? 1 : ($m[2] === 'b' ? -1 : 0));
    return 440 * 2 ** (($midi - 69) / 12);
}

/** A stereo loop. Notes that ring past the end wrap to the beginning, so the loop has no seam. */
final class Loop
{
    public array $l; public array $r; public int $n;
    public function __construct(public float $bpm, public float $beats)
    {
        $this->n = (int) round($beats * 60 / $bpm * SR);
        $this->l = array_fill(0, $this->n, 0.0); $this->r = array_fill(0, $this->n, 0.0);
    }
    public function at(float $beat): int { return (int) round($beat * 60 / $this->bpm * SR); }

    /** Struck or plucked tone: a set of decaying partials [ratio, level, decay seconds]. */
    public function strike(float $f, float $beat, float $vel, array $partials, float $pan = 0.0, float $attack = 0.002, float $maxSec = 4.0, float $detune = 0.0): void
    {
        $gl = $vel * sqrt((1 - $pan) / 2); $gr = $vel * sqrt((1 + $pan) / 2);
        $start = $this->at($beat); $N = $this->n; $aN = max(1, (int) ($attack * SR));
        foreach ($partials as [$ratio, $lvl, $tau]) {
            $fr = $f * $ratio;
            if ($fr > 15000) continue;
            $w = 2 * M_PI * $fr / SR;
            $len = (int) (min($maxSec, $tau * 5.2) * SR);
            $k = exp(-1 / ($tau * SR));
            $c = 2 * cos($w); $s1 = 0.0; $s2 = -sin($w); // recursive sine, phase 0
            $amp = $lvl; $i = $start % $N;
            for ($j = 0; $j < $len; $j++) {
                $s = $c * $s1 - $s2; $s2 = $s1; $s1 = $s;
                $v = $s * $amp * ($j < $aN ? $j / $aN : 1.0);
                $this->l[$i] += $v * $gl; $this->r[$i] += $v * $gr;
                $amp *= $k;
                if (++$i >= $N) $i = 0;
            }
        }
    }

    /** Plucked string (Karplus–Strong): the rondalla's bandurria, laúd and guitar. */
    public function pluck(float $f, float $beat, float $vel, float $bright = 0.5, float $sustain = 0.996, float $pan = 0.0, float $sec = 2.2): void
    {
        // Exact tuning: averaging with the newer neighbour shortens the loop by half a sample, an all-pass supplies the fraction.
        $T = SR / $f + 0.5; $P = (int) floor($T); $frac = $T - $P;
        if ($frac < 0.1) { $P--; $frac += 1; }
        $C = (1 - $frac) / (1 + $frac); $x1 = 0.0; $y1 = 0.0; $buf = []; $prev = 0.0;
        mt_srand((int) ($f * 100) + (int) ($beat * 1000));
        for ($i = 0; $i < $P; $i++) { $x = mt_rand() / mt_getrandmax() * 2 - 1; $prev = $prev + ($x - $prev) * $bright; $buf[$i] = $prev * 1.6; }
        $gl = $vel * sqrt((1 - $pan) / 2); $gr = $vel * sqrt((1 + $pan) / 2);
        $N = $this->n; $i = $this->at($beat) % $N; $len = (int) ($sec * SR); $q = 0; $last = 0.0;
        for ($j = 0; $j < $len; $j++) {
            $v = $buf[$q]; $nx = $q + 1 < $P ? $q + 1 : 0;
            $avg = ($v * 0.5 + $buf[$nx] * 0.5) * $sustain;
            $y1 = $C * $avg + $x1 - $C * $y1; $x1 = $avg; $buf[$q] = $y1;
            $q = $nx;
            $e = $j < 60 ? $j / 60 : ($j > $len - 2000 ? ($len - $j) / 2000 : 1.0);
            $out = ($v - $last * 0.35) * $e; $last = $v; // take out a little boom
            $this->l[$i] += $out * $gl; $this->r[$i] += $out * $gr;
            if (++$i >= $N) $i = 0;
        }
    }

    /** Sustained pad or string section: soft partials, slow swell, gentle chorus between the ears. */
    public function pad(float $f, float $beat, float $beats, float $vel, array $levels, float $att = 0.6, float $rel = 1.2, float $vib = 0.0): void
    {
        $N = $this->n; $start = $this->at($beat); $hold = $this->at($beats);
        $aN = (int) ($att * SR); $rN = (int) ($rel * SR); $len = $hold + $rN;
        foreach ([[-1, 0.9985], [1, 1.0015]] as [$side, $det]) foreach ($levels as $h => $lvl) {
            $fr = $f * ($h + 1) * $det;
            if ($fr > 9000) continue;
            $i = $start % $N; $ph = ($h + 1) * 0.7 + $side; $w = 2 * M_PI * $fr / SR;
            for ($j = 0; $j < $len; $j++) {
                $e = $j < $aN ? $j / $aN : ($j > $hold ? 1 - ($j - $hold) / $rN : 1.0);
                $e *= $e * (3 - 2 * $e);
                $ph += $vib > 0 ? $w * (1 + $vib * sin($j * 0.00075)) : $w;
                $v = sin($ph) * $lvl * $e * $vel;
                if ($side < 0) { $this->l[$i] += $v; $this->r[$i] += $v * 0.35; } else { $this->r[$i] += $v; $this->l[$i] += $v * 0.35; }
                if (++$i >= $N) $i = 0;
            }
        }
    }

    /**
     * A goat's bleat: a buzzy, nasal "meh" that slides up into the note, flutters in pitch and loudness (the bleat), and
     * sags at the end. $flutter: flutters a second (adults about 11, kids faster). Used by Mehppy Birthday's goat choir.
     */
    public function bleat(float $f, float $beat, float $beats, float $vel, float $pan = 0.0, float $flutter = 11.0, float $depth = 0.5): void
    {
        $N = $this->n; $start = $this->at($beat);
        $hold = max((int) (0.12 * SR), $this->at($beats) - (int) (0.035 * SR)); $rN = (int) (0.085 * SR); $len = $hold + $rN; $aN = (int) (0.03 * SR);
        $gl = $vel * sqrt((1 - $pan) / 2); $gr = $vel * sqrt((1 + $pan) / 2);
        // harmonic levels: a gentle slope through three formants of an open, nasal "eh"
        $K = max(1, min(16, (int) (5200 / $f))); $amp = [];
        for ($k = 1; $k <= $K; $k++) { $x = $k * $f; $amp[$k] = (1 / $k ** 0.6) * (0.16 + 1.0 / (1 + (($x - 640) / 170) ** 2) + 0.75 / (1 + (($x - 1780) / 260) ** 2) + 0.35 / (1 + (($x - 2750) / 380) ** 2)); }
        $norm = 2.0 / array_sum($amp);
        $ph = 0.0; $i = $start % $N; $fw = 2 * M_PI * $flutter / SR; $vw = 2 * M_PI * 5.1 / SR; $scoopN = 0.075 * SR; $mN = 0.06 * SR; $sagAt = $hold * 0.72;
        for ($j = 0; $j < $len; $j++) {
            $scoop = $j < $scoopN ? 0.93 + 0.07 * ($j / $scoopN) : 1.0;
            $sag = $j > $sagAt ? 1 - 0.055 * (($j - $sagAt) / ($len - $sagAt)) : 1.0;
            $fl = sin($j * $fw);
            $ph += 2 * M_PI * $f * $scoop * $sag * (1 + 0.022 * $fl + 0.006 * sin($j * $vw)) / SR;
            $s1 = sin($ph); $c2 = 2 * cos($ph); $prev = 0.0; $cur = $s1; $hi = 0.0;
            for ($k = 2; $k <= $K; $k++) { $nx = $c2 * $cur - $prev; $prev = $cur; $cur = $nx; $hi += $amp[$k] * $cur; }
            $m = $j < $mN ? $j / $mN : 1.0; // the "m": closed lips, only the low hum, then the mouth opens
            $e = $j < $aN ? $j / $aN : ($j > $hold ? 1 - ($j - $hold) / $rN : 1.0);
            $v = ($amp[1] * $s1 + $hi * $m) * $norm * $e * (1 - $depth * (0.5 + 0.5 * $fl));
            $this->l[$i] += $v * $gl; $this->r[$i] += $v * $gr;
            if (++$i >= $N) $i = 0;
        }
    }

    /** Filtered noise: shaker, soft brush. */
    public function noise(float $beat, float $sec, float $vel, float $hp = 0.9, float $pan = 0.0): void
    {
        mt_srand((int) ($beat * 977));
        $N = $this->n; $i = $this->at($beat) % $N; $len = (int) ($sec * SR); $p = 0.0; $k = exp(-5 / $len); $a = 1.0;
        $c = min(1.9, (1 - $hp) * 4); // past 2 the filter runs away (hp under 0.5 used to give NaN)
        for ($j = 0; $j < $len; $j++) {
            $x = mt_rand() / mt_getrandmax() * 2 - 1; $y = $x - $p; $p = $p + ($x - $p) * $c;
            $v = $y * $a * $vel * min(1, $j / 90); $a *= $k;
            $this->l[$i] += $v * (1 - $pan) * 0.5; $this->r[$i] += $v * (1 + $pan) * 0.5;
            if (++$i >= $N) $i = 0;
        }
    }

    /** Kick drum: a sine whose pitch falls fast, so it thumps rather than rings. */
    public function kick(float $beat, float $vel, float $f0 = 150.0, float $f1 = 48.0, float $sec = 0.32): void
    {
        $N = $this->n; $i = $this->at($beat) % $N; $len = (int) ($sec * SR); $ph = 0.0;
        for ($j = 0; $j < $len; $j++) {
            $t = $j / SR; $ph += 2 * M_PI * ($f1 + ($f0 - $f1) * exp(-$t * 28)) / SR;
            $v = sin($ph) * exp(-$t * 9) * $vel * min(1, $j / 30);
            $this->l[$i] += $v; $this->r[$i] += $v;
            if (++$i >= $N) $i = 0;
        }
    }

    /** Room: parallel combs into all-passes, run twice so the tail is already ringing when the loop restarts. */
    public function reverb(float $wet, float $size = 0.84, float $damp = 0.35): void
    {
        $N = $this->n;
        foreach (['l' => 0, 'r' => 23] as $ch => $spread) {
            $in = $this->$ch; $sum = array_fill(0, $N, 0.0);
            foreach ([1557, 1617, 1491, 1422, 1277, 1356] as $d) {
                $d += $spread; $buf = array_fill(0, $d, 0.0); $q = 0; $lp = 0.0;
                for ($pass = 0; $pass < 2; $pass++) for ($i = 0; $i < $N; $i++) {
                    $o = $buf[$q]; $lp = $o * (1 - $damp) + $lp * $damp; $buf[$q] = $in[$i] * 0.16 + $lp * $size;
                    if (++$q >= $d) $q = 0;
                    if ($pass) $sum[$i] += $o;
                }
            }
            foreach ([556, 441, 341] as $d) {
                $d += $spread; $buf = array_fill(0, $d, 0.0); $q = 0;
                for ($i = $N - 8000; $i < $N; $i++) { $o = $buf[$q]; $x = $sum[$i]; $buf[$q] = $x + $o * 0.5; if (++$q >= $d) $q = 0; }
                for ($i = 0; $i < $N; $i++) { $o = $buf[$q]; $x = $sum[$i]; $buf[$q] = $x + $o * 0.5; $sum[$i] = $o - $x; if (++$q >= $d) $q = 0; }
            }
            for ($i = 0; $i < $N; $i++) $in[$i] = $in[$i] * (1 - $wet * 0.35) + $sum[$i] * $wet;
            $this->$ch = $in;
        }
    }

    public function write(string $wav): array
    {
        $N = $this->n; $sum = 0.0; $peak = 0.0;
        for ($i = 0; $i < $N; $i++) { $sum += $this->l[$i] ** 2 + $this->r[$i] ** 2; $peak = max($peak, abs($this->l[$i]), abs($this->r[$i])); }
        $rms = sqrt($sum / (2 * $N));
        $g = min(0.1 / $rms, 1.6 / $peak); // about -20 dBFS RMS, gentle saturation above that
        $fh = fopen($wav, 'wb');
        fwrite($fh, 'RIFF' . pack('V', 36 + $N * 4) . 'WAVEfmt ' . pack('VvvVVvv', 16, 1, 2, SR, SR * 4, 4, 16) . 'data' . pack('V', $N * 4));
        $chunk = []; $top = 0.0;
        for ($i = 0; $i < $N; $i++) {
            foreach ([$this->l[$i], $this->r[$i]] as $x) { $y = tanh($x * $g * 1.1) * 0.86; $top = max($top, abs($y)); $chunk[] = (int) round($y * 32767); }
            if (count($chunk) >= 16384) { fwrite($fh, pack('v*', ...array_map(fn($v) => $v & 0xFFFF, $chunk))); $chunk = []; }
        }
        if ($chunk) fwrite($fh, pack('v*', ...array_map(fn($v) => $v & 0xFFFF, $chunk)));
        fclose($fh);
        $seam = max(abs($this->l[0] - $this->l[$N - 1]), abs($this->r[0] - $this->r[$N - 1])) * $g;
        return ['durationMs' => (int) round($N / SR * 1000), 'rmsDb' => round(20 * log10($rms * $g), 1), 'peak' => round($top, 3), 'seam' => round($seam, 4)];
    }
}

// Voices: [ratio, level, decay]
$musicBox = [[1, 1, 1.1], [2.0, 0.34, 0.7], [3.01, 0.2, 0.42], [5.43, 0.12, 0.2], [8.9, 0.05, 0.08]];
$bell = [[0.5, 0.18, 2.4], [1, 0.8, 2.2], [2.0, 0.42, 1.4], [2.41, 0.2, 0.9], [4.22, 0.14, 0.45], [5.9, 0.06, 0.2]];
$celesta = [[1, 1, 1.5], [2, 0.12, 0.8], [4.0, 0.2, 0.36], [6.8, 0.04, 0.1]];
$marimba = [[1, 1, 0.42], [3.93, 0.26, 0.12], [9.24, 0.08, 0.045]];
$piano = function (float $f): array { // felt: upper partials are soft and die early, low notes ring longer
    $p = []; $base = 2.6 * (220 / max(110, $f)) ** 0.45;
    for ($n = 1; $n <= 8; $n++) $p[] = [$n * sqrt(1 + 0.00042 * $n * $n), 1 / $n ** 1.85, $base / (1 + 0.42 * ($n - 1))];
    return $p;
};
$mk = fn(string $s) => array_map(fn($t) => [($x = explode(':', $t))[0], (float) $x[1]], preg_split('/\s+/', trim($s)));
/** Walks a written line and calls $play(note, beat, length). */
$line = function (string $score, callable $play, float $from = 0.0) use ($mk): float {
    $b = $from;
    foreach ($mk(str_replace('|', ' ', $score)) as [$n, $d]) { if ($n !== 'r') $play($n, $b, $d); $b += $d; }
    return $b;
};
$human = function (float $x, int $i): float { return $x * (0.9 + 0.2 * (sin($i * 12.9898) * 43758.5453 - floor(sin($i * 12.9898) * 43758.5453))); };

$tracks = [];

/* ── Parol Lights: music box and bells, a slow waltz in D ── */
$tracks['music-parol'] = function () use ($musicBox, $bell, $line, $human): Loop {
    $L = new Loop(88, 72); $i = 0;
    $line('F#5:1 A5:1 D6:1 | C#6:.5 B5:.5 F#5:2 | G5:1 B5:1 D6:1 | C#6:2 A5:1 | A5:1 F#5:1 D5:1 | E5:.5 F#5:.5 C#6:2 | B5:1 A5:1 G5:1 | A5:3
           | F#5:1 A5:1 D6:1 | E6:.5 D6:.5 B5:2 | G5:1 B5:1 E6:1 | D6:.5 C#6:.5 A5:2 | B5:1 D6:1 B5:1 | C#6:1 B5:1 A5:1 | A5:1.5 F#5:.5 E5:1 | D5:3
           | D6:1 B5:.5 C#6:.5 D6:1 | E6:2 C#6:1 | A5:1 C#6:.5 B5:.5 A5:1 | B5:2 F#5:1 | G5:1 A5:.5 B5:.5 E5:1 | C#6:1 B5:.5 A5:.5 G5:1 | F#5:2 A5:1 | G5:1 E5:1 C#5:1',
        function ($n, $b) use ($L, $musicBox, $human, &$i) { $L->strike(hz($n), $b, $human(0.5, $i++), $musicBox, sin($i) * 0.25); });
    $ch = [['D3', 'A3', 'F#4'], ['B2', 'F#3', 'D4'], ['G2', 'D4', 'B3'], ['A2', 'E3', 'C#4'], ['D3', 'A3', 'F#4'], ['F#2', 'C#4', 'A3'], ['G2', 'D4', 'B3'], ['A2', 'E4', 'C#4'],
        ['D3', 'A3', 'F#4'], ['B2', 'F#3', 'D4'], ['E3', 'B3', 'G4'], ['A2', 'E3', 'C#4'], ['G2', 'D4', 'B3'], ['A2', 'E4', 'C#4'], ['D3', 'A3', 'F#4'], ['D3', 'A3', 'F#4'],
        ['G2', 'D4', 'B3'], ['A2', 'E4', 'C#4'], ['F#2', 'C#4', 'A3'], ['B2', 'F#3', 'D4'], ['E3', 'B3', 'G4'], ['A2', 'E3', 'C#4'], ['D3', 'A3', 'F#4'], ['A2', 'E3', 'G3']];
    foreach ($ch as $bar => [$root, $a, $c]) {
        $b = $bar * 3;
        $L->strike(hz($root), $b, 0.36, [[1, 1, 1.5], [2, 0.3, 0.8], [3, 0.1, 0.4]], -0.15);
        $L->strike(hz($a), $b + 1, 0.2, $musicBox, 0.3); $L->strike(hz($c), $b + 2, 0.2, $musicBox, -0.3);
        foreach ([$root, $a, $c] as $n) $L->pad(hz($n) * ($n === $root ? 2 : 1), $b, 3, 0.02, [1, 0.35, 0.12], 0.8, 1.1);
        if ($bar % 4 === 0) $L->strike(hz(['D6', 'A6', 'F#6', 'D6', 'B6', 'A6'][intdiv($bar, 4) % 6]), $b, 0.09, $bell, 0.5);
    }
    $L->reverb(0.42);
    return $L;
};

/* ── Sampaguita: felt piano in F ── */
$tracks['music-sampaguita'] = function () use ($piano, $line, $human): Loop {
    $L = new Loop(63, 64); $i = 0;
    $line('A4:1.5 C5:.5 F5:2 | E5:1 D5:.5 C5:.5 G4:2 | F4:1 A4:1 D5:1.5 C5:.5 | A4:3 r:1 | C5:1.5 A4:.5 C5:1 F5:1 | G5:1.5 F5:.5 D5:2 | Bb4:1 D5:1 F5:1 D5:1 | E5:1 D5:1 C5:2
           | A5:1.5 G5:.5 F5:2 | E5:1 G5:1 C5:2 | D5:1.5 E5:.5 F5:1 A5:1 | G5:1 F5:1 D5:2 | Bb4:1 C5:.5 D5:.5 F5:2 | E5:1.5 D5:.5 Bb4:1 C5:1 | A4:3 r:1 | C5:1 D5:1 E5:1 r:1',
        function ($n, $b, $d) use ($L, $piano, $human, &$i) { $f = hz($n); $L->strike($f, $b + 0.012, $human(0.52, $i++), $piano($f), 0.12, 0.006, 3.2); });
    $bars = [['F2', 'C3', 'A3', 'C4'], ['E2', 'C3', 'G3', 'C4'], ['D2', 'A2', 'F3', 'C4'], ['Bb1', 'F2', 'D3', 'A3'], ['A2', 'C3', 'F3', 'C4'], ['Bb1', 'F2', 'D3', 'Bb3'], ['G2', 'D3', 'F3', 'Bb3'], ['C2', 'G2', 'E3', 'C4'],
        ['F2', 'C3', 'A3', 'C4'], ['A2', 'E3', 'G3', 'C4'], ['D2', 'A2', 'F3', 'C4'], ['Bb1', 'F2', 'D3', 'A3'], ['G2', 'D3', 'F3', 'Bb3'], ['C2', 'G2', 'Bb3', 'E3'], ['F2', 'C3', 'A3', 'F3'], ['C2', 'G2', 'F3', 'Bb3']];
    foreach ($bars as $bar => $c) {
        $b = $bar * 4;
        foreach ([0, 1, 2, 3, 2, 3, 2, 1] as $k => $idx) { $f = hz($c[$idx]); $L->strike($f, $b + $k * 0.5 + 0.004 * ($k % 3), $human($k ? 0.2 : 0.36, $i++), $piano($f), -0.22 + 0.06 * $k, 0.007, 3.4); }
        foreach ([1, 2, 3] as $idx) $L->pad(hz($c[$idx]), $b, 4, 0.012, [1, 0.3, 0.08], 1.4, 1.6);
    }
    $L->reverb(0.38, 0.85, 0.45);
    return $L;
};

/* ── First Light: celesta lullaby in G ── */
$tracks['music-firstlight'] = function () use ($celesta, $bell, $line, $human): Loop {
    $L = new Loop(60, 48); $i = 0;
    $line('B4:2 D5:1 | A4:2 D5:1 | G4:1 B4:1 E5:1 | D5:.5 C5:.5 G4:2 | B4:1 D5:1 G5:1 | E5:2 C5:1 | E5:1 D5:1 C5:1 | A4:3
           | G5:2 D5:1 | F#5:1.5 E5:.5 D5:1 | E5:1 G5:1 E5:1 | D5:2 B4:1 | C5:1 E5:1 A4:1 | C5:1 B4:1 A4:1 | G4:2 B4:1 | A4:2 r:1',
        function ($n, $b) use ($L, $celesta, $human, &$i) { $L->strike(hz($n) * 2, $b, $human(0.4, $i++), $celesta, 0.1, 0.003); });
    $bars = [['G3', 'D4', 'B4'], ['F#3', 'D4', 'A4'], ['E3', 'B3', 'G4'], ['C3', 'G3', 'E4'], ['B2', 'G3', 'D4'], ['A2', 'E3', 'C4'], ['C3', 'G3', 'E4'], ['D3', 'A3', 'F#4'],
        ['G3', 'D4', 'B4'], ['B2', 'F#3', 'D4'], ['C3', 'G3', 'E4'], ['B2', 'G3', 'D4'], ['A2', 'E3', 'C4'], ['D3', 'A3', 'C4'], ['G2', 'D3', 'B3'], ['D3', 'A3', 'F#4']];
    foreach ($bars as $bar => $c) {
        $b = $bar * 3;
        foreach ([0, 1, 2, 1, 2, 1] as $k => $idx) $L->strike(hz($c[$idx]), $b + $k * 0.5, $human($k ? 0.15 : 0.28, $i++), [[1, 1, 1.3], [2, 0.16, 0.6], [4, 0.07, 0.25]], ($k % 2 ? 0.35 : -0.35), 0.004);
        foreach ($c as $n) $L->pad(hz($n), $b, 3, 0.022, [1, 0.22, 0.05], 1.1, 1.5);
        if ($bar % 4 === 3) $L->strike(hz(['D7', 'B6', 'G6', 'D7'][intdiv($bar, 4)]), $b + 2, 0.05, $bell, -0.4);
    }
    $L->reverb(0.46, 0.87, 0.4);
    return $L;
};

/* ── Heirloom Box: a slow waltz in D, felt piano over soft strings, celesta in the last verse ── */
$tracks['music-heirloom'] = function () use ($piano, $celesta, $line, $human): Loop {
    $L = new Loop(84, 72); $i = 0;
    $line('F#5:1.5 E5:.5 D5:1 | B4:2 D5:1 | G5:1.5 F#5:.5 E5:1 | E5:2 r:1 | A5:1.5 G5:.5 F#5:1 | F#5:1 E5:1 C#5:1 | D5:1 E5:1 G5:1 | F#5:2 E5:1
           | D5:1.5 C#5:.5 B4:1 | G5:2 F#5:1 | F#5:1.5 E5:.5 D5:1 | E5:2 A4:1 | B4:1 D5:1 G5:1 | F#5:1.5 E5:.5 D5:1 | E5:1 G5:1 B5:1 | A5:2 r:1
           | D6:1.5 C#6:.5 B5:1 | A5:1.5 G5:.5 F#5:1 | G5:1 B5:1 D6:1 | C#6:2 A5:1 | B5:1.5 A5:.5 G5:1 | F#5:1 A5:1 F#5:1 | E5:1.5 D5:.5 C#5:1 | D5:2 r:1',
        function ($n, $b, $d) use ($L, $piano, $human, &$i) { $f = hz($n); $L->strike($f, $b + 0.01, $human(0.50, $i++), $piano($f), 0.10, 0.006, 3.4); });
    $D = ['D2', 'A3', 'D4', 'F#4']; $Bm = ['B1', 'F#3', 'B3', 'D4']; $G = ['G2', 'G3', 'B3', 'D4']; $A = ['A2', 'E3', 'A3', 'C#4']; $Fm = ['F#2', 'F#3', 'A3', 'C#4']; $A7 = ['A2', 'G3', 'A3', 'C#4']; $DF = ['F#2', 'A3', 'D4', 'F#4']; $Em = ['E2', 'G3', 'B3', 'E4'];
    $bars = [$D, $Bm, $G, $A, $D, $Fm, $G, $A7, $Bm, $G, $D, $A, $G, $DF, $Em, $A, $Bm, $D, $G, $A, $G, $D, $A7, $D];
    foreach ($bars as $bar => $c) {
        $b = $bar * 3;
        $L->strike(hz($c[0]), $b + 0.004, $human(0.40, $i++), $piano(hz($c[0])), -0.30, 0.008, 3.6); // the waltz: a low note on one, the chord on two and three
        foreach ([1, 2] as $k) foreach ([1, 2, 3] as $idx) { $f = hz($c[$idx]); $L->strike($f, $b + $k + 0.006 * $idx, $human(0.17, $i++), $piano($f), -0.10 + 0.08 * $idx, 0.007, 1.8); }
        foreach ([1, 2, 3] as $idx) $L->pad(hz($c[$idx]), $b, 3, 0.010, [1, 0.32, 0.10], 1.2, 1.5, 0.004);
        if ($bar >= 16) foreach ([3, 2, 1, 2, 3, 2] as $k => $idx) $L->strike(hz($c[$idx]) * 4, $b + $k * 0.5 + 0.02, $human(0.07, $i++), $celesta, 0.30 - 0.1 * ($k % 3), 0.002, 1.3); // a music box in the last verse
    }
    $L->reverb(0.40, 0.86, 0.46);
    return $L;
};

/* ── Forever Rose: a music box over harp and soft strings, a nocturne in A ── */
$tracks['music-rose'] = function () use ($piano, $musicBox, $line, $human): Loop {
    $L = new Loop(72, 64); $i = 0;
    $line('C#6:1.5 B5:.5 A5:1 E5:1 | B5:1.5 A5:.5 G#5:2 | A5:1 C#6:1 F#6:1.5 E6:.5 | D6:1.5 C#6:.5 B5:1 A5:1
           | C#6:1.5 B5:.5 A5:1 C#6:1 | F#6:1.5 E6:.5 D6:1 A5:1 | B5:1 C#6:.5 D6:.5 E6:1 G#5:1 | B5:3 r:1
           | C#6:1 F#6:1 E6:1 C#6:1 | D6:1.5 C#6:.5 A5:2 | C#6:1 E6:1 A6:1.5 G#6:.5 | F#6:1 E6:1 B5:2
           | A5:1 D6:1 F#6:1.5 E6:.5 | E6:1.5 C#6:.5 A5:2 | B5:1 D6:1 F#6:1 D6:1 | E6:1.5 D6:.5 B5:1 G#5:1',
        function ($n, $b) use ($L, $piano, $musicBox, $human, &$i) { $f = hz($n); $L->strike($f, $b, $human(0.40, $i++), $musicBox, 0.14, 0.002, 2.8); $L->strike($f / 2, $b + 0.012, $human(0.22, $i++), $piano($f / 2), 0.02, 0.006, 3.0); });
    $A = ['A2', 'E3', 'A3', 'C#4', 'E4']; $E = ['E2', 'B2', 'E3', 'G#3', 'B3']; $Fm = ['F#2', 'C#3', 'F#3', 'A3', 'C#4']; $D = ['D2', 'A2', 'D3', 'F#3', 'A3'];
    $E7 = ['E2', 'B2', 'D3', 'G#3', 'B3']; $Bm = ['B1', 'F#2', 'B2', 'D3', 'F#3'];
    $bars = [$A, $E, $Fm, $D, $A, $D, $E, $E7, $Fm, $D, $A, $E, $D, $A, $Bm, $E];
    foreach ($bars as $bar => $c) {
        $b = $bar * 4;
        foreach ([0, 1, 2, 3, 4, 3, 2, 1] as $k => $idx) { $f = hz($c[$idx]); $L->strike($f, $b + $k * 0.5 + 0.004 * $idx, $human($k ? 0.16 : 0.30, $i++), $piano($f), -0.34 + 0.12 * $idx, 0.003, 2.2); } // the harp
        foreach ([2, 3, 4] as $idx) $L->pad(hz($c[$idx]), $b, 4, 0.009, [1, 0.30, 0.10], 1.4, 1.6, 0.004); // soft strings under it
    }
    $L->reverb(0.44, 0.88, 0.40);
    return $L;
};

/* ── Parcel: marimba, bright and bouncy in C ── */
$tracks['music-parcel'] = function () use ($marimba, $musicBox, $line, $human): Loop {
    $L = new Loop(108, 64); $i = 0;
    $line('E5:.5 G5:.5 C6:1 G5:.5 A5:.5 G5:1 | E5:.5 A5:.5 C6:1 B5:.5 A5:.5 E5:1 | F5:.5 A5:.5 C6:.5 A5:.5 F5:.5 G5:.5 A5:1 | G5:1 B5:.5 A5:.5 G5:2
           | E5:.5 G5:.5 C6:1 G5:.5 C6:.5 E6:1 | D6:.5 C6:.5 A5:1 E5:.5 A5:.5 C6:1 | A5:.5 F5:.5 D5:1 F5:.5 A5:.5 D6:1 | B5:1 A5:.5 B5:.5 G5:2
           | A5:1 C6:.5 A5:.5 F5:1 A5:1 | B5:1 D6:.5 B5:.5 G5:1 B5:1 | G5:.5 B5:.5 E6:1 D6:.5 B5:.5 G5:1 | A5:.5 C6:.5 E6:1 C6:1 A5:1
           | F5:.5 A5:.5 C6:.5 D6:.5 C6:1 A5:1 | B5:.5 A5:.5 G5:.5 B5:.5 D6:1 B5:1 | C6:1 G5:.5 E5:.5 C5:1 r:1 | D5:.5 G5:.5 B5:.5 D6:.5 G5:1 r:1',
        function ($n, $b) use ($L, $marimba, $musicBox, $human, &$i) { $L->strike(hz($n), $b, $human(0.5, $i++), $marimba, 0.15); $L->strike(hz($n), $b, $human(0.13, $i), $musicBox, 0.25); });
    $bars = [['C3', 'G3', 'E4'], ['A2', 'E3', 'C4'], ['F2', 'C4', 'A3'], ['G2', 'D4', 'B3'], ['C3', 'G3', 'E4'], ['A2', 'E3', 'C4'], ['D3', 'A3', 'F4'], ['G2', 'D4', 'B3'],
        ['F2', 'C4', 'A3'], ['G2', 'D4', 'B3'], ['E3', 'B3', 'G4'], ['A2', 'E3', 'C4'], ['F2', 'C4', 'A3'], ['G2', 'D4', 'B3'], ['C3', 'G3', 'E4'], ['G2', 'D4', 'F4']];
    foreach ($bars as $bar => [$root, $a, $c]) {
        $b = $bar * 4;
        foreach ([[0, $root, 0.5], [0.5, $a, 0.22], [1, $c, 0.26], [1.5, $a, 0.2], [2, $root, 0.4], [2.5, $c, 0.24], [3, $a, 0.26], [3.5, $c, 0.2]] as [$o, $n, $v]) $L->strike(hz($n), $b + $o, $human($v, $i++), $marimba, -0.3);
        for ($k = 0; $k < 8; $k++) $L->noise($b + $k * 0.5 + 0.01, 0.05, ($k % 2 ? 0.055 : 0.03), 0.95, 0.4); // shaker
        foreach ([0, 2] as $k) $L->strike(62, $b + $k, 0.42, [[1, 1, 0.11], [1.6, 0.4, 0.04]]); // soft drum
        foreach ([1, 3] as $k) $L->noise($b + $k, 0.09, 0.07, 0.8, -0.15); // finger snap
    }
    $L->reverb(0.2, 0.74, 0.5);
    return $L;
};

/* ── Lilac Wishes: glass keys over warm chords, modern and light, in G ── */
$tracks['music-lilac'] = function () use ($celesta, $bell, $line, $human): Loop {
    $L = new Loop(98, 64); $i = 0;
    $glass = [[1, 1, 1.5], [2, 0.36, 0.9], [3, 0.10, 0.5], [4.02, 0.15, 0.34], [7.1, 0.04, 0.15]]; $keys = [[1, 1, 1.1], [2, 0.30, 0.5], [3, 0.08, 0.3], [14, 0.035, 0.07]];
    $line('r:.5 B5:.5 D6:.5 E6:1 D6:.5 B5:1 | A5:.5 B5:.5 D6:1 A5:2 | r:.5 F#5:.5 A5:.5 B5:1 A5:.5 D6:1 | B5:3 r:1
           | r:.5 B5:.5 D6:.5 E6:1 G6:.5 E6:1 | D6:.5 E6:.5 D6:.5 A5:.5 F#5:2 | G5:.5 A5:.5 B5:1 D6:1 B5:1 | A5:.5 G5:.5 G5:3
           | E6:1 D6:.5 B5:.5 G5:1 B5:1 | D6:1.5 A5:.5 F#5:1 A5:1 | B5:1 D6:.5 F#6:.5 E6:1 D6:1 | B5:1.5 G5:.5 E5:2
           | G5:.5 B5:.5 E6:1 D6:.5 B5:.5 G5:1 | A5:.5 D6:.5 F#6:1 E6:1 D6:1 | B5:1 D6:1 G6:2 | D6:1.5 B5:.5 G5:2',
        function ($n, $b, $d) use ($L, $glass, $bell, $human, &$i) { $f = hz($n); $L->strike($f, $b + 0.01, $human(0.34, $i++), $glass, 0.14, 0.004, 3.4); $L->strike($f, $b + 0.75, $human(0.07, $i), $glass, -0.55, 0.01, 2.0); if ($d >= 2) $L->strike($f * 2, $b, 0.05, $bell, 0.5); });
    $bars = [['C3', 'G3', 'B3', 'E4'], ['D3', 'A3', 'D4', 'F#4'], ['B2', 'F#3', 'A3', 'D4'], ['E3', 'G3', 'B3', 'D4'], ['C3', 'G3', 'B3', 'E4'], ['D3', 'F#3', 'A3', 'E4'], ['G2', 'D3', 'G3', 'B3'], ['G2', 'D3', 'F#3', 'B3'],
        ['C3', 'G3', 'B3', 'E4'], ['D3', 'A3', 'D4', 'F#4'], ['B2', 'F#3', 'A3', 'D4'], ['E3', 'G3', 'B3', 'D4'], ['C3', 'G3', 'D4', 'E4'], ['D3', 'A3', 'C4', 'F#4'], ['G2', 'D3', 'G3', 'B3'], ['D3', 'A3', 'C4', 'F#4']];
    foreach ($bars as $bar => $c) {
        $b = $bar * 4;
        foreach ($c as $k => $n) $L->pad(hz($n), $b, 4, $k ? 0.038 : 0.060, [1, 0.40, 0.16, 0.06], 0.7, 1.4, 0.0009);
        foreach ([0, 1.5, 2.5, 3.5] as $k => $o) foreach (array_slice($c, 1) as $j => $n) $L->strike(hz($n), $b + $o + $j * 0.012, $human($k ? 0.105 : 0.15, $i++), $keys, -0.22 + $j * 0.12, 0.004, 1.6);
        foreach ([[0, 0.36], [1.5, 0.22], [2, 0.28]] as [$o, $v]) $L->strike(hz($c[0]), $b + $o, $v, [[1, 1, 0.7], [2, 0.2, 0.3]]); // a round bass
        foreach ([0, 2.5] as $o) $L->strike(56, $b + $o, 0.40, [[1, 1, 0.12], [1.7, 0.35, 0.04]]);
        foreach ([1, 3] as $o) { $L->noise($b + $o, 0.08, 0.075, 0.82, 0.12); $L->noise($b + $o + 0.02, 0.05, 0.05, 0.9, -0.2); }
        for ($k = 0; $k < 8; $k++) $L->noise($b + $k * 0.5 + ($k % 2 ? 0.03 : 0), 0.035, $k % 2 ? 0.036 : 0.018, 0.96, 0.45);
        if ($bar % 2) foreach ([2, 2.5, 3] as $k => $o) $L->strike(hz(['D7', 'B6', 'G6', 'F#6', 'E6'][($bar + $k) % 5]), $b + $o, 0.045, $celesta, 0.7 - $k * 0.5);
    }
    $L->reverb(0.36, 0.82, 0.36);
    return $L;
};

/* ── Midnight Glow: warm pads and chimes in D ── */
$tracks['music-midnight'] = function () use ($bell, $celesta, $line, $human): Loop {
    $L = new Loop(60, 48); $i = 0;
    $line('F#5:2 A5:2 | E5:3 C#5:1 | D5:2 F#5:1 B5:1 | A5:3 F#5:1 | D6:2 A5:2 | G5:1 B5:1 E6:2 | D6:2 B5:1 A5:1 | E6:2 D6:1 B5:1 | F#5:2 B5:2 | A5:1 B5:1 D6:2 | F#6:2 D6:1 A5:1 | E5:4',
        function ($n, $b) use ($L, $bell, $human, &$i) { $L->strike(hz($n), $b, $human(0.24, $i++), $bell, sin($i * 1.7) * 0.4, 0.004, 5.0); });
    $bars = [['D2', 'A3', 'E4', 'F#4'], ['C#3', 'A3', 'E4', 'A4'], ['B2', 'F#3', 'D4', 'A4'], ['G2', 'D4', 'F#4', 'B4'], ['F#2', 'A3', 'D4', 'A4'], ['E2', 'G3', 'D4', 'F#4'], ['G2', 'B3', 'D4', 'F#4'], ['A2', 'D4', 'E4', 'A4'],
        ['B2', 'F#3', 'D4', 'A4'], ['G2', 'D4', 'F#4', 'B4'], ['D2', 'A3', 'D4', 'F#4'], ['A2', 'E3', 'C#4', 'A4']];
    foreach ($bars as $bar => $c) {
        $b = $bar * 4;
        foreach ($c as $k => $n) $L->pad(hz($n), $b, 4, $k ? 0.075 : 0.11, [1, 0.42, 0.2, 0.09, 0.04], 1.3, 2.0, 0.0011);
        foreach ([0.5, 1.5, 2.25, 3.25] as $k => $o) $L->strike(hz(['A6', 'D7', 'F#6', 'E7', 'B6'][($bar * 3 + $k) % 5]), $b + $o, $human(0.035, $i++), $celesta, $k % 2 ? 0.7 : -0.7);
    }
    $L->reverb(0.55, 0.89, 0.3);
    return $L;
};

/* ── Noche Buena: a small rondalla with bells, waltz in G ── */
$tracks['music-noche'] = function () use ($bell, $line, $human): Loop {
    $L = new Loop(116, 96); $i = 0;
    $tune = 'D5:1 G5:1 B5:1 | A5:1.5 G5:.5 D5:1 | E5:1 G5:1 C6:1 | B5:1.5 A5:.5 F#5:1 | G5:1 B5:1 D6:1 | B5:1.5 G5:.5 E5:1 | A5:1 C6:1 E6:1 | D6:3
           | B5:1 D6:1 B5:1 | A5:1.5 F#5:.5 D#5:1 | G5:1 B5:1 E6:1 | C6:1.5 G5:.5 E5:1 | D5:1 G5:1 B5:1 | A5:1 C6:1 F#5:1 | G5:3 | F#5:1 A5:1 D6:1';
    $tremolo = function (float $f, float $b, float $d, float $vel, float $pan) use ($L, $human, &$i) { // long notes are played the rondalla way
        if ($d < 1) { $L->pluck($f, $b, $human($vel, $i++), 0.75, 0.9945, $pan, 1.1); return; }
        $n = (int) round($d * 5); // about ten strokes a second at this tempo
        for ($k = 0; $k < $n; $k++) $L->pluck($f, $b + $k * $d / $n, $human($vel * ($k ? 0.58 : 1), $i++), 0.72, 0.993, $pan, 0.55);
    };
    $line($tune, fn($n, $b, $d) => $tremolo(hz($n), $b, $d, 0.3, 0.28));
    $second = ['C' => 'E', 'D' => 'F#', 'E' => 'G', 'F#' => 'A', 'G' => 'B', 'A' => 'C', 'B' => 'D', 'D#' => 'F#'];
    $line($tune, function ($n, $b, $d) use ($tremolo, $L, $bell, $second, $human, &$i) {
        $tremolo(hz($n), $b, $d, 0.3, 0.28);
        preg_match('/^([A-G]#?)(\d)$/', $n, $m);
        $up = $second[$m[1]] . ((int) $m[2] + (in_array($m[1], ['A', 'B'], true) ? 1 : 0)); // a diatonic third above
        $tremolo(hz($up), $b, $d, 0.15, -0.3);
        if ($d >= 1) $L->strike(hz($n) * 2, $b, $human(0.07, $i++), $bell, -0.1);
    }, 48);
    $bars = [['G2', 'D3', 'B3'], ['G2', 'D3', 'B3'], ['C3', 'G3', 'E4'], ['D3', 'A3', 'F#4'], ['G2', 'D3', 'B3'], ['E2', 'B2', 'G3'], ['A2', 'E3', 'C4'], ['D3', 'A3', 'F#4'],
        ['G2', 'D3', 'B3'], ['B2', 'F#3', 'D#4'], ['E2', 'B2', 'G3'], ['C3', 'G3', 'E4'], ['D3', 'G3', 'B3'], ['D3', 'A3', 'C4'], ['G2', 'D3', 'B3'], ['D3', 'A3', 'F#4']];
    for ($r = 0; $r < 2; $r++) foreach ($bars as $bar => [$root, $a, $c]) {
        $b = $r * 48 + $bar * 3;
        $L->pluck(hz($root), $b, 0.5, 0.32, 0.9972, -0.08, 2.4);
        foreach ([1, 2] as $k) foreach ([$a, $c] as $j => $n) $L->pluck(hz($n), $b + $k + $j * 0.03, $human(0.2, $i++), 0.45, 0.994, -0.35, 1.0);
        foreach ([$a, $c] as $n) $L->pad(hz($n), $b, 3, $r ? 0.028 : 0.016, [1, 0.5, 0.26, 0.12], 0.5, 0.9, 0.0016);
    }
    $L->reverb(0.3, 0.81, 0.38);
    return $L;
};

/* ── Bloom (Flowers for You): fingerpicked nylon guitar and a plucked melody, in D ── */
$tracks['music-bloom'] = function () use ($celesta, $line, $human): Loop {
    $L = new Loop(84, 64); $i = 0;
    $line('F#5:1.5 E5:.5 D5:1 A5:1 | A5:1.5 G5:.5 E5:2 | F#5:1 D5:.5 E5:.5 F#5:1 B5:1 | B5:1.5 A5:.5 G5:2
           | F#5:1 A5:1 D6:1.5 C#6:.5 | C#6:1.5 A5:.5 F#5:2 | G5:1 B5:1 E6:1 D6:.5 B5:.5 | C#6:3 r:1
           | D6:1.5 C#6:.5 B5:1 F#5:1 | G5:1 B5:1 D6:2 | A5:1.5 F#5:.5 D5:1 F#5:1 | E5:3 r:1
           | G5:1 F#5:.5 E5:.5 D5:1 B4:1 | C#5:1 E5:1 A5:1.5 G5:.5 | F#5:3 E5:.5 D5:.5 | E5:3 r:1',
        function ($n, $b, $d) use ($L, $celesta, $human, &$i) {
            $f = hz($n); $L->pluck($f, $b + 0.01, $human(0.5, $i++), 0.62, 0.9978, 0.18, $d >= 2 ? 3.2 : 2.2);
            if ($d >= 2) $L->strike($f * 2, $b + 0.02, $human(0.05, $i), $celesta, -0.35, 0.004, 2.5); // a little sparkle on the long notes
        });
    $bars = [['D3', 'A2', 'A3', 'F#4'], ['C#3', 'E3', 'A3', 'E4'], ['B2', 'F#2', 'F#3', 'D4'], ['G2', 'D3', 'B3', 'D4'], ['D3', 'A2', 'A3', 'F#4'], ['F#2', 'C#3', 'A3', 'C#4'], ['G2', 'D3', 'B3', 'D4'], ['A2', 'E3', 'C#4', 'E4'],
        ['B2', 'F#2', 'F#3', 'D4'], ['G2', 'D3', 'B3', 'D4'], ['D3', 'A2', 'A3', 'F#4'], ['A2', 'E3', 'C#4', 'E4'], ['G2', 'D3', 'B3', 'D4'], ['A2', 'E3', 'C#4', 'E4'], ['D3', 'A2', 'A3', 'F#4'], ['A2', 'E2', 'G3', 'C#4']];
    foreach ($bars as $bar => [$root, $alt, $mid, $top]) {
        $b = $bar * 4;
        // thumb on the bass, fingers on the two top strings
        foreach ([[0, $root, 0.42], [0.5, $top, 0.17], [1, $mid, 0.2], [1.5, $top, 0.15], [2, $alt, 0.34], [2.5, $top, 0.16], [3, $mid, 0.19], [3.5, $top, 0.14]] as $k => [$o, $n, $v])
            $L->pluck(hz($n), $b + $o + 0.006 * ($k % 3), $human($v, $i++), $k % 2 ? 0.5 : 0.38, 0.9955, $k % 2 ? -0.32 : -0.12, 1.9);
        foreach ([$mid, $top] as $n) $L->pad(hz($n), $b, 4, 0.012, [1, 0.4, 0.18, 0.08], 1.0, 1.4, 0.0012);
        if ($bar >= 8) { $L->kick($b, 0.16, 90, 46, 0.4); $L->kick($b + 2, 0.12, 90, 46, 0.4); for ($k = 0; $k < 4; $k++) $L->noise($b + $k + 0.5, 0.05, 0.026, 0.95, 0.4); }
    }
    $L->reverb(0.36, 0.84, 0.4);
    return $L;
};

/* ── Premiere (Date Night): a brushed jazz trio with vibraphone, swung, in F ── */
$tracks['music-premiere'] = function () use ($line, $human): Loop {
    $L = new Loop(104, 64); $i = 0;
    $sw = fn(float $b) => abs($b - floor($b) - 0.5) < 1e-6 ? $b + 0.17 : $b; // swing the off-beats
    $vibes = [[1, 1, 2.4], [3.98, 0.32, 0.8], [9.9, 0.07, 0.22]];
    $rhodes = [[1, 1, 1.8], [2, 0.2, 0.7], [3, 0.06, 0.35], [7.1, 0.05, 0.06], [14.2, 0.025, 0.03]];
    $line('r:1 C5:.5 D5:.5 E5:1.5 C5:.5 | A4:2 r:.5 F4:.5 A4:.5 C5:.5 | Bb4:1 A4:.5 G4:.5 F4:1 D5:1 | C5:3 r:1
           | r:.5 E5:.5 G5:.5 E5:.5 C5:1 B4:.5 C5:.5 | D5:1 F#5:.5 A5:.5 C6:1.5 A5:.5 | Bb5:1.5 G5:.5 D5:1 F5:1 | E5:3 r:1
           | r:.5 A5:.5 G5:.5 F5:.5 E5:1 C5:1 | Eb5:1.5 C5:.5 A4:1 F4:1 | D5:1 F5:1 A5:1.5 G5:.5 | G5:1 F5:.5 Db5:.5 Bb4:2
           | C5:1.5 E5:.5 G5:1 E5:1 | F#5:1 Eb5:1 C5:1 A4:1 | Bb4:1 D5:1 E5:1 G5:1 | F5:3 r:1',
        function ($n, $b, $d) use ($L, $vibes, $human, $sw, &$i) { $L->strike(hz($n), $sw($b) + 0.01, $human(0.4, $i++), $vibes, 0.22, 0.003, 4.0); });
    $comp = [['A3', 'C4', 'E4'], ['F3', 'A3', 'C4'], ['F3', 'Bb3', 'D4'], ['E3', 'Bb3', 'D4'], ['G3', 'C4', 'E4'], ['F#3', 'C4', 'E4'], ['F3', 'Bb3', 'D4'], ['E3', 'Bb3', 'D4'],
        ['A3', 'C4', 'E4'], ['A3', 'Eb4', 'G4'], ['A3', 'D4', 'F4'], ['G3', 'Db4', 'F4'], ['G3', 'C4', 'E4'], ['F#3', 'C4', 'Eb4'], ['F3', 'Bb3', 'D4'], ['A3', 'C4', 'E4']];
    $walk = ['F2 A2 C3 E3', 'D3 C3 A2 F2', 'G2 A2 Bb2 B2', 'C3 E3 G3 Bb2', 'A2 C3 E3 Eb3', 'D3 F#2 A2 Ab2', 'G2 Bb2 D3 Db3', 'C3 Bb2 G2 E2',
        'F2 A2 C3 A2', 'F2 A2 C3 B2', 'Bb2 D3 F3 D3', 'Eb3 G2 Db3 Bb2', 'A2 C3 E3 Eb3', 'D3 F#2 A2 Ab2', 'G2 D3 C3 E2', 'F2 A2 C3 E2'];
    $ride = [[1, 0.6, 0.9], [1.47, 0.7, 0.8], [2.09, 0.6, 0.6], [2.77, 0.5, 0.5], [3.41, 0.4, 0.4], [4.63, 0.35, 0.3], [5.87, 0.25, 0.25]];
    foreach ($comp as $bar => $c) {
        $b = $bar * 4;
        $hits = $bar === 14 ? [[0, $c, 0.2], [2, ['E3', 'Bb3', 'D4'], 0.2]] : [[0, $c, 0.2], [1.5, $c, 0.15]]; // Charleston, or Gm7 then C7
        foreach ($hits as [$o, $notes, $v]) foreach ($notes as $j => $n) $L->strike(hz($n), $sw($b + $o) + $j * 0.008, $human($v, $i++), $rhodes, -0.3 + $j * 0.1, 0.004, 2.6);
        foreach (explode(' ', $walk[$bar]) as $k => $n) $L->pluck(hz($n), $b + $k + 0.004, $human($k ? 0.48 : 0.56, $i++), 0.22, 0.9955, -0.05, 1.2);
        foreach ([0, 1, 1.5, 2, 3, 3.5] as $k => $o) { $L->strike(392, $sw($b + $o), $human(in_array($o, [1.5, 3.5], true) ? 0.022 : 0.034, $i++), $ride, 0.45, 0.002, 1.6); $L->noise($sw($b + $o), 0.025, 0.02, 0.96, 0.45); }
        foreach ([1, 3] as $o) { $L->noise($b + $o, 0.14, 0.05, 0.84, -0.12); $L->noise($b + $o + 0.01, 0.04, 0.03, 0.9, 0.2); } // brush taps and the hi-hat foot
        foreach ([0, 2] as $o) $L->noise($b + $o + 0.05, 1.0, 0.016, 0.7, -0.25); // the brush sweeping
        $L->kick($b, 0.07, 80, 45, 0.3);
    }
    $L->reverb(0.24, 0.78, 0.42);
    return $L;
};

/* ── Arena (Kilig Knockout): a playful fight anthem, four on the floor, in A minor ── */
$tracks['music-arena'] = function () use ($line, $human): Loop {
    $L = new Loop(132, 96); $i = 0;
    $lead = [[1, 1, 0.35], [2, 0.15, 0.25], [3, 0.4, 0.25], [5, 0.2, 0.18], [7, 0.1, 0.12]];
    $brass = [[1, 1, 0.3], [2, 0.6, 0.22], [3, 0.45, 0.16], [4, 0.3, 0.12], [5, 0.2, 0.08], [6, 0.12, 0.06]];
    $bass = [[1, 1, 0.22], [2, 0.45, 0.14], [3, 0.25, 0.09], [4, 0.12, 0.06], [5, 0.06, 0.04]];
    $riff = 'A4:.5 A4:.25 C5:.25 E5:.5 A4:.5 G5:.5 E5:.5 D5:.5 C5:.5 | D5:.5 C5:.5 A4:1 r:1 E5:.25 D5:.25 C5:.5 | A4:.5 A4:.25 C5:.25 F5:.5 A4:.5 A5:.5 F5:.5 E5:.5 C5:.5 | D5:.5 B4:.5 G4:1 r:1 G5:.25 F5:.25 D5:.5
             | A4:.5 A4:.25 C5:.25 E5:.5 A4:.5 G5:.5 E5:.5 D5:.5 C5:.5';
    $play = function ($n, $b, $d) use ($L, $lead, $human, &$i) {
        $f = hz($n); $L->strike($f, $b, $human(0.36, $i++), $lead, 0.12, 0.004, 1.2);
        if ($d >= 1) $L->pad($f, $b, $d * 0.9, 0.05, [1, 0.45, 0.3, 0.2, 0.15], 0.03, 0.2, 0.0016);
    };
    $line($riff . ' | D5:.5 E5:.5 G5:1 A5:1 G5:.5 E5:.5 | F5:.5 E5:.5 C5:.5 A4:.5 C5:1 D5:1 | E5:2 G#4:1 B4:1', $play);
    $line('C5:1.5 F5:.5 A5:2 | G5:1 F5:.5 E5:.5 D5:2 | E5:1.5 G5:.5 B5:2 | A5:1 G5:.5 E5:.5 C5:2 | F5:1.5 A5:.5 C6:2 | B5:1 A5:.5 G5:.5 D6:2 | C6:1 B5:.5 A5:.5 E5:1 A5:1 | G#5:2 B5:1 E6:1', $play, 32);
    $line($riff . ' | D5:.5 E5:.5 G5:.5 A5:.5 C6:1 B5:.5 G5:.5 | F5:.5 E5:.5 C5:.5 A4:.5 C5:1 D5:1 | E5:1 B4:.5 E5:.5 G#5:1 B5:1', $play, 64);
    $chords = ['A' => ['A3', 'C4', 'E4'], 'F' => ['F3', 'A3', 'C4'], 'G' => ['G3', 'B3', 'D4'], 'E' => ['E3', 'G#3', 'B3'], 'Em' => ['E3', 'G3', 'B3']];
    $roots = ['A' => 'A2', 'F' => 'F2', 'G' => 'G2', 'E' => 'E2', 'Em' => 'E2'];
    $form = ['A', 'A', 'F', 'G', 'A', 'A', 'F', 'E', 'F', 'G', 'Em', 'A', 'F', 'G', 'A', 'E', 'A', 'A', 'F', 'G', 'A', 'A', 'F', 'E'];
    foreach ($form as $bar => $ch) {
        $b = $bar * 4; $anthem = $bar >= 8 && $bar < 16; $big = $bar >= 16;
        $r = hz($roots[$ch]);
        foreach ([1, 1, 2, 1, 1, 2, 1, 2] as $k => $m) $L->strike($r * $m, $b + $k * 0.5, $human($k % 2 ? 0.3 : 0.38, $i++), $bass, -0.04, 0.003, 0.6);
        foreach ($anthem ? [[0, 0.24], [1.5, 0.18], [3, 0.2]] : [[0, 0.22], [2.5, 0.14]] as [$o, $v]) foreach ($chords[$ch] as $j => $n) $L->strike(hz($n), $b + $o + $j * 0.004, $human($v, $i++), $brass, -0.35 + $j * 0.35, 0.008, 0.9);
        if ($anthem) foreach ($chords[$ch] as $n) $L->pad(hz($n), $b, 4, 0.024, [1, 0.5, 0.33, 0.2], 0.25, 0.6, 0.0013);
        foreach ([0, 1, 2, 3] as $o) $L->kick($b + $o, 0.62, 160, 46, 0.3);
        foreach ([1, 3] as $o) { $L->noise($b + $o, 0.16, 0.14, 0.62, 0.05); $L->strike(190, $b + $o, 0.12, [[1, 1, 0.06], [1.6, 0.4, 0.03]]); foreach ([0, 0.012, 0.026] as $q) $L->noise($b + $o + $q, 0.03, 0.08, 0.85, -0.1); } // snare and clap
        foreach (range(0, $anthem || $big ? 15 : 7) as $k) { $step = $anthem || $big ? 0.25 : 0.5; $L->noise($b + $k * $step, 0.03, ($k * $step - floor($k * $step)) === 0.5 ? 0.05 : 0.028, 0.97, 0.35); }
        if ($big) foreach ([0.5, 1.5, 2.5, 3.5] as $o) $L->noise($b + $o, 0.13, 0.035, 0.95, 0.4); // open hat
        if ($bar % 8 === 0) { $L->noise($b, 1.7, 0.09, 0.93, -0.5); $L->noise($b + 0.005, 1.7, 0.09, 0.93, 0.5); } // crash
        if ($bar % 8 === 7) foreach ([140, 120, 100, 80] as $k => $tf) $L->strike($tf, $b + 3 + $k * 0.25, 0.36, [[1, 1, 0.18], [1.5, 0.3, 0.06]], 0.4 - $k * 0.25); // tom fill
    }
    $L->reverb(0.2, 0.76, 0.45);
    return $L;
};

/* ── Arcade (Love Claw): a bright chip lead over a bouncy city-pop groove, in C ── */
$tracks['music-arcade'] = function () use ($line, $human, $celesta): Loop {
    $L = new Loop(116, 64); $i = 0;
    $chip = [[1, 1, 0.42], [3, 0.26, 0.26], [5, 0.12, 0.16], [7, 0.06, 0.1]]; // hollow and square-ish, like an arcade cabinet
    $ep = [[1, 1, 1.4], [2, 0.22, 0.6], [3, 0.06, 0.3], [7.1, 0.05, 0.05], [14.2, 0.02, 0.03]];
    $bass = [[1, 1, 0.26], [2, 0.5, 0.15], [3, 0.24, 0.1], [4, 0.12, 0.06], [5, 0.06, 0.04]];
    $line('E5:.75 G5:.25 r:.5 G5:.5 A5:.5 G5:.5 E5:1 | C5:.5 E5:.5 A5:1 G5:.5 E5:.5 C5:1 | F5:.75 A5:.25 r:.5 C6:.5 B5:.5 A5:.5 F5:1 | G5:1.5 D5:.5 G5:1 r:1
           | E5:.75 G5:.25 r:.5 G5:.5 A5:.5 G5:.5 C6:1 | B5:.5 A5:.5 E5:1 A5:.5 B5:.5 C6:1 | D6:1 C6:.5 A5:.5 B5:1 G5:1 | C6:2 r:1 G5:.25 A5:.25 B5:.5
           | C6:1 A5:.5 C6:.5 D6:1 C6:1 | B5:.5 G5:.5 D5:1 G5:.5 A5:.5 B5:1 | E6:1 D6:.5 B5:.5 G5:1 B5:1 | C6:1.5 B5:.5 A5:2
           | A5:.5 C6:.5 F6:1 E6:.5 D6:.5 C6:1 | D6:.5 E6:.5 D6:.5 B5:.5 G5:1 r:1 | E6:.75 D6:.25 C6:.5 G5:.5 E5:.5 G5:.5 C6:1 | B5:1 D6:1 G5:1 r:1',
        function ($n, $b, $d) use ($L, $chip, $human, &$i) {
            $f = hz($n);
            $L->strike($f, $b, $human(0.26, $i++), $chip, 0.08, 0.004, 1.0);
            $L->pad($f, $b, max(0.2, $d * 0.8), 0.022, [1, 0.05, 0.3, 0.03, 0.15], 0.012, 0.09, 0.0022); // held like a chip voice
            $L->strike($f, $b + 0.75, $human(0.07, $i), $chip, -0.5, 0.004, 0.6); // a dotted-eighth echo on the other side
        });
    $chords = [['C4', 'E4', 'G4'], ['C4', 'E4', 'A4'], ['C4', 'F4', 'A4'], ['B3', 'D4', 'G4'], ['C4', 'E4', 'G4'], ['C4', 'E4', 'A4'], ['C4', 'F4', 'A4'], ['C4', 'E4', 'G4'],
        ['C4', 'F4', 'A4'], ['B3', 'D4', 'G4'], ['B3', 'E4', 'G4'], ['C4', 'E4', 'A4'], ['C4', 'F4', 'A4'], ['B3', 'D4', 'G4'], ['C4', 'E4', 'G4'], ['B3', 'D4', 'G4']];
    $roots = ['C3', 'A2', 'F2', 'G2', 'C3', 'A2', 'D3', 'C3', 'F2', 'G2', 'E2', 'A2', 'F2', 'G2', 'C3', 'G2'];
    foreach ($chords as $bar => $c) {
        $b = $bar * 4; $two = $bar >= 8;
        foreach ([[0, 1, 0.42], [0.75, 1, 0.26], [1.5, 2, 0.3], [2, 1, 0.38], [2.75, 1, 0.24], [3.25, 2, 0.22], [3.5, 1, 0.3]] as [$o, $m, $v]) {
            $r = $bar === 6 && $o >= 2 ? 'G2' : $roots[$bar]; // Dm7, then G
            $L->strike(hz($r) * $m, $b + $o, $human($v, $i++), $bass, -0.04, 0.003, 0.5);
        }
        $voice = $bar === 6 ? [[0, $c], [2, ['B3', 'D4', 'G4']]] : [[0, $c]];
        foreach ($voice as [$o0, $notes]) foreach ([[0, 0.15], [1.5, 0.11]] as [$o, $v]) if ($o0 + $o < 4) foreach ($notes as $j => $n) $L->strike(hz($n), $b + $o0 + $o + $j * 0.006, $human($v, $i++), $ep, -0.3 + $j * 0.2, 0.004, 2.2);
        foreach ($c as $n) $L->pad(hz($n), $b, 4, 0.008, [1, 0.3, 0.12], 0.4, 0.8, 0.0012);
        $arp = [$c[0], $c[1], $c[2], $c[1]];
        foreach (range(0, 7) as $k) $L->strike(hz($arp[$k % 4]) * 2, $b + $k * 0.5 + 0.25, $human($two ? 0.06 : 0.045, $i++), $celesta, $k % 2 ? 0.45 : -0.45, 0.003, 1.2);
        foreach ([[0, 0.62], [1.75, 0.26], [2, 0.55]] as [$o, $v]) $L->kick($b + $o, $v, 150, 46, 0.28);
        foreach ([1, 3] as $o) { $L->noise($b + $o, 0.14, 0.12, 0.62, 0.05); $L->strike(200, $b + $o, 0.1, [[1, 1, 0.05], [1.6, 0.4, 0.03]]); foreach ([0, 0.012, 0.026] as $q) $L->noise($b + $o + $q, 0.03, 0.07, 0.85, -0.1); }
        foreach (range(0, $two ? 15 : 7) as $k) { $s = $two ? 0.25 : 0.5; $L->noise($b + $k * $s, 0.03, fmod($k * $s, 1.0) === 0.5 ? 0.045 : 0.026, 0.97, 0.35); }
        $L->noise($b + 3.5, 0.14, 0.035, 0.95, 0.4); // open hat
        if ($bar % 8 === 0) { $L->noise($b, 1.6, 0.08, 0.93, -0.5); $L->noise($b + 0.005, 1.6, 0.08, 0.93, 0.5); } // crash
        if ($bar % 8 === 7) foreach (['G5', 'C6', 'E6', 'G6'] as $k => $n) $L->strike(hz($n), $b + 3 + $k * 0.25, 0.1, $chip, 0.3 - $k * 0.2, 0.003, 0.4); // the power-up blip
    }
    $L->reverb(0.18, 0.74, 0.5);
    return $L;
};

/* ── Dinner (Treat Ko!): a candlelit bossa nova, nylon guitar, breathy flute, cross-stick and shaker, in F ── */
$tracks['music-dinner'] = function () use ($line, $human, $celesta): Loop {
    $L = new Loop(132, 128); $i = 0;
    $rim = [[1, 1, 0.022], [1.47, 0.55, 0.016], [2.63, 0.28, 0.012]];
    $tune = 'A4:1.5 G4:.5 A4:.5 C5:1 E5:.5 | E5:2 D5:1 C5:1 | D5:1.5 C5:.5 Bb4:.5 A4:1 G4:.5 | G4:3 r:1
             | C5:1.5 B4:.5 C5:.5 E5:1 G5:.5 | F#5:2 Eb5:1 C5:1 | D5:1.5 F5:.5 E5:.5 D5:1 C5:.5 | C5:2 r:1 A4:.5 Bb4:.5
             | C5:1.5 A4:.5 F5:1 E5:1 | Eb5:2 C5:1 A4:1 | D5:1.5 C5:.5 D5:.5 F5:1 A5:.5 | F5:1.5 Db5:.5 C5:1 Bb4:1
             | A4:1.5 C5:.5 E5:1 G5:1 | F#5:1.5 E5:.5 D5:1 C5:1 | Bb4:1 D5:1 E5:1 G4:1 | F4:3 r:1';
    // the first time round a breathy flute sings it; the second time the nylon guitar plays it, a celesta under the long notes
    $line($tune, function ($n, $b, $d) use ($L, $human, &$i) {
        $L->pad(hz($n), $b + 0.02, max(0.25, $d * 0.9), $human(0.1, $i++), [1, 0.2, 0.07, 0.025], 0.06, 0.2, 0.0026);
        $L->noise($b + 0.02, 0.08, 0.011, 0.93, 0.15); // a breath at the start of each note
    });
    $line($tune, function ($n, $b, $d) use ($L, $human, $celesta, &$i) {
        $f = hz($n); $L->pluck($f, $b + 0.012, $human(0.4, $i++), 0.56, 0.9975, 0.22, $d >= 2 ? 3.0 : 2.0);
        if ($d >= 2) $L->strike($f * 2, $b + 0.03, $human(0.035, $i), $celesta, -0.4, 0.004, 2.2);
    }, 64);
    // [the guitar's chord, the thumb's root, the thumb's second note]: Fmaj7 Gm7 C9 Am7 D7b9 … Bbmaj7 Bbm6 … F6/9
    $form = [[['A3', 'C4', 'E4'], 'F2', 'C3'], [['A3', 'C4', 'E4'], 'F2', 'C3'], [['F3', 'Bb3', 'D4'], 'G2', 'D3'], [['E3', 'Bb3', 'D4'], 'C3', 'G2'],
        [['G3', 'C4', 'E4'], 'A2', 'E3'], [['F#3', 'C4', 'Eb4'], 'D3', 'A2'], [['F3', 'Bb3', 'D4'], 'G2', 'D3'], [['E3', 'Bb3', 'D4'], 'C3', 'G2'],
        [['A3', 'C4', 'E4'], 'F2', 'C3'], [['Eb3', 'A3', 'C4'], 'F2', 'C3'], [['A3', 'D4', 'F4'], 'Bb2', 'F2'], [['G3', 'Db4', 'F4'], 'Bb2', 'F2'],
        [['G3', 'C4', 'E4'], 'A2', 'E3'], [['F#3', 'C4', 'E4'], 'D3', 'A2'], [['F3', 'Bb3', 'D4'], 'G2', 'C3'], [['A3', 'D4', 'G4'], 'F2', 'C3']];
    for ($bar = 0; $bar < 32; $bar++) {
        [$c, $root, $alt] = $form[$bar % 16]; $b = $bar * 4; $two = $bar >= 16;
        // the bossa clave, over two bars: 1, 2-and, 4 | 2, 3-and
        foreach ($bar % 2 ? [1, 2.5] : [0, 1.5, 3] as $o) {
            $notes = $bar % 16 === 14 && $o >= 2 ? ['E3', 'Bb3', 'D4'] : $c; // Gm7, then C7
            foreach ($notes as $j => $n) $L->pluck(hz($n), $b + $o + $j * 0.007, $human(0.2, $i++), 0.42, 0.9935, -0.3 + $j * 0.12, 0.62);
            $L->strike(1460, $b + $o, $human(0.05, $i++), $rim, 0.3, 0.001, 0.12);
        }
        foreach ([[0, $root, 0.46], [2, $alt, 0.38]] as [$o, $n, $v]) $L->pluck(hz($n), $b + $o, $human($v, $i++), 0.3, 0.9952, -0.08, 1.3);
        foreach ([[0, 0.22], [1.5, 0.08], [2, 0.18], [3.5, 0.07]] as [$o, $v]) $L->kick($b + $o, $v, 92, 46, 0.34);
        foreach (range(0, 15) as $k) $L->noise($b + $k * 0.25, 0.035, $k % 4 === 2 ? 0.03 : ($k % 2 ? 0.014 : 0.02), 0.97, 0.4); // shaker
        $L->noise($b + 0.04, 1.7, $two ? 0.014 : 0.01, 0.72, -0.3); // the brush sweeping
        if ($two) foreach (array_slice($c, 1) as $n) $L->pad(hz($n), $b, 4, 0.006, [1, 0.3, 0.1], 0.9, 1.1, 0.0012); // strings, the second time round
    }
    $L->reverb(0.26, 0.8, 0.42);
    return $L;
};

/* ── Game show (The Know-Me Show): the studio band, horn hits over a funky bass, organ on the off-beats, in F ── */
$tracks['music-gameshow'] = function () use ($line, $human, $celesta): Loop {
    $L = new Loop(124, 64); $i = 0;
    $horn = [[1, 1, 0.34], [2, 0.75, 0.26], [3, 0.55, 0.2], [4, 0.38, 0.15], [5, 0.24, 0.1], [6, 0.14, 0.07], [7, 0.08, 0.05]]; // bright and brassy
    $bass = [[1, 1, 0.24], [2, 0.55, 0.14], [3, 0.3, 0.09], [4, 0.14, 0.06], [5, 0.07, 0.04]];
    $organ = [[1, 1, 0.22], [2, 0.6, 0.2], [3, 0.35, 0.18], [4, 0.25, 0.14], [6, 0.12, 0.1], [8, 0.08, 0.08]]; // short, with a drawbar click
    $line('C5:.5 F5:.5 A5:.5 C6:1 A5:.5 F5:1 | D5:.5 F5:.5 A5:1 G5:.5 F5:.5 D5:1 | Bb4:.5 D5:.5 G5:.5 Bb5:1 A5:.5 G5:1 | E5:.75 G5:.25 C6:1 Bb5:.5 G5:.5 r:1
           | C5:.5 F5:.5 A5:.5 C6:1 D6:.5 C6:1 | A5:.5 F5:.5 D6:1 C6:.5 A5:.5 F5:1 | D5:.5 F5:.5 Bb5:1 A5:.5 Bb5:.5 D6:1 | C6:1.5 G5:.5 E5:1 r:1
           | F5:.75 F5:.25 Bb5:.5 D6:.5 F6:1 D6:1 | E6:.5 D6:.5 C6:.5 G5:.5 E5:1 C6:1 | A5:.75 A5:.25 C6:.5 E6:.5 G6:1 E6:1 | F6:.5 E6:.5 D6:.5 A5:.5 F5:1 r:1
           | G5:.5 Bb5:.5 D6:.5 G6:.5 F6:.5 D6:.5 Bb5:1 | C6:.5 Bb5:.5 G5:.5 E5:.5 C5:1 E5:.5 G5:.5 | A5:1 C6:.5 A5:.5 F6:2 | r:1 G5:.25 A5:.25 Bb5:.25 B5:.25 C6:1 r:1',
        function ($n, $b, $d) use ($L, $horn, $human, &$i) {
            $f = hz($n);
            $L->strike($f, $b, $human(0.28, $i++), $horn, 0.12, 0.01, 1.1);
            $L->pad($f, $b, max(0.2, $d * 0.85), 0.045, [1, 0.62, 0.45, 0.3, 0.18, 0.1], 0.025, 0.1, 0.0028); // the note held, a little vibrato
            $L->strike($f / 2, $b + 0.006, $human(0.1, $i), $horn, -0.35, 0.012, 0.8); // the trombone, an octave down
        });
    $chords = ['F' => ['A3', 'C4', 'F4'], 'Dm7' => ['F3', 'A3', 'C4'], 'Gm7' => ['F3', 'Bb3', 'D4'], 'C7' => ['E3', 'G3', 'Bb3'], 'Bb' => ['F3', 'Bb3', 'D4'], 'C' => ['E3', 'G3', 'C4'], 'Am7' => ['E3', 'G3', 'C4']];
    $form = [['F', 'F2'], ['Dm7', 'D3'], ['Gm7', 'G2'], ['C7', 'C3'], ['F', 'F2'], ['Dm7', 'D3'], ['Bb', 'Bb2'], ['C7', 'C3'],
        ['Bb', 'Bb2'], ['C', 'C3'], ['Am7', 'A2'], ['Dm7', 'D3'], ['Gm7', 'G2'], ['C7', 'C3'], ['F', 'F2'], ['C7', 'C3']];
    foreach ($form as $bar => [$ch, $root]) {
        $b = $bar * 4; $two = $bar >= 8; $c = $chords[$ch]; $r = hz($root);
        // the bass: root and octave, pushed a sixteenth ahead now and then
        foreach ([[0, 1, 0.44], [0.75, 2, 0.26], [1, 1, 0.3], [1.5, 2, 0.34], [2.25, 1, 0.24], [2.5, 1, 0.36], [3, 2, 0.3], [3.5, 1.5, 0.26]] as [$o, $m, $v]) $L->strike($r * $m, $b + $o, $human($v, $i++), $bass, -0.04, 0.003, 0.45);
        // the horns punctuate; busier the second time round
        foreach ($two ? [[0, 0.2], [1.5, 0.15], [3, 0.12], [3.5, 0.17]] : [[0, 0.2], [2.5, 0.14]] as [$o, $v]) foreach ($c as $j => $n) $L->strike(hz($n), $b + $o + $j * 0.005, $human($v, $i++), $horn, -0.4 + $j * 0.4, 0.01, 0.5);
        foreach ([0.5, 1.5, 2.5, 3.5] as $o) foreach ($c as $j => $n) $L->strike(hz($n) * 2, $b + $o, $human(0.045, $i++), $organ, 0.35 - $j * 0.1, 0.004, 0.35);
        foreach ([[0, 0.62], [1.75, 0.3], [2, 0.5], [2.75, 0.22]] as [$o, $v]) $L->kick($b + $o, $v, 150, 46, 0.28);
        foreach ([1, 3] as $o) { $L->noise($b + $o, 0.16, 0.13, 0.62, 0.05); $L->strike(190, $b + $o, 0.11, [[1, 1, 0.06], [1.6, 0.4, 0.03]]); if ($two) foreach ([0, 0.012, 0.026] as $q) $L->noise($b + $o + $q, 0.03, 0.07, 0.85, -0.1); } // snare, and claps the second time
        foreach (range(0, $two ? 15 : 7) as $k) { $s = $two ? 0.25 : 0.5; $L->noise($b + $k * $s, 0.03, fmod($k * $s, 1.0) === 0.5 ? 0.045 : 0.026, 0.97, 0.35); }
        if ($bar % 2) $L->noise($b + 3.5, 0.14, 0.035, 0.95, 0.4); // open hat
        if ($bar % 8 === 0) { $L->noise($b, 1.6, 0.08, 0.93, -0.5); $L->noise($b + 0.005, 1.6, 0.08, 0.93, 0.5); } // crash
        if ($bar % 8 === 7) foreach ([150, 130, 110, 90] as $k => $tf) $L->strike($tf, $b + 3 + $k * 0.25, 0.34, [[1, 1, 0.18], [1.5, 0.3, 0.06]], 0.4 - $k * 0.25); // tom fill
        if ($bar % 4 === 3) foreach (['C6', 'F6', 'A6'] as $k => $n) $L->strike(hz($n), $b + 3.5 + $k * 0.17, 0.07, $celesta, 0.3 - $k * 0.3, 0.003, 1.2); // the ding of a right answer
    }
    $L->reverb(0.18, 0.74, 0.5);
    return $L;
};

/* ── Rain (Sorry Na?): a felt piano at the window in E-flat, a slow 12/8 lilt, rain on the glass; a violin joins the second time ── */
$tracks['music-rain'] = function () use ($piano, $celesta, $line, $human): Loop {
    $L = new Loop(74, 128); $i = 0;
    $sw = fn(float $b): float => floor($b) + (abs(fmod($b, 1.0) - 0.5) < 0.01 ? 2 / 3 : fmod($b, 1.0)); // straight eighths lean into the triplet lilt
    $tune = 'Bb4:1.5 G4:.5 Bb4:1 Eb5:1 | D5:2 C5:1 Bb4:1 | C5:1.5 Bb4:.5 G4:1 Eb5:1 | C5:3 r:1
             | Bb4:1 Eb5:1 G5:1.5 F5:.5 | F5:2 Eb5:1 C5:1 | Eb5:1.5 F5:.5 Eb5:1 B4:1 | Bb4:3 r:1
             | Bb4:1.5 G4:.5 Bb4:1 Eb5:1 | D5:1.5 F5:.5 D5:1 Bb4:1 | Eb5:1.5 D5:.5 C5:1 G5:1 | G5:2 F5:1 Eb5:1
             | F5:1 Ab5:1 G5:1 F5:1 | G5:1.5 F5:.5 D5:1 Bb4:1 | C5:1 Eb5:1 G5:1.5 F5:.5 | F5:2 D5:1 r:1';
    // the first time the piano sings it alone; the second time a violin sings along and the piano doubles it an octave up, softly
    foreach ([0, 64] as $from) $line($tune, function ($n, $b, $d) use ($L, $piano, $human, $sw, $from, &$i) {
        $f = hz($n); $t = $sw($b) + 0.014;
        $L->strike($f, $t, $human($from ? 0.5 : 0.46, $i++), $piano($f), 0.1, 0.006, 3.4);
        if ($from) {
            $L->strike($f * 2, $t + 0.01, $human(0.12, $i), $piano($f * 2), 0.3, 0.006, 2.4);
            $L->pad($f, $t, max(0.3, $d * 0.94), 0.011, [1, 0.46, 0.26, 0.12, 0.05], 0.18, 0.7, 0.0028);
        }
    }, $from);
    // Ebmaj9 Bb/D Cm7 Abmaj7 | Eb/G Fm7 Abm6 Bb7sus | Eb Gm7 Cm7 Ab | Fm7 Gm7 Abmaj7 Bb7, the bass climbing home
    $bars = [['Eb2', 'Bb2', 'G3', 'D4'], ['D2', 'Bb2', 'F3', 'Bb3'], ['C2', 'G2', 'Eb3', 'Bb3'], ['Ab1', 'Eb2', 'C3', 'G3'],
        ['G2', 'Bb2', 'Eb3', 'G3'], ['F2', 'C3', 'Eb3', 'Ab3'], ['Ab1', 'Eb2', 'B2', 'F3'], ['Bb1', 'F2', 'Eb3', 'Ab3'],
        ['Eb2', 'Bb2', 'G3', 'Bb3'], ['G2', 'D3', 'F3', 'Bb3'], ['C2', 'G2', 'Eb3', 'Bb3'], ['Ab1', 'Eb2', 'C3', 'Eb3'],
        ['F2', 'C3', 'Ab3', 'Eb4'], ['G2', 'D3', 'F3', 'Bb3'], ['Ab1', 'Eb2', 'C3', 'G3'], ['Bb1', 'F2', 'D3', 'Ab3']];
    for ($bar = 0; $bar < 32; $bar++) {
        $c = $bars[$bar % 16]; $b = $bar * 4; $two = $bar >= 16;
        // the left hand rocks in triplets: a low note on each beat, then the two upper notes, like drops running down glass
        for ($k = 0; $k < 4; $k++) foreach ([[0, $k === 0 ? 0 : 1, $k === 0 ? 0.32 : ($k === 2 ? 0.17 : 0.13)], [1 / 3, 2, 0.11], [2 / 3, 3, 0.1]] as [$o, $idx, $v]) {
            $f = hz($c[$idx]); $L->strike($f, $b + $k + $o + 0.005 * (($k + $idx) % 3), $human($v, $i++), $piano($f), -0.3 + 0.1 * $idx, 0.007, 3.0);
        }
        if ($two) $L->pad(hz($c[0]) * 2, $b, 4, 0.016, [1, 0.5, 0.22, 0.1], 0.9, 1.4, 0.0022); // a cello under it, the second time
        // rain: a soft hiss that never stops, single drops ticking on the glass
        for ($q = 0; $q < 16; $q++) $L->noise($b + $q * 0.25 + 0.04 * $human(1, $i++), 0.62, 0.0052, 0.958, ($q % 2 ? 0.35 : -0.35));
        for ($q = 0; $q < 22; $q++) { $at = $b + $human(4, $i++) * 0.92 - 0.08 * ($q % 3); $L->noise(max(0, $at), 0.014, 0.012 + 0.016 * $human(1, $i++), 0.86, $human(1.6, $i++) - 0.8); }
        // now and then a drip off the gutter rings like glass
        if ($bar % 2 === 1 || $two) { $n = ['Eb6', 'G6', 'Bb6', 'F6', 'C7', 'Bb5'][($bar * 7) % 6]; $L->strike(hz($n), $b + 1.25 + ($bar % 3) * 0.66, $human($two ? 0.05 : 0.035, $i++), $celesta, 0.6 - ($bar % 5) * 0.3, 0.002, 1.8); }
    }
    $L->reverb(0.42, 0.86, 0.5);
    return $L;
};

/* ── Love lab (Kilig Scanner): soft synthwave in A minor; a heartbeat, then a sequencer, a monitor's ping every two bars, a plucked lead the second half ── */
$tracks['music-lab'] = function () use ($line, $human): Loop {
    $L = new Loop(96, 128); $i = 0;
    $saw = [[1, 1, 0.22], [2, 0.5, 0.14], [3, 0.33, 0.1], [4, 0.25, 0.07], [5, 0.2, 0.05], [6, 0.16, 0.04], [7, 0.12, 0.03]];
    $sub = [[1, 1, 0.42], [2, 0.3, 0.18], [3, 0.1, 0.08]];
    $lead = [[1, 1, 0.9], [2, 0.12, 0.5], [3, 0.3, 0.45], [5, 0.14, 0.3], [7, 0.06, 0.2]];
    $ping = [[1, 1, 1.4], [2.76, 0.18, 0.5]];
    // Am9 Fmaj7 Cmaj7 G6, two bars each: [the bass note, the notes the sequencer climbs]
    $form = [['A1', ['A3', 'C4', 'E4', 'G4', 'B4']], ['F1', ['F3', 'A3', 'C4', 'E4', 'G4']], ['C2', ['G3', 'C4', 'E4', 'G4', 'B4']], ['G1', ['G3', 'B3', 'D4', 'E4', 'A4']]];
    for ($bar = 0; $bar < 32; $bar++) {
        [$root, $arp] = $form[intdiv($bar, 2) % 4]; $b = $bar * 4; $r = hz($root); $drums = $bar >= 4;
        // the monitor: a ping every two bars; a heartbeat alone under the first four
        if ($bar % 2 === 0) $L->strike(1760, $b, $human(0.05, $i++), $ping, 0.5 - ($bar % 4) * 0.5, 0.002, 2.4);
        if (!$drums) foreach ([[0, 0.32], [0.38, 0.22], [2, 0.3], [2.38, 0.2]] as [$o, $v]) $L->kick($b + $o, $v, 90, 40, 0.3);
        // the sequencer: sixteenths up and down the chord, brighter on the beat, jumping an octave in the last quarter
        if ($bar >= 2) foreach ([0, 1, 2, 3, 4, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1] as $k => $idx) {
            $f = hz($arp[$idx]) * ($bar >= 24 && $k % 8 === 4 ? 2 : 1);
            $L->strike($f, $b + $k * 0.25, $human($k % 4 === 0 ? 0.09 : 0.055, $i++), $saw, $k % 2 ? 0.45 : -0.45, 0.003, 0.5);
        }
        if ($bar % 2 === 0) foreach (array_slice($arp, 0, 3) as $n) $L->pad(hz($n), $b, 8, 0.012, [1, 0.42, 0.2, 0.08], 1.2, 1.6, 0.0022);
        if ($drums) {
            foreach ([[0, 1, 0.5], [0.75, 1, 0.3], [1.5, 2, 0.32], [2, 1, 0.44], [2.75, 1, 0.28], [3.5, 2, 0.3]] as [$o, $m, $v]) $L->strike($r * $m, $b + $o, $human($v, $i++), $sub, 0, 0.004, 0.42);
            foreach ($bar % 4 === 3 ? [0, 1.5, 2, 2.75] : [0, 2, 2.75] as $o) $L->kick($b + $o, 0.62, 140, 44, 0.3);
            foreach ([1, 3] as $o) { $L->noise($b + $o, 0.18, 0.11, 0.6, 0.08); $L->noise($b + $o + 0.01, 0.06, 0.06, 0.85, -0.1); $L->strike(200, $b + $o, 0.08, [[1, 1, 0.05], [1.5, 0.4, 0.03]]); }
            foreach (range(0, 7) as $k) $L->noise($b + $k * 0.5, 0.03, $k % 2 ? 0.032 : 0.022, 0.97, 0.3);
            $L->noise($b + 3.5, 0.16, 0.03, 0.95, -0.3); // open hat
        }
    }
    // the lead, the second half: it hesitates, then says it
    $line('E5:.75 D5:.25 C5:.5 D5:.5 E5:2 | r:.5 E5:.5 G5:.5 A5:.5 G5:1 E5:1 | C5:.75 D5:.25 E5:.5 G5:.5 E5:1.5 D5:.5 | D5:2 r:2
         | E5:.75 D5:.25 C5:.5 D5:.5 E5:2 | r:.5 E5:.5 G5:.5 A5:.5 B5:1 A5:1 | G5:.75 E5:.25 D5:.5 E5:.5 G5:1 A5:1 | A5:3 r:1
         | C6:.75 B5:.25 A5:.5 G5:.5 A5:2 | r:.5 A5:.5 G5:.5 E5:.5 G5:1 A5:1 | E5:.75 G5:.25 A5:.5 C6:.5 B5:1.5 G5:.5 | A5:2 r:2
         | C6:.75 B5:.25 A5:.5 G5:.5 E5:2 | r:.5 D5:.5 E5:.5 G5:.5 A5:1 G5:1 | E5:.75 D5:.25 C5:.5 D5:.5 E5:1 D5:1 | A4:3 r:1',
        function ($n, $b, $d) use ($L, $lead, $human, &$i) {
            $f = hz($n); $L->strike($f, $b, $human(0.16, $i++), $lead, 0.08, 0.012, max(0.4, $d * 0.39 + 0.3));
            $L->strike($f * 2, $b + 0.02, $human(0.03, $i), $lead, -0.3, 0.012, 0.6);
        }, 64);
    $L->reverb(0.3, 0.82, 0.45);
    return $L;
};

/* ── Skyline (Fly With Me): a night-flight lounge, Rhodes and vibes over brushed drums, in E-flat; the cabin chime once a loop ── */
$tracks['music-skyline'] = function () use ($line, $human, $celesta): Loop {
    $L = new Loop(92, 128); $i = 0;
    $sw = fn(float $b) => abs($b - floor($b) - 0.5) < 1e-6 ? $b + 0.1 : $b; // a lazy lilt on the off-beats
    $vibes = [[1, 1, 2.4], [3.98, 0.32, 0.8], [9.9, 0.07, 0.22]];
    $rhodes = [[1, 1, 1.8], [2, 0.2, 0.7], [3, 0.06, 0.35], [7.1, 0.05, 0.06], [14.2, 0.025, 0.03]];
    $rim = [[1, 1, 0.022], [1.47, 0.55, 0.016], [2.63, 0.28, 0.012]];
    $tune = 'r:1 G4:.5 Bb4:.5 D5:1.5 C5:.5 | Bb4:2 r:.5 G4:.5 Bb4:.5 D5:.5 | Eb5:1 D5:.5 C5:.5 Ab4:1 G4:1 | F4:3 r:1
             | r:.5 D5:.5 F5:.5 D5:.5 Bb4:1 A4:.5 Bb4:.5 | Db5:1 E5:.5 G5:.5 Bb5:1.5 G5:.5 | Ab5:1.5 G5:.5 Eb5:1 C5:1 | Eb5:3 r:1
             | r:.5 C5:.5 Eb5:.5 G5:.5 G5:1 F5:.5 Eb5:.5 | F5:1.5 Eb5:.5 B4:1 Ab4:1 | Bb4:1 D5:1 F5:1.5 D5:.5 | E5:2 r:.5 G4:.5 Bb4:.5 D5:.5
             | Eb5:1.5 C5:.5 Ab4:1 G4:.5 Ab4:.5 | G4:1 F4:1 D4:1 F4:1 | G4:3 r:1 | r:2 F4:.5 G4:.5 Bb4:1';
    // the first time round the vibes sing it; the second time a soft flute takes it, the vibes an octave up under the long notes
    $line($tune, function ($n, $b, $d) use ($L, $vibes, $human, $sw, &$i) { $L->strike(hz($n), $sw($b) + 0.01, $human(0.38, $i++), $vibes, 0.24, 0.003, 4.0); });
    $line($tune, function ($n, $b, $d) use ($L, $vibes, $human, $sw, &$i) {
        $L->pad(hz($n), $sw($b) + 0.02, max(0.25, $d * 0.9), $human(0.09, $i++), [1, 0.22, 0.07, 0.025], 0.06, 0.22, 0.0028);
        $L->noise($sw($b) + 0.02, 0.07, 0.009, 0.93, 0.18); // a breath at the start of each note
        if ($d >= 1.5) $L->strike(hz($n) * 2, $sw($b) + 0.03, $human(0.1, $i), $vibes, -0.35, 0.003, 3.0);
    }, 64);
    // [the Rhodes voicing, the bass's root, its fifth]: Ebmaj9 Cm9 Fm9 Bb13 | Gm7 C7b9 Fm9 Bb7sus | Abmaj7 Db9 Gm7 C9 | Fm9 Bb13 Ebmaj9 Bb7sus
    $form = [[['G3', 'Bb3', 'D4', 'F4'], 'Eb2', 'Bb2'], [['Eb3', 'G3', 'Bb3', 'D4'], 'C3', 'G2'], [['Ab3', 'C4', 'Eb4', 'G4'], 'F2', 'C3'], [['Ab3', 'D4', 'G4'], 'Bb2', 'F2'],
        [['F3', 'Bb3', 'D4'], 'G2', 'D3'], [['E3', 'Bb3', 'Db4'], 'C3', 'G2'], [['Ab3', 'C4', 'Eb4', 'G4'], 'F2', 'C3'], [['Ab3', 'C4', 'Eb4', 'F4'], 'Bb2', 'F2'],
        [['G3', 'C4', 'Eb4'], 'Ab2', 'Eb3'], [['F3', 'B3', 'Eb4'], 'Db3', 'Ab2'], [['F3', 'Bb3', 'D4'], 'G2', 'D3'], [['E3', 'Bb3', 'D4'], 'C3', 'G2'],
        [['Ab3', 'C4', 'Eb4', 'G4'], 'F2', 'C3'], [['Ab3', 'D4', 'G4'], 'Bb2', 'F2'], [['G3', 'Bb3', 'D4', 'F4'], 'Eb2', 'Bb2'], [['Ab3', 'C4', 'Eb4', 'F4'], 'Bb2', 'F2']];
    for ($bar = 0; $bar < 32; $bar++) {
        [$c, $root, $alt] = $form[$bar % 16]; $b = $bar * 4; $two = $bar >= 16;
        foreach ([[0, 0.2], [1.5, 0.13], [3.5, 0.1]] as [$o, $v]) foreach ($c as $j => $n) $L->strike(hz($n), $sw($b + $o) + $j * 0.009, $human($v, $i++), $rhodes, -0.28 + $j * 0.09, 0.004, $o ? 1.4 : 2.8);
        foreach ([[0, $root, 0.5, 1], [2, $alt, 0.4, 1], [3.5, $root, 0.24, 2]] as [$o, $n, $v, $oct]) $L->pluck(hz($n) * $oct, $sw($b + $o) + 0.004, $human($v, $i++), 0.24, 0.9955, -0.05, 1.3);
        foreach ($bar % 4 === 3 ? [[0, 0.24], [2.5, 0.12], [3.75, 0.08]] : [[0, 0.24], [2.5, 0.12]] as [$o, $v]) $L->kick($sw($b + $o), $v, 84, 44, 0.32);
        foreach ([1, 3] as $o) { $L->strike(1460, $b + $o, $human(0.06, $i++), $rim, 0.18, 0.001, 0.12); $L->noise($b + $o, 0.06, 0.02, 0.88, 0.18); } // the cross-stick
        foreach (range(0, 7) as $k) $L->noise($sw($b + $k * 0.5), 0.03, $k % 2 ? 0.012 : 0.018, 0.97, 0.38); // the hi-hat
        $L->noise($b + 0.04, 1.8, $two ? 0.012 : 0.009, 0.72, -0.3); // the brush sweeping
        if ($two) foreach (array_slice($c, 0, 3) as $n) $L->pad(hz($n), $b, 4, 0.005, [1, 0.3, 0.1], 0.9, 1.1, 0.0012); // strings, the second time round
    }
    // the cabin chime, bing-bong, in the melody's rest just before the loop starts again
    foreach ([[124, 'F6', 0.2], [124.8, 'C6', 0.18]] as [$b, $n, $v]) $L->strike(hz($n), $b, $v, $celesta, 0.1, 0.003, 3.0);
    $L->reverb(0.27, 0.82, 0.42);
    return $L;
};

/* ── Fortune tent (Basahan Kita): D harmonic minor, a harp rippling in triplets over a low drone, glass bells, a frame drum;
      a viola sings the melody from bar 9, the second time an octave up with a cello under it ── */
$tracks['music-mystic'] = function () use ($celesta, $line, $human): Loop {
    $L = new Loop(72, 128); $i = 0;
    // Dm, Bb, Gm, A (the harmonic minor's major V, with its C sharp), two bars each: the notes the harp ripples through
    $form = [['D3', 'A3', 'D4', 'F4', 'A4', 'D5', 'F5'], ['Bb2', 'F3', 'Bb3', 'D4', 'F4', 'Bb4', 'D5'], ['G2', 'D3', 'G3', 'Bb3', 'D4', 'G4', 'Bb4'], ['A2', 'E3', 'A3', 'C#4', 'E4', 'A4', 'C#5']];
    $ripple = [0, 2, 4, 6, 5, 3, 1, 3, 5, 6, 4, 2];
    $glass = [[1, 1, 2.2], [2.76, 0.22, 0.7], [5.4, 0.08, 0.3]];
    for ($bar = 0; $bar < 32; $bar++) {
        $c = $form[intdiv($bar, 2) % 4]; $b = $bar * 4; $full = $bar >= 8 && $bar < 30;
        // the harp: twelve notes a bar, up and back, the top note of each turn a little louder
        foreach ($ripple as $k => $idx) {
            $f = hz($c[$idx]); $v = ($idx >= 5 ? 0.3 : 0.22) * ($bar >= 28 ? 0.8 : 1);
            $L->pluck($f, $b + $k / 3 + 0.004 * ($k % 3), $human($v, $i++), 0.45 + 0.05 * ($idx % 3), 0.9965, -0.45 + 0.13 * $idx, 2.4);
        }
        // the drone: D and A, never quite stopping; the bass of the chord in a low cello when the tune is on
        if ($bar % 8 === 0) foreach (['D2', 'A2'] as $q => $n) $L->pad(hz($n), $b, 32, $q ? 0.0085 : 0.012, [1, 0.55, 0.34, 0.2, 0.1], 3.2, 3.6, 0.0016);
        if ($full && $bar % 2 === 0) $L->pad($c[0][0] === 'D' ? hz($c[0]) / 2 : hz($c[0]), $b, 8, 0.011, [1, 0.5, 0.24, 0.1], 1.1, 1.6, 0.0024);
        // glass bells: once every two bars, a high note of the chord, left then right
        if ($bar % 2 === 0) $L->strike(hz($c[5]) * 2, $b + ($bar % 4 ? 2.66 : 0.02), $human(0.06, $i++), $glass, $bar % 4 ? 0.55 : -0.55, 0.002, 3.4);
        if ($bar % 4 === 3) $L->strike(hz($c[6]) * 2, $b + 3.33, $human(0.035, $i++), $celesta, 0.3, 0.002, 2.2);
        // a frame drum, felt more than heard, and finger cymbals on two and four while the tune plays
        if ($bar >= 4) { $L->kick($b, 0.26, 96, 52, 0.5); $L->kick($b + 2.66, 0.14, 110, 60, 0.36); }
        if ($full) foreach ([1, 3] as $o) { $L->noise($b + $o, 0.32, 0.016, 0.965, $o === 1 ? -0.3 : 0.3); $L->strike(2637, $b + $o, 0.012, [[1, 1, 0.6], [1.41, 0.6, 0.5], [2.03, 0.3, 0.3]], $o === 1 ? -0.3 : 0.3); }
    }
    // the tune on a viola (bars 9 to 24), then its second half again an octave up (bars 25 to 32)
    $tune = 'A4:3 Bb4:1 | A4:2 F4:1 D4:1 | F4:2 G4:1 F4:1 | D4:3 r:1 | G4:2 A4:1 Bb4:1 | D5:2 C5:1 Bb4:1 | A4:3 G4:.5 F4:.5 | E4:2 C#5:2
           | D5:3 E5:1 | F5:2 E5:1 D5:1 | D5:2 Bb4:1 C5:1 | D5:3 r:1 | Bb4:2 A4:1 G4:1 | Bb4:2 D5:2 | C#5:3 D5:.5 E5:.5 | A4:4';
    $half = 'D5:3 E5:1 | F5:2 E5:1 D5:1 | D5:2 Bb4:1 C5:1 | D5:3 r:1 | Bb4:2 A4:1 G4:1 | Bb4:2 D5:2 | C#5:3 D5:.5 E5:.5 | A4:4';
    foreach ([[$tune, 32, 1, 0.013], [$half, 96, 2, 0.0095]] as [$score, $from, $oct, $vel]) $line($score, function ($n, $b, $d) use ($L, $oct, $vel) {
        $f = hz($n) * $oct; $L->pad($f, $b + 0.02, max(0.35, $d * 0.95), $vel, [1, 0.55, 0.36, 0.2, 0.12, 0.06], 0.22, 0.8, 0.0034);
    }, $from);
    $L->reverb(0.46, 0.9, 0.42);
    return $L;
};

/* ── Showdown (Asaran Arena): a cheeky arcade-sports funk in D. Slap bass, claps and a cowbell, brass stabs that answer
   a whistled tune, like the band of a game show where nobody really gets hurt ── */
$tracks['music-showdown'] = function () use ($line, $human): Loop {
    $L = new Loop(116, 128); $i = 0;
    $whistle = [[1, 1, 0.42], [2, 0.05, 0.2], [3, 0.025, 0.1]];
    $brass = [[1, 1, 0.2], [2, 0.65, 0.15], [3, 0.45, 0.11], [4, 0.3, 0.08], [5, 0.18, 0.06], [6, 0.1, 0.05]];
    $clav = [[1, 1, 0.5], [2, 0.42, 0.26], [3, 0.2, 0.14], [4, 0.12, 0.08], [6, 0.05, 0.04]];
    $tune = function ($n, $b, $d) use ($L, $whistle, $human, &$i) {
        $f = hz($n); $L->strike($f, $b, $human(0.26, $i++), $whistle, 0.18, 0.02, min(2.4, $d * 0.6 + 0.25), 0.0012);
    };
    $A = 'A4:.5 D5:.5 F#5:.5 A5:.5 r:.5 F#5:.25 G5:.25 A5:1 | B5:.5 A5:.5 F#5:.5 D5:.5 E5:1 r:1 | G5:.5 B5:.5 D6:.5 B5:.5 A5:.5 G5:.5 F#5:.5 E5:.5 | E5:1.5 F#5:.25 E5:.25 C#5:1 r:1
         | A4:.5 D5:.5 F#5:.5 A5:.5 r:.5 F#5:.25 G5:.25 A5:1 | D6:.5 C#6:.5 B5:.5 A5:.5 B5:1 r:1 | G5:.5 F#5:.5 E5:.5 D5:.5 E5:.5 F#5:.5 G5:.5 E5:.5 | D5:2 r:2';
    $line($A, $tune);
    $line('F#5:.5 F#5:.5 r:.5 D5:.5 F#5:1 r:1 | G5:.5 G5:.5 r:.5 B5:.5 G5:1 r:1 | A5:.5 F#5:.5 D5:.5 F#5:.5 A5:1 r:1 | E5:.5 F#5:.5 G5:.5 A5:.5 B5:1 C#6:1
          | D6:.5 D6:.5 r:.5 B5:.5 F#5:1 r:1 | G5:.5 G5:.5 r:.5 D6:.5 B5:1 r:1 | B5:.5 A5:.5 G5:.5 E5:.5 G5:1 B5:1 | A5:3 r:1', $tune, 32);
    $line($A, $tune, 64);
    $line($A, function ($n, $b, $d) use ($L, $brass, $human, &$i) { $L->strike(hz($n) / 2, $b, $human(0.12, $i++), $brass, -0.3, 0.012, min(1.6, $d * 0.7 + 0.1)); }, 64); // the brass doubles it
    $line('D6:1 B5:.5 G5:.5 B5:1 D6:1 | C#6:1 A5:.5 E5:.5 A5:1 C#6:1 | A5:.5 B5:.5 C#6:.5 A5:.5 F#5:1 E5:1 | F#5:.5 D5:.5 B4:1 D5:1 F#5:1
          | D6:1 B5:.5 G5:.5 B5:1 D6:1 | E6:1 C#6:.5 A5:.5 E5:1 G5:1 | F#5:.5 E5:.5 D5:.5 E5:.5 F#5:.5 A5:.5 D6:1 | D6:2 r:2', $tune, 96);
    $chords = ['D' => ['F#3', 'A3', 'D4'], 'G' => ['G3', 'B3', 'D4'], 'Bm' => ['F#3', 'B3', 'D4'], 'A' => ['E3', 'A3', 'C#4'], 'A7' => ['E3', 'G3', 'C#4'], 'Em' => ['E3', 'G3', 'B3'], 'F#m' => ['F#3', 'A3', 'C#4']];
    $roots = ['D' => 'D2', 'G' => 'G2', 'Bm' => 'B1', 'A' => 'A1', 'A7' => 'A1', 'Em' => 'E2', 'F#m' => 'F#2'];
    $form = ['D', 'D', 'G', 'A', 'D', 'D', 'G', 'A7', 'Bm', 'G', 'D', 'A', 'Bm', 'G', 'Em', 'A7', 'D', 'D', 'G', 'A', 'D', 'D', 'G', 'A7', 'G', 'A', 'F#m', 'Bm', 'G', 'A', 'D', 'D'];
    foreach ($form as $bar => $ch) {
        $b = $bar * 4; $sec = intdiv($bar, 8); $full = $sec >= 2;
        $r = hz($roots[$ch]);
        // slap bass: the root, a popped octave, the fifth, a walk back
        foreach ([[0, 1, 0.55], [0.75, 2, 0.36], [1.5, 1, 0.42], [2, 1.5, 0.4], [2.75, 2, 0.34], [3.25, 1, 0.3], [3.5, 1.5, 0.34]] as [$o, $m, $v])
            $L->pluck($r * $m, $b + $o, $human($v, $i++), $m > 1.6 ? 0.85 : 0.6, 0.985, -0.05, 0.5);
        // clav stabs on the offbeats, brass stabs that answer in the second half
        foreach ([0.5, 1.5, 2.5, 3.5] as $o) foreach ($chords[$ch] as $j => $n) $L->strike(hz($n) * 2, $b + $o + $j * 0.003, $human(0.07, $i++), $clav, 0.3, 0.002, 0.22);
        if ($sec === 1 || $full) foreach ($bar % 2 ? [[2.5, 0.16], [3, 0.2]] : [[1.5, 0.14]] as [$o, $v]) foreach ($chords[$ch] as $j => $n) $L->strike(hz($n), $b + $o + $j * 0.004, $human($v, $i++), $brass, -0.35, 0.01, 0.4);
        // drums: a funk kick, snare and claps on 2 and 4, sixteenth hats, the cowbell when it gets cheeky
        foreach ([0, 1.75, 2.5] as $o) $L->kick($b + $o, 0.6, 150, 46, 0.28);
        if ($bar % 2) $L->kick($b + 3.25, 0.42, 150, 46, 0.24);
        foreach ([1, 3] as $o) {
            $L->noise($b + $o, 0.15, 0.15, 0.6, 0.05); $L->strike(200, $b + $o, 0.11, [[1, 1, 0.05], [1.6, 0.4, 0.03]]);
            if ($bar >= 8) foreach ([0, 0.012, 0.027] as $q) $L->noise($b + $o + $q, 0.03, 0.07, 0.85, -0.1);
        }
        $L->noise($b + 2.75, 0.05, 0.035, 0.7, 0.05); // a ghost note
        foreach (range(0, 15) as $k) $L->noise($b + $k * 0.25, 0.028, $k % 2 ? 0.016 : 0.03, 0.97, 0.35);
        $L->noise($b + 3.5, 0.14, 0.03, 0.95, 0.4); // open hat
        if ($sec === 1 || $sec === 3) foreach ([0.5, 1.5, 2.5, 3.5] as $o) $L->strike(587, $b + $o, $human(0.05, $i++), [[1, 1, 0.07], [1.48, 0.55, 0.05]], 0.45);
        if ($bar % 8 === 0) { $L->noise($b, 1.6, 0.08, 0.93, -0.5); $L->noise($b + 0.005, 1.6, 0.08, 0.93, 0.5); } // crash
        if ($bar % 8 === 7) foreach ([200, 165, 135, 110] as $k => $tf) $L->strike($tf, $b + 3 + $k * 0.25, 0.3, [[1, 1, 0.16], [1.5, 0.3, 0.06]], 0.4 - $k * 0.25); // tom fill
    }
    $L->reverb(0.16, 0.7, 0.45);
    return $L;
};

/* ── Mehppy Birthday: Happy Birthday (Mildred and Patty Hill, 1893; public domain) sung by a choir of goats. A village
   band in 3/4: an oom-pah tuba, a banjo on the off-beats, claps and a glockenspiel. One goat sings, then two in
   thirds, they all shout MEH, and the last verse goes up a key with the papa goat an octave down ── */
$tracks['music-goats'] = function () use ($human): Loop {
    $L = new Loop(112, 96); $i = 0;
    $tuba = [[1, 1, 0.45], [2, 0.55, 0.3], [3, 0.25, 0.2], [4, 0.1, 0.15]];
    $glock = [[1, 1, 0.8], [2.76, 0.4, 0.35], [5.4, 0.18, 0.18]];
    $mel = [['F4', .75], ['F4', .25], ['G4', 1], ['F4', 1], ['Bb4', 1], ['A4', 2], ['F4', .75], ['F4', .25], ['G4', 1], ['F4', 1], ['C5', 1], ['Bb4', 2],
        ['F4', .75], ['F4', .25], ['F5', 1], ['D5', 1], ['Bb4', 1], ['A4', 1], ['G4', 1], ['Eb5', .75], ['Eb5', .25], ['D5', 1], ['Bb4', 1], ['C5', 1], ['Bb4', 3]];
    $third = ['F4' => 'D4', 'G4' => 'Eb4', 'A4' => 'F4', 'Bb4' => 'G4', 'C5' => 'A4', 'D5' => 'Bb4', 'Eb5' => 'C5', 'F5' => 'D5'];
    $chords = ['Bb' => ['Bb2', ['D4', 'F4', 'Bb4']], 'F7' => ['F2', ['Eb4', 'F4', 'A4']], 'Bb7' => ['Bb2', ['Ab3', 'D4', 'F4']], 'Eb' => ['Eb2', ['Eb4', 'G4', 'Bb4']], 'F' => ['F2', ['C4', 'F4', 'A4']]];
    $verseBars = ['Bb', 'F7', 'F7', 'Bb', 'Bb7', 'Eb', 'Bb|F7', 'Bb'];
    $up = fn (float $hz, int $semi) => $hz * 2 ** ($semi / 12);
    // the band: one bar of oom-pah (tuba on 1, banjo on 2 and 3), claps when it gets going
    $bar = function (float $b, string $ch, int $semi, bool $claps) use ($L, $tuba, $chords, $up, $human, &$i) {
        [$c1, $c2] = array_pad(explode('|', $ch), 2, null);
        foreach ([0, 1, 2] as $k) {
            [$root, $tones] = $chords[$k === 2 && $c2 ? $c2 : $c1];
            if ($k === 0) $L->strike($up(hz($root), $semi), $b, $human(0.42, $i++), $tuba, -0.05, 0.012, 0.7);
            else foreach ($tones as $j => $n) $L->pluck($up(hz($n), $semi), $b + $k + $j * 0.012, $human(0.13, $i++), 0.85, 0.982, 0.3, 0.5);
        }
        $L->kick($b, 0.32, 120, 50, 0.22);
        if ($claps) foreach ([1, 2] as $k) { $L->noise($b + $k, 0.06, 0.11, 0.62, 0.1); $L->noise($b + $k + 0.012, 0.05, 0.06, 0.7, -0.1); }
        $L->noise($b + 1.5, 0.03, 0.025, 0.95, 0.4); $L->noise($b + 2.5, 0.03, 0.025, 0.95, 0.4);
    };
    // one verse of goats from its pick-up beat; $voices: [semitones off the tune, which notes (lead | third), octave, flutter, pan, level]
    $verse = function (float $at, int $semi, array $voices, bool $last) use ($L, $mel, $third, $up, $human, &$i) {
        $b = $at;
        foreach ($mel as $k => [$n, $d]) {
            $dur = $k === count($mel) - 1 && !$last ? 2.0 : $d;
            foreach ($voices as [$which, $oct, $flutter, $pan, $lvl]) {
                $note = $which === 'third' ? $third[$n] : $n;
                $L->bleat($up(hz($note), $semi) * 2 ** $oct, $b, max(0.22, $dur * 0.92), $human($lvl, $i++), $pan, $flutter, 0.48);
            }
            $b += $d;
        }
    };
    foreach (['Bb', 'F7', 'Bb', 'F7'] as $k => $ch) $bar($k * 3, $ch, 0, false); // the intro
    $L->bleat(hz('F4'), 3, 0.6, 0.16, -0.35, 12); $L->bleat(hz('Bb4'), 9, 0.6, 0.16, 0.35, 14); // two goats clear their throats
    foreach ([0, 1, 2] as $v) {
        $semi = $v === 2 ? 2 : 0; $start = [12, 36, 66][$v];
        foreach ($verseBars as $k => $ch) $bar($start + $k * 3, $ch, $semi, $v > 0);
        $voices = [[['lead', 0, 11, 0.0, 0.17]], [['lead', 0, 11, -0.25, 0.15], ['third', 0, 13, 0.3, 0.11]], [['lead', 0, 11, -0.2, 0.15], ['third', 0, 13, 0.3, 0.1], ['lead', -1, 8.5, 0.05, 0.12]]][$v];
        $verse($start - 1, $semi, $voices, $v === 2);
    }
    // the second verse's glockenspiel, the last verse's glockenspiel an octave up
    foreach ([[35, 0, 1], [65, 2, 2]] as [$at, $semi, $oct]) { $b = $at; foreach ($mel as [$n, $d]) { $L->strike($up(hz($n), $semi) * 2 ** $oct, $b, $human(0.06, $i++), $glock, 0.4, 0.002, 1.2); $b += $d; } }
    // the break: everyone shouts MEH, the drums fill
    foreach ([[60, 'Bb4', -0.4], [61.5, 'D5', 0.4], [63, 'F5', 0.0]] as [$at, $n, $pan]) { $L->bleat(hz($n), $at, 0.9, 0.2, $pan, 15, 0.55); $L->bleat(hz($n) / 2, $at, 0.9, 0.12, -$pan, 9, 0.5); }
    foreach ([60, 63] as $b) $bar($b, 'Bb', 0, true);
    foreach ([[64, 200], [64.25, 170], [64.5, 140], [64.75, 115]] as [$b, $tf]) $L->strike($tf, $b, 0.3, [[1, 1, 0.16], [1.5, 0.3, 0.06]], 0.3);
    // the end: the band's stab and one long MEEEH
    foreach ($chords['Bb'][1] as $n) $L->pluck($up(hz($n), 2), 90, 0.2, 0.9, 0.99, 0.2, 1.2);
    $L->strike($up(hz('Bb1'), 2), 90, 0.5, $tuba, 0, 0.01, 1.4); $L->kick(90, 0.5, 120, 45, 0.4);
    $L->bleat($up(hz('Bb4'), 2), 90, 3.2, 0.18, 0.0, 12, 0.55); $L->bleat($up(hz('D5'), 2), 90.1, 3.0, 0.12, 0.35, 15, 0.55);
    $L->reverb(0.18, 0.72, 0.4);
    return $L;
};

/* ── Meme Tayo: a goofy pizzicato bop in C, 116 BPM. Plucked strings tiptoe, a bassoon waddles, a whistle and a
   glockenspiel answer, finger snaps and boom-bap drums, and a deep boom at the end of every eight bars ── */
$tracks['music-meme'] = function () use ($line, $human): Loop {
    $L = new Loop(116, 96); $i = 0;
    $bassoon = [[1, 1, 0.3], [2, 0.75, 0.26], [3, 0.6, 0.2], [4, 0.32, 0.15], [5, 0.22, 0.12]];
    $glock = [[1, 1, 0.8], [2.76, 0.42, 0.35], [5.4, 0.2, 0.18]];
    $whistle = [[1, 1, 0.45], [2, 0.05, 0.2], [3, 0.02, 0.1]];
    $pizz = function ($n, $b, $d) use ($L, $human, &$i) { $L->pluck(hz($n), $b, $human(0.3, $i++), 0.72, 0.984, 0.15, 0.45); };
    $A = 'C5:.5 r:.5 E5:.5 r:.5 G5:.5 A5:.5 G5:.5 r:.5 | F5:.5 r:.5 D5:.5 r:.5 B4:.5 C5:.5 D5:1 | E5:.5 r:.5 G5:.5 r:.5 C6:.5 B5:.5 A5:.5 G5:.5 | F#5:.5 G5:.5 r:1 G4:1 r:1
          | C5:.5 r:.5 E5:.5 r:.5 G5:.5 A5:.5 Bb5:.5 r:.5 | A5:.5 F5:.5 D5:.5 F5:.5 A5:1 G5:1 | F5:.5 E5:.5 D5:.5 C5:.5 B4:.5 G4:.5 A4:.5 B4:.5 | C5:1 r:1 C4:1 r:1';
    $B = 'E5:1.5 D5:.5 C5:1 G4:1 | A4:.5 B4:.5 C5:.5 D5:.5 E5:2 | F5:1.5 E5:.5 D5:1 A4:1 | B4:.5 C5:.5 D5:.5 E5:.5 F5:2 | G5:1.5 F5:.5 E5:1 C5:1 | A5:1 G5:.5 F5:.5 E5:1 D5:1
          | C5:.5 D5:.5 E5:.5 G5:.5 F5:.5 D5:.5 B4:.5 G4:.5 | C5:2 r:2';
    $line($A, $pizz, 0);
    $line($B, function ($n, $b, $d) use ($L, $whistle, $human, &$i) { $L->strike(hz($n) * 2, $b, $human(0.2, $i++), $whistle, 0.2, 0.03, min(2.0, $d * 0.8 + 0.2), 0.0015); }, 32);
    $line($A, $pizz, 64);
    $line($A, function ($n, $b, $d) use ($L, $glock, $human, &$i) { $L->strike(hz($n) * 2, $b, $human(0.08, $i++), $glock, 0.45, 0.002, 1.0); }, 64);
    $chords = ['C' => ['C2', ['E4', 'G4', 'C5']], 'G7' => ['G1', ['F4', 'G4', 'B4']], 'G' => ['G1', ['D4', 'G4', 'B4']], 'C7' => ['C2', ['E4', 'Bb4', 'C5']], 'F' => ['F1', ['F4', 'A4', 'C5']],
        'Am' => ['A1', ['E4', 'A4', 'C5']], 'Dm' => ['D2', ['F4', 'A4', 'D5']], 'E7' => ['E2', ['E4', 'G#4', 'D5']]];
    $form = ['C', 'G7', 'C', 'G', 'C7', 'F', 'G7', 'C', 'C', 'Am', 'Dm', 'G7', 'E7', 'F', 'G7', 'C', 'C', 'G7', 'C', 'G', 'C7', 'F', 'G7', 'C'];
    foreach ($form as $bar => $ch) {
        $b = $bar * 4; [$root, $tones] = $chords[$ch]; $r = hz($root); $sec = intdiv($bar, 8);
        // the bassoon waddles: root, fifth, root, a step up
        foreach ([[0, 1], [1, 1.5], [2, 1], [3, $bar % 2 ? 1.122 : 1.335]] as [$o, $m]) $L->strike($r * 2 * $m, $b + $o, $human(0.2, $i++), $bassoon, -0.15, 0.015, 0.36);
        // plucked chords on the off-beats in the whistle section
        if ($sec === 1) foreach ([0.5, 1.5, 2.5, 3.5] as $o) foreach ($tones as $j => $n) $L->pluck(hz($n), $b + $o + $j * 0.008, $human(0.07, $i++), 0.7, 0.98, 0.35, 0.3);
        // drums: boom-bap, snaps, hats
        $L->kick($b, 0.55, 140, 46, 0.26); $L->kick($b + 2.5, 0.42, 140, 46, 0.22);
        foreach ([1, 3] as $o) { $L->noise($b + $o, 0.14, 0.13, 0.62, 0.05); if ($sec !== 1) $L->noise($b + $o + 0.5, 0.025, 0.07, 0.88, -0.3); }
        foreach (range(0, 7) as $k) $L->noise($b + $k * 0.5, 0.025, $k % 2 ? 0.018 : 0.026, 0.97, 0.35);
        // the meme boom at the end of every eight bars
        if ($bar % 8 === 7) { $L->kick($b + 2, 0.9, 95, 28, 1.4); $L->noise($b + 2, 0.5, 0.035, 0.95, 0.0); }
    }
    $L->reverb(0.14, 0.68, 0.45);
    return $L;
};

/* ── Countdown Champ: Auld Lang Syne (traditional, public domain) for a stadium. A brass fanfare, then the tune on the
   horns over a snare march, timpani and a tuba; the second time the trumpets play it in thirds with a glockenspiel
   and crash cymbals, and it ends on a big held chord ── */
$tracks['music-countdown'] = function () use ($line, $human): Loop {
    $L = new Loop(100, 152); $i = 0;
    $brass = [1.0, 0.78, 0.6, 0.44, 0.3, 0.2, 0.12, 0.07];
    $horn = [1.0, 0.5, 0.25, 0.12, 0.06];
    $tuba = [[1, 1, 0.5], [2, 0.6, 0.35], [3, 0.28, 0.22], [4, 0.12, 0.16]];
    $glock = [[1, 1, 0.9], [2.76, 0.4, 0.4], [5.4, 0.18, 0.2]];
    $M = 'F4:1.5 F4:.5 F4:1 A4:1 | G4:1.5 F4:.5 G4:1 A4:1 | F4:1.5 F4:.5 A4:1 C5:1 | D5:3 D5:1 | C5:1.5 A4:.5 A4:1 F4:1 | G4:1.5 F4:.5 G4:1 A4:1 | F4:1.5 D4:.5 D4:1 C4:1 | F4:3 D5:1
          | C5:1.5 A4:.5 A4:1 F4:1 | G4:1.5 F4:.5 G4:1 D5:1 | C5:1.5 A4:.5 A4:1 C5:1 | D5:3 F5:1 | C5:1.5 A4:.5 A4:1 F4:1 | G4:1.5 F4:.5 G4:1 A4:1 | F4:1.5 D4:.5 D4:1 C4:1 | F4:3 C4:1';
    $third = ['C4' => 'A3', 'D4' => 'Bb3', 'F4' => 'D4', 'G4' => 'E4', 'A4' => 'F4', 'C5' => 'A4', 'D5' => 'Bb4', 'F5' => 'D5'];
    // the fanfare
    $line('C5:.5 C5:.25 C5:.25 F5:1 r:.5 C5:.5 F5:.5 A5:.5 | C6:3 r:1 | Bb5:.5 Bb5:.25 Bb5:.25 A5:1 G5:.5 F5:.5 E5:.5 G5:.5 | F5:2 r:2', function ($n, $b, $d) use ($L, $brass, $human, &$i) {
        $L->pad(hz($n), $b, max(0.2, $d * 0.85), $human(0.11, $i++), $brass, 0.025, 0.16, 0.003); $L->pad(hz($n) / 2, $b, max(0.2, $d * 0.85), $human(0.07, $i++), $brass, 0.03, 0.16, 0.003);
    });
    foreach ([0, 4, 8, 12] as $b) $L->kick($b, 0.6, 110, 70, 0.9); // timpani
    $L->pad(hz('C4'), 15, 0.85, 0.1, $horn, 0.04, 0.2, 0.004); // the pick-up
    // the tune twice: horns, then trumpets in thirds with the glockenspiel; a pick-up note ends each pass
    $line($M, function ($n, $b, $d) use ($L, $horn, $human, &$i) { $L->pad(hz($n), $b, max(0.25, $d * 0.9), $human(0.14, $i++), $horn, 0.05, 0.22, 0.004); }, 16);
    $line($M, function ($n, $b, $d) use ($L, $brass, $glock, $third, $human, &$i) {
        $L->pad(hz($n), $b, max(0.25, $d * 0.88), $human(0.12, $i++), $brass, 0.03, 0.2, 0.004);
        $L->pad(hz($third[$n]), $b, max(0.25, $d * 0.88), $human(0.08, $i++), $brass, 0.03, 0.2, 0.004);
        $L->strike(hz($n) * 2, $b, $human(0.07, $i++), $glock, 0.4, 0.002, 1.2);
    }, 80);
    $chords = ['F' => ['F1', ['A3', 'C4', 'F4']], 'C7' => ['C2', ['Bb3', 'E4', 'G4']], 'Bb' => ['Bb1', ['Bb3', 'D4', 'F4']]];
    $bars = ['F', 'C7', 'F', 'Bb', 'F', 'C7', 'Bb|C7', 'F', 'F', 'C7', 'F', 'Bb', 'F', 'C7', 'Bb|C7', 'F'];
    foreach ([0, 1] as $pass) foreach ($bars as $k => $ch) {
        $b = 16 + $pass * 64 + $k * 4;
        [$c1, $c2] = array_pad(explode('|', $ch), 2, null);
        foreach ([0, 2] as $o) {
            [$root, $tones] = $chords[$o === 2 && $c2 ? $c2 : $c1];
            $L->strike(hz($root), $b + $o, $human(0.45, $i++), $tuba, -0.05, 0.012, 0.9);
            $L->strike(hz($root) * 1.5, $b + $o + 1, $human(0.3, $i++), $tuba, -0.05, 0.012, 0.6);
            foreach ($tones as $j => $n) $L->pad(hz($n), $b + $o + 0.5 + $j * 0.01, 0.4, 0.035 + 0.015 * $pass, [1, 0.4, 0.15], 0.02, 0.12);
        }
        // the march: bass drum on 1 and 3, snare eighths with accents on 2 and 4, a roll into every fourth bar
        $L->kick($b, 0.5, 100, 52, 0.32); $L->kick($b + 2, 0.42, 100, 52, 0.3);
        foreach (range(0, 7) as $e) $L->noise($b + $e * 0.5, 0.07, $e % 2 ? 0.045 : ($e === 2 || $e === 6 ? 0.13 : 0.07), 0.7, 0.1);
        if ($k % 4 === 3) foreach (range(0, 7) as $e) $L->noise($b + 3 + $e * 0.125, 0.06, 0.04 + $e * 0.008, 0.7, 0.1);
        if ($pass === 1 && $k % 4 === 0) { $L->noise($b, 1.8, 0.09, 0.92, -0.5); $L->noise($b + 0.006, 1.8, 0.09, 0.92, 0.5); }
    }
    // the big finish: a held chord, a timpani roll, the crash, and fireworks popping in the crowd
    foreach (['F2', 'C3', 'F3', 'A3', 'C4', 'F4', 'A4', 'C5'] as $n) $L->pad(hz($n), 144, 3.4, 0.05, $brass, 0.05, 0.8, 0.004);
    foreach (range(0, 15) as $e) $L->kick(144 + $e * 0.2, 0.18 + $e * 0.012, 100, 80, 0.3);
    $L->noise(144, 2.6, 0.12, 0.92, -0.5); $L->noise(144.01, 2.6, 0.12, 0.92, 0.5); $L->kick(147.4, 0.8, 110, 40, 0.8);
    foreach ([[145.2, -0.6], [145.9, 0.5], [146.5, -0.2], [147.1, 0.7]] as [$b, $pan]) { $L->noise($b, 0.05, 0.12, 0.6, $pan); $L->noise($b + 0.04, 0.9, 0.04, 0.96, $pan); }
    $L->reverb(0.2, 0.78, 0.4);
    return $L;
};

/* ── Videoke Para Sa'yo: the machine's own backing track, the way every videoke ballad sounds. A shiny electric piano,
   synth strings, a round bass, soft drums, a simple lead line, and the famous key change for the last chorus ── */
$tracks['music-videoke'] = function () use ($line, $human): Loop {
    $L = new Loop(74, 120); $i = 0;
    $ep = [[1, 1, 1.6], [2, 0.35, 0.9], [3.98, 0.22, 0.35], [7.2, 0.08, 0.12]];
    $str = [1.0, 0.6, 0.42, 0.3, 0.2, 0.12];
    $lead = [1.0, 0.5, 0.33, 0.2, 0.12, 0.06];
    $bassP = [[1, 1, 0.9], [2, 0.4, 0.5], [3, 0.12, 0.3]];
    $up = 2 ** (2 / 12);
    $chords = ['C' => ['C2', ['E4', 'G4', 'C5']], 'Am' => ['A1', ['E4', 'A4', 'C5']], 'F' => ['F1', ['F4', 'A4', 'C5']], 'G' => ['G1', ['D4', 'G4', 'B4']], 'Em' => ['E2', ['E4', 'G4', 'B4']], 'G7' => ['G1', ['F4', 'G4', 'B4']]];
    $form = ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G7', 'F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'G7', 'F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C', 'F', 'C'];
    foreach ($form as $bar => $ch) {
        $b = $bar * 4; [$root, $tones] = $chords[$ch]; $k = $bar >= 20 ? $up : 1.0; $r = hz($root) * $k;
        foreach ([0, 1.5, 2, 3] as $o) if ($o === 0 || $bar >= 4) foreach ($tones as $j => $n) $L->strike(hz($n) * $k, $b + $o + $j * 0.012, $human($o === 0 ? 0.11 : 0.06, $i++), $ep, ($j - 1) * 0.3, 0.003, 1.8);
        if ($bar >= 4) foreach ($tones as $n) $L->pad(hz($n) * $k / 2, $b, 3.9, $human(0.035, $i++), $str, 0.5, 1.2, 0.004);
        $L->strike($r * 2, $b, $human(0.32, $i++), $bassP, 0, 0.004, 1.6); $L->strike($r * 3, $b + 2.5, $human(0.2, $i++), $bassP, 0, 0.004, 0.8);
        if ($bar >= 4 && $bar < 28) {
            $L->kick($b, 0.34, 120, 50, 0.3); $L->kick($b + 2.5, 0.22, 120, 50, 0.25);
            foreach ([1, 3] as $o) $L->noise($b + $o, 0.18, 0.06, 0.55, 0.1);
            foreach (range(0, 7) as $e) $L->noise($b + $e * 0.5, 0.03, 0.012, 0.97, 0.3);
        }
        if ($bar === 19) { $L->noise($b + 2, 2, 0.05, 0.9, 0); $L->kick($b + 3.5, 0.5, 90, 40, 0.6); } // the run-up to the key change
    }
    $A = 'E4:1 G4:1 A4:1 G4:1 | E4:1.5 D4:.5 C4:2 | D4:1 E4:1 F4:1 E4:1 | D4:3 r:1 | E4:1 G4:1 A4:1 C5:1 | B4:1.5 A4:.5 G4:2 | F4:1 E4:1 D4:1 E4:1 | C4:3 r:1';
    $B = 'A4:1 C5:1 C5:1 D5:1 | B4:1.5 A4:.5 G4:2 | E5:1 D5:1 C5:1 B4:1 | A4:3 r:1 | A4:1 C5:1 C5:1 D5:1 | B4:1 C5:1 D5:2 | E5:1.5 D5:.5 C5:1 B4:1 | C5:4';
    $sing = function (float $k) use ($L, $lead, $human, &$i): callable { return function ($n, $b, $d) use ($L, $lead, $human, &$i, $k) { $L->pad(hz($n) * $k, $b, max(0.3, $d * 0.92), $human(0.1, $i++), $lead, 0.04, 0.35, 0.006); }; };
    $line($A, $sing(1.0), 16);
    $line($B, $sing(1.0), 48);
    $line($B, $sing($up), 80);
    $L->reverb(0.22, 0.82, 0.4);
    return $L;
};

/* ── Huli Ka!: a telenovela storm. Rain on a tin roof the whole way, thunder rolling in, a piano rocking between D minor
   and B-flat, a cello that sighs, and a little piano melody that sounds hurt (it is all a prank, the game says so) ── */
$tracks['music-storm'] = function () use ($line, $human): Loop {
    $L = new Loop(66, 96); $i = 0;
    $piano = [[1, 1, 2.4], [2, 0.45, 1.2], [3, 0.2, 0.6], [4, 0.12, 0.4], [5.03, 0.05, 0.2]];
    $cello = [1.0, 0.7, 0.5, 0.36, 0.24, 0.16, 0.1];
    $chords = ['Dm' => ['D2', ['D4', 'F4', 'A4']], 'Bb' => ['Bb1', ['D4', 'F4', 'Bb4']], 'Gm' => ['G1', ['D4', 'G4', 'Bb4']], 'A7' => ['A1', ['C#4', 'G4', 'A4']], 'F' => ['F1', ['C4', 'F4', 'A4']], 'C' => ['C2', ['C4', 'E4', 'G4']]];
    $form = ['Dm', 'Bb', 'Gm', 'A7', 'Dm', 'Bb', 'Gm', 'A7', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A7', 'Dm', 'A7', 'Dm', 'Bb', 'Gm', 'A7', 'F', 'C', 'Gm', 'A7'];
    foreach ($form as $bar => $ch) {
        $b = $bar * 4; [$root, $tones] = $chords[$ch]; $r = hz($root);
        foreach ([0, 1, 2, 1, 0, 1, 2, 1] as $k => $j) $L->strike(hz($tones[$j]), $b + $k * 0.5, $human($k === 0 ? 0.13 : 0.08, $i++), $piano, ($j - 1) * 0.35, 0.002, 2.4);
        $L->strike($r * 2, $b, $human(0.2, $i++), $piano, 0, 0.002, 3.0);
        if ($bar >= 8) $L->pad($r * 4, $b, 3.8, $human(0.06, $i++), $cello, 0.7, 1.4, 0.005);
        for ($k = 0; $k < 24; $k++) $L->noise($b + $k / 6 + fmod($k * 0.37, 0.15), 0.03, $human(0.018, $i++), 0.93, (fmod($k * 0.61, 2) - 1) * 0.8); // rain
        $L->noise($b, 4.2, 0.012, 0.75, 0);
        if ($bar % 8 === 3 || $bar === 15) { $L->kick($b + 1, 0.55, 70, 28, 2.6); $L->noise($b + 1.05, 3.2, 0.06, 0.2, -0.3); $L->noise($b + 1.2, 2.6, 0.05, 0.2, 0.4); } // thunder
    }
    $M = 'A4:2 G4:1 F4:1 | F4:2 E4:1 D4:1 | D4:1.5 E4:.5 F4:1 G4:1 | E4:4 | A4:2 C5:1 Bb4:1 | A4:2 G4:1 F4:1 | G4:1.5 F4:.5 E4:1 C#4:1 | D4:4';
    $mel = function ($n, $b, $d) use ($L, $piano, $human, &$i) { $L->strike(hz($n) * 2, $b, $human(0.14, $i++), $piano, 0.15, 0.002, 3.0); };
    $line($M, $mel, 16); $line($M, $mel, 64);
    $L->reverb(0.3, 0.88, 0.45);
    return $L;
};

/* ── Pareho Tayo?: a Saturday-noon game show. Brass stabs, a slap bass that walks, claps on two and four, a hook on
   bells and brass that the whole studio hums, and a drum fill into every round ── */
$tracks['music-showtime'] = function () use ($line, $human): Loop {
    $L = new Loop(124, 128); $i = 0;
    $brass = [1.0, 0.8, 0.62, 0.46, 0.32, 0.2, 0.12, 0.07];
    $bassP = [[1, 1, 0.5], [2, 0.6, 0.25], [3, 0.3, 0.15], [4, 0.15, 0.1]];
    $bell = [[1, 1, 0.9], [2.76, 0.4, 0.4], [5.4, 0.18, 0.2]];
    $chords = ['C' => ['C2', ['E4', 'G4', 'C5']], 'Am' => ['A1', ['E4', 'A4', 'C5']], 'F' => ['F1', ['F4', 'A4', 'C5']], 'G' => ['G1', ['D4', 'G4', 'B4']], 'D7' => ['D2', ['F#4', 'C5', 'D5']]];
    $form = ['C', 'Am', 'F', 'G', 'C', 'Am', 'D7', 'G', 'C', 'Am', 'F', 'G', 'F', 'G', 'C', 'C', 'C', 'Am', 'F', 'G', 'C', 'Am', 'D7', 'G', 'F', 'G', 'Am', 'F', 'C', 'G', 'C', 'C'];
    foreach ($form as $bar => $ch) {
        $b = $bar * 4; [$root, $tones] = $chords[$ch]; $r = hz($root);
        foreach ([[0, 1], [1, 2], [1.5, 1.5], [2, 1], [3, 2], [3.5, 1.335]] as [$o, $m]) $L->strike($r * 2 * $m, $b + $o, $human(0.3, $i++), $bassP, 0, 0.002, 0.5);
        foreach ([1.5, 3.5] as $o) foreach ($tones as $n) $L->pad(hz($n), $b + $o, 0.3, $human(0.07, $i++), $brass, 0.01, 0.12, 0.0);
        foreach ([0, 1, 2, 3] as $o) $L->kick($b + $o, 0.42, 130, 48, 0.22);
        foreach ([1, 3] as $o) { $L->noise($b + $o, 0.12, 0.09, 0.7, -0.2); $L->noise($b + $o + 0.012, 0.1, 0.07, 0.75, 0.2); }
        foreach ([0.5, 1.5, 2.5, 3.5] as $o) $L->noise($b + $o, 0.09, 0.022, 0.96, 0.35);
        if ($bar % 8 === 7) foreach ([3, 3.25, 3.5, 3.75] as $k => $o) $L->kick($b + $o, 0.3 + $k * 0.06, 220 - $k * 30, 80, 0.12); // a fill into the next round
    }
    $hook = 'E5:.5 G5:.5 r:.5 G5:.5 A5:.5 G5:.5 E5:1 | C5:.5 D5:.5 E5:.5 G5:.5 r:2 | E5:.5 G5:.5 r:.5 G5:.5 A5:.5 C6:.5 B5:1 | A5:.5 G5:.5 E5:.5 D5:.5 r:2';
    $ring = function ($n, $b, $d) use ($L, $bell, $brass, $human, &$i) { $L->strike(hz($n), $b, $human(0.2, $i++), $bell, 0.2, 0.002, 1.2); $L->pad(hz($n) / 2, $b, max(0.2, $d * 0.8), $human(0.05, $i++), $brass, 0.02, 0.15, 0.003); };
    foreach ([0, 16, 64, 80] as $at) $line($hook, $ring, $at);
    $L->reverb(0.14, 0.7, 0.4);
    return $L;
};
$only = $argv[1] ?? null;
foreach ($tracks as $id => $make) {
    if ($only && $only !== $id) continue;
    $t = microtime(true);
    $loop = $make();
    $wav = sys_get_temp_dir() . "/$id.wav";
    $meta = $loop->write($wav);
    exec('ffmpeg -y -loglevel error -i ' . escapeshellarg($wav) . ' -c:a aac -b:a 96k -movflags +faststart -map_metadata -1 ' . escapeshellarg("$outDir/$id.m4a") . ' 2>&1', $o, $code);
    if ($code !== 0) { fwrite(STDERR, "ffmpeg failed for $id: " . implode("\n", $o) . "\n"); exit(1); }
    file_put_contents("$outDir/$id.json", json_encode(['durationMs' => $meta['durationMs'], 'composer' => 'Lorcove studio', 'made' => 'synthesized offline by bin/compose-audio.php']) . "\n");
    printf("%-18s %5.1fs  rms %5.1f dBFS  peak %.2f  seam %.4f  %4d KB  (%.0fs to render)\n", $id, $meta['durationMs'] / 1000, $meta['rmsDb'], $meta['peak'], $meta['seam'], filesize("$outDir/$id.m4a") / 1024, microtime(true) - $t);
}
