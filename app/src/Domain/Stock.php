<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\DB;
use Lorcove\Core\Url;

/** Curated, rights-recorded library media (free tray and premium library). */
final class Stock
{
    private static array $cache = [];

    /** Any item, hidden ones too: pages that already show one keep it. Only list() is what people can choose from. */
    public static function get(string $id): ?array
    {
        if (array_key_exists($id, self::$cache)) return self::$cache[$id];
        return self::$cache[$id] = DB::one('SELECT * FROM stock_media WHERE id = :id', ['id' => $id]);
    }

    public static function list(?string $kind = null, ?string $occasion = null): array
    {
        $rows = DB::all("SELECT * FROM stock_media WHERE status = 'active' AND approval <> 'withdrawn'" . ($kind ? ' AND kind = :k' : '') . ' ORDER BY sort_order, title', $kind ? ['k' => $kind] : []);
        if ($occasion) $rows = array_values(array_filter($rows, fn($r) => $r['occasions'] === '' || in_array($occasion, explode(',', $r['occasions']), true)));
        return array_map([self::class, 'client'], $rows);
    }

    public static function client(array $r): array
    {
        return array_filter([
            'id' => $r['id'], 'kind' => $r['kind'], 'title' => $r['title'], 'tier' => $r['tier'],
            'url' => Url::pub($r['url']), 'poster' => Url::pub($r['poster_url']), 'thumb' => Url::pub($r['thumb_url']),
            'srcset' => $r['srcset'] ? preg_replace('#(^|, )/#', '$1' . Url::base() . '/', $r['srcset']) : null, 'width' => $r['width'] ? (int) $r['width'] : null, 'height' => $r['height'] ? (int) $r['height'] : null,
            'durationMs' => $r['duration_ms'] ? (int) $r['duration_ms'] : null, 'credit' => $r['credit'],
        ], fn($v) => $v !== null && $v !== '');
    }
}
