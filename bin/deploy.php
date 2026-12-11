<?php
declare(strict_types=1);
/**
 * Run on the server after uploading a release.
 *   php bin/deploy.php --check     look only: PHP, extensions, configuration, folders, database
 *   php bin/deploy.php             check, migrate, refresh the catalogue, publish the new asset version
 * It stops before changing anything when a check fails. It never creates databases, sends mail or touches WaizEarn.
 */
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require dirname(__DIR__) . '/app/bootstrap.php';

use Lorcove\Core\{Config, DB};
use Lorcove\Domain\{MailSettings, Policy, Release, Settings};

$only = in_array('--check', $argv, true);
$prod = Config::isProduction();
$fail = 0; $warn = 0;
$line = function (string $state, string $what, string $note = '') use (&$fail, &$warn) {
    if ($state === 'FAIL') $fail++; if ($state === 'todo') $warn++;
    echo '  ', str_pad($state, 5), $what, $note !== '' ? "  ($note)" : '', "\n";
};
$bytes = fn(string $v): int => (int) $v * (['k' => 1024, 'm' => 1048576, 'g' => 1073741824][strtolower(substr(trim($v), -1))] ?? 1);

echo "Server\n";
$line(PHP_VERSION_ID >= 80200 ? 'ok' : 'FAIL', 'PHP ' . PHP_VERSION, PHP_VERSION_ID >= 80200 ? '' : 'needs 8.2 or newer: hPanel → Advanced → PHP Configuration');
foreach (['pdo_mysql', 'mbstring', 'openssl', 'json', 'iconv', 'curl'] as $x) $line(extension_loaded($x) ? 'ok' : 'FAIL', "extension $x");
$line(extension_loaded('gd') ? 'ok' : 'todo', 'extension gd', extension_loaded('gd') ? '' : 'recommended: resizes uploaded photos on the server');
$need = max(Config::int('limits.video_bytes'), Config::int('limits.image_bytes'));
$line($bytes((string) ini_get('upload_max_filesize')) >= $need && $bytes((string) ini_get('post_max_size')) >= $need ? 'ok' : 'todo', 'upload limits', 'upload_max_filesize ' . ini_get('upload_max_filesize') . ', post_max_size ' . ini_get('post_max_size') . ' here; the web PHP may differ. Wanted: at least ' . round($need / 1048576) . 'M');

echo "Configuration\n";
$envFile = Lorcove\Core\Env::fileFor(LC_ROOT);
$line(is_file($envFile) ? 'ok' : 'todo', 'settings file ' . basename($envFile), is_file($envFile) ? '' : 'or set the same names in hPanel');
// The whole project folder uploaded as the website (7 December 2026) brings this PC's .env along; a live copy must
// carry .env.production beside it, or its .env must be the live one.
if (basename($envFile) === '.env' && !$prod) $line(PHP_OS_FAMILY === 'Windows' ? 'ok' : 'FAIL', 'APP_ENV ' . Config::str('app.env'), PHP_OS_FAMILY === 'Windows' ? 'this PC' : 'this .env is not the live one: upload .env.production next to it');
$key = Config::str('app.key');
$line(strlen((string) base64_decode(preg_replace('/^base64:/', '', $key))) >= 32 ? 'ok' : 'FAIL', 'APP_KEY', 'keep it: it unlocks the saved mailbox password');
$line(!$prod || str_starts_with(Config::str('app.url'), 'https://') ? 'ok' : 'FAIL', 'APP_URL ' . Config::str('app.url'), $prod ? 'production must be https' : 'environment: ' . Config::str('app.env'));
if ($prod) {
    foreach (['app.debug' => 'APP_DEBUG', 'dev.clock_header' => 'DEV_CLOCK_HEADER', 'staff.local_login' => 'STAFF_LOCAL_LOGIN'] as $k => $name) $line(Config::bool($k) ? 'FAIL' : 'ok', "$name is off");
    $line(strlen(Config::str('waizearn.staff_secret')) >= 32 ? 'ok' : 'todo', 'WAIZEARN_STAFF_SECRET', 'the Lorcove section of the WaizEarn dashboard needs it');
    $line(strlen(Config::str('waizearn.partner_secret')) >= 32 && Config::str('waizearn.partner_url') !== '' ? 'ok' : 'todo', 'WaizEarn total', 'without it the sponsor card shows the brand credit only');
    if (Config::str('app.module_mode') === 'subdomain') {
        $missing = array_values(array_filter(array_column(Lorcove\Domain\Occasions::all(), 'subdomain'), fn($s) => gethostbyname("$s." . Config::str('app.host')) === "$s." . Config::str('app.host')));
        $line($missing ? 'FAIL' : 'ok', 'occasion subdomains', $missing ? 'not found yet: ' . implode(', ', $missing) . '. Create them in hPanel, or set MODULE_MODE=path until they exist' : 'all six resolve');
    }
}

echo "Folders\n";
foreach (['cache', 'logs', 'sessions', 'media', 'uploads', 'mail-outbox'] as $d) {
    $p = LC_STORAGE . "/$d"; if (!is_dir($p)) @mkdir($p, 0700, true);
    $line(is_dir($p) && is_writable($p) ? 'ok' : 'FAIL', "storage/$d is writable");
}
$line(!str_starts_with(str_replace('\\', '/', LC_STORAGE), str_replace('\\', '/', LC_PUBLIC)) ? 'ok' : 'FAIL', 'uploads are outside the web root');

echo "Database\n";
try { DB::value('SELECT 1'); $line('ok', 'connected to ' . Config::str('db.name') . ' on ' . DB::value('SELECT @@hostname')); $line(str_contains(strtolower((string) DB::value('SELECT VERSION()')), 'maria') || (int) DB::value('SELECT VERSION()') >= 8 ? 'ok' : 'todo', 'server ' . DB::value('SELECT VERSION()')); }
catch (Throwable $e) { $line('FAIL', 'database', $e->getMessage()); }

if ($fail) { echo "\n$fail problem(s) to fix first. Nothing was changed.\n"; exit(1); }
if ($only) { echo "\nReady to deploy" . ($warn ? " ($warn suggestion(s) above)" : '') . ".\n"; exit; }

echo "Release\n";
// The same steps the WaizEarn dashboard's "Connect Lorcove" runs on servers without a terminal (Domain\Release).
foreach (Release::apply() as $l) $line('ok', $l);

echo "Owner decisions still open\n";
$open = array_filter([
    Policy::current()['mode'] !== 'owner' ? 'Hosting policy: dashboard → Lorcove → Settings → Adopt this policy' : null,
    MailSettings::status()['effectiveTransport'] === 'file' ? 'Mailbox: dashboard → Lorcove → Mail → Connect mailbox (until then no email is delivered)' : null,
    empty(Settings::get('sponsor.metric')['approvedBy']) ? 'WaizEarn paid-out total: dashboard → Lorcove → Sponsorship → Approve' : null,
    Config::str('google.client_id') === '' ? 'Google sign-in: GOOGLE_CLIENT_ID (email sign-in works without it)' : null,
    (int) DB::value("SELECT COUNT(*) FROM stock_media WHERE approval = 'pending'") ? 'Library media: confirm rights in Templates & media' : null,
]);
foreach ($open ?: ['none'] as $o) echo '  - ', $o, "\n";
echo "\nDone. Cron: */5 * * * * php " . LC_ROOT . "/bin/worker.php --quiet\n";
