<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use DateTimeImmutable;
use DateTimeZone;
use Lorcove\Core\Clock;
use Lorcove\Core\Config;
use Lorcove\Core\DB;
use Lorcove\Core\HttpError;
use Lorcove\Core\Str;
use Lorcove\Core\Url;

/**
 * Draft data is typed, never HTML or script. sanitize() validates shape and
 * values against the template definition; requiredTier() computes which plan
 * the draft needs so the server can refuse premium edits regardless of the UI.
 */
final class Draft
{
    public const VERSION = 1;

    public static function defaults(array $def, string $tz = 'Asia/Manila'): array
    {
        $fields = [];
        foreach ($def['fields'] as $f) $fields[$f['id']] = self::fieldDefault($f, $tz);
        $pick = fn(array $list) => array_combine(array_column($list, 'id'), array_map(fn($x) => (bool) ($x['default'] ?? true), $list)) ?: [];
        return [
            'v' => self::VERSION,
            'fields' => $fields,
            'sections' => $pick($def['sections'] ?? []),
            'decor' => $pick($def['decor'] ?? []) + array_column($def['variants'] ?? [], 'default', 'id'),
            'effects' => $pick($def['effects'] ?? []),
            'theme' => ['palette' => $def['palettes'][0]['id'] ?? 'default', 'typography' => $def['typography'][0]['id'] ?? 'classic'],
            'layout' => ['align' => $def['align'] ?? 'center', 'scale' => 1.0, 'nudge' => [0, 0]],
            'timing' => ['speed' => 1.0],
            'blockOrder' => [],
            'link' => ['slug' => '', 'private' => false],
            'story' => ['look' => null, 'pages' => []], // only what the creator changed; see Story
            'rsvp' => ['enabled' => false, 'deadline' => null, 'maxParty' => 4, 'contact' => false, 'capacity' => null],
        ];
    }

    public static function fieldDefault(array $f, string $tz = 'Asia/Manila'): mixed
    {
        return match ($f['type']) {
            'text', 'textarea', 'url' => (string) ($f['default'] ?? ''),
            'choice' => (string) ($f['default'] ?? ($f['choices'][0]['id'] ?? '')),
            'toggle' => (bool) ($f['default'] ?? false),
            'media', 'audio' => (($f['default']['source'] ?? 'none') === 'stock' && !Stock::get((string) $f['default']['id']))
                ? ['source' => 'none']
                : ($f['default'] ?? ['source' => 'none']) + ($f['type'] === 'audio' && ($f['default']['source'] ?? 'none') !== 'none' ? ['volume' => 0.7] : []) + ($f['type'] === 'media' && ($f['default']['source'] ?? 'none') !== 'none' ? ['focal' => [0.5, 0.5]] : []),
            'gallery' => array_values(array_map(fn($id) => ['source' => 'stock', 'id' => (string) $id, 'focal' => [0.5, 0.5]], array_filter((array) ($f['default'] ?? []), fn($id) => is_string($id) && Stock::get($id)))),
            'countdown' => self::presetCountdown($f['preset'] ?? 'christmas', $tz, $f['eventLabel'] ?? ''),
            'event' => ['tz' => $tz, 'local' => $f['default'] ?? ''],
            'venue' => ['name' => '', 'address' => '', 'map' => '', 'hidden' => false],
            default => null,
        };
    }

    /** Next occurrence of a holiday at local midnight, fixed explicitly (never rolls over later). */
    public static function presetCountdown(string $preset, string $tz, string $label = ''): array
    {
        $zone = new DateTimeZone($tz);
        $now = Clock::now()->setTimezone($zone);
        $year = (int) $now->format('Y');
        $make = fn(int $y) => match ($preset) {
            'newyear' => new DateTimeImmutable(($y + 1) . '-01-01 00:00', $zone),
            default => new DateTimeImmutable($y . '-12-25 00:00', $zone),
        };
        $target = $make($year);
        // After this year's moment has passed (beyond the day itself), the creator is making next year's greeting.
        if ($now >= $target->modify('+1 day')) $target = $make($year + 1);
        return ['tz' => $tz, 'local' => $target->format('Y-m-d\TH:i'), 'label' => $label ?: ($preset === 'newyear' ? 'the New Year' : 'Christmas')];
    }

    /** Validates and normalises a client draft. Unknown keys are dropped. */
    public static function sanitize(array $def, array $in, ?array $prev = null, ?int $ownerUserId = null, ?int $projectId = null): array
    {
        $base = $prev ?? self::defaults($def);
        $out = self::defaults($def);
        $inFields = is_array($in['fields'] ?? null) ? $in['fields'] : [];
        foreach ($def['fields'] as $f) {
            $id = $f['id'];
            $raw = array_key_exists($id, $inFields) ? $inFields[$id] : ($base['fields'][$id] ?? null);
            $out['fields'][$id] = self::field($f, $raw, $ownerUserId, $base['fields'][$id] ?? null, $projectId);
        }
        foreach (['sections', 'decor', 'effects'] as $group) {
            foreach ($def[$group] ?? [] as $item) {
                $v = $in[$group][$item['id']] ?? $base[$group][$item['id']] ?? ($item['default'] ?? true);
                $out[$group][$item['id']] = (bool) $v;
            }
        }
        foreach ($def['variants'] ?? [] as $v) {
            $choice = $in['decor'][$v['id']] ?? $base['decor'][$v['id']] ?? $v['default'];
            $out['decor'][$v['id']] = in_array($choice, array_column($v['options'], 'id'), true) ? $choice : $v['default'];
        }
        $palette = self::str($in['theme']['palette'] ?? $base['theme']['palette'] ?? '');
        if (in_array($palette, array_column($def['palettes'] ?? [], 'id'), true)) $out['theme']['palette'] = $palette;
        $typo = self::str($in['theme']['typography'] ?? $base['theme']['typography'] ?? '');
        if (in_array($typo, array_column($def['typography'] ?? [], 'id'), true)) $out['theme']['typography'] = $typo;

        $layout = is_array($in['layout'] ?? null) ? $in['layout'] : ($base['layout'] ?? []);
        $out['layout']['align'] = in_array($layout['align'] ?? '', ['left', 'center'], true) ? $layout['align'] : ($def['align'] ?? 'center');
        $out['layout']['scale'] = round(max(0.8, min(1.25, (float) ($layout['scale'] ?? 1))), 2);
        $n = is_array($layout['nudge'] ?? null) ? $layout['nudge'] : [0, 0];
        $out['layout']['nudge'] = [round(max(-0.06, min(0.06, (float) ($n[0] ?? 0))), 3), round(max(-0.06, min(0.06, (float) ($n[1] ?? 0))), 3)];

        $ids = array_values(array_filter(array_map(fn($b) => $b['id'] ?? null, $def['blocks'] ?? [])));
        $order = is_array($in['blockOrder'] ?? null) ? $in['blockOrder'] : ($base['blockOrder'] ?? []);
        $order = array_values(array_unique(array_filter($order, fn($x) => is_string($x) && in_array($x, $ids, true))));
        $out['blockOrder'] = count($order) === count($ids) && $order !== $ids ? $order : [];

        $speed = (float) ($in['timing']['speed'] ?? $base['timing']['speed'] ?? 1);
        $out['timing']['speed'] = in_array($speed, [0.75, 1.0, 1.25], false) ? $speed : 1.0;

        $out['story'] = Story::sanitize($def, $in['story'] ?? $base['story'] ?? null);

        $link = is_array($in['link'] ?? null) ? $in['link'] : ($base['link'] ?? []);
        $slug = Str::vanity(mb_substr(self::str($link['slug'] ?? ''), 0, 200));
        $out['link']['slug'] = $slug;
        $out['link']['private'] = (bool) ($link['private'] ?? false); // keeps names out of link previews; on every plan

        if (!empty($def['rsvp'])) {
            $r = is_array($in['rsvp'] ?? null) ? $in['rsvp'] : ($base['rsvp'] ?? []);
            $out['rsvp']['enabled'] = (bool) ($r['enabled'] ?? false);
            $dl = self::str($r['deadline'] ?? '');
            $out['rsvp']['deadline'] = preg_match('/^\d{4}-\d{2}-\d{2}$/', $dl) ? $dl : null;
            $out['rsvp']['maxParty'] = max(1, min(10, (int) ($r['maxParty'] ?? 4)));
            $out['rsvp']['contact'] = (bool) ($r['contact'] ?? false);
            $cap = $r['capacity'] ?? null;
            $out['rsvp']['capacity'] = ($cap === null || $cap === '') ? null : max(1, min(2000, is_scalar($cap) ? (int) $cap : 1));
        }
        return $out;
    }

    private static function field(array $f, mixed $raw, ?int $owner, mixed $prev, ?int $project = null): mixed
    {
        $max = (int) ($f['maxLength'] ?? 200);
        switch ($f['type']) {
            case 'text': return Str::clean(is_string($raw) ? $raw : '', $max);
            case 'textarea': return Str::cleanMultiline(is_string($raw) ? $raw : '', $max);
            case 'url':
                $u = Str::clean(is_string($raw) ? $raw : '', 500);
                return $u === '' ? '' : (Url::safeExternal($u) ?? throw HttpError::bad(($f['label'] ?? 'Link') . ' must be an https:// address.', ['field' => $f['id']]));
            case 'choice':
                $ids = array_column($f['choices'] ?? [], 'id');
                return in_array($raw, $ids, true) ? $raw : (string) ($f['default'] ?? ($ids[0] ?? ''));
            case 'toggle': return (bool) $raw;
            case 'media':
            case 'audio':
                return self::mediaRef($f, $raw, $owner, $project, $prev);
            case 'gallery':
                $list = is_array($raw) ? array_slice(array_values($raw), 0, (int) ($f['maxItems'] ?? 6)) : [];
                $out = [];
                foreach ($list as $item) { $ref = self::mediaRef(['accept' => ['image']] + $f, $item, $owner, $project, in_array(is_array($item) ? ($item['id'] ?? '') : '', array_column(is_array($prev) ? $prev : [], 'id'), true) ? $item : null); if (($ref['source'] ?? 'none') !== 'none') $out[] = $ref; }
                return $out;
            case 'countdown':
                $v = is_array($raw) ? $raw : (is_array($prev) ? $prev : self::fieldDefault($f));
                return self::instant($v, true) + ['label' => Str::clean(self::str($v['label'] ?? ($f['eventLabel'] ?? '')), 40)];
            case 'event':
                $v = is_array($raw) ? $raw : ['tz' => 'Asia/Manila', 'local' => ''];
                return ($v['local'] ?? '') === '' ? ['tz' => self::tz(self::str($v['tz'] ?? '')), 'local' => ''] : self::instant($v, false);
            case 'venue':
                $v = is_array($raw) ? $raw : [];
                $map = Str::clean(self::str($v['map'] ?? ''), 500);
                if ($map !== '' && !Url::safeExternal($map, ['google.com', 'goo.gl', 'waze.com', 'apple.com', 'openstreetmap.org'])) {
                    throw HttpError::bad('Map links must be a Google Maps, Waze, Apple Maps or OpenStreetMap https:// address.', ['field' => $f['id']]);
                }
                return ['name' => Str::clean(self::str($v['name'] ?? ''), 120), 'address' => Str::clean(self::str($v['address'] ?? ''), 200), 'map' => $map, 'hidden' => (bool) ($v['hidden'] ?? false)];
        }
        return null;
    }

    /** Text from untrusted input: anything that is not plain text counts as empty. */
    private static function str(mixed $v): string { return is_string($v) || is_int($v) || is_float($v) ? (string) $v : ''; }

    private static function tz(string $tz): string
    {
        static $valid = null;
        $valid ??= array_flip(DateTimeZone::listIdentifiers());
        return isset($valid[$tz]) ? $tz : Config::str('app.timezone', 'Asia/Manila');
    }

    /** Validates {tz, local:'YYYY-MM-DDTHH:MM'} and adds the UTC instant. */
    public static function instant(array $v, bool $required): array
    {
        $tz = self::tz(self::str($v['tz'] ?? ''));
        $local = self::str($v['local'] ?? '');
        if (!preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/', $local)) {
            if ($required) throw HttpError::bad('Choose a valid date and time.');
            return ['tz' => $tz, 'local' => ''];
        }
        $dt = DateTimeImmutable::createFromFormat('Y-m-d\TH:i', $local, new DateTimeZone($tz));
        if (!$dt || $dt->format('Y-m-d\TH:i') !== $local) throw HttpError::bad('That date does not exist.');
        $y = (int) $dt->format('Y');
        if ($y < 2020 || $y > 2100) throw HttpError::bad('Choose a date between 2020 and 2100.');
        return ['tz' => $tz, 'local' => $local, 'utc' => $dt->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d\TH:i:s\Z')];
    }

    private static function mediaRef(array $f, mixed $raw, ?int $owner, ?int $project = null, mixed $prev = null): array
    {
        if (!is_array($raw) || ($raw['source'] ?? 'none') === 'none') return ['source' => 'none'];
        $accept = $f['type'] === 'audio' ? ['audio'] : ($f['accept'] ?? ['image']);
        $id = self::str($raw['id'] ?? '');
        $focal = is_array($raw['focal'] ?? null) ? [round(max(0, min(1, (float) ($raw['focal'][0] ?? 0.5))), 3), round(max(0, min(1, (float) ($raw['focal'][1] ?? 0.5))), 3)] : [0.5, 0.5];
        $ref = ['source' => $raw['source'], 'id' => $id];
        $start = is_numeric($raw['start'] ?? null) ? round(max(0, min(3600, (float) $raw['start'])), 1) : 0;
        if ($start > 0) $ref['start'] = $start; // where a song or a clip starts (seconds): its best line
        if ($f['type'] !== 'audio') $ref['focal'] = $focal;
        else $ref['volume'] = round(max(0, min(1, (float) ($raw['volume'] ?? 0.7))), 2);
        if ($raw['source'] === 'stock') {
            $row = Stock::get($id);
            $had = is_array($prev) && ($prev['id'] ?? '') === $id || in_array($id, self::included($f), true);
            if (!$row || !in_array($row['kind'], $accept, true) || ($row['status'] !== 'active' && !$had)) throw HttpError::bad('That library item is not available for this slot.', ['field' => $f['id']]);
            return $ref;
        }
        if ($raw['source'] === 'upload') {
            $row = DB::one("SELECT kind, owner_user_id, owner_project_id FROM media WHERE public_id = :p AND status = 'ready'", ['p' => $id]);
            if (!$row || !in_array($row['kind'], $accept, true)) throw HttpError::bad('That upload is not available.', ['field' => $f['id']]);
            // Yours: in your account's library, or added to this very greeting (which is how photos work without an account).
            if (!($owner !== null && (int) $row['owner_user_id'] === $owner) && !($project !== null && (int) $row['owner_project_id'] === $project)) throw HttpError::forbidden('You can only use your own uploads.');
            return $ref;
        }
        return ['source' => 'none'];
    }

    /** The library items a design comes with now or came with before: they are part of it, whatever plan they have on their own. @return string[] */
    public static function included(array $f): array { return array_values(array_unique(array_filter([...($f['type'] === 'gallery' ? array_map('strval', (array) ($f['default'] ?? [])) : [($f['default']['source'] ?? '') === 'stock' ? (string) $f['default']['id'] : '']), ...($f['included'] ?? [])]))); }

    /**
     * The plan a draft needs, recomputed on every save and publish.
     * @return array{tier: string, reasons: string[]}
     */
    public static function requiredTier(array $def, array $d): array
    {
        $need = Templates::rank($def['access'] ?? 'free');
        $reasons = $need > 0 ? ['template'] : [];
        $bump = function (string $tier, string $why) use (&$need, &$reasons) {
            $r = Templates::rank($tier);
            if ($r > 0) { $reasons[] = $why; $need = max($need, $r); }
        };
        $defaults = self::defaults($def);
        $own = ['image' => [], 'video' => [], 'audio' => []]; // the creator's own files used in this draft
        foreach ($def['fields'] as $f) {
            $v = $d['fields'][$f['id']] ?? null;
            $tier = $f['tier'] ?? 'free';
            if (in_array($f['type'], ['media', 'audio'], true)) {
                $src = $v['source'] ?? 'none';
                $dv = $defaults['fields'][$f['id']] ?? ['source' => 'none'];
                if ($src === 'upload') $own[Media::kind((string) $v['id']) ?? 'image'][(string) $v['id']] = true;
                // What a design comes with is always included, whatever plan the library item has on its own.
                $std = $src === 'stock' && in_array($v['id'] ?? '', self::included($f), true);
                if ($src === 'stock' && !$std) { $row = Stock::get((string) $v['id']); if ($row) $bump($row['tier'], 'library:' . $f['id']); }
                if (Templates::rank($tier) > 0 && !$std && ($src !== ($dv['source'] ?? 'none') || ($v['id'] ?? '') !== ($dv['id'] ?? ''))) $bump($tier, 'field:' . $f['id']);
                if ($f['type'] === 'audio' && $src !== 'none' && abs(($v['volume'] ?? 0.7) - 0.7) > 0.001) $bump('premium', 'volume');
                continue;
            }
            if ($f['type'] === 'gallery') {
                foreach (is_array($v) ? $v : [] as $item) {
                    if (($item['source'] ?? '') === 'upload') $own['image'][(string) $item['id']] = true;
                    elseif (($item['source'] ?? '') === 'stock' && !in_array($item['id'] ?? '', self::included($f), true)) { $row = Stock::get((string) $item['id']); if ($row) $bump($row['tier'], 'library:' . $f['id']); }
                }
                if (Templates::rank($tier) > 0 && self::differs($v, $defaults['fields'][$f['id']] ?? [])) $bump($tier, 'field:' . $f['id']);
                continue;
            }
            if (Templates::rank($tier) === 0) continue;
            $dv = $defaults['fields'][$f['id']] ?? null;
            if ($f['type'] === 'countdown') {
                if (($v['tz'] ?? '') !== ($dv['tz'] ?? '') || ($v['local'] ?? '') !== ($dv['local'] ?? '') && !self::isPresetLocal($f, $v)) $bump($tier, 'field:' . $f['id']);
                continue;
            }
            if (self::differs($v, $dv)) $bump($tier, 'field:' . $f['id']);
        }
        // Free takes photos and videos of one's own without counting them (each upload was unlocked by the pages with
        // ads, Domain\Unlock); the design's own room (a gallery's maxItems) is the only limit. One's own music is Premium.
        if ($own['audio']) $bump('premium', 'music');
        foreach (['sections', 'decor', 'effects'] as $group) {
            foreach ($def[$group] ?? [] as $item) {
                $v = $d[$group][$item['id']] ?? ($item['default'] ?? true);
                if ((bool) $v !== (bool) ($item['default'] ?? true)) $bump($item['tier'] ?? 'premium', "$group:" . $item['id']);
            }
        }
        foreach ($def['variants'] ?? [] as $v) {
            $choice = $d['decor'][$v['id']] ?? $v['default'];
            if ($choice === $v['default']) continue;
            foreach ($v['options'] as $opt) if ($opt['id'] === $choice) $bump($opt['tier'] ?? $v['tier'] ?? 'premium', 'variant:' . $v['id']);
        }
        foreach (['palettes' => 'palette', 'typography' => 'typography'] as $list => $key) {
            foreach ($def[$list] ?? [] as $opt) if ($opt['id'] === ($d['theme'][$key] ?? '') && $opt['id'] !== $defaults['theme'][$key]) $bump($opt['tier'] ?? 'free', "theme:$key");
        }
        if (($d['layout']['align'] ?? 'center') !== ($def['align'] ?? 'center') || abs((float) ($d['layout']['scale'] ?? 1) - 1) > 0.001 || ($d['layout']['nudge'] ?? [0, 0]) != [0, 0]) $bump('premium', 'layout');
        if (abs((float) ($d['timing']['speed'] ?? 1) - 1) > 0.001) $bump('premium', 'timing');
        if (!empty($d['blockOrder'])) $bump('premium', 'layout');
        if (Story::changed((array) ($d['story'] ?? []))) $bump('premium', 'story');
        if (!empty($d['rsvp']['enabled'])) $bump('premium', 'rsvp');
        $tier = array_search($need, Templates::TIER_RANK, true) ?: 'free';
        return ['tier' => $tier, 'reasons' => array_values(array_unique($reasons))];
    }

    /** A countdown that still matches its holiday preset (any year) is not a premium edit. */
    private static function isPresetLocal(array $f, array $v): bool
    {
        $local = (string) ($v['local'] ?? '');
        return match ($f['preset'] ?? '') {
            'christmas' => (bool) preg_match('/^\d{4}-12-25T00:00$/', $local),
            'newyear' => (bool) preg_match('/^\d{4}-01-01T00:00$/', $local),
            default => false,
        };
    }

    private static function differs(mixed $a, mixed $b): bool
    {
        if (is_string($a) && is_string($b)) return trim($a) !== trim($b);
        return json_encode($a) !== json_encode($b);
    }

    /** Fields a publish needs before it can go live. */
    public static function missingRequired(array $def, array $d): array
    {
        $missing = [];
        foreach ($def['fields'] as $f) {
            if (empty($f['required'])) continue;
            $v = $d['fields'][$f['id']] ?? null;
            $empty = match ($f['type']) {
                'text', 'textarea', 'url' => trim((string) $v) === '',
                'event' => ($v['local'] ?? '') === '',
                'venue' => trim((string) ($v['name'] ?? '')) === '',
                default => $v === null,
            };
            if ($empty) $missing[] = ['field' => $f['id'], 'label' => $f['label']];
        }
        return $missing;
    }

    /** Plain values used in titles, previews and calendar files. */
    public static function text(array $def, array $d, string $fieldId): string
    {
        $v = $d['fields'][$fieldId] ?? '';
        return is_string($v) ? $v : '';
    }

    /** Resolves computed values such as greetingText (custom headline or chosen preset). */
    public static function computed(array $def, array $d, string $key): string
    {
        $spec = $def['computed'][$key] ?? null;
        if (!$spec) return '';
        $own = trim(self::text($def, $d, $spec['from'] ?? ''));
        if ($own !== '') return $own;
        foreach ($def['fields'] as $f) {
            if ($f['id'] !== ($spec['fallbackChoice'] ?? '')) continue;
            foreach ($f['choices'] as $c) if ($c['id'] === ($d['fields'][$f['id']] ?? '')) return $c['label'];
        }
        return '';
    }
}
