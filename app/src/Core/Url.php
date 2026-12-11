<?php
declare(strict_types=1);

namespace Lorcove\Core;

use Lorcove\Domain\Occasions;

final class Url
{
    private static function origin(?string $sub = null): string
    {
        $scheme = Config::str('app.scheme', 'http');
        $host = Config::str('app.host');
        $port = Config::get('app.port');
        $defaultPort = $scheme === 'https' ? 443 : 80;
        return $scheme . '://' . ($sub ? $sub . '.' : '') . $host . ($port && $port !== $defaultPort ? ':' . $port : '');
    }

    /** Folder the site lives in ("" at a domain root, "/lorcove" for http://localhost/lorcove/). */
    public static function base(): string { return Config::str('app.base'); }

    public static function main(string $path = '/'): string { return self::origin() . self::base() . $path; }

    /** Public path of something stored without the install folder (library media, sponsor marks). */
    public static function pub(?string $stored): ?string
    {
        return $stored !== null && str_starts_with($stored, '/') ? self::base() . $stored : $stored;
    }

    /** App path from a browser path: /lorcove/studio → /studio. */
    public static function strip(string $path): string
    {
        $b = self::base();
        if ($b === '' || ($path !== $b && !str_starts_with($path, $b . '/'))) return $path;
        return substr($path, strlen($b)) ?: '/';
    }

    /**
     * Development follows the address in the browser, so the same copy answers at http://localhost/lorcove/,
     * at http://192.168.x.x/lorcove/ on a phone in the same Wi-Fi, and at http://wedding.lorcove.localhost:8080/.
     * Production always uses APP_URL.
     */
    public static function adapt(Request $req): void
    {
        if (Config::isProduction()) return;
        $host = $req->host;
        $apex = Config::str('app.host');
        $dev = $apex !== 'lorcove.localhost' && ($host === 'lorcove.localhost' || str_ends_with($host, '.lorcove.localhost'));
        $own = !$dev && ($host === $apex || str_ends_with($host, '.' . $apex));
        $ip = filter_var(trim($host, '[]'), FILTER_VALIDATE_IP);
        $near = $host === 'localhost' || ($ip !== false && filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) === false);
        if (!$own && !$dev && !$near) return;
        if (!$own) {
            Config::set('app.host', $dev ? 'lorcove.localhost' : $host);
            Config::set('app.module_mode', $dev ? 'subdomain' : 'path');
        }
        Config::set('app.scheme', $req->isHttps() ? 'https' : 'http');
        Config::set('app.port', preg_match('/:(\d+)$/', (string) ($req->server['HTTP_HOST'] ?? ''), $m) ? (int) $m[1] : null);
        Config::set('app.base', $req->base);
        Config::set('app.url', self::origin() . $req->base);
    }

    public static function moduleMode(): string { return Config::str('app.module_mode', 'subdomain') === 'path' ? 'path' : 'subdomain'; }

    /** Occasion module address: wedding.lorcove.com/… (or lorcove.com/wedding/… in path mode). */
    public static function module(string $occasion, string $path = '/'): string
    {
        $sub = Occasions::get($occasion)['subdomain'] ?? $occasion;
        if (self::moduleMode() === 'path') return self::origin() . self::base() . '/' . $sub . ($path === '/' ? '' : $path);
        return self::origin($sub) . self::base() . $path;
    }

    public static function moduleOrigin(string $occasion): string
    {
        $sub = Occasions::get($occasion)['subdomain'] ?? $occasion;
        return self::moduleMode() === 'path' ? self::origin() : self::origin($sub);
    }

    /** Encodes one path segment but keeps RFC 3986 sub-delims such as "&" readable. */
    public static function segment(string $s): string
    {
        return preg_replace_callback('/[^A-Za-z0-9\-._~!$&\'()*+,;=:@]/u', static fn($m) => rawurlencode($m[0]), $s) ?? rawurlencode($s);
    }

    public static function publication(string $occasion, string $slug, string $suffix): string
    {
        return self::module($occasion, '/' . self::segment($slug) . '/' . $suffix);
    }

    public static function isOwnOrigin(string $origin): bool
    {
        $origin = strtolower(rtrim($origin, '/'));
        if ($origin === strtolower(self::origin())) return true;
        foreach (Occasions::all() as $key => $o) {
            if ($origin === strtolower(self::origin($o['subdomain']))) return true;
        }
        return false;
    }

    /**
     * Resolves which part of the product a host serves.
     * @return array{scope: string, module: ?string}|null
     */
    public static function resolveHost(string $host): ?array
    {
        $apex = Config::str('app.host');
        $host = strtolower($host);
        if ($host === $apex || $host === 'www.' . $apex) return ['scope' => 'main', 'module' => null, 'www' => $host !== $apex];
        if (str_ends_with($host, '.' . $apex)) {
            $sub = substr($host, 0, -strlen('.' . $apex));
            $occ = Occasions::bySubdomain($sub);
            if ($occ) return ['scope' => 'module', 'module' => $occ, 'www' => false];
        }
        return null;
    }

    public static function asset(string $path): string { return self::base() . '/assets/v' . Assets::build() . '/' . ltrim($path, '/'); }

    /** Artwork lives outside the versioned code path; the manifest version busts caches. */
    public static function art(string $path): string { return self::base() . '/assets/art/' . ltrim($path, '/'); }

    public static function absolute(string $pathOrUrl, ?string $origin = null): string
    {
        if (preg_match('#^https?://#', $pathOrUrl)) return $pathOrUrl;
        return ($origin ?? self::origin()) . $pathOrUrl;
    }

    public static function safeExternal(?string $url, array $allowHosts = []): ?string
    {
        if (!$url) return null;
        $p = parse_url($url);
        if (!$p || !in_array($p['scheme'] ?? '', ['https'], true) || empty($p['host'])) return null;
        if ($allowHosts) {
            $h = strtolower($p['host']);
            $ok = false;
            foreach ($allowHosts as $allowed) if ($h === $allowed || str_ends_with($h, '.' . $allowed)) $ok = true;
            if (!$ok) return null;
        }
        return $url;
    }
}
