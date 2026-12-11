<?php
declare(strict_types=1);

namespace Lorcove\Core;

final class Response
{
    public array $headers = [];
    /** @var null|callable */
    public $streamer = null;

    public function __construct(public string $body = '', public int $status = 200, array $headers = [])
    {
        $this->headers = $headers + ['Content-Type' => 'text/html; charset=utf-8'];
    }

    public static function html(string $html, int $status = 200): self { return new self($html, $status); }

    public static function json(mixed $data, int $status = 200, array $headers = []): self
    {
        return new self(json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE),
            $status, ['Content-Type' => 'application/json; charset=utf-8', 'Cache-Control' => 'no-store'] + $headers);
    }

    public static function text(string $text, int $status = 200, string $type = 'text/plain; charset=utf-8'): self
    {
        return new self($text, $status, ['Content-Type' => $type]);
    }

    public static function redirect(string $to, int $status = 302): self
    {
        return new self('', $status, ['Location' => $to, 'Cache-Control' => 'no-store']);
    }

    public static function stream(callable $fn, array $headers, int $status = 200): self
    {
        $r = new self('', $status, $headers);
        $r->streamer = $fn;
        return $r;
    }

    public function header(string $name, string $value): self { $this->headers[$name] = $value; return $this; }

    public function send(): void
    {
        if (!headers_sent()) {
            http_response_code($this->status);
            foreach ($this->headers as $k => $v) {
                foreach ((array) $v as $line) header($k . ': ' . $line, false);
            }
        }
        if ($this->streamer) { ($this->streamer)(); return; }
        echo $this->body;
    }
}
