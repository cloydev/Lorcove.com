<?php
declare(strict_types=1);

namespace Lorcove\Core;

use Lorcove\Domain\Occasions;
use Throwable;

final class App
{
    public static function handle(Request $req): Response
    {
        $GLOBALS['lc_request'] = $req;
        Url::adapt($req);
        Session::init($req);
        Clock::applyTestHeader($req->header('X-Lorcove-Test-Now'));

        try {
            $resolved = Url::resolveHost($req->host);
            if ($resolved === null) throw HttpError::notFound('This address is not part of Lorcove.');
            if (!empty($resolved['www'])) {
                return Response::redirect(Url::main($req->path) . self::qs($req), 301);
            }
            $scope = $resolved['scope'];
            $path = $req->path;
            $req->module = $resolved['module'];

            // Path mode: lorcove.com/wedding/… serves the wedding module. In subdomain mode the same
            // address permanently redirects to wedding.lorcove.com/… so links stay canonical.
            if ($scope === 'main' && preg_match('#^/([a-z]+)(/.*)?$#', $path, $m) && ($occ = Occasions::bySubdomain($m[1]))) {
                if (Url::moduleMode() === 'subdomain') {
                    return Response::redirect(Url::module($occ, $m[2] ?? '/') . self::qs($req), 301);
                }
                $scope = 'module';
                $req->module = $occ;
                $path = ($m[2] ?? '') === '' ? '/' : $m[2];
            }

            $router = self::router();
            $allowed = [];
            $match = $router->match($req->method === 'HEAD' ? 'GET' : $req->method, $path, $scope, $allowed);
            if ($match === null && $req->method === 'HEAD') $match = $router->match('HEAD', $path, $scope, $allowed);
            if ($match === null) {
                if ($allowed) throw new HttpError(405, 'method', 'This action is not supported here.');
                // Trailing-slash tolerance for page routes.
                if ($path !== '/' && str_ends_with($path, '/')) return Response::redirect($req->base . rtrim($req->path, '/') . self::qs($req), 301);
                throw HttpError::notFound();
            }
            [$route, $params] = $match;
            $req->params = $params;

            if (in_array($req->method, ['POST', 'PUT', 'PATCH', 'DELETE'], true) && empty($route['opts']['nocsrf'])) {
                Csrf::verify($req);
            }
            $handler = $route['handler'];
            $result = is_array($handler) ? (new $handler[0]())->{$handler[1]}($req) : $handler($req);
            $res = $result instanceof Response ? $result : Response::html((string) $result);
        } catch (HttpError $e) {
            $res = self::errorResponse($req, $e);
        } catch (Throwable $e) {
            if (self::databaseDown($e)) return self::secure($req, self::offline($req, $e));
            $id = substr(bin2hex(random_bytes(4)), 0, 8);
            error_log("[lorcove $id] " . get_class($e) . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine() . "\n" . $e->getTraceAsString());
            $msg = Config::bool('app.debug') ? $e->getMessage() . ' (' . basename($e->getFile()) . ':' . $e->getLine() . ')' : 'Something went wrong on our side.';
            $res = self::errorResponse($req, new HttpError(500, 'server_error', $msg, ['errorId' => $id]));
        }
        Session::close();
        return self::secure($req, $res);
    }

    /** The server cannot reach MySQL, or the database was not created yet. */
    private static function databaseDown(Throwable $e): bool
    {
        return $e instanceof \PDOException && in_array((int) ($e->errorInfo[1] ?? $e->getCode()), [1045, 1049, 1146, 2002, 2003, 2006, 2013], true);
    }

    /** A page that needs no database: says what to do locally, stays calm in public. */
    private static function offline(Request $req, Throwable $e): Response
    {
        $code = (int) ($e->errorInfo[1] ?? $e->getCode());
        error_log("[lorcove] database unavailable ($code): " . $e->getMessage());
        $public = 'Lorcove is taking a short break. Please try again in a minute.';
        $local = match ($code) {
            1049, 1146 => 'The database is not set up yet. In a terminal in the lorcove folder run: php bin/migrate.php --create --seed',
            1045 => 'MySQL refused the login. Check DB_USER and DB_PASS in the .env file.',
            default => 'MySQL is not running. Open the XAMPP Control Panel, press Start next to MySQL, then refresh this page.',
        };
        $msg = Config::isProduction() ? $public : $local;
        if ($req->wantsJson()) return Response::json(['ok' => false, 'error' => ['code' => 'database_unavailable', 'message' => $msg]], 503, ['Retry-After' => '60']);
        // Self-contained (no database, no layout): the light wordmark on the night colour of the site, one button.
        $logo = e(Url::asset('brand/lorcove-light-144.webp')); $font = e(Url::asset('fonts/google-sans-flex.woff2'));
        $html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><meta name="theme-color" content="#130932"><title>Lorcove · back in a moment</title>'
            . '<style>@font-face{font-family:"Lorcove UI";font-weight:400 800;font-display:swap;src:url(' . $font . ') format("woff2")}'
            . 'body{margin:0;min-height:100svh;display:grid;place-items:center;background:radial-gradient(120% 80% at 50% 0%,#3a1d8f 0%,#130932 62%);color:#f3eeff;font:400 18px/1.55 "Lorcove UI",system-ui,-apple-system,"Segoe UI",sans-serif;text-align:center}'
            . 'main{max-width:34rem;padding:40px 26px}img{width:min(250px,62vw);height:auto}h1{font-size:2rem;line-height:1.15;letter-spacing:-.01em;margin:30px 0 10px}p{margin:0 0 28px;color:#cfc4ee}'
            . 'a{display:inline-block;padding:14px 26px;border-radius:16px;background:linear-gradient(135deg,#8a52fb,#5c23d0);color:#fff;font-weight:600;text-decoration:none;box-shadow:0 12px 30px -12px rgba(138,82,251,.8)}a:focus-visible{outline:3px solid #cdb6ff;outline-offset:3px}</style></head>'
            . '<body><main><img src="' . $logo . '" alt="Lorcove" width="250" height="96"><h1>Back in a moment</h1><p>' . e($msg) . '</p><a href="">Try again</a></main></body></html>';
        return Response::html($html, 503)->header('Retry-After', '60');
    }

    private static function qs(Request $req): string
    {
        $q = (string) parse_url((string) ($req->server['REQUEST_URI'] ?? ''), PHP_URL_QUERY);
        return $q !== '' ? '?' . $q : '';
    }

    private static ?Router $router = null;

    public static function router(): Router
    {
        if (self::$router) return self::$router;
        $r = new Router();
        (require LC_APP . '/routes.php')($r);
        return self::$router = $r;
    }

    public static function errorResponse(Request $req, HttpError $e): Response
    {
        if ($req->wantsJson()) return Response::json($e->toArray(), $e->status);
        $page = new PageMeta();
        $page->title($e->status === 404 ? 'Page not found' : 'Something went wrong');
        $page->noindex = true;
        $page->module = $req->module;
        try {
            $html = View::render('pages/error', ['status' => $e->status, 'message' => $e->getMessage(), 'details' => $e->details], 'layouts/site', $page);
        } catch (Throwable $inner) {
            error_log('Error page failed: ' . $inner->getMessage());
            $html = '<!doctype html><meta charset="utf-8"><title>Lorcove</title><p>' . e($e->getMessage()) . '</p>';
        }
        return Response::html($html, $e->status);
    }

    /** Security headers for every response. */
    private static function secure(Request $req, Response $res): Response
    {
        $google = 'https://accounts.google.com';
        $origins = [];
        foreach (Occasions::all() as $key => $o) $origins[] = Url::moduleOrigin($key);
        $origins = implode(' ', array_unique($origins));
        $csp = [
            "default-src 'self'",
            "script-src 'self' $google/gsi/client",
            "style-src 'self' 'unsafe-inline' $google/gsi/style",
            "img-src 'self' data: blob: https://*.googleusercontent.com",
            "media-src 'self' blob:",
            "font-src 'self'",
            "connect-src 'self' $google/gsi/",
            "frame-src $google/gsi/",
            "frame-ancestors 'self'",
            "form-action 'self' $origins",
            "base-uri 'self'",
            "object-src 'none'",
        ];
        $res->headers += [
            'Content-Security-Policy' => implode('; ', $csp),
            'X-Content-Type-Options' => 'nosniff',
            'Referrer-Policy' => 'strict-origin-when-cross-origin',
            'Permissions-Policy' => 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
            'Cross-Origin-Opener-Policy' => 'same-origin-allow-popups',
            'X-Frame-Options' => 'SAMEORIGIN',
        ];
        if ($req->isHttps()) $res->headers['Strict-Transport-Security'] = 'max-age=31536000';
        if (!isset($res->headers['Cache-Control'])) $res->headers['Cache-Control'] = 'no-cache, private';
        return $res;
    }
}
