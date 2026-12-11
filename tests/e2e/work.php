<?php
declare(strict_types=1);
/**
 * How much work a page asks of a phone while it lies open and while it is scrolled. A fast PC shows 60 pictures a second
 * whatever a page does; the work behind them is what makes a weak phone hang, so a change that adds work shows up here.
 *   php -d extension=gd -d memory_limit=3G tests/e2e/work.php <address> [--cpu=4] [--software] [--wait=10] [--top]
 * Screen 390×844, processor slowed down --cpu times. --software draws without the graphics card, as an old PC does.
 * --wait: seconds after opening before it looks (the opening effects are over then). --top lists what takes the most time.
 * A greeting or invitation is opened first, as a guest would. The numbers are milliseconds of the page's own thread in every second.
 */
require __DIR__ . '/Cdp.php';

$url = ''; $o = ['cpu' => '4', 'wait' => '10', 'software' => false, 'top' => false];
foreach (array_slice($argv, 1) as $a) { if (preg_match('/^--(\w+)(?:=(.+))?$/', $a, $m) && isset($o[$m[1]])) $o[$m[1]] = $m[2] ?? true; else $url = $a; }
if ($url === '') exit("See the top of this file for how to use it.\n");
$b = $o['software'] ? new Cdp() : new Cdp(null, null, '--use-angle=d3d11 --ignore-gpu-blocklist --enable-gpu-rasterization');
$sum = function (array $ev, int $pid, int $tid, float $from, float $to): array {
    $out = ['script' => 0.0, 'style and layout' => 0.0, 'painting' => 0.0]; $paints = $frames = 0; $inside = -1.0;
    usort($ev, fn($x, $y) => $x['ts'] <=> $y['ts']);
    foreach ($ev as $e) {
        if (($e['ph'] ?? '') !== 'X' || !isset($e['dur']) || $e['pid'] !== $pid || $e['tid'] !== $tid || $e['ts'] < $from || $e['ts'] > $to) continue;
        $n = $e['name']; $d = $e['dur'] / 1000;
        if (in_array($n, ['FireAnimationFrame', 'TimerFire', 'EventDispatch', 'FunctionCall'], true)) { if ($e['ts'] >= $inside) { $out['script'] += $d; $inside = $e['ts'] + $e['dur']; } } // a call inside a frame is counted once
        elseif (in_array($n, ['UpdateLayoutTree', 'Layout'], true)) $out['style and layout'] += $d;
        elseif (in_array($n, ['Paint', 'PrePaint', 'Layerize', 'Commit'], true)) { $out['painting'] += $d; if ($n === 'Paint') $paints++; if ($n === 'Commit') $frames++; }
    }
    $s = ($to - $from) / 1e6; $all = array_sum($out);
    return [implode(' · ', array_map(fn($k, $v) => "$k " . round($v / $s), array_keys($out), $out)), round($all / $s), round($frames / $s), round($paints / $s), round($all / max(1, $frames), 1)];
};
try {
    $p = $b->newPage($b->newContext(), 390, 844, true);
    $b->call('Emulation.setCPUThrottlingRate', ['rate' => (float) $o['cpu']], $p->sid);
    $p->goto($url, 60); $p->sleep(1.5);
    if ($p->eval('!!document.querySelector("#stage [data-open]")')) {
        $p->eval('document.querySelector("#stage [data-open]").click()');
        $p->waitFor('document.querySelector("#stage").dataset.state === "settled"', 30, 'the opening to end');
    }
    $p->sleep((float) $o['wait']);
    $b->call('Tracing.start', ['traceConfig' => ['includedCategories' => ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink.user_timing']], 'transferMode' => 'ReportEvents']);
    $p->eval('performance.mark("lc-rest"); 0'); $p->sleep(12); /* long enough for things that run now and then */ $p->eval('performance.mark("lc-scroll"); 0');
    // A finger scrolls the page: swipes of 480 px (20 moves, 16 ms apart), each let go to fling on, until 5 seconds have passed or
    // the bottom is reached. (Input.synthesizeScrollGesture with a touch source never moves the page in headless Chrome: it sends
    // pointer moves only, so what it measured was a finger dragged over a page that stood still.)
    $max = (int) $p->eval('document.documentElement.scrollHeight - innerHeight'); $t0 = microtime(true);
    $touch = fn(string $type, ?int $y) => $b->call('Input.dispatchTouchEvent', ['type' => $type, 'touchPoints' => $y === null ? [] : [['x' => 195, 'y' => $y]]], $p->sid);
    while (microtime(true) - $t0 < 5 && (int) $p->eval('scrollY') < $max - 4) {
        $touch('touchStart', 660); for ($i = 1; $i <= 20; $i++) { usleep(16000); $touch('touchMove', 660 - 24 * $i); } $touch('touchEnd', null);
        usleep(300000);
    }
    $p->sleep(0.5); $went = (int) $p->eval('scrollY');
    $p->eval('performance.mark("lc-end"); 0'); $b->call('Tracing.end'); $b->waitEvent('Tracing.tracingComplete', null, 60);
    $ev = []; while ($m = $b->waitEvent('Tracing.dataCollected', null, 0)) array_push($ev, ...$m['params']['value']);
    $at = []; foreach ($ev as $e) if (str_starts_with($e['name'] ?? '', 'lc-')) $at[$e['name']] ??= [$e['pid'], $e['tid'], $e['ts']];
    if (count($at) < 3) exit("The trace is not complete. Run it again.\n");
    [$pid, $tid] = $at['lc-rest'];
    printf("%s\n  processor %s× slower, %s\n", $url, $o['cpu'], $o['software'] ? 'drawn without the graphics card' : 'graphics card on');
    foreach (['at rest' => ['lc-rest', 'lc-scroll'], 'scrolling' => ['lc-scroll', 'lc-end']] as $name => [$from, $to]) {
        [$parts, $all, $frames, $paints, $each] = $sum($ev, $pid, $tid, $at[$from][2], $at[$to][2]);
        printf("  %-9s %4d ms of work a second (%s), %d frames, %d repaints, %s ms a frame\n", $name, $all, $parts, $frames, $paints, $each);
    }
    printf("  scrolled  %d of %d px%s\n", $went, $max, $went < 200 && $max > 400 ? ' (the page did not scroll: the scrolling line above is not a scroll)' : '');
    if ($o['top']) {
        $t = []; foreach ($ev as $e) if (($e['ph'] ?? '') === 'X' && isset($e['dur']) && $e['pid'] === $pid && $e['tid'] === $tid && $e['ts'] >= $at['lc-rest'][2] && $e['ts'] <= $at['lc-scroll'][2]) { $k = $e['name'] . ($e['name'] === 'FunctionCall' ? ' ' . basename((string) ($e['args']['data']['url'] ?? '')) . ' ' . ($e['args']['data']['functionName'] ?? '') : ''); $t[$k] = ($t[$k] ?? 0) + $e['dur'] / 1000; }
        arsort($t); echo "  at rest, in 12 seconds:\n"; foreach (array_slice($t, 0, 14, true) as $k => $v) printf("    %6.0f ms  %s\n", $v, $k);
    }
} finally { $b->close(); }
