<?php
declare(strict_types=1);

namespace Lorcove\Core;

/** Version-guarded migrations: each file runs once and is recorded in schema_migrations. */
final class Migrator
{
    public static function run(string $dir, ?callable $log = null): array
    {
        $log ??= static fn(string $m) => null;
        DB::exec('CREATE TABLE IF NOT EXISTS schema_migrations (version VARCHAR(120) NOT NULL PRIMARY KEY, applied_at DATETIME NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
        $applied = array_column(DB::all('SELECT version FROM schema_migrations'), 'version');
        $files = glob($dir . '/*.{sql,php}', GLOB_BRACE) ?: [];
        sort($files, SORT_STRING);
        $ran = [];
        foreach ($files as $file) {
            $version = basename($file);
            if (in_array($version, $applied, true)) continue;
            $log("Applying $version");
            if (str_ends_with($file, '.sql')) {
                foreach (self::split((string) file_get_contents($file)) as $stmt) DB::pdo()->exec($stmt);
            } else {
                $fn = require $file;
                if (is_callable($fn)) $fn();
            }
            DB::insert('schema_migrations', ['version' => $version, 'applied_at' => Clock::sql()]);
            $ran[] = $version;
        }
        return $ran;
    }

    /** Splits a SQL file on semicolons that end a line, ignoring "--" comment lines. */
    public static function split(string $sql): array
    {
        $lines = array_filter(explode("\n", str_replace("\r\n", "\n", $sql)), fn($l) => !str_starts_with(ltrim($l), '--'));
        $out = [];
        $buf = '';
        foreach ($lines as $line) {
            $buf .= $line . "\n";
            if (preg_match('/;\s*$/', $line)) { $out[] = trim($buf); $buf = ''; }
        }
        if (trim($buf) !== '') $out[] = trim($buf);
        return array_values(array_filter($out, fn($s) => $s !== '' && $s !== ';'));
    }
}
