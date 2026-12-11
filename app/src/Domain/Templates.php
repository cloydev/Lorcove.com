<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\DB;
use Lorcove\Core\HttpError;
use Lorcove\Core\Url;

/**
 * Template catalogue. One immutable, versioned definition per (template, version)
 * drives the gallery card, the preview, the editor stage and the published page.
 */
final class Templates
{
    private static array $defs = [];

    public const TIER_RANK = ['free' => 0, 'premium' => 1, 'studio' => 2];

    public static function rank(string $tier): int { return self::TIER_RANK[$tier] ?? 0; }

    /** Catalogue rows joined with summary fields from the current definition. */
    public static function all(?string $occasion = null, bool $includeHidden = false): array
    {
        $sql = 'SELECT * FROM templates WHERE 1=1' . ($includeHidden ? '' : " AND status = 'published'") . ($occasion ? ' AND occasion = :o' : '') . ' ORDER BY featured DESC, sort_order, name';
        $rows = DB::all($sql, $occasion ? ['o' => $occasion] : []);
        return array_map(fn($r) => self::card($r), $rows);
    }

    public static function row(string $id): ?array { return DB::one('SELECT * FROM templates WHERE id = :id', ['id' => $id]); }

    public static function card(array $row): array
    {
        $def = self::definition($row['id'], (int) $row['current_version']);
        $dir = $def['art']['dir'];
        $occ = Occasions::get($row['occasion']);
        // Changed by staff in the dashboard. "?? null": between uploading a release and running its migration the columns may not exist yet.
        $own = ($row['card_image'] ?? null) ? Url::pub('/media/library/' . $row['card_image']) : null;
        $clip = $row['card_video'] ?? null;
        $video = $clip === 'none' ? null : ($clip ? Url::pub('/media/library/' . $clip) : (is_file(LC_PUBLIC . "/assets/art/$dir/preview.mp4") ? Url::art("$dir/preview.mp4") : null));
        return [
            'id' => $row['id'],
            'name' => $row['name'],
            'occasion' => $row['occasion'],
            'occasionLabel' => $occ['label'] ?? $row['occasion'],
            'kind' => $occ['kind'] ?? 'greeting',
            'access' => $row['access'],
            'status' => $row['status'],
            'featured' => (bool) $row['featured'],
            'summary' => $def['summary'],
            'alt' => $def['art']['galleryAlt'] ?? $def['art']['alt'],
            'tint' => $def['art']['tint'] ?? '#cdb8ff',
            'find' => $def['find'] ?? '',
            'video' => $video,
            'gallery' => $own ? ['src' => $own, 'srcset' => "$own 1080w", 'width' => 1080, 'height' => 1350] : [
                'src' => Url::art("$dir/gallery--gallery--720.webp"),
                'srcset' => Url::art("$dir/gallery--gallery--360.webp") . ' 360w, ' . Url::art("$dir/gallery--gallery--720.webp") . ' 720w, ' . Url::art("$dir/gallery--gallery--1080.webp") . ' 1080w',
                'width' => 720, 'height' => 900,
            ],
            'poster' => Url::art("$dir/poster--portrait--360.webp"), 'own' => ['image' => (bool) $row['card_image'], 'video' => $row['card_video'] === 'none' ? 'none' : ($row['card_video'] ? 'own' : '')],
            'previewUrl' => Url::main('/templates/' . $row['id']),
            'music' => self::defaultMusic($def),
            'createUrl' => Url::main('/create/' . $row['id']),
            'version' => (int) $row['current_version'],
        ];
    }

    /** URL of the template's default stock track, for starting sound inside the preview click. */
    public static function defaultMusic(array $def): ?string
    {
        foreach ($def['fields'] as $f) {
            if ($f['type'] === 'audio' && ($f['default']['source'] ?? '') === 'stock') {
                $row = Stock::get((string) $f['default']['id']);
                return $row ? Url::pub($row['url']) : null;
            }
        }
        return null;
    }

    public static function definition(string $id, ?int $version = null): array
    {
        $key = $id . '@' . ($version ?? 'current');
        if (isset(self::$defs[$key])) return self::$defs[$key];
        $current = (int) DB::value('SELECT current_version FROM templates WHERE id = :id', ['id' => $id]);
        if ($version === null) {
            $version = $current;
            if ($version === 0) throw HttpError::notFound('That template does not exist.');
        }
        $json = DB::value('SELECT definition FROM template_versions WHERE template_id = :id AND version = :v', ['id' => $id, 'v' => $version]);
        if (!is_string($json)) throw HttpError::notFound('That template version does not exist.');
        $def = self::withStaffChoices(self::withMusic(json_decode($json, true)));
        // How the pages open, their paper and their scene belong to the design, not to one version of it: a page made before
        // follows them, except where its owner chose something else (draft.story). Its words, fields and sections stay as they were.
        if ($version !== $current && $current > 0 && ($now = self::definition($id)['story'] ?? null)) $def['story'] = $now;
        return self::$defs[$key] = self::$defs[$id . '@' . $version] = $def;
    }

    /** Staff can choose another track for a design. New pages start with it; pages made before keep theirs, and every track a design has had stays part of it. */
    private static function withMusic(array $def): array
    {
        $own = (array) (Settings::get('templates.music', [])[$def['id']] ?? []); if (!$own) return $def;
        foreach ($def['fields'] as &$f) if ($f['type'] === 'audio') { $f['included'] = array_values(array_unique([...(isset($f['default']['id']) ? [$f['default']['id']] : []), ...$own])); if ($row = Stock::get((string) end($own))) $f['default'] = ['source' => 'stock', 'id' => $row['id']]; } unset($f);
        return $def;
    }

    /**
     * What staff set for a design in the dashboard: the photo, video and pictures every new page starts with, and how its
     * pages open. Free pages show these as they are. A picture a design has had once stays part of it, so a page made
     * before keeps it on any plan. Settings "templates.defaults": {design: {fields: {field: [ids, the last one is current]}, story: {…}}}.
     */
    private static function withStaffChoices(array $def): array
    {
        $own = (array) (Settings::get('templates.defaults', [])[$def['id']] ?? []); if (!$own) return $def;
        foreach ($def['fields'] as &$f) {
            $set = $own['fields'][$f['id']] ?? null; if (!is_array($set) || !in_array($f['type'], ['media', 'gallery'], true)) continue;
            $f['included'] = array_values(array_unique([...Draft::included($f), ...array_merge(...array_map(fn($x) => (array) $x, $set ?: [[]]))]));
            $now = end($set);
            if ($f['type'] === 'gallery') $f['default'] = array_values(array_filter((array) $now, fn($id) => (bool) Stock::get((string) $id)));
            else $f['default'] = is_string($now) && Stock::get($now) ? ['source' => 'stock', 'id' => $now] : ['source' => 'none'];
        }
        unset($f);
        if (!empty($own['story'])) $def['storySet'] = $own['story'];
        return $def;
    }

    /** The closed picture of the look the creator chose: 'poster', 'poster-ruby' … */
    public static function poster(array $def, array $draft): string
    {
        foreach ($def['variants'] ?? [] as $v) foreach ($v['options'] as $o) if (!empty($o['suffix']) && $o['id'] === ($draft['decor'][$v['id']] ?? $v['default'])) return 'poster' . $o['suffix'];
        return 'poster';
    }

    /**
     * A 3D opening: checks that every picture and film of every look is there, and places the live words where the
     * paper lies in the film's last frame (the renderer exported it), so text and paper can never drift apart.
     */
    private static function compileFilm(array $def): array
    {
        if (Play::is($def)) return self::compilePlay($def);
        $art = LC_PUBLIC . '/assets/art/' . $def['art']['dir'];
        $suffixes = [''];
        foreach ($def['variants'] ?? [] as $v) foreach ($v['options'] as $o) if (!empty($o['suffix'])) $suffixes[] = $o['suffix'];
        foreach (['portrait' => [360, 720, 1080], 'landscape' => [960, 1920]] as $aspect => $widths) {
            $motion = json_decode((string) file_get_contents("$art/film--$aspect.json"), true, 64, JSON_THROW_ON_ERROR);
            foreach (array_unique($suffixes) as $s) {
                $need = ["film$s--$aspect--" . $def['scene']['film']['width'][$aspect] . '.mp4'];
                foreach ($widths as $w) array_push($need, "poster$s--$aspect--$w.webp", "still$s--$aspect--$w.webp");
                foreach ($need as $f) if (!is_file("$art/$f")) throw new \RuntimeException("Missing 3D art: {$def['art']['dir']}/$f (see studio3d/)");
            }
            $def = self::place($def, $aspect, $motion);
            $def['scene']['film']['fps'] = $motion['fps'];
            $def['scene'][$aspect] = ['widths' => $widths];
        }
        return $def;
    }

    /** Lays the words and the photo where the paper is: cover words in the film's first picture, everything else in its last. */
    public static function place(array $def, string $aspect, array $motion): array
    {
        $rest = $start = []; foreach ($motion['faces'] as $k => $list) if ($k !== 'frame' && ($q = $k === 'closed' ? ($list[0] ?? null) : end($list))) { $rest[$k] = $q; if ($k !== 'closed' && !empty($list[0])) $start[$k] = $list[0]; }
        $shape = (float) $def['scene']['film']['aspect'][$aspect];
        $at = function (string $face, array $on) use ($rest, $shape): ?array { // $on: left, top, width, height as shares of the face
            if (!$q = $rest[$face] ?? null) return null;
            [$x, $y, $w, $h] = self::straight($q, $shape);
            return array_map(fn($v) => round($v, 4), [$x + $w * $on[0], $y + $h * $on[1], $w * $on[2], $h * $on[3]]);
        };
        $def['scene']['film']['rest'][$aspect] = $rest; if (array_filter($def['scene']['slots'], fn($s) => ($s['pose'] ?? '') !== 'settled' && isset($s['face']))) $def['scene']['film']['start'][$aspect] = $start;
        foreach ($def['scene']['slots'] as &$slot) {
            $face = $slot['face'] ?? $slot['pose'];
            if ($r = $at($face, $slot['on'] ?? [0, 0, 1, 1])) $slot['rect'][$aspect] = $r;
            if (isset($slot['rectWithMedia']['on']) && ($r = $at($face, $slot['rectWithMedia']['on']))) $slot['rectWithMedia'][$aspect] = $r;
        }
        unset($slot);
        if ($photo = $def['scene']['film']['photo'] ?? null) $def['scene']['film']['photo']['rect'][$aspect] = $at($photo['face'] ?? 'settled', $photo['on']);
        return $def;
    }

    /** A leaning face standing straight: same middle, same sides, in picture shares. Mirrors straight() in renderer/quad.js. */
    private static function straight(array $q, float $shape): array
    {
        $w = hypot(($q[2] - $q[0]) * $shape, $q[3] - $q[1]) / $shape; $h = hypot(($q[6] - $q[0]) * $shape, $q[7] - $q[1]);
        return [($q[0] + $q[2] + $q[4] + $q[6]) / 4 - $w / 2, ($q[1] + $q[3] + $q[5] + $q[7]) / 4 - $h / 2, $w, $h];
    }

    /**
     * A Fun page has no film: it is drawn by js/play/. Its card, link picture and the pictures its game uses must be there.
     * @throws \RuntimeException naming the first missing file
     */
    private static function compilePlay(array $def): array
    {
        $art = LC_PUBLIC . '/assets/art/' . $def['art']['dir'];
        $need = ['gallery--gallery--360.webp', 'gallery--gallery--720.webp', 'gallery--gallery--1080.webp', 'poster--portrait--360.webp', 'social-og.jpg', ...($def['play']['art'] ?? [])];
        foreach ($need as $file) if (!is_file("$art/$file")) throw new \RuntimeException("Missing art: {$def['art']['dir']}/$file (see studio3d/fun-cards.php)");
        return $def;
    }

    /** Reads a definition file, checks its art and places its words (used by the seeder). */
    public static function compile(string $file): array { return self::compileFilm(json_decode((string) file_get_contents($file), true, 64, JSON_THROW_ON_ERROR)); }

    /** Everything the browser renderer needs, with art URLs resolved. */
    public static function client(array $def): array
    {
        $dir = $def['art']['dir'];
        $keep = ['id', 'version', 'name', 'occasion', 'access', 'coverEyebrow', 'quick', 'palettes', 'typography', 'fields', 'computed', 'sections', 'decor', 'variants', 'effects', 'rsvp', 'blocks', 'slugPatterns', 'srTitle', 'ctaWho', 'freePhotos'];
        $out = array_intersect_key($def, array_flip($keep));
        $occ = Occasions::get($def['occasion']);
        $out['kind'] = $occ['kind'] ?? 'greeting';
        $out['art'] = ['base' => Url::art($dir . '/'), 'alt' => $def['art']['alt'], 'stageBg' => $def['art']['stageBg'], 'stageInk' => $def['art']['stageInk'] ?? '#ffffff'];
        if (Play::is($def)) return $out + ['play' => $def['play']]; // no film, no storybook: js/play/ draws it
        $out['scene'] = $def['scene'];
        $out['story'] = Story::defaults($def);
        return $out;
    }
}
