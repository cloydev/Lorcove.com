<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Clock;
use Lorcove\Core\Config;
use Lorcove\Core\Crypto;
use Lorcove\Core\DB;
use Lorcove\Core\Http;
use Lorcove\Core\Url;

/**
 * Direct sponsorship (no ad scripts). WaizEarn's paid-out total is shown only
 * when fetched from its private read-only endpoint and fresh enough; otherwise
 * the card falls back to the dated last value or the brand credit alone.
 */
final class Sponsors
{
    public const PLACEMENTS = ['gallery' => 'After a complete gallery group', 'footer' => 'Marketing footer credit', 'studio' => 'Quiet studio attribution', 'greeting_end' => 'End card after a free greeting'];

    public static function forPlacement(string $placement): ?array
    {
        $now = Clock::sql();
        $c = DB::one("SELECT * FROM sponsor_campaigns WHERE status = 'active' AND starts_at <= :n AND (ends_at IS NULL OR ends_at > :n2) AND FIND_IN_SET(:p, placements) ORDER BY id LIMIT 1",
            ['n' => $now, 'n2' => $now, 'p' => $placement]);
        if (!$c) return null;
        return [
            'id' => (int) $c['id'], 'sponsor' => $c['sponsor'], 'headline' => $c['headline'], 'body' => $c['body'], 'cta' => $c['cta'],
            'url' => $c['destination_url'], 'logo' => Url::pub($c['logo_url']),
            'apps' => array_map(fn($a) => ['logo' => Url::pub($a['logo'] ?? '')] + $a, json_decode((string) $c['app_marks'], true) ?: []),
            'metric' => (int) $c['show_metric'] === 1 ? self::metric($c['sponsor']) : null, 'placement' => $placement,
        ];
    }

    /** Latest verified metric if enabled and fresh; else null. */
    public static function metric(string $sponsor): ?array
    {
        $cfg = Settings::get('sponsor.metric', ['enabled' => true, 'maxAgeHours' => 72]);
        if (empty($cfg['enabled'])) return null;
        $row = DB::one('SELECT * FROM sponsor_metrics WHERE sponsor = :s ORDER BY fetched_at DESC LIMIT 1', ['s' => $sponsor]);
        if (!$row) return null;
        $age = Clock::ts() - Clock::fromSql($row['fetched_at'])->getTimestamp();
        $fresh = $age <= ((int) ($cfg['maxAgeHours'] ?? 72)) * 3600;
        return ['value' => (int) $row['value_cents'], 'currency' => $row['currency'], 'meaning' => $row['meaning'],
            'asOf' => $row['as_of'], 'fresh' => $fresh, 'label' => self::format((int) $row['value_cents'], $row['currency'])];
    }

    public static function format(int $cents, string $currency): string
    {
        $sym = ['PHP' => '₱', 'USD' => '$'][$currency] ?? $currency . ' ';
        return $sym . number_format($cents / 100, 0);
    }

    /**
     * Pulls the owner-approved aggregate from WaizEarn's private endpoint.
     * Request is HMAC-signed with a timestamp; response must carry meaning, currency and as-of.
     */
    public static function refreshMetric(): array
    {
        $url = Config::str('waizearn.partner_url');
        $secret = Config::str('waizearn.partner_secret');
        if ($url === '' || $secret === '') return ['ok' => false, 'status' => 'not_configured'];
        $ts = (string) Clock::ts();
        $nonce = Crypto::token(12);
        $sig = hash_hmac('sha256', "lorcove-metric\n$ts\n$nonce", $secret);
        try {
            $r = Http::request('GET', $url, ['X-Lorcove-Ts' => $ts, 'X-Lorcove-Nonce' => $nonce, 'X-Lorcove-Signature' => $sig, 'Accept' => 'application/json'], null, 6);
        } catch (\Throwable $e) {
            return ['ok' => false, 'status' => 'unreachable', 'error' => $e->getMessage()];
        }
        $d = json_decode($r['body'], true);
        if ($r['status'] !== 200 || !is_array($d) || !isset($d['value_cents'], $d['currency'], $d['as_of'], $d['meaning'], $d['metric'])) {
            return ['ok' => false, 'status' => 'bad_response', 'http' => $r['status']];
        }
        DB::insert('sponsor_metrics', ['sponsor' => 'WaizEarn', 'metric' => substr((string) $d['metric'], 0, 60), 'meaning' => substr((string) $d['meaning'], 0, 255),
            'value_cents' => (int) $d['value_cents'], 'currency' => strtoupper(substr((string) $d['currency'], 0, 3)),
            'as_of' => Clock::sql(new \DateTimeImmutable((string) $d['as_of'])), 'fetched_at' => Clock::sql(), 'source' => substr($url, 0, 255)]);
        return ['ok' => true, 'status' => 'fetched', 'value_cents' => (int) $d['value_cents'], 'currency' => $d['currency'], 'as_of' => $d['as_of']];
    }

    public static function count(int $campaignId, string $placement, string $kind): void
    {
        if (!isset(self::PLACEMENTS[$placement]) || !in_array($kind, ['impressions', 'clicks'], true)) return;
        DB::exec("INSERT INTO sponsor_stats (campaign_id, placement, day, $kind) VALUES (:c, :p, :d, 1) ON DUPLICATE KEY UPDATE $kind = $kind + 1",
            ['c' => $campaignId, 'p' => $placement, 'd' => Clock::now()->format('Y-m-d')]);
    }
}
