<?php
declare(strict_types=1);

namespace Lorcove\Core;

/**
 * CSRF protection for state changes on the apex site:
 *  1. Origin (or Referer) must be one of our own origins.
 *  2. A token must match: the session token when a session exists, otherwise a
 *     double-submit cookie (lets signed-out creators publish without a session).
 */
final class Csrf
{
    private static ?string $cookieToken = null;

    public static function cookieName(Request $r): string { return $r->isHttps() ? '__Host-lc_csrf' : 'lc_csrf'; }

    public static function token(?Request $r = null): string
    {
        if (Session::peek()) {
            $t = Session::get('_csrf');
            if (!is_string($t) || strlen($t) < 32) { $t = Crypto::token(24); Session::put('_csrf', $t); }
            return $t;
        }
        return self::cookieToken($r);
    }

    /** Double-submit token for visitors without a session. */
    public static function cookieToken(?Request $r): string
    {
        if (self::$cookieToken) return self::$cookieToken;
        $name = $r ? self::cookieName($r) : 'lc_csrf';
        $existing = $_COOKIE[$name] ?? '';
        if (is_string($existing) && preg_match('/^[A-Za-z0-9_-]{32,}$/', $existing)) return self::$cookieToken = $existing;
        $t = Crypto::token(24);
        if (!headers_sent() && PHP_SAPI !== 'cli') {
            setcookie($name, $t, ['expires' => 0, 'path' => Url::base() . '/', 'secure' => $r?->isHttps() ?? false, 'httponly' => false, 'samesite' => 'Strict']);
        }
        return self::$cookieToken = $t;
    }

    public static function verify(Request $r): void
    {
        self::verifyOrigin($r);
        $sent = (string) ($r->header('X-CSRF-Token') ?? $r->input('_csrf', '') ?? '');
        if ($sent === '') throw new HttpError(403, 'csrf', 'Your session expired. Refresh the page and try again.');
        $candidates = [];
        if (Session::peek()) { $s = Session::get('_csrf'); if (is_string($s)) $candidates[] = $s; }
        $c = $_COOKIE[self::cookieName($r)] ?? '';
        if (is_string($c) && $c !== '') $candidates[] = $c;
        foreach ($candidates as $expected) if (hash_equals($expected, $sent)) return;
        throw new HttpError(403, 'csrf', 'Your session expired. Refresh the page and try again.');
    }

    public static function verifyOrigin(Request $r): void
    {
        $origin = $r->header('Origin');
        if ($origin === null || $origin === '' || $origin === 'null') {
            $ref = $r->header('Referer');
            if ($ref === null || $ref === '') return; // some privacy tools strip both; the token still applies
            $p = parse_url($ref);
            $origin = ($p['scheme'] ?? '') . '://' . ($p['host'] ?? '') . (isset($p['port']) ? ':' . $p['port'] : '');
        }
        if (!Url::isOwnOrigin($origin)) throw new HttpError(403, 'origin', 'This request came from an unexpected site.');
    }
}
