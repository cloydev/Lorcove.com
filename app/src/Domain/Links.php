<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Clock;
use Lorcove\Core\Crypto;
use Lorcove\Core\DB;
use Lorcove\Core\HttpError;
use Lorcove\Core\Str;
use Lorcove\Core\Url;

/** Readable public addresses: {occasion}.lorcove.com/{Slug}/{invitation|greeting}. */
final class Links
{
    public const RETIRE_DAYS = 180;

    public static function forProject(int $projectId): ?array { return DB::one('SELECT * FROM links WHERE project_id = :p', ['p' => $projectId]); }

    public static function byOpaque(string $opaque): ?array { return DB::one('SELECT * FROM links WHERE opaque_id = :o', ['o' => $opaque]); }

    /** Resolves a requested slug on a module host: the live link, a redirect, or null. */
    public static function resolve(string $occasion, string $slug): array
    {
        $key = Str::vanityKey($slug);
        $link = DB::one('SELECT * FROM links WHERE occasion = :o AND slug_key = :k', ['o' => $occasion, 'k' => $key]);
        if ($link) return ['link' => $link, 'redirect' => $link['slug'] !== $slug];
        $old = DB::one('SELECT h.*, l.slug AS current_slug FROM slug_history h JOIN links l ON l.project_id = h.project_id WHERE h.occasion = :o AND h.slug_key = :k AND h.retired_at IS NULL', ['o' => $occasion, 'k' => $key]);
        if ($old) return ['link' => self::forProject((int) $old['project_id']), 'redirect' => true];
        return ['link' => null, 'redirect' => false];
    }

    public static function url(array $link): string { return Url::publication($link['occasion'], $link['slug'], $link['suffix']); }

    public static function opaqueUrl(array $link): string { return Url::main('/g/' . $link['opaque_id']); }

    /** Default readable slug from the template's pattern, e.g. "{partnerOne}-&-{partnerTwo}". */
    public static function suggest(array $def, array $draft): string
    {
        $patterns = $def['slugPatterns'] ?? ['{recipient}-from-{sender}', 'For-{recipient}', 'From-{sender}'];
        foreach ($patterns as $p) {
            $ok = true;
            $s = preg_replace_callback('/\{(\w+)\}/', function ($m) use ($draft, &$ok) {
                $v = $draft['fields'][$m[1]] ?? '';
                $v = is_string($v) ? trim($v) : '';
                if ($v === '') $ok = false;
                return Str::shortName($v);
            }, $p);
            if ($ok) { $slug = strtolower(Str::vanity((string) $s)); if ($slug !== '') return $slug; }
        }
        return strtolower(Str::vanity(($def['name'] ?? 'greeting') . '-' . Crypto::code(4)));
    }

    /** Free: the names people typed plus a random ending, e.g. jeo-&-ghelee-k7m2. Nobody can guess it, and Premium keeps the plain names. */
    public static function random(array $def, array $draft, string $occasion, int $projectId): string
    {
        $base = rtrim(substr(self::suggest($def, $draft), 0, 48), '-&');
        for ($n = 4; ; $n++) { $slug = $base . '-' . Crypto::code(min(8, $n)); if (self::availability($occasion, $slug, $projectId)['available']) return $slug; }
    }

    public static function isReserved(string $slug): bool { return in_array(Str::vanityKey($slug), Occasions::reservedSlugs(), true); }

    /** Is the slug free for this project? @return array{available: bool, reason?: string} */
    public static function availability(string $occasion, string $slug, ?int $projectId): array
    {
        if (!Str::validVanity($slug)) return ['available' => false, 'reason' => 'Use letters, numbers, "-" and "&" (2–60 characters).'];
        if (self::isReserved($slug)) return ['available' => false, 'reason' => 'That word is reserved.'];
        $key = Str::vanityKey($slug);
        $owner = DB::value('SELECT project_id FROM links WHERE occasion = :o AND slug_key = :k', ['o' => $occasion, 'k' => $key]);
        if ($owner && (int) $owner !== $projectId) return ['available' => false, 'reason' => 'Someone already uses this link.'];
        $hist = DB::one('SELECT project_id, retired_at FROM slug_history WHERE occasion = :o AND slug_key = :k', ['o' => $occasion, 'k' => $key]);
        if ($hist) {
            $mine = $hist['project_id'] !== null && (int) $hist['project_id'] === $projectId;
            $released = $hist['retired_at'] !== null && Clock::fromSql($hist['retired_at'])->modify('+' . self::RETIRE_DAYS . ' days') < Clock::now();
            if (!$mine && !$released) return ['available' => false, 'reason' => 'This link was used before and is reserved.'];
        }
        return ['available' => true];
    }

    /** Free variations of a taken name; $hint (e.g. the event year) comes first because it reads naturally. */
    public static function alternatives(string $occasion, string $slug, ?int $projectId, string $hint = ''): array
    {
        $out = [];
        $base = substr($slug, 0, 52);
        if (preg_match('/^\d{4}$/', $hint) && !str_ends_with($base, '-' . $hint)) {
            $c = "$base-$hint";
            if (self::availability($occasion, $c, $projectId)['available']) $out[] = $c;
        }
        foreach ([2, 3, 4] as $n) { $c = "$base-$n"; if (self::availability($occasion, $c, $projectId)['available']) $out[] = $c; }
        for ($i = 0; $i < 3 && count($out) < 4; $i++) { $c = $base . '-' . Crypto::code(4); if (self::availability($occasion, $c, $projectId)['available']) $out[] = $c; }
        return array_slice($out, 0, 4);
    }

    /**
     * Creates or moves the project's address inside the publish transaction.
     * The previous slug keeps redirecting to this project.
     */
    public static function assign(array $project, string $slug, int $publicationId): array
    {
        $occasion = $project['occasion'];
        $suffix = Occasions::get($occasion)['suffix'] ?? 'greeting';
        $avail = self::availability($occasion, $slug, (int) $project['id']);
        if (!$avail['available']) throw HttpError::conflict('slug_taken', $avail['reason'] ?? 'That link is not available.', ['alternatives' => self::alternatives($occasion, $slug, (int) $project['id'])]);
        $now = Clock::now();
        $existing = DB::one('SELECT * FROM links WHERE project_id = :p FOR UPDATE', ['p' => $project['id']]);
        try {
            if (!$existing) {
                $hostingEnds = Policy::hostingEnd($occasion, $now);
                DB::insert('links', ['project_id' => $project['id'], 'occasion' => $occasion, 'slug' => $slug, 'slug_key' => Str::vanityKey($slug), 'suffix' => $suffix,
                    'opaque_id' => self::newOpaque(), 'live_publication_id' => $publicationId, 'status' => 'live', 'first_published_at' => Clock::sql($now),
                    'hosting_ends_at' => $hostingEnds ? Clock::sql($hostingEnds) : null, 'created_at' => Clock::sql($now), 'updated_at' => Clock::sql($now)]);
            } else {
                $update = ['live_publication_id' => $publicationId, 'status' => 'live', 'status_reason' => null, 'updated_at' => Clock::sql($now)];
                if ($existing['first_published_at'] === null) $update['first_published_at'] = Clock::sql($now);
                if ($existing['hosting_ends_at'] === null && Policy::isSet()) {
                    $end = Policy::hostingEnd($occasion, Clock::fromSql($existing['first_published_at'] ?? Clock::sql($now)));
                    $update['hosting_ends_at'] = $end ? Clock::sql($end) : null;
                }
                if ($existing['status'] === 'revoked') throw HttpError::forbidden('This page was removed by Lorcove and cannot be republished. Contact support.');
                if ($existing['hosting_ends_at'] !== null && Clock::fromSql($existing['hosting_ends_at']) <= $now) {
                    throw HttpError::conflict('hosting_ended', 'Hosting for this link ended on ' . Clock::fromSql($existing['hosting_ends_at'])->format('F j, Y') . '. Duplicate the project in My studio to publish it on a new link, or ask contact@lorcove.com to renew it.');
                }
                if (Str::vanityKey($existing['slug']) !== Str::vanityKey($slug)) {
                    DB::exec('INSERT INTO slug_history (occasion, slug_key, project_id, retired_at, created_at) VALUES (:o, :k, :p, NULL, :t)
                              ON DUPLICATE KEY UPDATE project_id = VALUES(project_id), retired_at = NULL',
                        ['o' => $occasion, 'k' => $existing['slug_key'], 'p' => $project['id'], 't' => Clock::sql()]);
                }
                $update += ['slug' => $slug, 'slug_key' => Str::vanityKey($slug)];
                DB::update('links', $update, ['id' => $existing['id']]);
            }
        } catch (\PDOException $e) {
            if (DB::isDuplicate($e)) throw HttpError::conflict('slug_taken', 'Someone just took this link.', ['alternatives' => self::alternatives($occasion, $slug, (int) $project['id'])]);
            throw $e;
        }
        return self::forProject((int) $project['id']);
    }

    public static function retire(array $link): void
    {
        DB::exec('INSERT INTO slug_history (occasion, slug_key, project_id, retired_at, created_at) VALUES (:o, :k, NULL, :r, :t)
                  ON DUPLICATE KEY UPDATE project_id = NULL, retired_at = VALUES(retired_at)',
            ['o' => $link['occasion'], 'k' => $link['slug_key'], 'r' => Clock::sql(), 't' => Clock::sql()]);
        DB::exec('UPDATE slug_history SET project_id = NULL, retired_at = :r WHERE project_id = :p', ['r' => Clock::sql(), 'p' => $link['project_id']]);
    }

    private static function newOpaque(): string
    {
        do { $id = substr(str_replace(['-', '_'], '', Crypto::token(12)), 0, 12); } while (DB::value('SELECT 1 FROM links WHERE opaque_id = :o', ['o' => $id]));
        return $id;
    }

    /** Whether guests may open the page right now. */
    public static function isOpen(array $link): bool
    {
        if ($link['status'] !== 'live' || !$link['live_publication_id']) return false;
        if ($link['hosting_ends_at'] !== null && Clock::fromSql($link['hosting_ends_at']) <= Clock::now()) return false;
        return true;
    }
}
