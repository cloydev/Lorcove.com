<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Clock;
use Lorcove\Core\Config;
use Lorcove\Core\Crypto;
use Lorcove\Core\DB;
use Lorcove\Core\HttpError;
use Lorcove\Core\Request;
use Lorcove\Core\Response;
use Lorcove\Core\Url;

/**
 * Creator uploads. Content is identified by its bytes (never the extension),
 * images are re-encoded to strip metadata, originals stay private under storage/.
 */
final class Media
{
    public const IMAGE_WIDTHS = [400, 800, 1600];

    public static function limits(): array
    {
        return [
            'image' => ['bytes' => Config::int('limits.image_bytes'), 'types' => ['JPEG', 'PNG', 'WebP']],
            'video' => ['bytes' => Config::int('limits.video_bytes'), 'seconds' => Config::int('limits.video_seconds'), 'types' => ['MP4 (H.264)']],
            'audio' => ['bytes' => Config::int('limits.audio_bytes'), 'seconds' => Config::int('limits.audio_seconds'), 'types' => ['MP3', 'M4A/AAC', 'OGG']],
        ];
    }

    public static function quota(string $tier): int
    {
        return Config::int(match ($tier) { 'studio' => 'limits.studio_storage_bytes', 'premium' => 'limits.premium_storage_bytes', default => 'limits.free_storage_bytes' });
    }

    public static function used(int $userId): int
    {
        return (int) DB::value("SELECT COALESCE(SUM(bytes), 0) FROM media WHERE owner_user_id = :u AND status = 'ready'", ['u' => $userId]);
    }

    /** Sniffs the real type from the first bytes. @return array{kind:string, mime:string, ext:string}|null */
    public static function sniff(string $head): ?array
    {
        if (str_starts_with($head, "\xFF\xD8\xFF")) return ['kind' => 'image', 'mime' => 'image/jpeg', 'ext' => 'jpg'];
        if (str_starts_with($head, "\x89PNG\r\n\x1A\n")) return ['kind' => 'image', 'mime' => 'image/png', 'ext' => 'png'];
        if (str_starts_with($head, 'RIFF') && substr($head, 8, 4) === 'WEBP') return ['kind' => 'image', 'mime' => 'image/webp', 'ext' => 'webp'];
        if (substr($head, 4, 4) === 'ftyp') {
            $brand = substr($head, 8, 4);
            if (in_array($brand, ['M4A ', 'M4B '], true)) return ['kind' => 'audio', 'mime' => 'audio/mp4', 'ext' => 'm4a'];
            if (in_array($brand, ['isom', 'iso2', 'mp41', 'mp42', 'avc1', 'M4V ', 'MSNV', 'dash', 'iso5', 'iso6'], true)) return ['kind' => 'video', 'mime' => 'video/mp4', 'ext' => 'mp4'];
            if (in_array($brand, ['qt  '], true)) return null; // QuickTime .mov: ask for MP4
        }
        if (str_starts_with($head, 'ID3') || (strlen($head) > 1 && ord($head[0]) === 0xFF && (ord($head[1]) & 0xE0) === 0xE0 && (ord($head[1]) & 0x06) !== 0)) return ['kind' => 'audio', 'mime' => 'audio/mpeg', 'ext' => 'mp3'];
        if (str_starts_with($head, 'OggS')) return ['kind' => 'audio', 'mime' => 'audio/ogg', 'ext' => 'ogg'];
        return null;
    }

    /** 'image', 'video' or 'audio' for an upload that still exists. */
    public static function kind(string $publicId): ?string
    {
        static $seen = [];
        return $seen[$publicId] ??= DB::value("SELECT kind FROM media WHERE public_id = :p AND status = 'ready'", ['p' => $publicId]) ?: null;
    }

    /**
     * Free plan, with or without an account: photos and videos of one's own, as many as the design has room for, each
     * one unlocked by a few short pages with ads (Domain\Unlock). One's own music stays Premium. Throws the reason the
     * editor turns into the right next step: the pages (unlock_needed) or the plans.
     */
    private static function freeAllowance(string $kind, ?array $project): void
    {
        if ($kind === 'audio') throw HttpError::locked('Your own music is part of Premium.', ['needed' => 'premium', 'reasons' => ['music']]);
        if (!$project) throw HttpError::bad('Open your greeting first, then add the file there.');
        if (!Unlock::take()) {
            $what = $kind === 'video' ? 'video' : 'photo';
            throw new HttpError(403, 'unlock_needed', "Unlock this upload first: a few short pages, then choose your $what.", ['needed' => 'unlock', 'kind' => $what, 'steps' => Unlock::settings()['steps']]);
        }
    }

    /**
     * Without an account, uploads belong to one greeting and nobody can tidy them later: keep a handful of swapped-out
     * ones for undo, then let the oldest unused go. A signed-in creator's library is never trimmed for them.
     */
    private static function trimUnused(array $project, array $keep): void
    {
        $spare = 12;
        $rows = DB::all("SELECT * FROM media WHERE owner_project_id = :p AND owner_user_id IS NULL AND status = 'ready' ORDER BY id", ['p' => $project['id']]);
        $left = count($rows);
        foreach ($rows as $m) {
            if ($left < $spare) return;
            if (in_array($m['public_id'], $keep, true) || str_contains((string) $project['draft'], '"' . $m['public_id'] . '"') || self::inUse((int) $m['id'])) continue;
            self::delete($m);
            $left--;
        }
    }

    /**
     * @param ?array $user the signed-in creator, or null for someone making a greeting without an account
     * @param ?array $project the greeting being edited (required on the Free plan: the photos belong to it)
     */
    public static function upload(?array $user, array $file, ?string $expectKind = null, ?array $project = null, array $keep = [], ?array $count = null): array
    {
        $uid = $user ? (int) $user['id'] : null;
        $paid = Access::can($uid, 'uploads');
        if (!isset($file['error']) || is_array($file['error'])) throw HttpError::bad('Choose one file to upload.');
        if ($file['error'] === UPLOAD_ERR_INI_SIZE || $file['error'] === UPLOAD_ERR_FORM_SIZE) throw HttpError::bad('That file is larger than the server accepts.');
        if ($file['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name']) && PHP_SAPI !== 'cli') throw HttpError::bad('The upload did not complete. Please try again.');
        $tmp = $file['tmp_name'];
        $bytes = (int) filesize($tmp);
        $type = self::sniff((string) file_get_contents($tmp, false, null, 0, 64));
        if (!$type) throw HttpError::bad('That file type is not supported. Use JPEG, PNG or WebP images, MP4 video, or MP3/M4A/OGG audio.');
        if ($expectKind && $type['kind'] !== $expectKind) throw HttpError::bad("Please choose a $expectKind file for this slot.");
        $lim = self::limits()[$type['kind']];
        if ($bytes > $lim['bytes']) throw HttpError::bad(sprintf('That %s is %.1f MB. The limit is %d MB.', $type['kind'], $bytes / 1048576, intdiv($lim['bytes'], 1048576)));
        $busy = 'You have uploaded a lot in the last hour. Please wait a little.';
        // One upload is taken from the unlocked pass before the work starts, and given back if the file does not make it.
        if (!$paid) self::freeAllowance($type['kind'], $project);
        $giveBack = fn() => !$paid ? Unlock::giveBack() : null;
        try {
            if ($uid !== null && self::used($uid) + ($paid ? $bytes : 0) > ($max = self::quota(Access::tier($uid)))) {
                throw new HttpError(413, 'quota', sprintf('Your library is full (%d MB). Remove an unused upload in My studio › Account first.', intdiv($max, 1048576)));
            }
            \Lorcove\Core\RateLimit::enforce($uid !== null ? "upload:$uid" : 'upload-free:' . $project['created_ip_hash'], $paid ? 60 : 30, 3600, $busy);
        } catch (HttpError $e) { $giveBack(); throw $e; }
        if (!$paid && $uid === null) self::trimUnused($project, $keep);

        $publicId = 'm' . substr(str_replace(['-', '_'], '', Crypto::token(12)), 0, 11);
        $dir = LC_STORAGE . '/media/' . $publicId;
        $origDir = LC_STORAGE . '/uploads/' . gmdate('Y/m');
        @mkdir($dir, 0700, true);
        @mkdir($origDir, 0700, true);
        $origPath = $origDir . '/' . $publicId . '.' . $type['ext'];
        if (!@move_uploaded_file($tmp, $origPath) && !@copy($tmp, $origPath)) { $giveBack(); throw new HttpError(500, 'storage', 'Could not store the upload.'); }

        try {
            $meta = match ($type['kind']) {
                'image' => self::processImage($origPath, $dir, $type),
                'video' => self::processVideo($origPath, $dir, $lim['seconds']),
                'audio' => self::processAudio($origPath, $dir, $type, $lim['seconds']),
            };
        } catch (\Throwable $e) {
            @unlink($origPath);
            self::rmdir($dir);
            $giveBack();
            throw $e;
        }
        $sha = hash_file('sha256', $origPath);
        $served = array_sum(array_map(fn($v) => (int) ($v['bytes'] ?? 0), $meta['variants']));
        if (!$paid) @unlink($origPath); // pages only use the cleaned copies, so Free keeps no originals
        $id = DB::insert('media', ['public_id' => $publicId, 'owner_user_id' => $uid, 'owner_project_id' => $project ? (int) $project['id'] : null, 'kind' => $type['kind'], 'mime' => $meta['mime'] ?? $type['mime'],
            'original_name' => mb_substr(preg_replace('/[^\w .()-]+/u', '', (string) ($file['name'] ?? 'upload')) ?? 'upload', 0, 160),
            'original_path' => $paid ? substr($origPath, strlen(LC_STORAGE) + 1) : null, 'variants' => json_encode($meta['variants']),
            'bytes' => ($paid ? $bytes : 0) + $served,
            'width' => $meta['width'] ?? null, 'height' => $meta['height'] ?? null, 'duration_ms' => $meta['durationMs'] ?? null,
            'sha256' => $sha, 'status' => 'ready', 'created_at' => Clock::sql()]);
        return DB::one('SELECT * FROM media WHERE id = :id', ['id' => $id]);
    }

    public static function processImage(string $path, string $dir, array $type): array
    {
        $info = @getimagesize($path);
        if (!$info || $info[0] < 64 || $info[1] < 64) throw HttpError::bad('That image could not be read, or it is smaller than 64 pixels.');
        if ($info[0] * $info[1] > 40_000_000) throw HttpError::bad('That image is too large (over 40 megapixels).');
        [$w, $h] = $info;
        $variants = [];
        if (extension_loaded('gd')) {
            $src = match ($type['mime']) {
                'image/jpeg' => @imagecreatefromjpeg($path), 'image/png' => @imagecreatefrompng($path), 'image/webp' => @imagecreatefromwebp($path), default => false,
            };
            if (!$src) throw HttpError::bad('That image could not be decoded.');
            if ($type['mime'] === 'image/jpeg' && function_exists('exif_read_data')) {
                $o = (int) (@exif_read_data($path)['Orientation'] ?? 1);
                $src = match ($o) { 3 => imagerotate($src, 180, 0), 6 => imagerotate($src, -90, 0), 8 => imagerotate($src, 90, 0), default => $src };
                [$w, $h] = [imagesx($src), imagesy($src)];
            }
            foreach (self::IMAGE_WIDTHS as $tw) {
                if ($tw > $w && $tw !== self::IMAGE_WIDTHS[0]) continue;
                $nw = min($tw, $w);
                $nh = (int) round($h * $nw / $w);
                $dst = imagecreatetruecolor($nw, $nh);
                imagealphablending($dst, false);
                imagesavealpha($dst, true);
                imagecopyresampled($dst, $src, 0, 0, 0, 0, $nw, $nh, $w, $h);
                $file = "$dir/w$tw.webp";
                imagewebp($dst, $file, 80); // re-encoding drops EXIF, GPS and other metadata
                imagedestroy($dst);
                $variants["w$tw"] = ['file' => "w$tw.webp", 'mime' => 'image/webp', 'width' => $nw, 'height' => $nh, 'bytes' => filesize($file)];
            }
            imagedestroy($src);
        } else {
            // No GD: keep one variant with metadata segments removed (the browser already shrank large photos).
            $raw = (string) file_get_contents($path);
            if ($type['mime'] === 'image/jpeg' && self::orientation($raw) >= 5) [$w, $h] = [$h, $w]; // shown rotated by a quarter turn
            $clean = self::stripMetadata($raw, $type['mime']);
            $file = "$dir/w0.{$type['ext']}";
            file_put_contents($file, $clean);
            $variants['w0'] = ['file' => basename($file), 'mime' => $type['mime'], 'width' => $w, 'height' => $h, 'bytes' => strlen($clean)];
        }
        return ['variants' => $variants, 'width' => $w, 'height' => $h, 'mime' => 'image/webp'];
    }

    /** EXIF orientation (1–8) read straight from the bytes; 1 when absent. */
    public static function orientation(string $bin): int
    {
        for ($i = 2, $len = strlen($bin); $i + 4 <= $len && $bin[$i] === "\xFF" && $bin[$i + 1] !== "\xDA"; $i += 2 + $seg) {
            $seg = unpack('n', substr($bin, $i + 2, 2))[1];
            if ($bin[$i + 1] !== "\xE1" || substr($bin, $i + 4, 6) !== "Exif\0\0") continue;
            $t = substr($bin, $i + 10, $seg - 8);
            if (strlen($t) < 14) return 1;
            [$s, $l] = str_starts_with($t, 'II') ? ['v', 'V'] : ['n', 'N'];
            $ifd = unpack($l, substr($t, 4, 4))[1];
            $n = strlen($t) >= $ifd + 2 ? unpack($s, substr($t, $ifd, 2))[1] : 0;
            for ($k = 0; $k < min($n, 200); $k++) {
                $e = substr($t, $ifd + 2 + $k * 12, 12);
                if (strlen($e) === 12 && unpack($s, $e)[1] === 0x0112) { $v = unpack($s, substr($e, 8, 2))[1]; return $v >= 1 && $v <= 8 ? $v : 1; }
            }
            return 1;
        }
        return 1;
    }

    /** Removes EXIF/XMP/IPTC/comments from JPEG, text chunks from PNG, EXIF/XMP from WebP. */
    public static function stripMetadata(string $bin, string $mime): string
    {
        if ($mime === 'image/jpeg') {
            $o = self::orientation($bin);
            // A fresh EXIF block holding the rotation and nothing else, so phone portraits stay upright.
            $out = substr($bin, 0, 2) . ($o > 1 ? "\xFF\xE1\x00\x22Exif\0\0MM\x00\x2A\x00\x00\x00\x08\x00\x01\x01\x12\x00\x03\x00\x00\x00\x01\x00" . chr($o) . "\x00\x00\x00\x00\x00\x00" : '');
            $i = 2;
            $len = strlen($bin);
            while ($i + 4 <= $len && ord($bin[$i]) === 0xFF) {
                $marker = ord($bin[$i + 1]);
                if ($marker === 0xDA) { $out .= substr($bin, $i); break; } // start of scan: copy the rest
                $segLen = unpack('n', substr($bin, $i + 2, 2))[1];
                // Drop EXIF, XMP, GPS, IPTC and comments. Keep what decides how the picture looks: JFIF, ICC colour, Adobe colour transform.
                $keep = !(($marker >= 0xE1 && $marker <= 0xEF) || $marker === 0xFE) || $marker === 0xEE || ($marker === 0xE2 && substr($bin, $i + 4, 12) === "ICC_PROFILE\0");
                if ($keep) $out .= substr($bin, $i, 2 + $segLen);
                $i += 2 + $segLen;
            }
            return $out;
        }
        if ($mime === 'image/png') {
            $out = substr($bin, 0, 8);
            $i = 8;
            while ($i + 8 <= strlen($bin)) {
                $l = unpack('N', substr($bin, $i, 4))[1];
                $t = substr($bin, $i + 4, 4);
                if (!in_array($t, ['tEXt', 'iTXt', 'zTXt', 'eXIf', 'tIME'], true)) $out .= substr($bin, $i, 12 + $l);
                $i += 12 + $l;
            }
            return $out;
        }
        if ($mime === 'image/webp') {
            $body = '';
            $i = 12;
            while ($i + 8 <= strlen($bin)) {
                $t = substr($bin, $i, 4);
                $l = unpack('V', substr($bin, $i + 4, 4))[1];
                $chunk = substr($bin, $i, 8 + $l + ($l % 2));
                if (!in_array($t, ['EXIF', 'XMP '], true)) $body .= $chunk;
                $i += 8 + $l + ($l % 2);
            }
            return 'RIFF' . pack('V', 4 + strlen($body)) . 'WEBP' . $body;
        }
        return $bin;
    }

    public static function processVideo(string $path, string $dir, int $maxSeconds): array
    {
        $info = Mp4::probe($path);
        if (!$info || !$info['durationMs']) throw HttpError::bad('That video could not be read. Export it as MP4 (H.264).');
        if ($info['durationMs'] > ($maxSeconds + 0.5) * 1000) throw HttpError::bad("Videos can be up to $maxSeconds seconds. Trim it and try again.");
        if (!$info['hasVideo']) throw HttpError::bad('That file has no video track.');
        if (!in_array($info['codec'], ['avc1', 'avc3'], true)) throw HttpError::bad('That video uses ' . (in_array($info['codec'], ['hvc1', 'hev1', 'dvh1', 'dvhe'], true) ? 'HEVC, which many phones cannot play. On iPhone choose Settings › Camera › Formats › Most Compatible, or' : 'a format browsers cannot rely on.') . ' export it as MP4 (H.264).');
        $file = "$dir/v.mp4";
        copy($path, $file);
        Mp4::scrub($file); // phone clips often carry the place they were filmed
        return ['variants' => ['v' => ['file' => 'v.mp4', 'mime' => 'video/mp4', 'width' => $info['width'], 'height' => $info['height'], 'bytes' => filesize($file)]],
            'width' => $info['width'], 'height' => $info['height'], 'durationMs' => $info['durationMs'], 'mime' => 'video/mp4'];
    }

    public static function processAudio(string $path, string $dir, array $type, int $maxSeconds): array
    {
        $ms = match ($type['mime']) {
            'audio/mp4' => Mp4::probe($path)['durationMs'] ?? null,
            'audio/mpeg' => AudioProbe::mp3($path),
            'audio/ogg' => AudioProbe::ogg($path),
            default => null,
        };
        if (!$ms) throw HttpError::bad('That audio file could not be read.');
        if ($ms > ($maxSeconds + 1) * 1000) throw HttpError::bad('Music can be up to ' . intdiv($maxSeconds, 60) . ' minutes long.');
        $file = "$dir/a.{$type['ext']}";
        if ($type['mime'] === 'audio/mpeg') file_put_contents($file, AudioProbe::withoutTags((string) file_get_contents($path)));
        else copy($path, $file);
        if ($type['mime'] === 'audio/mp4') Mp4::scrub($file); // purchase details live in the tags
        return ['variants' => ['a' => ['file' => basename($file), 'mime' => $type['mime'], 'bytes' => filesize($file)]], 'durationMs' => $ms, 'mime' => $type['mime']];
    }

    /** The creator's own files, newest first. */
    public static function library(int $userId, bool $withUse = false): array
    {
        $rows = DB::all("SELECT * FROM media WHERE owner_user_id = :u AND status = 'ready' ORDER BY id DESC LIMIT 200", ['u' => $userId]);
        return array_map(fn($m) => self::client($m, null) + ($withUse ? ['inUse' => self::inUse((int) $m['id'])] : []), $rows);
    }

    /** Files added to one greeting (that is where photos live without an account), newest first. */
    public static function forProject(int $projectId): array
    {
        return array_map(fn($m) => self::client($m, null), DB::all("SELECT * FROM media WHERE owner_project_id = :p AND status = 'ready' ORDER BY id DESC LIMIT 50", ['p' => $projectId]));
    }

    /**
     * Proof that this address was handed to the creator by us. Image tags cannot send the private edit key, so the
     * editor's own previews carry this instead of a session; guests get different addresses, from the published page.
     */
    public static function previewToken(string $publicId): string { return substr(Crypto::sign('media-preview', $publicId), 0, 32); }

    /** Client description. $link set → guest URLs on the occasion host; $base → a capability path such as a review proof; neither → owner URLs. */
    public static function client(array $m, ?array $link, ?string $base = null): array
    {
        $variants = json_decode((string) $m['variants'], true) ?: [];
        $url = fn(string $v) => $link
            ? Url::module($link['occasion'], '/' . Url::segment($link['slug']) . '/media/' . $m['public_id'] . '/' . $v)
            : ($base !== null ? $base . $m['public_id'] . '/' . $v : Url::base() . '/m/' . $m['public_id'] . '/' . $v . '?t=' . self::previewToken($m['public_id']));
        $out = ['id' => $m['public_id'], 'kind' => $m['kind'], 'width' => $m['width'] ? (int) $m['width'] : null, 'height' => $m['height'] ? (int) $m['height'] : null,
            'durationMs' => $m['duration_ms'] ? (int) $m['duration_ms'] : null, 'name' => $m['original_name'], 'bytes' => (int) $m['bytes']];
        if ($m['kind'] === 'image') {
            $set = [];
            foreach ($variants as $k => $v) $set[] = $url($k) . ' ' . $v['width'] . 'w';
            $largest = array_key_last($variants);
            $mid = isset($variants['w800']) ? 'w800' : $largest;
            $out += ['url' => $url((string) $mid), 'srcset' => implode(', ', $set), 'thumb' => $url((string) array_key_first($variants))];
        } else {
            $out['url'] = $url((string) array_key_first($variants));
        }
        return $out;
    }

    /** Streams a variant with ETag and byte-range support (video seeking on iOS needs ranges). */
    public static function stream(Request $req, array $m, string $variant, bool $public): Response
    {
        $variants = json_decode((string) $m['variants'], true) ?: [];
        $v = $variants[$variant] ?? throw HttpError::notFound();
        $file = LC_STORAGE . '/media/' . $m['public_id'] . '/' . basename($v['file']);
        if (!is_file($file)) throw HttpError::notFound();
        $size = filesize($file);
        $etag = '"' . substr(md5($m['public_id'] . $variant . filemtime($file)), 0, 16) . '"';
        $headers = ['Content-Type' => $v['mime'], 'ETag' => $etag, 'Accept-Ranges' => 'bytes', 'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => $public ? 'public, max-age=0, must-revalidate' : 'private, max-age=600', 'Content-Disposition' => 'inline'];
        if (($req->header('If-None-Match') ?? '') === $etag) return new Response('', 304, $headers);
        $start = 0; $end = $size - 1; $status = 200;
        if (preg_match('/bytes=(\d*)-(\d*)/', (string) $req->header('Range'), $mm)) {
            if ($mm[1] === '' && $mm[2] !== '') { $start = max(0, $size - (int) $mm[2]); }
            else { $start = (int) $mm[1]; if ($mm[2] !== '') $end = min($end, (int) $mm[2]); }
            if ($start > $end || $start >= $size) return new Response('', 416, ['Content-Range' => "bytes */$size"]);
            $status = 206;
            $headers['Content-Range'] = "bytes $start-$end/$size";
        }
        $headers['Content-Length'] = (string) ($end - $start + 1);
        if ($req->method === 'HEAD') return new Response('', $status, $headers);
        return Response::stream(function () use ($file, $start, $end) {
            $fh = fopen($file, 'rb');
            fseek($fh, $start);
            $left = $end - $start + 1;
            while ($left > 0 && !feof($fh)) { $chunk = fread($fh, min(65536, $left)); echo $chunk; $left -= strlen($chunk); flush(); }
            fclose($fh);
        }, $headers, $status);
    }

    /** Media still referenced by any live publication cannot be deleted. */
    public static function inUse(int $mediaId): bool
    {
        return (bool) DB::value("SELECT 1 FROM publication_media pm JOIN links l ON l.live_publication_id = pm.publication_id AND l.status = 'live' WHERE pm.media_id = :m LIMIT 1", ['m' => $mediaId]);
    }

    public static function delete(array $m): void
    {
        if (self::inUse((int) $m['id'])) throw HttpError::conflict('in_use', 'This file is used by a published page. Replace it there first, then delete it.');
        DB::update('media', ['status' => 'deleted', 'deleted_at' => Clock::sql()], ['id' => $m['id']]);
        self::rmdir(LC_STORAGE . '/media/' . $m['public_id']);
        if ($m['original_path']) @unlink(LC_STORAGE . '/' . $m['original_path']);
    }

    /** A deleted greeting takes the photos that only it had with it. Files in an account's library stay. */
    public static function deleteWithProject(int $projectId): void
    {
        foreach (DB::all("SELECT * FROM media WHERE owner_project_id = :p AND owner_user_id IS NULL AND status = 'ready'", ['p' => $projectId]) as $m) if (!self::inUse((int) $m['id'])) self::delete($m);
    }

    private static function rmdir(string $dir): void
    {
        if (!is_dir($dir)) return;
        foreach (glob($dir . '/*') ?: [] as $f) @unlink($f);
        @rmdir($dir);
    }
}
