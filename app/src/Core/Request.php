<?php
declare(strict_types=1);

namespace Lorcove\Core;

final class Request
{
    public array $params = [];      // route parameters
    public ?string $module = null;  // occasion module resolved from the host (or path in path-mode)
    private ?array $jsonBody = null;

    public function __construct(
        public readonly string $method,
        public readonly string $host,
        public readonly string $path,
        public readonly array $query,
        public readonly array $post,
        public readonly array $files,
        public readonly array $server,
        public readonly array $cookies,
        private readonly string $rawBody = '',
        public readonly string $base = '', // install folder, e.g. "/lorcove"; $path never includes it
    ) {}

    /** Folder the site is installed in: "/lorcove" for http://localhost/lorcove/ under XAMPP, empty at a domain root. */
    private static function detectBase(string $path): string
    {
        if (PHP_SAPI === 'cli-server' || PHP_SAPI === 'cli') return '';
        if (Config::isProduction()) { // fixed by APP_URL; folders such as public_html/wedding/ only forward requests
            $c = Config::str('app.base');
            return $c !== '' && ($path === $c || str_starts_with($path, $c . '/')) ? $c : '';
        }
        $dir = rtrim(str_replace('\\', '/', dirname((string) ($_SERVER['SCRIPT_NAME'] ?? ''))), '/.');
        foreach ([$dir, (string) preg_replace('#/public$#', '', $dir)] as $c) {
            if ($c !== '' && ($path === $c || str_starts_with($path, $c . '/'))) return $c;
        }
        return '';
    }

    public static function capture(): self
    {
        $uri = (string) ($_SERVER['REQUEST_URI'] ?? '/');
        $path = (string) (parse_url($uri, PHP_URL_PATH) ?? '/');
        $path = rawurldecode($path);
        if ($path === '' || $path[0] !== '/') $path = '/' . $path;
        $base = self::detectBase($path);
        if ($base !== '') $path = substr($path, strlen($base)) ?: '/';
        $host = strtolower((string) ($_SERVER['HTTP_HOST'] ?? 'localhost'));
        $host = preg_replace('/:\d+$/', '', $host) ?? $host;
        $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
        $raw = in_array($method, ['POST', 'PUT', 'PATCH', 'DELETE'], true) ? (string) file_get_contents('php://input') : '';
        return new self($method, $host, $path, $_GET, $_POST, $_FILES, $_SERVER, $_COOKIE, $raw, $base);
    }

    public function header(string $name): ?string
    {
        $key = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
        if ($name === 'Content-Type') $key = 'CONTENT_TYPE';
        $v = $this->server[$key] ?? null;
        return $v === null ? null : (string) $v;
    }

    public function isJson(): bool { return str_contains((string) $this->header('Content-Type'), 'application/json'); }

    public function raw(): string { return $this->rawBody; }

    public function wantsJson(): bool
    {
        return $this->isJson() || str_starts_with($this->path, '/api/') || str_contains((string) $this->header('Accept'), 'application/json');
    }

    public function json(): array
    {
        if ($this->jsonBody !== null) return $this->jsonBody;
        if (trim($this->rawBody) === '') return $this->jsonBody = [];
        $data = json_decode($this->rawBody, true);
        if (!is_array($data)) throw new HttpError(400, 'bad_json', 'The request body is not valid JSON (UTF-8).');
        return $this->jsonBody = $data;
    }

    /** Body input: JSON or form. */
    public function input(?string $key = null, mixed $default = null): mixed
    {
        $all = $this->isJson() ? $this->json() : $this->post;
        if ($key === null) return $all;
        return $all[$key] ?? $default;
    }

    /** One text value from the body; lists and objects count as missing. */
    public function text(string $key, string $default = ''): string
    {
        $v = $this->input($key);
        return is_string($v) ? $v : (is_int($v) || is_float($v) ? (string) $v : ($v === true ? '1' : $default));
    }

    /** Simple fields only, for services and forms that expect flat text. */
    public function fields(): array { return array_filter((array) $this->input(), 'is_scalar'); }

    public function q(string $key, string $default = ''): string
    {
        $v = $this->query[$key] ?? $default;
        return is_string($v) ? $v : $default;
    }

    public function ip(): string
    {
        if (Config::bool('app.trust_proxy')) {
            $fwd = (string) ($this->server['HTTP_X_FORWARDED_FOR'] ?? '');
            if ($fwd !== '') return trim(explode(',', $fwd)[0]);
        }
        return (string) ($this->server['REMOTE_ADDR'] ?? '0.0.0.0');
    }

    public function isHttps(): bool
    {
        if (($this->server['HTTPS'] ?? '') !== '' && ($this->server['HTTPS'] ?? '') !== 'off') return true;
        return Config::bool('app.trust_proxy') && strtolower((string) ($this->server['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https';
    }
}
