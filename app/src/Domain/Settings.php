<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Clock;
use Lorcove\Core\Crypto;
use Lorcove\Core\DB;

/** Owner-configurable settings. Secret values are encrypted at rest with APP_KEY. */
final class Settings
{
    private static array $cache = [];

    public static function get(string $name, mixed $default = null): mixed
    {
        if (array_key_exists($name, self::$cache)) return self::$cache[$name] ?? $default;
        $row = DB::one('SELECT value, is_secret FROM settings WHERE name = :n', ['n' => $name]);
        if (!$row) { self::$cache[$name] = null; return $default; }
        $raw = (int) $row['is_secret'] === 1 ? Crypto::decrypt($row['value']) : $row['value'];
        $value = $raw === null ? null : json_decode($raw, true);
        self::$cache[$name] = $value;
        return $value ?? $default;
    }

    public static function set(string $name, mixed $value, string $by, bool $secret = false): void
    {
        $json = json_encode($value, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        $stored = $secret ? Crypto::encrypt($json) : $json;
        DB::exec('INSERT INTO settings (name, value, is_secret, updated_by, updated_at) VALUES (:n, :v, :s, :b, :t)
                  ON DUPLICATE KEY UPDATE value = VALUES(value), is_secret = VALUES(is_secret), updated_by = VALUES(updated_by), updated_at = VALUES(updated_at)',
            ['n' => $name, 'v' => $stored, 's' => $secret ? 1 : 0, 'b' => $by, 't' => Clock::sql()]);
        self::$cache[$name] = $value;
    }

    public static function forget(string $name): void { DB::exec('DELETE FROM settings WHERE name = :n', ['n' => $name]); unset(self::$cache[$name]); }

    public static function flush(): void { self::$cache = []; }
}
