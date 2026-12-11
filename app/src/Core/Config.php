<?php
declare(strict_types=1);

namespace Lorcove\Core;

final class Config
{
    private static array $data = [];

    public static function boot(array $data): void { self::$data = $data; }

    public static function get(string $path, mixed $default = null): mixed
    {
        $node = self::$data;
        foreach (explode('.', $path) as $key) {
            if (!is_array($node) || !array_key_exists($key, $node)) return $default;
            $node = $node[$key];
        }
        return $node;
    }

    public static function str(string $path, string $default = ''): string { return (string) self::get($path, $default); }
    public static function int(string $path, int $default = 0): int { return (int) self::get($path, $default); }
    public static function bool(string $path, bool $default = false): bool { return (bool) self::get($path, $default); }

    /** Override for tests only. */
    public static function set(string $path, mixed $value): void
    {
        $ref = &self::$data;
        foreach (explode('.', $path) as $key) {
            if (!isset($ref[$key]) || !is_array($ref[$key])) $ref[$key] = $ref[$key] ?? [];
            $ref = &$ref[$key];
        }
        $ref = $value;
    }

    public static function isProduction(): bool { return self::str('app.env') === 'production'; }
}
