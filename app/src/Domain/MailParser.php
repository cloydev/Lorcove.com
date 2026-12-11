<?php
declare(strict_types=1);

namespace Lorcove\Domain;

/** Reads the few things a conversation needs from a raw email: who, what it answers, the words and the files. */
final class MailParser
{
    /** @return array{id: string, inReplyTo: ?string, references: string[], from: string, fromName: string, subject: string, text: string, files: array<int, array{name: string, data: string}>, auto: bool} */
    public static function parse(string $raw): array
    {
        [$h, $body] = self::split($raw);
        $ids = preg_match_all('/<[^<>\s]+>/', ($h['references'] ?? '') . ' ' . ($h['in-reply-to'] ?? ''), $m) ? array_values(array_unique($m[0])) : [];
        $from = self::decode($h['from'] ?? '');
        $addr = preg_match('/<([^<>\s]+@[^<>\s]+)>/', $from, $a) ? $a[1] : trim($from);
        $found = ['plain' => null, 'html' => null, 'files' => []];
        self::walk($h, $body, $found, 0);
        $text = $found['plain'] ?? ($found['html'] !== null ? self::htmlToText($found['html']) : '');
        $id = preg_match('/<[^<>\s]+>/', $h['message-id'] ?? '', $x) ? $x[0] : '<no-id.' . substr(hash('sha256', $raw), 0, 32) . '@lorcove.invalid>';
        return [
            'id' => mb_substr($id, 0, 250), 'inReplyTo' => preg_match('/<[^<>\s]+>/', $h['in-reply-to'] ?? '', $y) ? $y[0] : null, 'references' => $ids,
            'from' => strtolower($addr), 'fromName' => trim(preg_replace('/<.*>/', '', $from) ?? '', " \t\""),
            'subject' => self::decode($h['subject'] ?? ''), 'text' => self::newWords($text), 'files' => $found['files'],
            'auto' => preg_match('/^(auto-replied|auto-generated|auto-notified)/i', $h['auto-submitted'] ?? '') === 1 || isset($h['x-autoreply']),
        ];
    }

    /** @return array{0: array<string, string>, 1: string} */
    private static function split(string $raw): array
    {
        $raw = preg_replace('/^\r?\n+/', '', $raw) ?? $raw;
        $parts = preg_split('/\r?\n\r?\n/', $raw, 2);
        $h = [];
        foreach (preg_split('/\r?\n(?![ \t])/', $parts[0] ?? '') ?: [] as $line) {
            if (!str_contains($line, ':')) continue;
            [$k, $v] = explode(':', $line, 2);
            $k = strtolower(trim($k));
            if (!isset($h[$k])) $h[$k] = trim(preg_replace('/\r?\n[ \t]+/', ' ', $v) ?? $v);
        }
        return [$h, $parts[1] ?? ''];
    }

    private static function walk(array $h, string $body, array &$found, int $depth): void
    {
        $type = strtolower(trim(explode(';', $h['content-type'] ?? 'text/plain')[0]));
        if ($depth < 6 && str_starts_with($type, 'multipart/') && preg_match('/boundary\s*=\s*"?([^";\r\n]+)"?/i', $h['content-type'] ?? '', $m)) {
            foreach (array_slice(explode('--' . trim($m[1]), $body), 1) as $part) {
                if (str_starts_with($part, '--')) break;
                [$ph, $pb] = self::split(ltrim($part, "\r\n"));
                self::walk($ph, $pb, $found, $depth + 1);
            }
            return;
        }
        $data = match (strtolower($h['content-transfer-encoding'] ?? '')) {
            'base64' => (string) base64_decode(preg_replace('/\s+/', '', $body) ?? ''),
            'quoted-printable' => quoted_printable_decode($body),
            default => $body,
        };
        $name = null;
        foreach ([$h['content-disposition'] ?? '', $h['content-type'] ?? ''] as $v) {
            if ($name === null && preg_match('/(?:file)?name\*\s*=\s*([\w-]+)\'[^\']*\'([^;\s]+)/i', $v, $m)) $name = self::utf8(rawurldecode($m[2]), $m[1]);
            if ($name === null && preg_match('/(?:file)?name\s*=\s*"?([^";\r\n]+)"?/i', $v, $m)) $name = self::decode($m[1]);
        }
        $attached = str_starts_with(strtolower($h['content-disposition'] ?? ''), 'attachment') || $name !== null;
        if ($attached && !str_starts_with($type, 'text/')) { $found['files'][] = ['name' => $name ?? 'file', 'data' => $data]; return; }
        if ($attached) return;
        $charset = preg_match('/charset\s*=\s*"?([\w-]+)"?/i', $h['content-type'] ?? '', $c) ? $c[1] : 'UTF-8';
        if ($type === 'text/plain' && $found['plain'] === null) $found['plain'] = self::utf8($data, $charset);
        elseif ($type === 'text/html' && $found['html'] === null) $found['html'] = self::utf8($data, $charset);
    }

    private static function utf8(string $s, string $charset): string
    {
        $out = @iconv($charset, 'UTF-8//TRANSLIT//IGNORE', $s);
        return mb_scrub($out !== false && $out !== '' ? $out : $s, 'UTF-8');
    }

    private static function decode(string $s): string
    {
        $d = @iconv_mime_decode($s, ICONV_MIME_DECODE_CONTINUE_ON_ERROR, 'UTF-8');
        return mb_scrub($d !== false ? $d : $s, 'UTF-8');
    }

    private static function htmlToText(string $html): string
    {
        $html = preg_replace(['#<(style|script|head)\b.*?</\1>#is', '#<br\s*/?>#i', '#</(p|div|tr|li|h\d)>#i', '#<blockquote\b.*#is'], ['', "\n", "\n", ''], $html) ?? $html;
        return html_entity_decode(strip_tags($html), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    }

    /** Keeps what the person just wrote and drops the quoted history below it. */
    private static function newWords(string $text): string
    {
        $text = str_replace(["\r\n", "\r", "\u{00A0}"], ["\n", "\n", ' '], $text);
        $keep = [];
        foreach (explode("\n", $text) as $line) {
            if (preg_match('/^\s*(On .{6,160} wrote:|-{2,}\s*Original Message\s*-{2,}|From:\s.+@.+|_{10,})\s*$/i', $line)) break;
            if (str_starts_with(ltrim($line), '>')) continue;
            $keep[] = rtrim($line);
        }
        $out = trim(preg_replace("/\n{3,}/", "\n\n", implode("\n", $keep)) ?? '');
        return mb_substr($out !== '' ? $out : trim($text), 0, 20000);
    }
}
