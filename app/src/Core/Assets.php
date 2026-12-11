<?php
declare(strict_types=1);

namespace Lorcove\Core;

/**
 * Cache-busting build id for CSS/JS. Code is served from /assets/v{build}/… so
 * relative ES-module imports inherit the version and can be cached immutably.
 */
final class Assets
{
    private static ?string $build = null;

    public static function build(): string
    {
        if (self::$build !== null) return self::$build;
        $fixed = Config::str('app.build');
        if ($fixed !== '') return self::$build = preg_replace('/[^a-z0-9]/i', '', $fixed) ?: 'dev';
        return self::$build = self::version(LC_STORAGE . '/cache/build-id', LC_PUBLIC . '/assets', Config::isProduction());
    }

    /**
     * The version of the assets under $assets, kept in the file $cache. On this PC it is worked out on every request. Live, the file
     * is what counts, so a page needn't look at every asset: bin/deploy.php writes it, but files uploaded by hand (hPanel) never
     * run deploy.php, so the file is believed for five minutes at a time and then checked against the assets again (it notes their
     * fingerprint). Otherwise phones would go on using their year-long copies of old scripts next to new ones that import them.
     * A file without a fingerprint (from deploy.php, older code or a copy from the PC) stands while no asset is newer than it.
     */
    public static function version(string $cache, string $assets, bool $live): string
    {
        if (!$live) { $id = self::scan($assets)[0]; @file_put_contents($cache, $id); return $id; }
        $raw = is_file($cache) ? trim((string) @file_get_contents($cache)) : '';
        [$id, $seen] = array_pad(explode("\n", $raw, 2), 2, '');
        $id = (string) preg_replace('/[^a-z0-9]/i', '', $id); $seen = trim($seen);
        if ($id !== '' && time() - (int) @filemtime($cache) < 300) return $id;
        [$now, $newest] = self::scan($assets);
        if ($id === '' || ($seen !== '' ? $seen !== $now : $newest > (int) @filemtime($cache))) $id = $now;
        @file_put_contents($cache, $id . "\n" . $now); // (this also starts the next five minutes)
        return $id;
    }

    /** A fingerprint of the assets' names and modification times, and the newest of those times. */
    private static function scan(string $assets): array
    {
        $h = hash_init('crc32b'); $newest = 0;
        foreach (['css', 'js', 'admin'] as $dir) {
            if (!is_dir($assets . '/' . $dir)) continue;
            $it = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($assets . '/' . $dir, \FilesystemIterator::SKIP_DOTS));
            foreach ($it as $f) { hash_update($h, $f->getPathname() . $f->getMTime()); $newest = max($newest, $f->getMTime()); }
        }
        $sprite = (int) @filemtime($assets . '/icons-sprite.svg');
        hash_update($h, (string) ($sprite ?: '')); $newest = max($newest, $sprite);
        return [hash_final($h), $newest];
    }

    /**
     * Every file the page's scripts import before they can run (static imports, followed through; `import()` loads later
     * on demand), as asset paths. The page lists them as modulepreload, so a phone fetches them all together instead of
     * one import level at a time (a greeting has four levels; on a mobile network each level costs a round trip).
     */
    public static function modules(array $entries): array
    {
        if (!$entries) return [];
        $file = LC_STORAGE . '/cache/modules-' . self::build() . '.json';
        $known = is_file($file) ? (json_decode((string) file_get_contents($file), true) ?: []) : [];
        $key = implode(',', $entries);
        if (isset($known[$key])) return $known[$key];
        $seen = [];
        $walk = function (string $path) use (&$walk, &$seen): void {
            $src = @file_get_contents(LC_PUBLIC . '/assets/' . $path);
            if ($src === false) return;
            preg_match_all('/^(?:import|export)\b[^\'";]*?\bfrom\s*([\'"])(\.[^\'"]+)\1|^import\s*([\'"])(\.[^\'"]+)\3/m', $src, $m, PREG_SET_ORDER);
            foreach ($m as $x) {
                $dep = self::join(dirname($path), ($x[2] ?? '') !== '' ? $x[2] : $x[4]);
                if ($dep === null || isset($seen[$dep]) || !is_file(LC_PUBLIC . '/assets/' . $dep)) continue;
                $seen[$dep] = true;
                $walk($dep);
            }
        };
        foreach ($entries as $e) $walk($e);
        $list = array_values(array_diff(array_keys($seen), $entries));
        if (!is_file($file)) foreach (glob(LC_STORAGE . '/cache/modules-*.json') ?: [] as $old) @unlink($old); // an earlier build's list
        @file_put_contents($file, json_encode($known + [$key => $list]));
        return $list;
    }

    /** 'js/renderer' + '../lib/dom.js' → 'js/lib/dom.js'; null if it climbs out of the assets folder. */
    private static function join(string $dir, string $rel): ?string
    {
        $parts = $dir === '.' ? [] : explode('/', $dir);
        foreach (explode('/', $rel) as $p) {
            if ($p === '' || $p === '.') continue;
            if ($p !== '..') { $parts[] = $p; continue; }
            if (!$parts) return null;
            array_pop($parts);
        }
        return implode('/', $parts);
    }
}
