<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use DateTimeImmutable;
use Lorcove\Core\Clock;
use Lorcove\Core\DB;
use Lorcove\Core\HttpError;

/**
 * Provider-neutral entitlements. The one issuing source today is an authorized staff
 * grant (there is no free trial). A future verified billing issuer plugs in via
 * issueVerified() — there is deliberately no public issuance endpoint.
 * Access is always derived from server time, so a late cron cannot extend it.
 */
final class Access
{
    /** @return array<int, array> active (not revoked, in window) grants, newest first */
    public static function activeGrants(int $userId): array
    {
        $now = Clock::sql();
        return DB::all('SELECT * FROM entitlement_grants WHERE user_id = :u AND revoked_at IS NULL AND starts_at <= :n AND ends_at > :n2 ORDER BY ends_at DESC',
            ['u' => $userId, 'n' => $now, 'n2' => $now]);
    }

    public static function tier(?int $userId): string
    {
        if (!$userId) return 'free';
        $best = 'free';
        foreach (self::activeGrants($userId) as $g) if (Templates::rank($g['tier']) > Templates::rank($best)) $best = $g['tier'];
        return $best;
    }

    public static function capabilities(string $tier): array
    {
        return array_column(DB::all('SELECT capability FROM tier_capabilities WHERE tier = :t', ['t' => $tier]), 'capability');
    }

    public static function can(?int $userId, string $capability): bool
    {
        return in_array($capability, self::capabilities(self::tier($userId)), true);
    }

    /** Read-only state for the UI. Mutations always recompute on the server. */
    public static function state(?array $user): array
    {
        $uid = $user ? (int) $user['id'] : null;
        $tier = self::tier($uid);
        $grants = $uid ? self::activeGrants($uid) : [];
        $top = null;
        foreach ($grants as $g) if ($g['tier'] === $tier && (!$top || $g['ends_at'] > $top['ends_at'])) $top = $g;
        $now = Clock::now();
        $lastExpired = $uid && $tier === 'free' ? DB::one('SELECT tier, ends_at, source FROM entitlement_grants WHERE user_id = :u AND (revoked_at IS NOT NULL OR ends_at <= :n) ORDER BY ends_at DESC LIMIT 1', ['u' => $uid, 'n' => Clock::sql()]) : null;
        return [
            'signedIn' => $uid !== null,
            'tier' => $tier,
            'capabilities' => self::capabilities($tier),
            'source' => $top['source'] ?? null,
            'startsAt' => isset($top['starts_at']) ? self::iso($top['starts_at']) : null,
            'endsAt' => isset($top['ends_at']) ? self::iso($top['ends_at']) : null,
            'status' => $tier !== 'free' ? 'active' : ($lastExpired ? 'expired' : 'none'),
            'expired' => $lastExpired ? ['tier' => $lastExpired['tier'], 'endedAt' => self::iso($lastExpired['ends_at']), 'source' => $lastExpired['source']] : null,
            'free' => self::freeAllowance($user),
            'serverNow' => $now->format('Y-m-d\TH:i:s\Z'),
            'payments' => 'deferred',
        ];
    }

    /**
     * How Free uploads work for this browser, for the editor and the plan dialog: photos and videos of one's own, each
     * unlocked by a few short pages with ads (Domain\Unlock). No account is needed. The upload itself checks again.
     * @return array{gate: bool, left: int, steps: int, perPass: int, minutes: int} gate: uploads go through the pages; left: uploads already unlocked
     */
    public static function freeAllowance(?array $user): array
    {
        return Unlock::state();
    }

    private static function iso(string $sql): string { return Clock::fromSql($sql)->format('Y-m-d\TH:i:s\Z'); }

    /** Low-level grant; op_ref uniqueness makes retries safe. */
    public static function grant(int $userId, string $tier, string $source, string $issuer, string $reason, DateTimeImmutable $start, DateTimeImmutable $end, string $opRef): int
    {
        if (!in_array($tier, ['premium', 'studio'], true)) throw HttpError::bad('Unknown tier.');
        if ($end <= $start) throw HttpError::bad('The grant must end after it starts.');
        $existing = DB::value('SELECT id FROM entitlement_grants WHERE op_ref = :o', ['o' => $opRef]);
        if ($existing) return (int) $existing;
        return DB::insert('entitlement_grants', ['op_ref' => $opRef, 'user_id' => $userId, 'tier' => $tier, 'source' => $source, 'issuer' => $issuer,
            'reason' => mb_substr($reason, 0, 255), 'starts_at' => Clock::sql($start), 'ends_at' => Clock::sql($end), 'created_at' => Clock::sql()]);
    }

    public static function staffGrant(int $userId, string $tier, int $days, string $staffRef, string $role, string $reason, string $opRef): int
    {
        if (trim($reason) === '') throw HttpError::bad('A reason is required for every access grant.');
        if ($days < 1 || $days > 366) throw HttpError::bad('Grants last between 1 and 366 days.');
        return DB::tx(function () use ($userId, $tier, $days, $staffRef, $role, $reason, $opRef) {
            $start = Clock::now();
            $id = self::grant($userId, $tier, 'staff', $staffRef, $reason, $start, $start->modify("+$days days"), 'staff:' . $opRef);
            Audit::log($staffRef, $role, 'access.grant', 'user', (string) $userId, $reason, ['grantId' => $id, 'tier' => $tier, 'days' => $days]);
            return $id;
        });
    }

    public static function revoke(int $grantId, string $staffRef, string $role, string $reason): void
    {
        if (trim($reason) === '') throw HttpError::bad('A reason is required to revoke access.');
        DB::tx(function () use ($grantId, $staffRef, $role, $reason) {
            $g = DB::one('SELECT * FROM entitlement_grants WHERE id = :id FOR UPDATE', ['id' => $grantId]);
            if (!$g) throw HttpError::notFound('Grant not found.');
            if ($g['revoked_at'] !== null) return;
            DB::update('entitlement_grants', ['revoked_at' => Clock::sql(), 'revoked_by' => $staffRef, 'revoke_reason' => mb_substr($reason, 0, 255)], ['id' => $grantId]);
            Audit::log($staffRef, $role, 'access.revoke', 'user', (string) $g['user_id'], $reason, ['grantId' => $grantId, 'tier' => $g['tier']]);
        });
    }

    /**
     * PRIVATE INTERFACE for the owner's future verified billing issuer (server-side only).
     * Call after a provider webhook has been verified; $providerRef must be the provider's
     * unique payment/subscription reference so replays are harmless.
     */
    public static function issueVerified(int $userId, string $tier, DateTimeImmutable $start, DateTimeImmutable $end, string $providerRef): int
    {
        return self::grant($userId, $tier, 'billing', 'billing', 'Verified subscription', $start, $end, 'billing:' . $providerRef);
    }

    /** Throws 402 with a structured payload the editor turns into the plan dialog. */
    public static function requireTier(?int $userId, string $needed, array $reasons = []): void
    {
        $have = self::tier($userId);
        if (Templates::rank($have) >= Templates::rank($needed)) return;
        throw HttpError::locked($needed === 'studio' ? 'This uses Studio features.' : 'This uses Premium features.', ['needed' => $needed, 'have' => $have, 'reasons' => $reasons]);
    }
}
