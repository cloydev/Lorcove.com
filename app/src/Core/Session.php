<?php
declare(strict_types=1);

namespace Lorcove\Core;

/**
 * Host-only session on the apex site. Guest pages on occasion subdomains never
 * start a session, which keeps them cookie-free and cacheable.
 */
final class Session
{
    private static bool $started = false;
    private static ?Request $req = null;

    public static function init(Request $req): void { self::$req = $req; }

    public static function cookieName(): string
    {
        return self::secure() ? '__Host-lc_session' : 'lc_session';
    }

    private static function secure(): bool
    {
        return (self::$req?->isHttps() ?? false) || Config::str('app.scheme') === 'https';
    }

    /** Start only if the browser already holds a session cookie. */
    public static function peek(): bool
    {
        if (self::$started) return true;
        if (PHP_SAPI === 'cli' && !self::$req) return false;
        if (!isset($_COOKIE[self::cookieName()])) return false;
        self::start();
        return true;
    }

    /** Start (and create when absent). */
    public static function ensure(): void { if (!self::$started) self::start(); }

    private static function start(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) { self::$started = true; return; }
        $dir = LC_STORAGE . '/sessions';
        if (!is_dir($dir)) @mkdir($dir, 0700, true);
        session_save_path($dir);
        session_name(self::cookieName());
        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');
        ini_set('session.gc_maxlifetime', (string) (60 * 60 * 24 * 30));
        ini_set('session.sid_length', '48');
        ini_set('session.sid_bits_per_character', '6');
        session_set_cookie_params([
            'lifetime' => 60 * 60 * 24 * 30,
            'path' => Url::base() . '/',
            'secure' => self::secure(),
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        session_start();
        self::$started = true;
    }

    public static function get(string $key, mixed $default = null): mixed
    {
        if (!self::peek()) return $default;
        return $_SESSION[$key] ?? $default;
    }

    public static function put(string $key, mixed $value): void { self::ensure(); $_SESSION[$key] = $value; }
    public static function forget(string $key): void { if (self::peek()) unset($_SESSION[$key]); }

    public static function regenerate(): void
    {
        self::ensure();
        session_regenerate_id(true);
    }

    public static function destroy(): void
    {
        if (!self::peek()) return;
        $_SESSION = [];
        $p = session_get_cookie_params();
        setcookie(session_name(), '', ['expires' => time() - 3600, 'path' => $p['path'], 'secure' => $p['secure'], 'httponly' => true, 'samesite' => 'Lax']);
        session_destroy();
        self::$started = false;
    }

    public static function flash(string $key, ?string $value = null): ?string
    {
        if ($value !== null) { self::put('_flash_' . $key, $value); return null; }
        $v = self::get('_flash_' . $key);
        if ($v !== null) self::forget('_flash_' . $key);
        return $v;
    }

    public static function close(): void { if (self::$started && session_status() === PHP_SESSION_ACTIVE) session_write_close(); }
}
