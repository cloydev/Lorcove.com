<?php
declare(strict_types=1);

namespace Lorcove\Http;

use Lorcove\Core\Crypto;
use Lorcove\Core\RateLimit;
use Lorcove\Core\Request;
use Lorcove\Core\Response;
use Lorcove\Domain\Analytics;
use Lorcove\Domain\Sponsors;

/** Aggregate-only product analytics (sendBeacon). Accepts an allowlist of event names. */
final class EventsApi extends Controller
{
    public function track(Request $r): Response
    {
        if (!RateLimit::hit('events:' . Crypto::fingerprint($r->ip()), 240, 3600)) return new Response('', 204);
        $event = $r->text('event');
        $dim = $r->text('dimension');
        if (!in_array($event, Analytics::CLIENT, true)) return new Response('', 204, ['Cache-Control' => 'no-store']);
        Analytics::bump($event, $dim);
        if (in_array($event, ['sponsor_view', 'sponsor_click'], true) && isset(Sponsors::PLACEMENTS[$dim])) {
            $c = Sponsors::forPlacement($dim);
            if ($c) Sponsors::count($c['id'], $dim, $event === 'sponsor_view' ? 'impressions' : 'clicks');
        }
        return new Response('', 204, ['Cache-Control' => 'no-store']);
    }
}
