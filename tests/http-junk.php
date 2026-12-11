<?php
declare(strict_types=1);
/**
 * Sends wrong types, huge values and wrong methods to public endpoints. Nothing may answer with a 5xx or leak a PHP error.
 *   php tests/http-junk.php [baseUrl]
 */
$base = rtrim($argv[1] ?? 'http://localhost/lorcove', '/');
$p = parse_url($base); $root = $p['path'] ?? ''; $host = $p['host'] . (isset($p['port']) ? ':' . $p['port'] : ''); $port = $p['port'] ?? 80;
$jar = [];
$send = function (string $method, string $path, string $body = '', array $headers = []) use (&$jar, $root, $host, $port, $base) {
    $headers += ['Host' => $host, 'Origin' => ($o = parse_url($base))['scheme'] . '://' . $host, 'User-Agent' => 'LorcoveTest/1.0'];
    if ($jar) $headers['Cookie'] = implode('; ', array_map(fn($k, $v) => "$k=$v", array_keys($jar), $jar));
    $ctx = stream_context_create(['http' => ['method' => $method, 'ignore_errors' => true, 'timeout' => 20, 'follow_location' => 0, 'content' => $body, 'header' => implode("\r\n", array_map(fn($k, $v) => "$k: $v", array_keys($headers), $headers))]]);
    $raw = (string) @file_get_contents("http://127.0.0.1:$port$root$path", false, $ctx);
    $h = $http_response_header ?? [];
    foreach ($h as $l) if (preg_match('/^Set-Cookie:\s*([^=]+)=([^;]*)/i', $l, $m)) $jar[$m[1]] = $m[2];
    return [(int) (explode(' ', $h[0] ?? '0 0')[1] ?? 0), $raw];
};
[, $home] = $send('GET', '/custom');
preg_match('/name="csrf-token" content="([^"]+)"/', $home, $m);
$csrf = $m[1] ?? '';
$long = str_repeat('A', 70000);
$values = ['[]' => [], 'nested' => [['x' => ['y' => 1]]], 'int' => 5, 'null' => null, 'bool' => true, 'long' => $long, 'markup' => '<script>alert(1)</script>', 'sql' => "' OR 1=1 -- ", 'utf8' => "\u{202E}\u{0000}ñ🎄"];
$bad = []; $n = 0;
$check = function (string $label, array $r) use (&$bad, &$n) {
    $n++;
    if ($r[0] >= 500 || $r[0] === 0) { preg_match('#(w+.php:d+)#', $r[1], $w); $bad[] = "$label → {$r[0]} " . ($w[0] ?? ''); }
    if (preg_match('/(Fatal error|Warning:|Notice:|Stack trace|SQLSTATE|[A-Z]:\\\\xampp)/', $r[1], $m)) $bad[] = "$label leaks “{$m[1]}”";
};
$json = ['/api/projects' => ['templateId', 'draft'], '/api/events' => ['event', 'dimension'], '/api/inquiries' => ['name', 'email', 'occasion', 'event_date', 'direction', 'budget', 'phone', 'consent', 'submit_key'], '/api/access-requests' => ['planId', 'message'],
    '/api/projects/pnope/publish' => ['draft', 'slug', 'operationId', 'baseRevision'], '/auth/google' => ['credential', 'next'], '/verify/resend' => ['x'],
    '/fun/nope/answer' => ['game', 'answers', 'submitKey', 'token'], '/api/projects/pnope/picture' => ['x'], '/api/projects/pnope/answers/anope/delete' => ['x']];
foreach ($json as $path => $fields) foreach ($fields as $f) foreach ($values as $k => $v) $check("POST $path {{$f}: $k}", $send('POST', $path, (string) json_encode([$f => $v]), ['Content-Type' => 'application/json', 'Accept' => 'application/json', 'X-CSRF-Token' => $csrf]));
foreach (['{', '"x"', '[]', 'null', "\xFF\xFE"] as $b) $check('POST /api/projects body ' . bin2hex($b), $send('POST', '/api/projects', $b, ['Content-Type' => 'application/json', 'X-CSRF-Token' => $csrf]));
$forms = ['/signin' => ['email', 'password', 'next'], '/signup' => ['name', 'email', 'password', 'terms', 'next'], '/forgot' => ['email'], '/reset/abc' => ['password'], '/custom' => ['name', 'email', 'occasion', 'event_date', 'direction', 'consent', 'submit_key']];
foreach ($forms as $path => $fields) foreach ($fields as $f) foreach (["{$f}[]=1&{$f}[x][y]=2", "$f=" . urlencode($long), "$f=" . urlencode("<b>'\"\0")] as $q) $check("form $path $f", $send('POST', $path, "_csrf=$csrf&$q", ['Content-Type' => 'application/x-www-form-urlencoded']));
foreach (['/templates?occasion[]=x&tier[]=y', '/templates?occasion=%00&tier=%27', '/api/slug-check?occasion[]=wedding&slug[]=a', '/api/slug-check?occasion=wedding&slug=' . urlencode($long), '/api/stock?kind[]=x', '/api/templates/../../etc/passwd', '/api/templates/%2e%2e%2f', '/g/%00', '/g/' . str_repeat('a', 4000),
    '/wedding/%00/invitation', '/fun/%00/picture.jpg', '/fun/' . str_repeat('a', 300) . '/picture.jpg', '/fun/..%2f..%2fstorage/surprise', '/wedding/..%2f..%2f.env/invitation', '/edit/' . str_repeat('x', 300), '/proof/' . str_repeat('a', 2000), '/m/x/y', '/studio/projects/%27', '/verify/%20', '/.env', '/../.env', '/app/config.php', '/storage/', '/public/../.env', '/assets/v1/../../../.env', '/index.php/../../x'] as $path) {
    $r = $send('GET', $path); $check("GET $path", $r);
    if (str_contains($r[1], 'DB_PASS') || str_contains($r[1], 'APP_KEY')) $bad[] = "GET $path exposes configuration";
}
foreach (['PUT', 'DELETE', 'PATCH', 'OPTIONS', 'TRACE'] as $method) foreach (['/', '/templates', '/api/projects', '/signin'] as $path) $check("$method $path", $send($method, $path, 'x', ['Content-Type' => 'text/plain']));
echo "$n requests, " . count($bad) . " problems\n", implode("\n", array_slice(array_unique($bad), 0, 25)), $bad ? "\n" : '';
exit($bad ? 1 : 0);
