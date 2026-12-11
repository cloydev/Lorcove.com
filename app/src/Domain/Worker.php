<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Clock;
use Lorcove\Core\DB;

/**
 * Background jobs, run by cron (php bin/worker.php). Every job is safe to repeat and safe to miss:
 * access, hosting and expiry are always computed from the clock when a page is requested, never by this worker.
 */
final class Worker
{
    public const JOBS = ['mail', 'mailbox', 'metric', 'cleanup'];
    private const METRIC_HOURS = 6;

    /** @return array<string, mixed> */
    public static function run(array $only = []): array
    {
        $out = [];
        foreach ($only ?: self::JOBS as $job) {
            if (!in_array($job, self::JOBS, true)) { $out[$job] = 'unknown job'; continue; }
            try { $out[$job] = self::$job(); }
            catch (\Throwable $e) { $out[$job] = ['error' => $e->getMessage()]; error_log("[lorcove worker] $job: " . $e->getMessage()); }
        }
        Settings::set('worker.last', ['at' => Clock::now()->format(DATE_ATOM), 'jobs' => array_keys($out)], 'worker');
        return $out;
    }

    private static function mail(): array
    {
        // A send that never reported back may have been delivered: show it to staff instead of sending twice.
        $stuck = DB::exec("UPDATE mail_outbox SET status = 'ambiguous', last_error = 'The sending process stopped before the mail server answered.' WHERE status = 'sending' AND next_attempt_at < :t",
            ['t' => Clock::sql(Clock::now()->modify('-15 minutes'))]);
        $sent = Mail::sendDue(25);
        return ['processed' => count($sent), 'results' => array_count_values(array_column($sent, 'status')), 'recovered' => $stuck];
    }

    private static function mailbox(): array { return MailboxSync::run(); }

    private static function metric(): array
    {
        $last = DB::value("SELECT MAX(fetched_at) FROM sponsor_metrics WHERE sponsor = 'WaizEarn'");
        if ($last && Clock::ts() - Clock::fromSql($last)->getTimestamp() < self::METRIC_HOURS * 3600) return ['status' => 'fresh'];
        return Sponsors::refreshMetric();
    }

    /** Technical leftovers only. Projects, uploads, replies and inquiries are never removed here. */
    private static function cleanup(): array
    {
        $now = Clock::sql();
        $n = [
            'tokens' => DB::exec('DELETE FROM user_tokens WHERE expires_at < :t', ['t' => Clock::sql(Clock::now()->modify('-7 days'))]),
            'nonces' => DB::exec('DELETE FROM staff_nonces WHERE expires_at < :t', ['t' => $now]),
            'limits' => DB::exec('DELETE FROM rate_limits WHERE window_start < :t', ['t' => Clock::ts() - 2 * 86400]),
            'metrics' => DB::exec("DELETE FROM sponsor_metrics WHERE fetched_at < :t AND id NOT IN (SELECT id FROM (SELECT MAX(id) AS id FROM sponsor_metrics GROUP BY sponsor) keep)", ['t' => Clock::sql(Clock::now()->modify('-90 days'))]),
            'sessions' => 0, 'folders' => 0,
        ];
        foreach (glob(LC_STORAGE . '/sessions/sess_*') ?: [] as $f) if (filemtime($f) < time() - 30 * 86400 && @unlink($f)) $n['sessions']++;
        // Folders of uploads whose owner already deleted them (the delete itself removes files; this catches interrupted ones).
        foreach (DB::all("SELECT public_id FROM media WHERE status = 'deleted' AND deleted_at > :t", ['t' => Clock::sql(Clock::now()->modify('-30 days'))]) as $m) {
            $dir = LC_STORAGE . '/media/' . $m['public_id'];
            if (!is_dir($dir)) continue;
            foreach (glob("$dir/*") ?: [] as $f) @unlink($f);
            if (@rmdir($dir)) $n['folders']++;
        }
        // Photos added without an account to a greeting that was deleted, or never published in two weeks: nobody can reach them any more.
        $n['photos'] = 0;
        foreach (DB::all("SELECT m.* FROM media m LEFT JOIN projects p ON p.id = m.owner_project_id WHERE m.owner_user_id IS NULL AND m.status = 'ready'
                          AND (p.id IS NULL OR p.deleted_at IS NOT NULL OR (p.status = 'draft' AND p.updated_at < :t AND m.created_at < :t2)) ORDER BY m.id LIMIT 300",
            ['t' => Clock::sql(Clock::now()->modify('-14 days')), 't2' => Clock::sql(Clock::now()->modify('-14 days'))]) as $m) {
            if (Media::inUse((int) $m['id'])) continue;
            Media::delete($m);
            $n['photos']++;
        }
        return $n;
    }
}
