<?php
declare(strict_types=1);

namespace Lorcove\Core;

use DateTimeImmutable;
use DateTimeZone;

/**
 * Server clock. All expiry/countdown logic reads time from here so tests
 * can inject an instant. Production never honours the test header.
 */
final class Clock
{
    private static ?DateTimeImmutable $fixed = null;

    public static function now(): DateTimeImmutable
    {
        return self::$fixed ?? new DateTimeImmutable('now', new DateTimeZone('UTC'));
    }

    public static function set(?DateTimeImmutable $at): void
    {
        self::$fixed = $at?->setTimezone(new DateTimeZone('UTC'));
    }

    public static function ts(): int { return self::now()->getTimestamp(); }
    public static function ms(): int { return (int) floor((float) self::now()->format('U.u') * 1000); }
    public static function sql(?DateTimeImmutable $t = null): string { return ($t ?? self::now())->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s'); }

    public static function fromSql(?string $s): ?DateTimeImmutable
    {
        if ($s === null || $s === '') return null;
        return new DateTimeImmutable($s, new DateTimeZone('UTC'));
    }

    /** ISO-8601 UTC for API payloads. */
    public static function iso(?string $sql): ?string
    {
        return $sql ? str_replace(" ", "T", $sql) . "Z" : null;
    }

    /** Accepts the local-test header only when explicitly enabled outside production. */
    public static function applyTestHeader(?string $value): void
    {
        if ($value === null || $value === '' || Config::isProduction() || !Config::bool('dev.clock_header')) return;
        try { self::set(new DateTimeImmutable($value)); } catch (\Throwable) { /* ignore malformed */ }
    }
}
