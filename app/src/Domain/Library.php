<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Clock;
use Lorcove\Core\Crypto;
use Lorcove\Core\DB;
use Lorcove\Core\HttpError;
use Lorcove\Core\Str;

/**
 * What staff add in the dashboard: pictures, clips and music for everybody's library, and the picture or clip of a card
 * in the gallery. The files live in public/media/library, which no release contains and no deploy touches.
 */
final class Library
{
    public const DIR = LC_PUBLIC . '/media/library';
    public const URL = '/media/library/';
    public const MAX_BYTES = ['image' => 20 * 1048576, 'video' => 40 * 1048576, 'audio' => 20 * 1048576];
    public const MAX_SECONDS = ['video' => 60, 'audio' => 600];
    public const CARD = [1080, 1350]; // the shape of a card

    /** Checks an uploaded file by its content, never by its name. @return array{path: string, type: array, bytes: int} */
    private static function check(?array $file, array $kinds): array
    {
        if (!$file || is_array($file['error'] ?? null)) throw HttpError::bad('Choose a file.');
        if (in_array($file['error'], [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true)) throw HttpError::bad('That file is larger than this server accepts (' . ini_get('upload_max_filesize') . 'B).');
        if ($file['error'] !== UPLOAD_ERR_OK || !is_file($file['tmp_name'])) throw HttpError::bad('The upload did not complete. Please try again.');
        $type = Media::sniff((string) file_get_contents($file['tmp_name'], false, null, 0, 64));
        if (!$type || !in_array($type['kind'], $kinds, true)) throw HttpError::bad('Use ' . implode(' or ', array_map(fn($k) => ['image' => 'a JPEG, PNG or WebP picture', 'video' => 'an MP4 video (H.264)', 'audio' => 'an MP3, M4A or OGG track'][$k], $kinds)) . '.');
        $bytes = (int) filesize($file['tmp_name']); $max = self::MAX_BYTES[$type['kind']];
        if ($bytes > $max) throw HttpError::bad(sprintf('That file is %.1f MB. The limit is %d MB.', $bytes / 1048576, intdiv($max, 1048576)));
        return ['path' => $file['tmp_name'], 'type' => $type, 'bytes' => $bytes];
    }

    private static function name(): string { return strtolower(str_replace(['-', '_'], '', Crypto::token(15))); }

    private static function ready(): void
    {
        if (!is_dir(self::DIR) && !@mkdir(self::DIR, 0755, true) && !is_dir(self::DIR)) throw new HttpError(500, 'storage', 'The folder for library files could not be made. Check the rights of public/media.');
        $guard = self::DIR . '/.htaccess'; // only finished media is ever served from here; nothing in it can run
        if (!is_file($guard)) file_put_contents($guard, "Options -Indexes -ExecCGI\nRemoveHandler .php .phtml .phar\n<IfModule mod_php.c>\n  php_flag engine off\n</IfModule>\n<FilesMatch \".\">\n  Require all denied\n</FilesMatch>\n<FilesMatch \"^[a-z0-9-]+\\.(webp|jpg|png|mp4|m4a|mp3|ogg)$\">\n  Require all granted\n</FilesMatch>\n");
    }

    /** Runs the same cleaning and checks as creators' uploads in a private folder, then moves the results over. */
    private static function process(array $in, string $base): array
    {
        self::ready(); $tmp = LC_STORAGE . '/tmp/lib-' . $base; @mkdir($tmp, 0700, true); $out = [];
        try {
            $meta = match ($in['type']['kind']) { 'image' => Media::processImage($in['path'], $tmp, $in['type']), 'video' => Media::processVideo($in['path'], $tmp, self::MAX_SECONDS['video']), 'audio' => Media::processAudio($in['path'], $tmp, $in['type'], self::MAX_SECONDS['audio']) };
            foreach ($meta['variants'] as $k => $v) { $name = "$base-$k." . pathinfo($v['file'], PATHINFO_EXTENSION); if (!@rename("$tmp/{$v['file']}", self::DIR . "/$name")) throw new HttpError(500, 'storage', 'The file could not be stored.'); @chmod(self::DIR . "/$name", 0644); $out[$k] = ['file' => $name] + $v; }
        } finally { foreach (glob("$tmp/*") ?: [] as $f) @unlink($f); @rmdir($tmp); }
        return ['variants' => $out] + $meta;
    }

    /** A still for a clip, made in the browser while uploading. Optional: without it the player shows its own first frame. */
    private static function still(?array $poster, string $base): ?string
    {
        if (!$poster || ($poster['error'] ?? 1) !== UPLOAD_ERR_OK) return null;
        try { return end(self::process(self::check($poster, ['image']), $base . 's')['variants'])['file'] ?? null; } catch (HttpError) { return null; }
    }

    /** A new picture, clip or track for the library. @return array the stock_media row */
    public static function add(?array $file, ?array $poster, array $in, string $actor): array
    {
        $up = self::check($file, ['image', 'video', 'audio']); $kind = $up['type']['kind']; $base = self::name(); $m = self::process($up, $base); $v = $m['variants'];
        $title = Str::clean((string) ($in['title'] ?? ''), 160) ?: ucfirst(trim((string) preg_replace('/[_\-.]+/', ' ', pathinfo(Str::clean((string) ($file['name'] ?? ''), 120), PATHINFO_FILENAME)))) ?: 'Untitled';
        $u = fn(?string $f) => $f ? self::URL . $f : null; $id = 'lib-' . $base; $now = Clock::sql();
        $row = ['id' => $id, 'kind' => $kind, 'title' => $title, 'tier' => self::tier($in['tier'] ?? 'free'), 'occasions' => self::occasions($in['occasions'] ?? ''), 'width' => $m['width'] ?? null, 'height' => $m['height'] ?? null, 'duration_ms' => $m['durationMs'] ?? null,
            'bytes' => array_sum(array_column($v, 'bytes')), 'author' => 'Added by staff', 'license' => 'The person who uploaded it confirmed that Lorcove may use it', 'credit' => Str::clean((string) ($in['credit'] ?? ''), 255) ?: null, 'uploaded_by' => $actor,
            'approval' => 'approved', 'status' => 'active', 'sort_order' => -(int) DB::value('SELECT COUNT(*) FROM stock_media WHERE uploaded_by IS NOT NULL') - 1, 'created_at' => $now, 'updated_at' => $now];
        if ($kind === 'image') { $big = $v['w800'] ?? end($v); $row += ['url' => $u($big['file']), 'poster_url' => null, 'thumb_url' => $u(($v['w400'] ?? $big)['file']), 'srcset' => implode(', ', array_map(fn($x) => $u($x['file']) . " {$x['width']}w", $v))]; $row['width'] = $big['width']; $row['height'] = $big['height']; }
        elseif ($kind === 'video') { $still = self::still($poster, $base); $row += ['url' => $u($v['v']['file']), 'poster_url' => $u($still), 'thumb_url' => $u($still), 'srcset' => null]; }
        else $row += ['url' => $u($v['a']['file']), 'poster_url' => null, 'thumb_url' => null, 'srcset' => null];
        DB::insert('stock_media', $row);
        return $row;
    }

    /** The picture of a gallery card, cut to the shape of the card. @return string file name */
    public static function cardImage(?array $file): string
    {
        $up = self::check($file, ['image']); self::ready(); $name = self::name() . '-card';
        if (!extension_loaded('gd')) { $v = self::process($up, $name)['variants']; return end($v)['file']; }
        $src = match ($up['type']['mime']) { 'image/jpeg' => @imagecreatefromjpeg($up['path']), 'image/png' => @imagecreatefrompng($up['path']), default => @imagecreatefromwebp($up['path']) };
        if (!$src) throw HttpError::bad('That picture could not be read.');
        if ($up['type']['mime'] === 'image/jpeg') $src = match (Media::orientation((string) file_get_contents($up['path']))) { 3 => imagerotate($src, 180, 0), 6 => imagerotate($src, -90, 0), 8 => imagerotate($src, 90, 0), default => $src };
        [$W, $H] = self::CARD; $w = imagesx($src); $h = imagesy($src); if ($w < 320 || $h < 400) throw HttpError::bad('That picture is too small for a card. Use one of at least 720 × 900 pixels.');
        $k = min($w / $W, $h / $H); $cw = (int) round($W * $k); $ch = (int) round($H * $k); $tw = min($W, $cw); $th = (int) round($tw * $H / $W);
        $dst = imagecreatetruecolor($tw, $th); imagefill($dst, 0, 0, imagecolorallocate($dst, 255, 255, 255)); imagecopyresampled($dst, $src, 0, 0, intdiv($w - $cw, 2), intdiv($h - $ch, 2), $tw, $th, $cw, $ch);
        if (!imagewebp($dst, self::DIR . "/$name.webp", 84)) throw new HttpError(500, 'storage', 'The picture could not be stored.');
        return "$name.webp";
    }

    /** The clip a gallery card plays: short and light, because it plays while people scroll on phone data. @return string file name */
    public static function cardVideo(?array $file): string
    {
        $up = self::check($file, ['video']); $info = Mp4::probe($up['path']);
        if ($info && ($info['durationMs'] ?? 0) > 30500) throw HttpError::bad('The clip of a card can be up to 30 seconds long.');
        if ($up['bytes'] > 12 * 1048576) throw HttpError::bad(sprintf('That clip is %.1f MB. Cards play on phone data: keep it under 12 MB, better under 2.', $up['bytes'] / 1048576));
        return self::process($up, self::name() . '-card')['variants']['v']['file'];
    }

    public static function forget(?string $file): void { if ($file && $file !== 'none' && preg_match('/^[a-z0-9-]+\.(webp|jpg|png|mp4)$/', $file)) self::drop(self::DIR . '/' . $file); }

    /** Windows refuses to delete a file while another program (a virus scanner, a player) has it open: try again for a moment. */
    private static function drop(string $file): void { for ($i = 0; $i < 6 && !@unlink($file) && is_file($file); $i++) usleep(150000); }

    public static function tier(mixed $t): string { return in_array($t, ['free', 'premium', 'studio'], true) ? $t : 'free'; }
    public static function occasions(mixed $o): string { return implode(',', array_values(array_filter(is_array($o) ? $o : explode(',', is_string($o) ? $o : ''), fn($x) => is_string($x) && Occasions::exists($x)))); }

    /** How many pages use an item, and the designs that start with it. @return array{pages: int, designs: string[]} */
    public static function usage(string $id): array
    {
        $designs = array_column(DB::all('SELECT name FROM templates WHERE default_music = :i', ['i' => $id]), 'name');
        foreach (Templates::all(null, true) as $t) foreach (Templates::definition($t['id'])['fields'] as $f) if (($f['type'] === 'media' && ($f['default']['id'] ?? null) === $id) || ($f['type'] === 'gallery' && in_array($id, (array) ($f['default'] ?? []), true))) { $designs[] = $t['name']; break; } // a design starts with it
        return ['pages' => (int) DB::value('SELECT COUNT(*) FROM projects WHERE deleted_at IS NULL AND draft LIKE :q', ['q' => '%"id":"' . addcslashes($id, '%_\\') . '"%']), 'designs' => $designs];
    }

    /** Only what staff added, and only when nothing shows it any more; the rest can be hidden. */
    public static function remove(string $id, string $by): void
    {
        $row = DB::one('SELECT * FROM stock_media WHERE id = :i', ['i' => $id]) ?? throw HttpError::notFound('That item is not in the library.');
        if ($row['uploaded_by'] === null) throw HttpError::bad('This item comes with Lorcove. Hide it instead.');
        $use = self::usage($id); if ($use['pages'] || $use['designs']) throw HttpError::conflict('in_use', $use['pages'] ? "It is on {$use['pages']} " . ($use['pages'] === 1 ? 'page' : 'pages') . '. Hide it instead: pages that have it keep it.' : 'New pages of ' . implode(', ', array_unique($use['designs'])) . ' start with it. Choose something else there first.');
        $base = preg_replace('/^lib-/', '', $id); if (preg_match('/^[a-z0-9]{12,24}$/', (string) $base)) foreach (glob(self::DIR . "/$base*") ?: [] as $f) self::drop($f);
        DB::exec('DELETE FROM stock_media WHERE id = :i', ['i' => $id]);
        // A design keeps every track it has had (for the pages made with them); a deleted track is no longer one of them.
        $music = (array) Settings::get('templates.music', []); $kept = array_filter(array_map(fn($list) => array_values(array_filter((array) $list, fn($x) => $x !== $id)), $music));
        if ($kept !== $music) Settings::set('templates.music', $kept, $by);
        $starts = (array) Settings::get('templates.defaults', []); $new = $starts;
        foreach ($new as $design => $own) foreach ((array) ($own['fields'] ?? []) as $field => $list) $new[$design]['fields'][$field] = array_values(array_filter(array_map(fn($x) => is_array($x) ? array_values(array_diff($x, [$id])) : $x, (array) $list), fn($x) => $x !== $id));
        if ($new !== $starts) Settings::set('templates.defaults', $new, $by);
    }
}
