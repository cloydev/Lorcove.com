<?php
declare(strict_types=1);
/**
 * How wide every letter is in every font a card can use, in thousandths of the type size. The server needs it to print the
 * words of a closed card in the size they will keep (Lorcove\Domain\Fit). Run it again after changing a font or adding a
 * typography to a design (this PC only; needs Chrome).
 *   php bin/measure-type.php [baseUrl]      writes app/type/widths.php
 */
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require dirname(__DIR__) . '/app/bootstrap.php';
require dirname(__DIR__) . '/tests/e2e/Cdp.php';

use Lorcove\Domain\Fit;

$base = rtrim($argv[1] ?? 'http://localhost/lorcove', '/');
$fonts = ['Instrument Serif|400|italic' => 1]; foreach (Fit::STYLES as [, , $weight]) if ($weight) $fonts["Google Sans Flex|$weight|normal"] = 1;
foreach (glob(LC_ROOT . '/app/templates/*.json') as $f) foreach (json_decode((string) file_get_contents($f), true)['typography'] ?? [] as $t) $fonts[$t['display'] . '|' . (int) ($t['weight'] ?? 400) . '|normal'] = 1;
$chars = ''; foreach ([[32, 126], [160, 383], [536, 539]] as [$a, $b]) for ($i = $a; $i <= $b; $i++) $chars .= mb_chr($i, 'UTF-8'); $chars .= '‘’“”„–—…•·₱€™№♥';
$b = new Cdp();
try {
    $p = $b->newPage($b->newContext(), 800, 600, false); $p->goto("$base/help"); $p->sleep(0.5);
    $out = [];
    foreach (array_keys($fonts) as $key) {
        [$family, $weight, $style] = explode('|', $key); $css = ($style === 'italic' ? 'italic ' : '') . "$weight 1000px \"$family\", \"Google Sans Flex\", sans-serif";
        $w = $p->eval('(async () => { const f = ' . json_encode($css) . ', s = ' . json_encode($chars, JSON_UNESCAPED_UNICODE) . '; await Promise.all([document.fonts.load(f, "Aa"), document.fonts.load(f, s)]); await document.fonts.ready; const c = document.createElement("canvas").getContext("2d"); c.font = f; return [...s].map((x) => Math.round(c.measureText(x).width)); })()');
        $out[$key] = $w; echo str_pad($key, 34), count($w), " letters, M ", $w[mb_strpos($chars, 'M')], ", i ", $w[mb_strpos($chars, 'i')], "\n";
    }
} finally { $b->close(); }
@mkdir(LC_ROOT . '/app/type');
$php = "<?php\n// Made by bin/measure-type.php. How wide each letter is, in thousandths of the type size.\nreturn ['chars' => " . var_export($chars, true) . ", 'widths' => [\n";
foreach ($out as $k => $w) $php .= '    ' . var_export($k, true) . ' => [' . implode(',', $w) . "],\n";
file_put_contents(LC_ROOT . '/app/type/widths.php', $php . "]];\n"); echo 'app/type/widths.php ', round(filesize(LC_ROOT . '/app/type/widths.php') / 1024), " KB\n";
