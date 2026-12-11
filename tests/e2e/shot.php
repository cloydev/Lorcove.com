<?php
declare(strict_types=1);
/**
 * Screenshot helper with a properly emulated viewport.
 *   php tests/e2e/shot.php <url> <out.png> [width] [height] [js-to-run-before] [wait-seconds] [full]
 */
require __DIR__ . '/Cdp.php';
[$_, $url, $out] = $argv + [null, null, null];
$w = (int) ($argv[3] ?? 390); $h = (int) ($argv[4] ?? 844);
$js = $argv[5] ?? ''; $wait = (float) ($argv[6] ?? 1.5); $full = ($argv[7] ?? '') === 'full';
$b = new Cdp();
try {
    $p = $b->newPage(null, $w, $h, $w < 900);
    $p->goto($url);
    $p->sleep(0.6);
    if ($js !== '') {
        if (str_starts_with($js, 'click:')) $p->click(substr($js, 6));
        else $p->eval($js);
    }
    $p->sleep($wait);
    $p->screenshot($out, $full);
    echo "saved $out\n";
} finally {
    $b->close();
}
