<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use DateTimeImmutable;

/**
 * Link lifetime policy. Owner-configured; local acceptance uses a clearly
 * labelled example. A plan expiry never shortens hosting already promised.
 */
final class Policy
{
    public static function current(): array
    {
        $p = Settings::get('policy', ['mode' => 'unset']);
        return is_array($p) ? $p : ['mode' => 'unset'];
    }

    public static function isSet(): bool { return in_array(self::current()['mode'] ?? 'unset', ['example', 'owner'], true); }

    public static function hostingEnd(string $occasion, DateTimeImmutable $firstPublished): ?DateTimeImmutable
    {
        $p = self::current();
        if (!self::isSet()) return null;
        $event = (Occasions::get($occasion)['event'] ?? false);
        $days = (int) ($event ? ($p['eventLinkDays'] ?? 365) : ($p['freeLinkDays'] ?? 90));
        return $firstPublished->modify("+$days days");
    }

    /** Human sentence shown before publishing. */
    public static function describe(string $occasion): string
    {
        $p = self::current();
        if (!self::isSet()) return 'Your link stays online. If it ever gets an end date, you see it here first.';
        $event = (Occasions::get($occasion)['event'] ?? false);
        $days = (int) ($event ? ($p['eventLinkDays'] ?? 365) : ($p['freeLinkDays'] ?? 90));
        return "Your link stays online for $days days after you first publish it, even when your plan ends.";
    }
}
