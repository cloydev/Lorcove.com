<?php
declare(strict_types=1);

/*
 * Lorcove bootstrap: autoloading, environment, error handling.
 * Every entry point (public/index.php, bin/*.php, tests) requires this file.
 */

define('LC_ROOT', dirname(__DIR__));
define('LC_APP', __DIR__);
define('LC_STORAGE', (PHP_SAPI === 'cli' && getenv('LC_STORAGE_DIR')) ? getenv('LC_STORAGE_DIR') : LC_ROOT . '/storage'); // the override exists for tests
// The web folder: public/ in this project, public_html/ on Hostinger.
define('LC_PUBLIC', getenv('LC_PUBLIC_DIR') ?: (is_dir(LC_ROOT . '/public') ? LC_ROOT . '/public' : LC_ROOT . '/public_html'));

spl_autoload_register(static function (string $class): void {
    if (!str_starts_with($class, 'Lorcove\\')) return;
    $file = LC_APP . '/src/' . str_replace('\\', '/', substr($class, 8)) . '.php';
    if (is_file($file)) require $file;
});

require LC_APP . '/helpers.php';

// .env on this PC; on the live server a .env.production beside it wins (Env::fileFor).
Lorcove\Core\Env::load(Lorcove\Core\Env::fileFor(LC_ROOT));
Lorcove\Core\Config::boot(require LC_APP . '/config.php');
// Keys made by the WaizEarn dashboard's "Connect Lorcove" (storage/link.json) win over the WAIZEARN_* keys above.
Lorcove\Domain\Link::overlay();

date_default_timezone_set('UTC'); // storage and arithmetic in UTC; presentation converts per event/user zone
mb_internal_encoding('UTF-8');

$lcDebug = Lorcove\Core\Config::bool('app.debug');
error_reporting(E_ALL);
ini_set('display_errors', $lcDebug && PHP_SAPI === 'cli' ? '1' : '0');
ini_set('log_errors', '1');
ini_set('error_log', LC_STORAGE . '/logs/php-' . gmdate('Y-m') . '.log');

set_error_handler(static function (int $severity, string $message, string $file, int $line): bool {
    if (!(error_reporting() & $severity)) return false;
    throw new ErrorException($message, 0, $severity, $file, $line);
});
