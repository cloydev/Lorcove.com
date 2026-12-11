<?php
declare(strict_types=1);

use Lorcove\Core\Csrf;
use Lorcove\Core\Url;

function e(mixed $v): string { return htmlspecialchars((string) $v, ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML5, 'UTF-8'); }

function asset(string $path): string { return Url::asset($path); }

function art(string $path): string { return Url::art($path); }

function url(string $path = '/'): string { return Url::main($path); }

function module_url(string $occasion, string $path = '/'): string { return Url::module($occasion, $path); }

/** Inline SVG icon from the Lorcove sprite (decorative; label the parent control). */
function icon(string $id, int $size = 20, string $class = 'ic'): string
{
    return '<svg class="' . e($class) . '" width="' . $size . '" height="' . $size . '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="' . e(asset('icons-sprite.svg')) . '#' . e($id) . '"></use></svg>';
}

function csrf_token(): string { return Csrf::token($GLOBALS['lc_request'] ?? null); }

function csrf_field(): string { return '<input type="hidden" name="_csrf" value="' . e(csrf_token()) . '">'; }

/** JSON for a <script type="application/json"> block: safe against </script> and HTML injection. */
function json_script(string $id, mixed $data): string
{
    $json = json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_INVALID_UTF8_SUBSTITUTE);
    return '<script type="application/json" id="' . e($id) . '">' . $json . '</script>';
}

function money(int $cents, string $currency = 'USD'): string
{
    $sym = ['USD' => '$', 'PHP' => '₱'][$currency] ?? ($currency . ' ');
    return $sym . number_format($cents / 100, 2);
}

function fmt_date(?string $utc, string $tz = 'Asia/Manila', string $format = 'j M Y'): string
{
    if (!$utc) return '';
    return (new DateTimeImmutable($utc, new DateTimeZone('UTC')))->setTimezone(new DateTimeZone($tz))->format($format);
}
