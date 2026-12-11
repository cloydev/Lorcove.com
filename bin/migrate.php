<?php
declare(strict_types=1);
/**
 * php bin/migrate.php            apply pending migrations
 * php bin/migrate.php --seed     … then seed catalogue, plans, policies and (local only) fixtures
 * php bin/migrate.php --create   create the database first (local development only)
 * php bin/migrate.php --fresh --seed   start the LOCAL database over: deletes every account, greeting and reply in it
 *                                      (this PC only; refused in production and for any database not on this PC)
 */
require dirname(__DIR__) . '/app/bootstrap.php';

use Lorcove\Core\Config;
use Lorcove\Core\DB;
use Lorcove\Core\Migrator;

$args = array_slice($argv, 1);
$fresh = in_array('--fresh', $args, true);
if ($fresh || in_array('--create', $args, true)) {
    if (Config::isProduction()) { fwrite(STDERR, "Refusing to create or reset databases in production. Create it in hPanel.\n"); exit(1); }
    $c = Config::get('db');
    $host = DB::hosts()[0];
    $name = preg_replace('/[^A-Za-z0-9_]/', '', $c['name']);
    if ($fresh && (!in_array($host, ['127.0.0.1', 'localhost', '::1'], true) || count(DB::hosts()) > 1 || str_starts_with($name, 'u450699559'))) {
        fwrite(STDERR, "Refusing to reset $name on " . implode(', ', DB::hosts()) . ": --fresh only works on this PC's own database.\n"); exit(1);
    }
    $pdo = new PDO(sprintf('mysql:host=%s;port=%d;charset=utf8mb4', $host, $c['port']), $c['user'], $c['pass'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    if ($fresh) {
        $pdo->exec("DROP DATABASE IF EXISTS `$name`");
        echo "Database $name deleted (local)\n";
    }
    $pdo->exec("CREATE DATABASE IF NOT EXISTS `$name` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    echo "Database $name ready\n";
}

$ran = Migrator::run(dirname(__DIR__) . '/database/migrations', fn($m) => print("$m\n"));
echo $ran ? 'Applied ' . count($ran) . " migration(s)\n" : "Schema is up to date\n";

if (in_array('--seed', $args, true)) {
    $report = Lorcove\Domain\Seeder::run();
    foreach ($report as $line) echo "  · $line\n";
}
