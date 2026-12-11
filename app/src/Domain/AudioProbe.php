<?php
declare(strict_types=1);

namespace Lorcove\Domain;

/** Duration readers for MP3 (Xing/VBRI or CBR estimate) and Ogg (last granule ÷ sample rate). */
final class AudioProbe
{
    private const BITRATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
    private const RATES = [44100, 48000, 32000];

    /** MP3 audio without ID3 tags (they can hold names, emails and cover art). */
    public static function withoutTags(string $bin): string
    {
        while (str_starts_with($bin, 'ID3') && strlen($bin) > 10) {
            $s = substr($bin, 6, 4);
            $n = 10 + ((ord($s[0]) & 0x7F) << 21 | (ord($s[1]) & 0x7F) << 14 | (ord($s[2]) & 0x7F) << 7 | (ord($s[3]) & 0x7F)) + ((ord($bin[5]) & 0x10) ? 10 : 0);
            $bin = substr($bin, $n);
        }
        return substr($bin, -128, 3) === 'TAG' ? substr($bin, 0, -128) : $bin;
    }

    public static function mp3(string $path): ?int
    {
        $bin = (string) file_get_contents($path, false, null, 0, 262144);
        $size = filesize($path);
        $i = 0;
        if (str_starts_with($bin, 'ID3')) {
            $s = substr($bin, 6, 4);
            $i = 10 + ((ord($s[0]) & 0x7F) << 21 | (ord($s[1]) & 0x7F) << 14 | (ord($s[2]) & 0x7F) << 7 | (ord($s[3]) & 0x7F));
        }
        $len = strlen($bin);
        while ($i + 4 < $len && !(ord($bin[$i]) === 0xFF && (ord($bin[$i + 1]) & 0xE0) === 0xE0)) $i++;
        if ($i + 4 >= $len) return null;
        $b1 = ord($bin[$i + 1]); $b2 = ord($bin[$i + 2]); $b3 = ord($bin[$i + 3]);
        $mpeg1 = ($b1 & 0x18) === 0x18;
        $layer3 = ($b1 & 0x06) === 0x02;
        if (!$mpeg1 || !$layer3) return null; // MPEG-1 Layer III covers virtually every MP3 people upload
        $br = self::BITRATES[($b2 >> 4) & 0x0F] ?? 0;
        $sr = self::RATES[($b2 >> 2) & 0x03] ?? 0;
        if (!$br || !$sr) return null;
        $mono = (($b3 >> 6) & 0x03) === 3;
        $xingAt = $i + 4 + ($mono ? 17 : 32);
        $tag = substr($bin, $xingAt, 4);
        if (($tag === 'Xing' || $tag === 'Info') && (ord($bin[$xingAt + 7]) & 0x01)) {
            $frames = unpack('N', substr($bin, $xingAt + 8, 4))[1];
            return (int) round($frames * 1152 / $sr * 1000);
        }
        if (substr($bin, $i + 36, 4) === 'VBRI') {
            $frames = unpack('N', substr($bin, $i + 36 + 14, 4))[1];
            return (int) round($frames * 1152 / $sr * 1000);
        }
        return (int) round(($size - $i) * 8 / ($br * 1000) * 1000);
    }

    public static function ogg(string $path): ?int
    {
        $head = (string) file_get_contents($path, false, null, 0, 4096);
        $rate = 0;
        if (($p = strpos($head, "\x01vorbis")) !== false) $rate = unpack('V', substr($head, $p + 12, 4))[1];
        elseif (($p = strpos($head, 'OpusHead')) !== false) $rate = 48000;
        if (!$rate) return null;
        $size = filesize($path);
        $tail = (string) file_get_contents($path, false, null, max(0, $size - 65536));
        $at = strrpos($tail, 'OggS');
        if ($at === false) return null;
        $granule = unpack('P', substr($tail, $at + 6, 8))[1];
        return $granule > 0 ? (int) round($granule / $rate * 1000) : null;
    }
}
