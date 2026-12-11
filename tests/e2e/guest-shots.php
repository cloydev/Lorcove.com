<?php
declare(strict_types=1);
/** Screenshots one published page closed / opening / settled: php tests/e2e/guest-shots.php <url> <outPrefix> [w] [h] */
require __DIR__ . '/Cdp.php';
[, $url, $prefix] = $argv; $w = (int) ($argv[3] ?? 390); $h = (int) ($argv[4] ?? 844);
$b = new Cdp();
try {
    $g = $b->newPage($b->newContext(), $w, $h, $w < 900);
    $g->goto($url); $g->sleep(1.6); $g->screenshot("$prefix-closed.png");
    $g->click('[data-open]'); $g->sleep(0.45); $g->screenshot("$prefix-opening.png");
    $g->waitFor('document.querySelector("#stage").dataset.state === "settled"', 12, 'settled'); $g->sleep(2.5); $g->screenshot("$prefix-settled.png");
    $g->eval('window.scrollTo(0, innerHeight)'); $g->sleep(0.8); $g->screenshot("$prefix-full.png", true);
    echo $g->errors() ? 'errors: ' . json_encode($g->errors()) . "\n" : "no console errors\n";
} finally { $b->close(); }
