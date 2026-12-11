<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Clock;
use Lorcove\Core\DB;

/** Aggregate counters only: event name + a template or placement id. No guest text or identifiers. */
final class Analytics
{
    /** Counted on the server when the action really happened: a browser cannot inflate these. */
    public const SERVER = ['editor_open', 'project_create', 'publish', 'guest_view', 'rsvp', 'access_request', 'inquiry', 'pass_on'];
    /** Interaction counts sent by the page. Sharing is counted as an action; delivery is never claimed. */
    public const CLIENT = ['template_select', 'preview_open', 'preview_sound', 'editor_preview', 'share_native', 'share_copy', 'share_story',
        'guest_open', 'guest_skip', 'guest_replay', 'upgrade_view', 'error', 'sponsor_view', 'sponsor_click'];

    /** Link-preview fetchers and crawlers read a page without a person opening it. */
    public static function isBot(?string $ua): bool
    {
        return $ua === null || $ua === '' || (bool) preg_match('/bot|crawl|spider|facebookexternalhit|facebookcatalog|preview|embed|whatsapp|telegram|slack|discord|viber|skype|curl|wget|python/i', $ua);
    }

    public static function bump(string $event, string $dimension = '', int $by = 1): void
    {
        if (!in_array($event, self::SERVER, true) && !in_array($event, self::CLIENT, true)) return;
        $dimension = substr(preg_replace('/[^a-z0-9_.:-]/i', '', $dimension) ?? '', 0, 64);
        try {
            DB::exec('INSERT INTO analytics_daily (day, event, dimension, count) VALUES (:d, :e, :x, :c) ON DUPLICATE KEY UPDATE count = count + VALUES(count)',
                ['d' => Clock::now()->format('Y-m-d'), 'e' => $event, 'x' => $dimension, 'c' => $by]);
        } catch (\Throwable $e) {
            error_log('analytics: ' . $e->getMessage());
        }
    }
}
