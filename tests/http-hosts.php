<?php
declare(strict_types=1);
/**
 * Which addresses Lorcove answers with its live settings, checked over real HTTP.
 *   php tests/http-hosts.php
 *
 * Starts PHP's built-in server on 127.0.0.1 three times. The settings go in as real environment variables,
 * which win over .env (that file is only read, never changed):
 *   live     APP_ENV=production, APP_URL=https://lorcove.com, MODULE_MODE=path: what lorcove.com must run
 *   devfile  the development values (APP_ENV=local, APP_URL=http://localhost/lorcove) that were on the server
 *            on 2026-12-07 and answered every visitor with "This address is not part of Lorcove."
 *   nodb     live settings with a wrong database login: nothing about the login may reach a page
 * Also checks the HTTPS rule in .htaccess through XAMPP's Apache when it answers at http://127.0.0.1/lorcove/.
 * Uses its own throw-away database (lorcove_hosts_test, removed at the end). Nothing online is contacted.
 */
if (PHP_SAPI !== 'cli') exit;

const TEST_DB = 'lorcove_hosts_test';
const MESSAGE = 'This address is not part of Lorcove.';
$tmp = sys_get_temp_dir() . '/lorcove-hosts-' . getmypid();
foreach (['', '/cache', '/logs', '/sessions', '/mail-outbox', '/uploads', '/media'] as $d) @mkdir($tmp . $d, 0700, true);
foreach (['APP_ENV' => 'testing', 'APP_URL' => 'https://lorcove.com', 'DB_HOST' => '127.0.0.1', 'DB_NAME' => TEST_DB, 'LC_STORAGE_DIR' => $tmp,
    'MAIL_TRANSPORT' => 'file', 'WAIZEARN_PARTNER_URL' => 'http://127.0.0.1:9/'] as $k => $v) putenv("$k=$v");
require dirname(__DIR__) . '/app/bootstrap.php';

use Lorcove\Core\{Config, DB, Migrator};
use Lorcove\Domain\Seeder;

// 1. Schema and catalogue in the throw-away database (always on this PC: the host is fixed to 127.0.0.1).
$c = Config::get('db');
$admin = new PDO("mysql:host=127.0.0.1;port={$c['port']};charset=utf8mb4", $c['user'], $c['pass'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$admin->exec('DROP DATABASE IF EXISTS ' . TEST_DB);
$admin->exec('CREATE DATABASE ' . TEST_DB . ' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
Migrator::run(LC_ROOT . '/database/migrations');
Seeder::run();
DB::reset();

// 2. Servers. Every setting that matters is passed explicitly, so the local .env cannot change the outcome.
$live = ['APP_ENV' => 'production', 'APP_URL' => 'https://lorcove.com', 'MODULE_MODE' => 'path', 'APP_DEBUG' => '0', 'STAFF_LOCAL_LOGIN' => '0',
    'DEV_CLOCK_HEADER' => '0', 'TRUST_PROXY' => '0', 'DB_HOST' => '127.0.0.1', 'DB_PORT' => (string) $c['port'], 'DB_NAME' => TEST_DB,
    'DB_USER' => (string) $c['user'], 'DB_PASS' => (string) $c['pass'], 'MAIL_TRANSPORT' => 'file', 'WAIZEARN_PARTNER_URL' => 'http://127.0.0.1:9/'];
$devfile = ['APP_ENV' => 'local', 'APP_URL' => 'http://localhost/lorcove', 'MODULE_MODE' => 'path', 'APP_DEBUG' => '0'] + $live;
$fakeUser = 'lorcove_nobody'; $fakePass = 'wrong-' . bin2hex(random_bytes(12));
$nodb = ['DB_USER' => $fakeUser, 'DB_PASS' => $fakePass] + $live;

$procs = [];
$stop = function () use (&$procs, $admin, $tmp) {
    foreach ($procs as $p) { @proc_terminate($p); @proc_close($p); }
    $procs = [];
    try { $admin->exec('DROP DATABASE IF EXISTS ' . TEST_DB); } catch (Throwable) {}
    if (!is_dir($tmp)) return;
    foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($tmp, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST) as $f) $f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname());
    @rmdir($tmp);
};
register_shutdown_function($stop);

$serve = function (string $name, array $env) use (&$procs, $tmp): int {
    for ($try = 0; $try < 5; $try++) {
        $port = random_int(30000, 39999);
        if (@fsockopen('127.0.0.1', $port, $e1, $e2, 0.2)) continue; // taken
        $log = "$tmp/$name.log";
        $p = proc_open([PHP_BINARY, '-S', "127.0.0.1:$port", '-t', LC_PUBLIC, LC_PUBLIC . '/router.php'], [0 => ['pipe', 'r'], 1 => ['file', $log, 'a'], 2 => ['file', $log, 'a']], $pipes, LC_ROOT, $env + getenv());
        if (!is_resource($p)) continue;
        fclose($pipes[0]);
        for ($i = 0; $i < 80; $i++) {
            if (!proc_get_status($p)['running']) break;
            if ($s = @fsockopen('127.0.0.1', $port, $e1, $e2, 0.2)) { fclose($s); $procs[] = $p; return $port; }
            usleep(100000);
        }
        @proc_terminate($p); @proc_close($p);
    }
    fwrite(STDERR, "Could not start the $name server.\n"); exit(1);
};

/** @return array{0:int, 1:array<string,string>, 2:string} status, headers (lower-case names), body */
$http = function (int $port, string $host, string $path, array $headers = [], string $method = 'GET', string $body = '', ?array &$jar = null, string $prefix = ''): array {
    $headers = ['Host' => $host, 'User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 LorcoveTest'] + $headers;
    if ($jar) $headers['Cookie'] = implode('; ', array_map(fn($k, $v) => "$k=$v", array_keys($jar), $jar));
    $ctx = stream_context_create(['http' => ['method' => $method, 'ignore_errors' => true, 'timeout' => 30, 'follow_location' => 0, 'content' => $body,
        'header' => implode("\r\n", array_map(fn($k, $v) => "$k: $v", array_keys($headers), $headers))]]);
    $raw = (string) @file_get_contents("http://127.0.0.1:$port$prefix$path", false, $ctx);
    $status = 0; $h = [];
    foreach ($http_response_header ?? [] as $i => $line) {
        if ($i === 0) { $status = (int) (explode(' ', $line)[1] ?? 0); continue; }
        if (!str_contains($line, ':')) continue;
        [$k, $v] = array_map('trim', explode(':', $line, 2));
        $h[strtolower($k)] = $v;
        if ($jar !== null && strtolower($k) === 'set-cookie' && preg_match('/^([^=]+)=([^;]*)/', $v, $m)) $jar[$m[1]] = $m[2];
    }
    return [$status, $h, $raw];
};

$pass = 0; $fail = [];
$check = function (string $name, bool $ok, string $detail = '') use (&$pass, &$fail) {
    if ($ok) { $pass++; echo "  ok    $name\n"; return; }
    $fail[] = $name; echo "  FAIL  $name" . ($detail !== '' ? "\n        $detail" : '') . "\n";
};
// Nothing a visitor receives may carry configuration or a PHP/database error.
$leaks = fn(string $body, array $extra = []) => array_values(array_filter(array_merge(['SQLSTATE', 'PDOException', 'Stack trace', 'Fatal error', 'Warning:', 'DB_PASS', 'APP_KEY', 'Access denied', TEST_DB], $extra), fn($s) => $s !== '' && str_contains($body, $s)));
$clean = fn(array $r, array $extra = []) => ($l = $leaks($r[2], $extra)) ? 'leaks: ' . implode(', ', $l) : '';
$says = fn(array $r) => "HTTP {$r[0]}" . (isset($r[1]['location']) ? " → {$r[1]['location']}" : '') . ' · ' . trim(substr(preg_replace('/\s+/', ' ', strip_tags($r[2])), 0, 120));

// The settings file each copy reads (Env::fileFor). The whole project folder uploaded as the website carries this PC's
// .env along; the server must read the .env.production beside it, and this PC must keep reading its own .env.
echo "Settings file\n";
$both = $tmp . '/env-both'; $one = $tmp . '/env-one';
foreach ([$both . '/.env', $both . '/.env.production', $one . '/.env'] as $f) { @mkdir(dirname($f), 0700, true); file_put_contents($f, "APP_ENV=x\n"); }
$check('server with the whole project folder reads .env.production', basename(Lorcove\Core\Env::fileFor($both, false)) === '.env.production');
$check('this PC keeps reading .env', basename(Lorcove\Core\Env::fileFor($both, true)) === '.env' && basename(Lorcove\Core\Env::fileFor($both)) === '.env');
$check('server with the release zip (only .env) reads .env', basename(Lorcove\Core\Env::fileFor($one, false)) === '.env');

echo "Live settings (APP_ENV=production, APP_URL=https://lorcove.com, MODULE_MODE=path)\n";
$port = $serve('live', $live);

$r = $http($port, 'lorcove.com', '/');
$check('lorcove.com / is the homepage (200)', $r[0] === 200 && str_contains($r[2], '<title>Lorcove · Make every invite feel personal</title>'), $says($r));
$check('lorcove.com / never shows "' . MESSAGE . '"', !str_contains($r[2], MESSAGE));
$check('canonical address is https://lorcove.com/', str_contains($r[2], '<link rel="canonical" href="https://lorcove.com/">') && !str_contains($r[2], 'http://localhost'), 'canonical or a leftover development address is wrong');
$check('forms may post only to https://lorcove.com (CSP form-action)', str_contains($r[1]['content-security-policy'] ?? '', "form-action 'self' https://lorcove.com;"), $r[1]['content-security-policy'] ?? 'no CSP header');
$check('homepage carries no configuration or errors', ($m = $clean($r)) === '', $m);

$r = $http($port, 'www.lorcove.com', '/?from=test');
$check('www.lorcove.com/?from=test → 301 https://lorcove.com/?from=test', $r[0] === 301 && ($r[1]['location'] ?? '') === 'https://lorcove.com/?from=test', $says($r));
$r = $http($port, 'WWW.LORCOVE.COM', '/templates');
$check('WWW.LORCOVE.COM/templates (any letter case) → 301 https://lorcove.com/templates', $r[0] === 301 && ($r[1]['location'] ?? '') === 'https://lorcove.com/templates', $says($r));
$r = $http($port, 'lorcove.com', '/templates');
$check('the redirect target answers 200 itself (one hop, no loop)', $r[0] === 200 && !isset($r[1]['location']), $says($r));
$r = $http($port, 'lorcove.com:443', '/');
$check('lorcove.com:443 (explicit port) is the same site', $r[0] === 200, $says($r));

foreach (['evil.example', 'lorcove.com.evil.example', 'evil-lorcove.com', 'xlorcove.com', 'mail.lorcove.com', 'www.www.lorcove.com', 'localhost', '127.0.0.1', 'lorcove.localhost', 'wedding.lorcove.localhost'] as $h) {
    $r = $http($port, $h, '/');
    $check("unknown host $h → 404, nothing served", $r[0] === 404 && str_contains($r[2], MESSAGE) && !str_contains($r[2], 'Make every invite feel personal'), $says($r));
}
$r = $http($port, 'evil.example', '/api/templates');
$check('API on an unknown host → 404 JSON, no data', $r[0] === 404 && str_contains($r[1]['content-type'] ?? '', 'json') && !str_contains($r[2], '"templates"'), $says($r));

$r = $http($port, 'lorcove.com', '/healthz');
$j = json_decode($r[2], true);
$check('/healthz → 200 {ok, db: true, env: production}, nothing else', $r[0] === 200 && is_array($j) && $j['ok'] === true && $j['db'] === true && $j['env'] === 'production' && array_keys($j) === ['ok', 'db', 'time', 'env'], $says($r));
$r = $http($port, 'lorcove.com', '/api/templates', ['Accept' => 'application/json']);
$j = json_decode($r[2], true);
$check('API /api/templates → 200 JSON with templates', $r[0] === 200 && str_contains($r[1]['content-type'] ?? '', 'json') && !empty($j['templates'][0]['id']), $says($r));
$r = $http($port, 'lorcove.com', '/wedding');
$check('lorcove.com/wedding (path mode) → 200, no redirect to a subdomain', $r[0] === 200 && !isset($r[1]['location']), $says($r));
$r = $http($port, 'wedding.lorcove.com', '/');
$check('wedding.lorcove.com stays recognised for later (the six occasion subdomains)', $r[0] === 200 && !str_contains($r[2], MESSAGE), $says($r));

foreach (['/signin', '/signup', '/forgot'] as $p) {
    $r = $http($port, 'lorcove.com', $p);
    $check("sign-in route $p → 200", $r[0] === 200 && str_contains($r[2], '<form'), $says($r));
}
$jar = [];
$r = $http($port, 'lorcove.com', '/signin', [], 'GET', '', $jar);
preg_match('/name="csrf-token" content="([^"]+)"/', $r[2], $m);
$form = http_build_query(['_csrf' => $m[1] ?? '', 'email' => 'nobody@lorcove.test', 'password' => 'not-the-password-1']);
$r = $http($port, 'lorcove.com', '/signin', ['Origin' => 'https://lorcove.com', 'Content-Type' => 'application/x-www-form-urlencoded'], 'POST', $form, $jar);
$check('POST /signin from https://lorcove.com reaches the check (422 wrong password)', $r[0] === 422 && str_contains($r[2], 'do not match an account'), $says($r));
$r = $http($port, 'lorcove.com', '/signin', ['Origin' => 'https://evil.example', 'Content-Type' => 'application/x-www-form-urlencoded'], 'POST', $form, $jar);
$check('POST /signin from another site → 403', $r[0] === 403, $says($r));

echo "Development values that were on the server (APP_ENV=local, APP_URL=http://localhost/lorcove)\n";
$port = $serve('devfile', $devfile);
foreach (['lorcove.com', 'www.lorcove.com'] as $h) {
    $r = $http($port, $h, '/');
    $check("$h → 404 \"" . MESSAGE . '" (the reported failure, reproduced)', $r[0] === 404 && str_contains($r[2], MESSAGE), $says($r));
}
$r = $http($port, 'localhost', '/');
$check('localhost still works with development values', $r[0] === 200 && str_contains($r[2], 'Make every invite feel personal'), $says($r));

echo "Live settings with a wrong database login\n";
$port = $serve('nodb', $nodb);
$secrets = [$fakeUser, $fakePass, '127.0.0.1'];
$r = $http($port, 'lorcove.com', '/');
$check('homepage → 503 "taking a short break"', $r[0] === 503 && str_contains($r[2], 'taking a short break'), $says($r));
$check('…and shows no login, password, host or database name', ($m = $clean($r, $secrets)) === '', $m);
$r = $http($port, 'lorcove.com', '/healthz');
$j = json_decode($r[2], true);
$check('/healthz → 503 {ok: false, db: false}, no login details', $r[0] === 503 && is_array($j) && $j['db'] === false && ($m = $clean($r, $secrets)) === '', $says($r));
$r = $http($port, 'lorcove.com', '/api/templates', ['Accept' => 'application/json']);
$check('API → 503 database_unavailable, no login details', $r[0] === 503 && str_contains($r[2], 'database_unavailable') && ($m = $clean($r, $secrets)) === '', $says($r));

echo "HTTPS rule in .htaccess (XAMPP Apache at http://127.0.0.1/lorcove/)\n";
if (!@fsockopen('127.0.0.1', 80, $e1, $e2, 1)) {
    echo "  skip  Apache is not running\n";
} else {
    $r = $http(80, 'lorcove.com', '/', [], 'GET', '', $none, '/lorcove');
    $check('http:// with Host lorcove.com → 301 to https://lorcove.com/…', $r[0] === 301 && str_starts_with($r[1]['location'] ?? '', 'https://lorcove.com/'), $says($r));
    $r = $http(80, 'localhost', '/healthz', [], 'GET', '', $none, '/lorcove');
    $check('http://localhost (development) is not redirected', $r[0] === 200 && !isset($r[1]['location']), $says($r));
}

$stop();
$total = $pass + count($fail);
echo "\nDone: $pass of $total passed\n";
exit($fail ? 1 : 0);
