<?php
declare(strict_types=1);
/**
 * Backup without mysqldump or shell tools (works on shared hosting).
 *   php bin/backup.php                         → storage/backups/{time}/  database.sql.gz, files.tar, manifest.json
 *   php bin/backup.php --db-only
 *   php bin/backup.php --verify=DIR            restores the dump into a scratch database, compares every table, removes it
 *       options for --verify on shared hosting: --into=existing_empty_database
 * A backup contains personal data. Download it, store it privately, then delete the copy on the server.
 * Keep .env (APP_KEY!) separately: it is never copied here.
 */
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require dirname(__DIR__) . '/app/bootstrap.php';

use Lorcove\Core\{Clock, Config, DB, Migrator};

$opts = getopt('', ['db-only', 'verify::', 'into::', 'keep::']);
$tables = fn(PDO $p, string $db): array => array_column($p->query('SELECT table_name AS t FROM information_schema.tables WHERE table_schema = ' . $p->quote($db) . " AND table_type = 'BASE TABLE' ORDER BY table_name")->fetchAll(PDO::FETCH_ASSOC), 't');
/** Order-independent fingerprint of a table's rows. */
$print = function (PDO $p, string $t): array {
    $n = 0; $x = str_repeat("\0", 32);
    $st = $p->query("SELECT * FROM `$t`");
    while ($r = $st->fetch(PDO::FETCH_NUM)) { $n++; $x ^= hash('sha256', serialize(array_map(fn($v) => $v === null ? null : (string) $v, $r)), true); }
    return ['rows' => $n, 'hash' => bin2hex($x)];
};

if (isset($opts['verify'])) {
    $dir = rtrim((string) $opts['verify'], '/\\');
    $m = json_decode((string) @file_get_contents("$dir/manifest.json"), true) ?: exit("No manifest.json in $dir\n");
    $c = Config::get('db');
    $pdo = new PDO('mysql:host=' . DB::hosts()[0] . ";port={$c['port']};charset=utf8mb4", $c['user'], $c['pass'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $scratch = (string) ($opts['into'] ?? 'lorcove_restore_test');
    if ($scratch === $c['name']) exit("Refusing to restore over the live database.\n");
    if (!isset($opts['into'])) $pdo->exec("CREATE DATABASE IF NOT EXISTS `$scratch` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    if ($tables($pdo, $scratch)) exit("Database $scratch is not empty. Choose an empty one with --into=.\n");
    $pdo->exec("USE `$scratch`");
    $gz = gzopen("$dir/database.sql.gz", 'rb'); $sql = '';
    while (!gzeof($gz)) $sql .= gzread($gz, 1048576);
    gzclose($gz);
    foreach (Migrator::split($sql) as $stmt) $pdo->exec($stmt);
    $bad = [];
    foreach ($m['tables'] as $t => $want) { $got = $print($pdo, $t); if ($got !== $want) $bad[] = "$t: {$want['rows']} rows expected, {$got['rows']} restored"; }
    foreach ($m['files'] ?? [] as $name => $sha) if (!is_file("$dir/$name") || hash_file('sha256', "$dir/$name") !== $sha) $bad[] = "$name is damaged";
    if (is_file("$dir/files.tar")) { $tar = new PharData("$dir/files.tar"); $n = 0; foreach (new RecursiveIteratorIterator($tar) as $_) $n++; if ($n !== $m['fileCount']) $bad[] = "files.tar holds $n files, expected {$m['fileCount']}"; }
    if (!isset($opts['into'])) $pdo->exec("DROP DATABASE `$scratch`"); // only the scratch copy made above
    echo $bad ? "RESTORE FAILED\n  " . implode("\n  ", $bad) . "\n" : 'Restore verified: ' . count($m['tables']) . ' tables and ' . array_sum(array_column($m['tables'], 'rows')) . ' rows match, ' . ($m['fileCount'] ?? 0) . " files readable.\n";
    exit($bad ? 1 : 0);
}

$dir = LC_STORAGE . '/backups/' . Clock::now()->format('Ymd-His');
if (!is_dir($dir) && !mkdir($dir, 0700, true)) exit("Cannot create $dir\n");
$pdo = DB::pdo();
$pdo->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
$pdo->beginTransaction(); // one consistent moment, without locking the site
$out = gzopen("$dir/database.sql.gz", 'wb6');
gzwrite($out, "-- Lorcove backup " . Clock::sql() . " UTC\nSET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS = 0;\nSET sql_mode = 'NO_AUTO_VALUE_ON_ZERO';\n");
$manifest = ['createdAt' => Clock::now()->format(DATE_ATOM), 'database' => Config::str('db.name'), 'app' => Config::str('app.url'), 'tables' => [], 'files' => [], 'fileCount' => 0];
foreach ($tables($pdo, Config::str('db.name')) as $t) {
    gzwrite($out, preg_replace('/ AUTO_INCREMENT=\d+/', '', (string) $pdo->query("SHOW CREATE TABLE `$t`")->fetch(PDO::FETCH_NUM)[1]) . ";\n");
    $st = $pdo->query("SELECT * FROM `$t`"); $buf = []; $len = 0;
    $flush = function () use (&$buf, &$len, $out, $t) { if ($buf) gzwrite($out, "INSERT INTO `$t` VALUES\n" . implode(",\n", $buf) . ";\n"); $buf = []; $len = 0; };
    while ($r = $st->fetch(PDO::FETCH_NUM)) {
        // Newlines are escaped by quote(), so a statement always ends on its own line.
        $row = '(' . implode(',', array_map(fn($v) => $v === null ? 'NULL' : (is_int($v) || is_float($v) ? (string) $v : $pdo->quote((string) $v)), $r)) . ')';
        $buf[] = $row; $len += strlen($row);
        if ($len > 500000) $flush();
    }
    $flush();
    $manifest['tables'][$t] = $print($pdo, $t);
}
gzwrite($out, "SET FOREIGN_KEY_CHECKS = 1;\n");
gzclose($out);
$pdo->commit();
$manifest['files']['database.sql.gz'] = hash_file('sha256', "$dir/database.sql.gz");
if (!isset($opts['db-only'])) {
    $tar = new PharData("$dir/files.tar");
    foreach (['media', 'uploads'] as $d) if (is_dir(LC_STORAGE . "/$d")) foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator(LC_STORAGE . "/$d", FilesystemIterator::SKIP_DOTS)) as $f) {
        $tar->addFile($f->getPathname(), $d . '/' . str_replace('\\', '/', substr($f->getPathname(), strlen(LC_STORAGE . "/$d") + 1)));
        $manifest['fileCount']++;
    }
    unset($tar);
    if (is_file("$dir/files.tar")) $manifest['files']['files.tar'] = hash_file('sha256', "$dir/files.tar");
}
file_put_contents("$dir/manifest.json", json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
echo "Backup written to $dir\n  ", count($manifest['tables']), ' tables, ', array_sum(array_column($manifest['tables'], 'rows')), ' rows, ', $manifest['fileCount'], " files\n  Check it with: php bin/backup.php --verify=$dir\n";
