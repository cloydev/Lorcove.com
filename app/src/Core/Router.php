<?php
declare(strict_types=1);

namespace Lorcove\Core;

/**
 * Host-aware router.
 *  scope 'main'   → apex site (lorcove.com)
 *  scope 'module' → occasion subdomains (wedding.lorcove.com …) or /{module}/… in path mode
 *  scope 'any'    → both
 */
final class Router
{
    private array $routes = [];

    public function add(string $methods, string $pattern, callable|array $handler, string $scope = 'main', array $opts = []): void
    {
        $regex = preg_replace_callback('#\{(\w+)(?::([^}]+))?\}#', function ($m) {
            $re = $m[2] ?? '[^/]+';
            return '(?P<' . $m[1] . '>' . $re . ')';
        }, $pattern);
        foreach (explode('|', $methods) as $method) {
            $this->routes[] = ['method' => $method, 'regex' => '#^' . $regex . '$#u', 'handler' => $handler, 'scope' => $scope, 'opts' => $opts, 'pattern' => $pattern];
        }
    }

    public function get(string $p, callable|array $h, string $scope = 'main', array $o = []): void { $this->add('GET|HEAD', $p, $h, $scope, $o); }
    public function post(string $p, callable|array $h, string $scope = 'main', array $o = []): void { $this->add('POST', $p, $h, $scope, $o); }

    /** @return array{0: array, 1: array}|null  [route, params] or null; sets $allowed when path matches but method doesn't */
    public function match(string $method, string $path, string $scope, ?array &$allowed = null): ?array
    {
        $allowed = [];
        foreach ($this->routes as $r) {
            if ($r['scope'] !== 'any' && $r['scope'] !== $scope) continue;
            if (!preg_match($r['regex'], $path, $m)) continue;
            if ($r['method'] !== $method) { $allowed[] = $r['method']; continue; }
            $params = array_filter($m, 'is_string', ARRAY_FILTER_USE_KEY);
            return [$r, $params];
        }
        return null;
    }
}
