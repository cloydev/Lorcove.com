<?php
declare(strict_types=1);

namespace Lorcove\Core;

/** Fixed-window limiter stored in MySQL (shared hosting has no Redis). */
final class RateLimit
{
    public static function hit(string $bucket, int $limit, int $windowSeconds): bool
    {
        $now = Clock::ts();
        $window = intdiv($now, $windowSeconds) * $windowSeconds;
        $key = substr(hash('sha256', $bucket), 0, 40);
        DB::exec(
            'INSERT INTO rate_limits (bucket, window_start, hits) VALUES (:b, :w, 1)
             ON DUPLICATE KEY UPDATE hits = IF(window_start = VALUES(window_start), hits + 1, 1), window_start = VALUES(window_start)',
            ['b' => $key, 'w' => $window]
        );
        $hits = (int) DB::value('SELECT hits FROM rate_limits WHERE bucket = :b', ['b' => $key]);
        return $hits <= $limit;
    }

    public static function enforce(string $bucket, int $limit, int $windowSeconds, ?string $message = null): void
    {
        if (!self::hit($bucket, $limit, $windowSeconds)) throw HttpError::tooMany($message ?? 'Too many attempts. Please wait a moment and try again.');
    }
}
