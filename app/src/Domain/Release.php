<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Migrator;

/**
 * What a release does to a live copy, in one place. bin/deploy.php runs it from a terminal; the WaizEarn dashboard's
 * Connect button runs it through Link::setup() on servers without one (Hostinger shared hosting, 8 December 2026).
 * It only adds: the storage folders, missing tables and columns (database/migrations, each once), the design catalogue
 * (the Seeder keeps every staff change and makes a new version only when a definition changed) and a new asset version.
 * Running it again changes nothing that is already there.
 */
final class Release
{
    public const FOLDERS = ['cache', 'logs', 'sessions', 'media', 'uploads', 'mail-outbox'];

    /** @return list<string> what was done, one line each */
    public static function apply(): array
    {
        $log = [];
        foreach (self::FOLDERS as $d) if (!is_dir(LC_STORAGE . "/$d")) @mkdir(LC_STORAGE . "/$d", 0700, true);
        $ran = Migrator::run(LC_ROOT . '/database/migrations', function (string $m) use (&$log): void { $log[] = $m; });
        if (!$ran) $log[] = 'schema is up to date';
        foreach (Seeder::run() as $l) $log[] = $l;
        $log[] = 'asset version ' . self::publishAssets();
        return $log;
    }

    /** Migration files not applied yet (all of them when the database is empty). @param list<string> $applied */
    public static function pending(array $applied): array
    {
        $files = array_map('basename', glob(LC_ROOT . '/database/migrations/*.{sql,php}', GLOB_BRACE) ?: []);
        sort($files, SORT_STRING);
        return array_values(array_diff($files, $applied));
    }

    /** A new version for the styles and scripts, so browsers fetch what this release brought. */
    public static function publishAssets(): string
    {
        @unlink(LC_STORAGE . '/cache/build-id');
        $h = hash_init('crc32b');
        foreach (['css', 'js', 'admin'] as $dir) {
            foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator(LC_PUBLIC . "/assets/$dir", \FilesystemIterator::SKIP_DOTS)) as $f) hash_update_file($h, $f->getPathname());
        }
        $id = hash_final($h);
        @file_put_contents(LC_STORAGE . '/cache/build-id', $id);
        return $id;
    }
}
