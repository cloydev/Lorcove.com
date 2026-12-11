<?php
declare(strict_types=1);

namespace Lorcove\Domain;

/** Minimal ISO-BMFF reader: duration (mvhd), track dimensions (tkhd), track types (hdlr) and codec (stsd); can blank metadata in place. */
final class Mp4
{
    /** @return array{durationMs:int, width:int, height:int, hasVideo:bool, hasAudio:bool, codec:string}|null */
    public static function probe(string $path): ?array
    {
        $fh = @fopen($path, 'rb');
        if (!$fh) return null;
        $size = filesize($path);
        $out = ['durationMs' => 0, 'width' => 0, 'height' => 0, 'hasVideo' => false, 'hasAudio' => false, 'codec' => ''];
        try {
            self::walk($fh, 0, $size, $out, 0);
        } finally {
            fclose($fh);
        }
        return $out['durationMs'] > 0 ? $out : null;
    }

    /**
     * Blanks user data, location, camera and purchase tags without moving a byte of video:
     * the boxes become "free" space filled with zeros, so every sample offset stays valid.
     */
    public static function scrub(string $path): int
    {
        $fh = fopen($path, 'r+b');
        if (!$fh) return 0;
        $n = 0;
        $visit = function (int $pos, int $end, int $depth) use (&$visit, $fh, &$n): void {
            while ($pos + 8 <= $end && $depth < 6) {
                fseek($fh, $pos);
                $hdr = (string) fread($fh, 8);
                if (strlen($hdr) < 8) return;
                $len = unpack('N', $hdr)[1]; $type = substr($hdr, 4, 4); $head = 8;
                if ($len === 1) { $len = (int) unpack('J', (string) fread($fh, 8))[1]; $head = 16; } elseif ($len === 0) $len = $end - $pos;
                if ($len < $head || $pos + $len > $end) return;
                if (in_array($type, ['udta', 'meta', 'uuid'], true)) {
                    fseek($fh, $pos + 4); fwrite($fh, 'free');
                    fseek($fh, $pos + $head);
                    for ($left = $len - $head; $left > 0; $left -= $w) { $w = min(65536, $left); fwrite($fh, str_repeat("\0", $w)); }
                    $n++;
                } elseif (in_array($type, ['moov', 'trak', 'mdia'], true)) $visit($pos + $head, $pos + $len, $depth + 1);
                $pos += $len;
            }
        };
        $visit(0, (int) filesize($path), 0);
        fclose($fh);
        clearstatcache(true, $path);
        return $n;
    }

    private static function walk($fh, int $start, int $end, array &$out, int $depth): void
    {
        if ($depth > 8) return;
        $pos = $start;
        $lastTkhd = null;
        while ($pos + 8 <= $end) {
            fseek($fh, $pos);
            $hdr = fread($fh, 8);
            if (strlen($hdr) < 8) return;
            $len = unpack('N', substr($hdr, 0, 4))[1];
            $type = substr($hdr, 4, 4);
            $headerLen = 8;
            if ($len === 1) { $big = fread($fh, 8); $len = (int) (unpack('J', $big)[1]); $headerLen = 16; }
            elseif ($len === 0) $len = $end - $pos;
            if ($len < $headerLen) return;
            $body = $pos + $headerLen;
            switch ($type) {
                case 'moov': case 'trak': case 'mdia': case 'minf': case 'stbl':
                    self::walk($fh, $body, $pos + $len, $out, $depth + 1);
                    break;
                case 'mvhd':
                    fseek($fh, $body);
                    $d = fread($fh, 32);
                    $ver = ord($d[0]);
                    if ($ver === 1) { $scale = unpack('N', substr($d, 20, 4))[1]; $dur = unpack('J', substr($d, 24, 8))[1]; }
                    else { $scale = unpack('N', substr($d, 12, 4))[1]; $dur = unpack('N', substr($d, 16, 4))[1]; }
                    if ($scale > 0) $out['durationMs'] = (int) round($dur / $scale * 1000);
                    break;
                case 'tkhd':
                    fseek($fh, $body);
                    $d = fread($fh, 92);
                    $ver = ord($d[0]);
                    $off = $ver === 1 ? 88 : 76;
                    if (strlen($d) >= $off + 8) {
                        $w = unpack('N', substr($d, $off, 4))[1] >> 16;
                        $h = unpack('N', substr($d, $off + 4, 4))[1] >> 16;
                        if ($w > 0 && $h > 0) { $out['width'] = max($out['width'], $w); $out['height'] = max($out['height'], $h); }
                    }
                    break;
                case 'stsd':
                    fseek($fh, $body + 12);
                    $c = (string) fread($fh, 4);
                    if ($out['hasVideo'] && $out['codec'] === '' && !in_array($c, ['mp4a', 'Opus', 'ac-3', 'ec-3', 'alac'], true)) $out['codec'] = $c;
                    break;
                case 'hdlr':
                    fseek($fh, $body + 8);
                    $h = fread($fh, 4);
                    if ($h === 'vide') $out['hasVideo'] = true;
                    if ($h === 'soun') $out['hasAudio'] = true;
                    break;
            }
            $pos += $len;
        }
    }
}
