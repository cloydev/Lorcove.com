<?php
declare(strict_types=1);

namespace Lorcove\Domain;

/**
 * The size of the words on a card, worked out before the page is sent. The browser measures the real letters a moment later
 * (fitSlot() in renderer/text.js); this does the same sum with the widths of the letters, so the words are there in their
 * final size from the first picture on instead of growing when the scripts arrive.
 * Everything on a card is sized relative to the scene, so one number holds for every screen of the same shape.
 */
final class Fit
{
    /** style => [size in type units, line height, weight in the site's own font (0: the design's display font), follows "Name size"] — mirrors guest.css */
    public const STYLES = [
        'title' => [6.6, 1.04, 0, true], 'name' => [6.0, 1.04, 0, true], 'names' => [7.8, 1.0, 0, true], 'year' => [11.5, 1.0, 0, false],
        'eyebrow' => [2.7, 1.32, 600, false], 'small' => [2.5, 1.32, 550, false], 'sign' => [3.1, 1.32, 550, false], 'body' => [2.9, 1.32, 500, false],
    ];
    private const UNIT = ['portrait' => [1.42, 0.9], 'landscape' => [0.56, 0.4]]; // the type unit and the gap between lines, in hundredths of the scene's width
    private const MIN = 0.5, MAX = 1.22, FLOOR = 0.4;

    /** @param array $lines Text::slotLines(), @param array $rect the text area of this shape: x, y, width, height as parts of the scene */
    public static function of(array $def, array $draft, array $lines, array $rect, string $shape): float
    {
        if (!$lines) return 1.0;
        $typo = $def['typography'][0] ?? []; foreach ($def['typography'] ?? [] as $t) if ($t['id'] === ($draft['theme']['typography'] ?? '')) $typo = $t;
        [$unit, $gap] = self::UNIT[$shape]; $left = ($draft['layout']['align'] ?? 'center') === 'left'; $zoom = (float) ($draft['layout']['scale'] ?? 1);
        $W = $rect[2] * 100; $H = $rect[3] * 100 / (float) ($def['scene']['film']['aspect'][$shape] ?? 1); $set = []; $still = $gap * (count($lines) - 1);
        foreach ($lines as $l) {
            if ($l['style'] === 'amp') { $size = 5.2 * $unit; $high = 0.9; $track = 0.0; $font = 'Instrument Serif|400|italic'; $text = $l['text']; }
            else {
                [$k, $high, $weight, $named] = self::STYLES[$l['style']] ?? self::STYLES['body'];
                $size = $k * $unit * ($weight ? 1 : (float) ($typo['size'] ?? 1)) * ($named ? $zoom : 1); $track = $weight ? -0.005 : (float) ($typo['track'] ?? 0);
                $font = $weight ? "Google Sans Flex|$weight|normal" : ($typo['display'] ?? 'Google Sans Flex') . '|' . (int) ($typo['weight'] ?? 400) . '|normal'; $text = !$weight && !empty($typo['caps']) ? mb_strtoupper($l['text'], 'UTF-8') : $l['text'];
                if ($left && $l['style'] === 'sign') $still += 3.6 * $unit; // the little rule above it
            }
            // Words, each with the space or hyphen after it, at a type size of 1.
            $words = []; foreach (preg_split('/(?<=-)|\s+/u', trim($text), -1, PREG_SPLIT_NO_EMPTY | PREG_SPLIT_OFFSET_CAPTURE) ?: [] as [$w, $at]) $words[] = [self::width($w, $font, $track), preg_match('/\s/u', substr(trim($text), $at + strlen($w), 2)) ? self::width(' ', $font, $track) : 0.0];
            $set[] = [$words, $size, $high];
        }
        $rows = function (float $fit) use ($set, $W): array {
            $out = [];
            foreach ($set as [$words, $size]) { $n = 1; $x = 0.0; foreach ($words as [$w, $space]) { $w *= $size * $fit; if ($x > 0 && $x + $w > $W + 0.05) { $n++; $x = 0.0; } $x += $w + $space * $size * $fit; } $out[] = $n; }
            return $out;
        };
        $over = function (float $fit, float $room = 1.0) use ($set, $rows, $W, $H, $still): bool {
            $high = $still; foreach ($rows($fit) as $i => $n) { $high += $n * $set[$i][1] * $fit * $set[$i][2]; foreach ($set[$i][0] as [$w]) if ($w * $set[$i][1] * $fit > $W + 0.2) return true; }
            return $high > $H * $room + 0.2;
        };
        $search = function (float $lo, float $hi, int $steps, callable $bad): float { for ($i = 0; $i < $steps; $i++) { $mid = ($lo + $hi) / 2; if ($bad($mid)) $hi = $mid; else $lo = $mid; } return round($lo, 3); };
        if (!$over(1.0)) { $base = $rows(1.0); return $search(1.0, self::MAX, 6, fn(float $f) => $over($f, 0.88) || $rows($f) !== $base); }
        if (!$over(self::MIN)) return $search(self::MIN, 1.0, 8, $over(...));
        return $over(self::FLOOR) ? self::FLOOR : $search(self::FLOOR, self::MIN, 8, $over(...));
    }

    /** Width of a text at a type size of 1. */
    private static function width(string $text, string $font, float $track): float
    {
        static $data = null, $index = [];
        $data ??= is_file(LC_ROOT . '/app/type/widths.php') ? require LC_ROOT . '/app/type/widths.php' : ['chars' => '', 'widths' => []];
        if (!$index) $index = array_flip(mb_str_split($data['chars'], 1, 'UTF-8'));
        $w = $data['widths'][$font] ?? []; $sum = 0;
        foreach (mb_str_split($text, 1, 'UTF-8') as $c) $sum += $w[$index[$c] ?? -1] ?? 560;
        return $sum / 1000 + mb_strlen($text, 'UTF-8') * $track;
    }
}
