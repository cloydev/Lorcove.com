<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use DateTimeImmutable;
use DateTimeZone;

/** Server mirror of public/assets/js/renderer/text.js — same placeholders, same formats. */
final class Text
{
    public static function event(?array $ev, string $style = 'long'): string
    {
        if (!$ev || empty($ev['local'])) return '';
        if ($style === 'label') return (string) ($ev['label'] ?? '');
        try {
            $tz = new DateTimeZone($ev['tz'] ?? 'Asia/Manila');
            $d = isset($ev['utc']) ? (new DateTimeImmutable($ev['utc']))->setTimezone($tz) : new DateTimeImmutable($ev['local'], $tz);
        } catch (\Throwable) { return str_replace('T', ' ', (string) $ev['local']); }
        return match ($style) {
            'date' => $d->format('l, F j, Y'),
            'short' => $d->format('M j, Y'),
            'time' => $d->format('g:i A'),
            'year' => $d->format('Y'),
            'weekday' => $d->format('l'),
            'dayMonth' => $d->format('F j'),
            default => $d->format('l, F j, Y \a\t g:i A'),
        };
    }

    public static function value(array $def, array $draft, string $name, array $extra = []): string
    {
        if (array_key_exists($name, $extra)) return (string) $extra[$name];
        if (str_contains($name, ':')) {
            [$fmt, $id] = explode(':', $name, 2);
            $v = $draft['fields'][$id] ?? null;
            return is_array($v) ? self::event($v, $fmt) : '';
        }
        if (isset($def['computed'][$name])) return Draft::computed($def, $draft, $name);
        if ($name === 'coverEyebrow') return (string) ($def['coverEyebrow'] ?? '');
        $v = $draft['fields'][$name] ?? null;
        if ($v === null) return '';
        foreach ($def['fields'] as $f) {
            if ($f['id'] === $name && $f['type'] === 'choice') {
                foreach ($f['choices'] as $c) if ($c['id'] === $v) return $c['label'];
                return '';
            }
        }
        if (is_string($v)) return trim($v);
        if (is_array($v) && array_key_exists('name', $v)) return !empty($v['hidden']) ? '' : (string) $v['name'];
        if (is_array($v) && !empty($v['local'])) return self::event($v, 'long');
        return is_scalar($v) ? (string) $v : '';
    }

    public static function fill(array $def, array $draft, ?string $str, array $extra = [], bool $strict = false): string
    {
        $missing = false;
        $out = preg_replace_callback('/\{([\w:]+)(?:\|([^}]*))?\}/', function ($m) use ($def, $draft, $extra, &$missing) {
            $v = self::value($def, $draft, $m[1], $extra);
            if ($v === '' && !isset($m[2])) $missing = true;
            return $v !== '' ? $v : ($m[2] ?? '');
        }, (string) $str) ?? '';
        return $strict && $missing ? '' : trim($out);
    }

    /** @return array<int, array{text: string, style: string}> */
    public static function slotLines(array $def, array $draft, array $slot): array
    {
        $has = fn($k) => self::value($def, $draft, $k) !== '';
        $out = [];
        foreach ($slot['lines'] ?? [] as $line) {
            if (isset($line['requires']) && !array_reduce((array) $line['requires'], fn($c, $k) => $c && $has($k), true)) continue;
            if (isset($line['unless']) && array_reduce((array) $line['unless'], fn($c, $k) => $c || $has($k), false)) continue;
            $text = self::fill($def, $draft, $line['text'], [], true);
            if ($text !== '') $out[] = ['text' => $text, 'style' => $line['style'] ?? 'body'];
        }
        return $out;
    }

    /** Mirror of Scene.slotRect(): alternate text area while a photo occupies part of the art. */
    public static function slotRect(array $slot, array $draft): array
    {
        $alt = $slot['rectWithMedia'] ?? null;
        if ($alt) {
            $ref = $draft['fields'][$alt['field']] ?? null;
            $on = empty($alt['section']) || ($draft['sections'][$alt['section']] ?? true);
            if (is_array($ref) && ($ref['source'] ?? 'none') !== 'none' && $on) return $alt;
        }
        return $slot['rect'];
    }

    /** Inline CSS custom properties for the chosen palette and typography. */
    public static function themeStyle(array $def, array $draft): string
    {
        $palette = $def['palettes'][0] ?? ['vars' => []];
        foreach ($def['palettes'] ?? [] as $p) if ($p['id'] === ($draft['theme']['palette'] ?? '')) $palette = $p;
        $typo = $def['typography'][0] ?? null;
        foreach ($def['typography'] ?? [] as $t) if ($t['id'] === ($draft['theme']['typography'] ?? '')) $typo = $t;
        $css = '';
        foreach ($palette['vars'] as $k => $v) if (preg_match('/^--[a-z0-9-]+$/', $k) && preg_match('/^#[0-9a-fA-F]{3,8}$/', $v)) $css .= "$k:$v;";
        if ($typo) {
            $css .= "--f-display:'" . addslashes($typo['display']) . "','Google Sans Flex',sans-serif;--f-text:'" . addslashes($typo['text']) . "','Google Sans Flex',sans-serif;"
                . '--f-weight:' . (int) ($typo['weight'] ?? 400) . ';--f-track:' . (float) ($typo['track'] ?? 0) . 'em;--f-size:' . (float) ($typo['size'] ?? 1) . ';--f-caps:' . (empty($typo['caps']) ? 'none' : 'uppercase') . ';';
        }
        return $css;
    }
}
