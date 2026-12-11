<?php
declare(strict_types=1);
/**
 * Guest-page weight and lab timings on a throttled phone (slow 4G, 4× slower CPU, 390×844).
 *   php tests/e2e/perf.php <guestUrl> [<guestUrl> …]
 * "First view" = everything transferred until the load event; "after idle" adds the opening layers fetched in the background.
 * Lab numbers are a proxy; real visitors' numbers come later from the field.
 */
require __DIR__ . '/Cdp.php';
$urls = array_slice($argv, 1) ?: exit("Give one or more published guest page addresses.\n");
$b = new Cdp();
try {
    foreach ($urls as $url) {
        $p = $b->newPage($b->newContext(), 390, 844, true);
        $b->call('Network.enable', [], $p->sid);
        $b->call('Network.setCacheDisabled', ['cacheDisabled' => true], $p->sid);
        $b->call('Network.emulateNetworkConditions', ['offline' => false, 'latency' => 150, 'downloadThroughput' => 1.6 * 1024 * 1024 / 8, 'uploadThroughput' => 750 * 1024 / 8], $p->sid);
        $b->call('Emulation.setCPUThrottlingRate', ['rate' => 4], $p->sid);
        $b->call('Page.addScriptToEvaluateOnNewDocument', ['source' => 'window.__lc={lcp:0,cls:0,what:""};new PerformanceObserver(l=>{for(const e of l.getEntries()){__lc.lcp=e.startTime;const x=e.element;__lc.what=(x?x.tagName.toLowerCase()+(typeof x.className==="string"&&x.className.trim()?"."+x.className.trim().split(/\s+/).slice(0,2).join("."):""):"a removed element")+(e.url?" "+e.url.split("/").pop().split("?")[0]:"")}}).observe({type:"largest-contentful-paint",buffered:true});new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)__lc.cls+=e.value}).observe({type:"layout-shift",buffered:true});'], $p->sid);
        $t = microtime(true);
        $p->goto($url, 60);
        $loadS = microtime(true) - $t;
        $early = $b->drain($p->sid);
        $p->sleep(6);
        $late = $b->drain($p->sid);
        $timing = $p->eval('(() => { const n = performance.getEntriesByType("navigation")[0]; return { ttfb: Math.round(n.responseStart), dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), lcp: Math.round(__lc.lcp), what: __lc.what, cls: +__lc.cls.toFixed(3) }; })()');
        $sum = function (array $events) {
            $meta = []; $out = ['total' => 0, 'by' => [], 'js' => 0, 'n' => 0, 'plain' => []];
            foreach ($events as $e) if ($e['method'] === 'Network.responseReceived') $meta[$e['params']['requestId']] = [$e['params']['type'], $e['params']['response']['url'], array_change_key_case($e['params']['response']['headers'] ?? [])];
            foreach ($events as $e) {
                if ($e['method'] !== 'Network.loadingFinished' || !isset($meta[$e['params']['requestId']])) continue;
                [$type, $u, $h] = $meta[$e['params']['requestId']];
                $bytes = (int) $e['params']['encodedDataLength'];
                $out['total'] += $bytes; $out['n']++; $out['by'][$type] = ($out['by'][$type] ?? 0) + $bytes;
                if ($type === 'Script') $out['js'] += $bytes;
                if (in_array($type, ['Script', 'Stylesheet', 'Document'], true) && empty($h['content-encoding'])) $out['plain'][] = basename(parse_url($u, PHP_URL_PATH));
            }
            return $out;
        };
        $a = $sum($early); $z = $sum(array_merge($early, $late));
        $kb = fn(int $v) => round($v / 1024) . ' KB';
        echo "\n$url\n";
        printf("  first view : %s in %d requests (budget 500 KB) · JS %s (budget 80 KB)\n", $kb($a['total']), $a['n'], $kb($a['js']));
        echo '               ', implode(' · ', array_map(fn($k, $v) => "$k " . $kb($v), array_keys($a['by']), $a['by'])), "\n";
        printf("  after idle : %s in %d requests (opening layers prefetched while the guest reads the cover)\n", $kb($z['total']), $z['n']);
        printf("  slow 4G, 4× CPU: first byte %d ms · LCP %d ms · load %d ms · layout shift %s\n", $timing['ttfb'], $timing['lcp'], $timing['load'], $timing['cls']);
        echo "  largest paint: {$timing['what']}\n";
        if ($a['plain']) echo '  not compressed by this server: ', implode(', ', array_unique($a['plain'])), "\n";
    }
} finally { $b->close(); }
