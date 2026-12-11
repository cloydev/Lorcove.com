<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Clock;
use Lorcove\Core\Config;
use Lorcove\Core\Crypto;
use Lorcove\Core\DB;
use Lorcove\Core\HttpError;
use Lorcove\Core\Request;
use Lorcove\Core\Session;

/**
 * Staff identity for /api/staff/*.
 *  1. WaizEarn dashboard adapter: X-Lorcove-Staff = b64u(claims).b64u(HMAC-SHA256)
 *     claims {iss, aud:"lorcove-staff", sub, name, role, iat, exp, jti, act, bh}
 *     — short-lived, single use (jti), bound to one action and the exact request body.
 *  2. Local development shell (APP_ENV local + STAFF_LOCAL_LOGIN=1 only).
 */
final class StaffAuth
{
    public const PERMS = [
        'owner' => ['*'],
        'designer' => ['overview', 'analytics.summary', 'templates.list', 'templates.update', 'templates.card', 'templates.order', 'library.list', 'library.upload', 'library.update', 'library.delete', 'search', 'inquiries.list', 'inquiries.view', 'inquiries.status',
            'inquiries.note', 'inquiries.file', 'quotes.create', 'proofs.create', 'proofs.revoke', 'projects.list', 'moderation.reports', 'audit.list'],
        'support' => ['overview', 'analytics.summary', 'search', 'users.search', 'users.view', 'access.grant', 'access.revoke', 'requests.list', 'requests.resolve', 'inquiries.list', 'inquiries.view',
            'inquiries.status', 'inquiries.reply', 'inquiries.note', 'inquiries.inbound', 'inquiries.file', 'projects.list', 'projects.unpublish', 'moderation.reports',
            'moderation.resolve', 'mail.status', 'mail.retry', 'mail.sync', 'audit.list'],
    ];

    /** @return array{ref: string, name: string, role: string, via: string} */
    public static function authenticate(Request $r, string $action): array
    {
        $header = (string) ($r->header('X-Lorcove-Staff') ?? '');
        if ($header !== '') return self::fromAssertion($action, $r);
        if (self::localShellEnabled() && Session::peek() && ($ref = Session::get('staff_ref'))) {
            if ($r->method !== 'GET') \Lorcove\Core\Csrf::verify($r);
            $m = DB::one("SELECT * FROM staff_members WHERE external_ref = :r AND status = 'active'", ['r' => $ref]);
            if ($m) return ['ref' => $m['external_ref'], 'name' => $m['display_name'], 'role' => $m['role'], 'via' => 'local-shell'];
        }
        throw HttpError::unauthorized('Staff authentication required.');
    }

    public static function localShellEnabled(): bool
    {
        // This computer only: the same copy may be open to phones on the Wi-Fi for testing.
        return !Config::isProduction() && Config::bool('staff.local_login') && in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true);
    }

    /**
     * The checks that need no database: signature, audience, issuer, time, action, exact body and nonce format.
     * Link::authorize (Connect and set-up, before the tables exist) uses these alone. @return array the claims
     */
    public static function claims(Request $r, string $action): array
    {
        $header = (string) ($r->header('X-Lorcove-Staff') ?? '');
        if ($header === '') throw HttpError::unauthorized('Staff authentication required.');
        $secret = Config::str('waizearn.staff_secret');
        if (strlen($secret) < 32) throw new HttpError(503, 'staff_not_configured', 'Staff access is not configured on this server.');
        [$c64, $sig] = array_pad(explode('.', $header, 2), 2, '');
        $expected = Crypto::b64u(hash_hmac('sha256', $c64, $secret, true));
        if (!hash_equals($expected, $sig)) throw HttpError::unauthorized('Invalid staff signature.');
        $c = json_decode(Crypto::b64uDecode($c64), true);
        if (!is_array($c)) throw HttpError::unauthorized('Malformed staff assertion.');
        $now = Clock::ts();
        if (($c['aud'] ?? '') !== 'lorcove-staff' || ($c['iss'] ?? '') !== Config::str('waizearn.staff_issuer', 'waizearn-dashboard')) throw HttpError::unauthorized('Assertion audience or issuer mismatch.');
        if (($c['exp'] ?? 0) < $now || ($c['iat'] ?? 0) > $now + 30 || ($c['exp'] - ($c['iat'] ?? 0)) > 300) throw HttpError::unauthorized('Staff assertion expired.');
        if (($c['act'] ?? '') !== $action) throw HttpError::unauthorized('Assertion was issued for a different action.');
        if (!hash_equals((string) ($c['bh'] ?? ''), hash('sha256', $r->method === 'GET' ? (string) ($r->server['QUERY_STRING'] ?? '') : self::rawBody($r)))) throw HttpError::unauthorized('Request body does not match the assertion.');
        if (!preg_match('/^[A-Za-z0-9_-]{16,64}$/', (string) ($c['jti'] ?? ''))) throw HttpError::unauthorized('Missing nonce.');
        return $c;
    }

    private static function fromAssertion(string $action, Request $r): array
    {
        $c = self::claims($r, $action);
        $jti = (string) $c['jti'];
        try {
            DB::insert('staff_nonces', ['jti' => $jti, 'expires_at' => Clock::sql((new \DateTimeImmutable('@' . (int) $c['exp']))->modify('+60 seconds'))]);
        } catch (\PDOException $e) {
            if (DB::isDuplicate($e)) throw HttpError::unauthorized('This staff request was already used (replay refused).');
            throw $e;
        }
        if (random_int(1, 50) === 1) DB::exec('DELETE FROM staff_nonces WHERE expires_at < :n', ['n' => Clock::sql()]);
        $ref = (string) ($c['sub'] ?? '');
        if (!preg_match('/^waiz:[a-z]+:[A-Za-z0-9_.@-]{1,80}$/', $ref)) throw HttpError::unauthorized('Unknown staff subject.');
        $member = DB::one('SELECT * FROM staff_members WHERE external_ref = :r', ['r' => $ref]);
        if ($member && $member['status'] !== 'active') throw HttpError::forbidden('This staff account is disabled in Lorcove.');
        $map = Settings::get('staff.roleMap', ['admin' => 'owner', 'manager' => 'support']);
        $role = $member['role'] ?? ($map[(string) ($c['role'] ?? '')] ?? null);
        if (!in_array($role, ['owner', 'designer', 'support'], true)) throw HttpError::forbidden('No Lorcove role is assigned to this dashboard account.');
        $name = mb_substr((string) ($c['name'] ?? $ref), 0, 120);
        if (!$member) {
            DB::insert('staff_members', ['external_ref' => $ref, 'display_name' => $name, 'role' => $role, 'status' => 'active', 'created_at' => Clock::sql(), 'updated_at' => Clock::sql()]);
        } elseif ($member['display_name'] !== $name) { // renamed in WaizEarn: the history follows
            DB::update('staff_members', ['display_name' => $name, 'updated_at' => Clock::sql()], ['id' => $member['id']]);
        }
        return ['ref' => $ref, 'name' => $name, 'role' => $role, 'via' => 'waizearn'];
    }

    /** What the signature covers: the exact body, or for an upload every field and the checksum of every file. The adapter in WaizEarn builds the same string. */
    private static function rawBody(Request $r): string
    {
        if (!str_starts_with((string) $r->header('Content-Type'), 'multipart/form-data')) return $r->raw();
        $fields = $r->post; ksort($fields); $files = $r->files; ksort($files); $s = json_encode($fields, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        foreach ($files as $k => $f) $s .= "\n$k:" . (is_string($f['tmp_name'] ?? null) && is_file($f['tmp_name']) ? hash_file('sha256', $f['tmp_name']) : '-');
        return $s;
    }

    public static function allow(array $staff, string $action): void
    {
        $perms = self::PERMS[$staff['role']] ?? [];
        if (in_array('*', $perms, true) || in_array($action, $perms, true)) return;
        throw HttpError::forbidden("Your Lorcove role ({$staff['role']}) cannot use “{$action}”.");
    }
}
