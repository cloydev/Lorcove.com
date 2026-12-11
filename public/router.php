<?php
declare(strict_types=1);

/*
 * Router for PHP's built-in development server:
 *   php -d extension=gd -S 127.0.0.1:8080 -t public public/router.php
 * Mirrors public/.htaccess: versioned asset paths map to real files, real files
 * are served directly, everything else goes to index.php.
 */
$path = rawurldecode((string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH));

if (preg_match('#^/assets/v[0-9a-z]+/(.+)$#', $path, $m)) {
    $file = __DIR__ . '/assets/' . $m[1];
    if (is_file($file) && !str_contains($m[1], '..')) {
        $types = ['js' => 'text/javascript', 'css' => 'text/css', 'svg' => 'image/svg+xml', 'woff2' => 'font/woff2', 'json' => 'application/json', 'webp' => 'image/webp', 'png' => 'image/png'];
        $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
        header('Content-Type: ' . ($types[$ext] ?? 'application/octet-stream'));
        header('Cache-Control: public, max-age=31536000, immutable');
        header('Access-Control-Allow-Origin: *');
        readfile($file);
        return true;
    }
}
if ($path !== '/' && is_file(__DIR__ . $path) && !str_contains($path, '..') && !str_ends_with($path, '.php')) {
    if (str_starts_with($path, '/assets/')) header('Cache-Control: public, max-age=604800');
    return false; // let the built-in server stream the file
}
require __DIR__ . '/index.php';
