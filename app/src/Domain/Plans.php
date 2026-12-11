<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Config;
use Lorcove\Core\DB;

final class Plans
{

    public static function catalog(): array
    {
        $rows = DB::all("SELECT * FROM plans WHERE status <> 'hidden' ORDER BY sort_order");
        $own = (array) Settings::get('plans.own', []); // prices and words staff wrote; a deploy refreshes the table, not these
        foreach ($rows as &$r) foreach (['price_cents', 'intro_price_cents', 'highlights'] as $k) if (array_key_exists($k, (array) ($own[$r['id']] ?? []))) $r[$k] = $k === 'highlights' ? json_encode($own[$r['id']][$k]) : $own[$r['id']][$k];
        unset($r);
        return array_map(fn($p) => [
            'id' => $p['id'], 'name' => $p['name'], 'tier' => $p['tier'], 'interval' => $p['billing_interval'], 'status' => $p['status'],
            'price' => $p['price_cents'] !== null ? (int) $p['price_cents'] : null, 'intro' => $p['intro_price_cents'] !== null ? (int) $p['intro_price_cents'] : null,
            'currency' => $p['currency'], 'highlights' => json_decode((string) $p['highlights'], true) ?: [],
        ], $rows);
    }

    /**
     * What each plan includes, for the pricing page and the plan dialog alike, so the two can never disagree.
     * Limits come from the settings the server enforces. true = included, false = not included, text = how much.
     * @return array<int, array{0: string, 1: bool|string, 2: bool|string, 3: bool|string}> label, Free, Premium, Studio
     */
    public static function comparison(): array
    {
        $library = fn(string $tier) => intdiv(Media::quota($tier), 1048576) . ' MB library';
        $u = Unlock::settings();
        $gated = $u['enabled'] ? ($u['steps'] === 1 ? 'Yes, after one short page with ads' : "Yes, after {$u['steps']} short pages with ads") : true;
        return [
            ['Every design, weddings and christenings too', true, true, true],
            ['Your name, the couple’s or the child’s', true, true, true],
            ['Date, time, place, map and calendar', true, true, true],
            ['Your link', 'Your name and a random ending', 'You choose it', 'You choose it'],
            ['Your own photos and videos, no account needed', $gated, $library('premium'), $library('studio')],
            ['Uploads without ads', !$u['enabled'], true, true],
            ['Write who it is for (“To”)', false, 'Optional', 'Optional'],
            ['Your own words and sections', false, true, true],
            ['Colors, lettering and layout', 'Standard look', true, true],
            ['Looks of the 3D film', 'Standard look', 'More looks', 'Every look'],
            ['The 3D scene, the paper, how pages open and what flies out', 'As the design comes', 'Change every page', 'Change every page'],
            ['Choose the music or add your own', false, true, true],
            ['Effects, opening speed and countdown', false, true, true],
            ['Save drafts and come back later', false, true, true],
            ['RSVPs from your guests', false, true, true],
            ['Candlelight, balloons, sparklers, midnight finale', false, false, true],
            ['RSVP spreadsheet', false, false, true],
        ];
    }
}
