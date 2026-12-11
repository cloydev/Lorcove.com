<?php
declare(strict_types=1);

namespace Lorcove\Core;

final class Str
{
    private const MAP = [
        'à'=>'a','á'=>'a','â'=>'a','ã'=>'a','ä'=>'a','å'=>'a','ā'=>'a','ă'=>'a','ą'=>'a','æ'=>'ae',
        'ç'=>'c','ć'=>'c','č'=>'c','ď'=>'d','đ'=>'d','è'=>'e','é'=>'e','ê'=>'e','ë'=>'e','ē'=>'e','ė'=>'e','ę'=>'e','ě'=>'e',
        'ğ'=>'g','ì'=>'i','í'=>'i','î'=>'i','ï'=>'i','ī'=>'i','į'=>'i','ı'=>'i','ł'=>'l','ľ'=>'l','ñ'=>'n','ń'=>'n','ň'=>'n',
        'ò'=>'o','ó'=>'o','ô'=>'o','õ'=>'o','ö'=>'o','ø'=>'o','ō'=>'o','ő'=>'o','œ'=>'oe','ŕ'=>'r','ř'=>'r','ś'=>'s','š'=>'s','ş'=>'s','ß'=>'ss',
        'ť'=>'t','ţ'=>'t','ù'=>'u','ú'=>'u','û'=>'u','ü'=>'u','ū'=>'u','ů'=>'u','ű'=>'u','ų'=>'u','ý'=>'y','ÿ'=>'y','ź'=>'z','ž'=>'z','ż'=>'z',
        'À'=>'A','Á'=>'A','Â'=>'A','Ã'=>'A','Ä'=>'A','Å'=>'A','Ā'=>'A','Æ'=>'AE','Ç'=>'C','Č'=>'C','È'=>'E','É'=>'E','Ê'=>'E','Ë'=>'E','Ē'=>'E',
        'Ì'=>'I','Í'=>'I','Î'=>'I','Ï'=>'I','Ñ'=>'N','Ò'=>'O','Ó'=>'O','Ô'=>'O','Õ'=>'O','Ö'=>'O','Ø'=>'O','Œ'=>'OE','Š'=>'S','Ù'=>'U','Ú'=>'U','Û'=>'U','Ü'=>'U','Ý'=>'Y','Ž'=>'Z',
        '’'=>"'",'‘'=>"'",'“'=>'"','”'=>'"','–'=>'-','—'=>'-',
    ];

    public static function ascii(string $s): string { return strtr($s, self::MAP); }

    /** Keeps printable text, strips control characters, normalises whitespace. */
    public static function clean(string $s, int $max): string
    {
        $s = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\x{202A}-\x{202E}\x{2066}-\x{2069}]/u', '', $s) ?? '';
        $s = preg_replace('/[ \t]+/u', ' ', $s) ?? '';
        $s = trim($s);
        return mb_substr($s, 0, $max);
    }

    public static function cleanMultiline(string $s, int $max): string
    {
        $s = str_replace(["\r\n", "\r"], "\n", $s);
        $lines = array_map(fn($l) => self::clean($l, $max), explode("\n", $s));
        $s = preg_replace("/\n{3,}/", "\n\n", implode("\n", $lines)) ?? '';
        return mb_substr(trim($s), 0, $max);
    }

    /**
     * Readable link slug that keeps the couple's styling: "Jeo & Ghelee" → "Jeo-&-Ghelee".
     * Letters, digits, "-" and "&" only.
     */
    public static function vanity(string $s, int $max = 60): string
    {
        $s = self::ascii($s);
        $s = str_replace(['+'], ['&'], $s);
        $s = preg_replace('/\s*&\s*/', ' & ', $s) ?? $s;
        $s = preg_replace('/[^A-Za-z0-9& -]+/', ' ', $s) ?? '';
        $s = preg_replace('/[\s-]+/', '-', trim($s)) ?? '';
        $s = preg_replace('/&+/', '&', $s) ?? $s;
        $s = trim($s, '-&');
        if (strlen($s) > $max) $s = rtrim(substr($s, 0, $max), '-&');
        return $s;
    }

    public static function vanityKey(string $slug): string { return strtolower($slug); }

    public static function validVanity(string $s): bool
    {
        return (bool) preg_match('/^[A-Za-z0-9](?:[A-Za-z0-9&-]{0,58}[A-Za-z0-9])?$/', $s) && !str_contains($s, '--&') && !str_contains($s, '&&');
    }

    /**
     * Short, friendly form of a name for links: the whole name when short, otherwise the
     * first real word, skipping abbreviations such as "Ma." (Maria), "Sto.", "Jr.".
     */
    public static function shortName(string $name, int $max = 18): string
    {
        $name = trim(preg_replace('/\s+/u', ' ', $name) ?? $name);
        if (mb_strlen($name) <= $max) return $name;
        foreach (explode(' ', $name) as $w) {
            if (preg_match('/^\p{L}{1,4}\.$/u', $w)) continue;
            if (mb_strlen($w) >= 2) return $w;
        }
        return self::firstName($name);
    }

    public static function firstName(string $name): string
    {
        $name = trim($name);
        return $name === '' ? '' : (preg_split('/\s+/u', $name)[0] ?? $name);
    }

    /** Neutralises spreadsheet formulas when exporting CSV. */
    public static function csvSafe(string $v): string
    {
        return ($v !== '' && strpbrk($v[0], "=+-@\t\r") !== false) ? "'" . $v : $v;
    }
}
