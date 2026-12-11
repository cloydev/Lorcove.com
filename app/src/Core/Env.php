<?php
declare(strict_types=1);

namespace Lorcove\Core;

/** Minimal .env reader. Real environment variables always win over the file. */
final class Env
{
    private static array $values = [];

    /**
     * Which settings file this copy reads. This PC (XAMPP on Windows) reads .env. Anywhere else, the live server, a
     * .env.production beside it wins: uploading the whole project folder carries this PC's .env along, and the live
     * site must still read its live settings. On 7 December 2026 it read the uploaded .env (APP_URL=http://localhost/…)
     * and answered every visit with "This address is not part of Lorcove.". The choice depends only on the machine, never
     * on a request, so no visitor can switch a live site to this PC's settings. Same rule as PaldEarn's config/app.php.
     */
    public static function fileFor(string $root, ?bool $thisPc = null): string
    {
        $thisPc ??= PHP_OS_FAMILY === 'Windows' && is_dir('C:/xampp');
        $live = $root . '/.env.production';
        return !$thisPc && is_file($live) ? $live : $root . '/.env';
    }

    public static function load(string $file): void
    {
        if (!is_file($file)) return;
        foreach (file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
            $line = trim($line);
            if ($line === '' || $line[0] === '#' || !str_contains($line, '=')) continue;
            [$key, $value] = array_map('trim', explode('=', $line, 2));
            if (strlen($value) >= 2 && ($value[0] === '"' || $value[0] === "'") && $value[-1] === $value[0]) {
                $value = substr($value, 1, -1);
            }
            self::$values[$key] = $value;
        }
    }

    public static function get(string $key, string $default = ''): string
    {
        $real = getenv($key);
        if ($real !== false && $real !== '') return $real;
        return self::$values[$key] ?? $default;
    }

    public static function bool(string $key, bool $default = false): bool
    {
        $v = strtolower(self::get($key, $default ? '1' : '0'));
        return in_array($v, ['1', 'true', 'yes', 'on'], true);
    }
}
