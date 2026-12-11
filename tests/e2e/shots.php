<?php
declare(strict_types=1);
/**
 * Batch screenshots: php tests/e2e/shots.php <outdir> <name>=<url>@<w>x<h>[@full] ...
 */
require __DIR__ . '/Cdp.php';
$out = rtrim($argv[1], '/');
@mkdir($out, 0777, true);
$b = new Cdp();
try {
    foreach (array_slice($argv, 2) as $spec) {
        [$name, $rest] = explode('=', $spec, 2);
        $parts = explode('@', $rest);
        $url = $parts[0];
        [$w, $h] = array_map('intval', explode('x', $parts[1] ?? '390x844'));
        $full = ($parts[2] ?? '') === 'full';
        $p = $b->newPage(null, $w, $h, $w < 900);
        $p->goto($url);
        $p->sleep(1.2);
        if ($full) {
            $hgt = (int) $p->eval('Math.min(document.documentElement.scrollHeight, 6000)');
            $p->viewport($w, max($h, $hgt), $w < 900);
            $p->sleep(0.6);
        }
        $p->screenshot("$out/$name.png");
        echo "$name ok\n";
    }
} finally {
    $b->close();
}
