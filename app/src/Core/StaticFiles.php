<?php
declare(strict_types=1);

namespace Lorcove\Core;

/**
 * Serves a public file when the web server did not: an occasion subdomain whose folder only forwards to the
 * front controller (public_html/wedding/ on Hostinger). Only known file types inside the public folder; never PHP or dotfiles.
 */
final class StaticFiles
{
    private const TYPES = [
        'css' => 'text/css; charset=utf-8', 'js' => 'text/javascript; charset=utf-8', 'json' => 'application/json', 'svg' => 'image/svg+xml',
        'webp' => 'image/webp', 'png' => 'image/png', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'ico' => 'image/x-icon', 'woff2' => 'font/woff2',
        'mp4' => 'video/mp4', 'm4a' => 'audio/mp4', 'txt' => 'text/plain; charset=utf-8',
    ];

    private static function head(string $line): void { if (!headers_sent()) header($line); }
    private static function code(int $status): void { if (!headers_sent()) http_response_code($status); }

    public static function serve(): bool
    {
        $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
        if ($method !== 'GET' && $method !== 'HEAD') return false;
        $path = rawurldecode((string) (parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH) ?? '/'));
        $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
        if (!isset(self::TYPES[$ext]) || str_contains($path, "\0") || preg_match('#(^|/)\.#', $path)) return false;
        $base = Config::str('app.base');
        if ($base !== '' && str_starts_with($path, $base . '/')) $path = substr($path, strlen($base));
        $immutable = (bool) preg_match('#^/assets/v[0-9a-z]+/(.+)$#', $path, $m);
        if ($immutable) $path = '/assets/' . $m[1];
        $root = realpath(LC_PUBLIC);
        $file = $root ? realpath($root . $path) : false;
        if (!$file || !str_starts_with($file, $root . DIRECTORY_SEPARATOR) || !is_file($file)) return false;

        $size = (int) filesize($file);
        $etag = '"' . dechex((int) filemtime($file)) . '-' . dechex($size) . '"';
        self::head('Content-Type: ' . self::TYPES[$ext]);
        self::head('Cache-Control: ' . ($immutable ? 'public, max-age=31536000, immutable' : 'public, max-age=604800'));
        self::head('ETag: ' . $etag);
        self::head('Accept-Ranges: bytes');
        self::head('X-Content-Type-Options: nosniff');
        if (($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) { self::code(304); return true; }
        $start = 0; $end = $size - 1;
        // Ranges: iPhones ask for audio and video in pieces and refuse files served whole.
        if (preg_match('/^bytes=(\d*)-(\d*)$/', (string) ($_SERVER['HTTP_RANGE'] ?? ''), $r) && ($r[1] !== '' || $r[2] !== '')) {
            if ($r[1] === '') $start = max(0, $size - (int) $r[2]);
            else { $start = (int) $r[1]; if ($r[2] !== '') $end = min($end, (int) $r[2]); }
            if ($start > $end) { self::code(416); self::head("Content-Range: bytes */$size"); return true; }
            self::code(206);
            self::head("Content-Range: bytes $start-$end/$size");
        }
        self::head('Content-Length: ' . ($end - $start + 1));
        if ($method === 'HEAD') return true;
        $fh = fopen($file, 'rb');
        fseek($fh, $start);
        for ($left = $end - $start + 1; $left > 0 && !feof($fh); $left -= strlen($chunk)) { $chunk = (string) fread($fh, min(65536, $left)); echo $chunk; }
        fclose($fh);
        return true;
    }
}
