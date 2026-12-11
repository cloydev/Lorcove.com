<?php
declare(strict_types=1);

namespace Lorcove\Http;

use Lorcove\Core\Clock;
use Lorcove\Core\DB;
use Lorcove\Core\HttpError;
use Lorcove\Core\RateLimit;
use Lorcove\Core\Request;
use Lorcove\Core\Response;
use Lorcove\Core\Str;
use Lorcove\Domain\Access;
use Lorcove\Domain\Analytics;
use Lorcove\Domain\Audit;
use Lorcove\Domain\Mail;
use Lorcove\Domain\Users;

/** Read-only access state and access requests. No payment endpoints exist, and no free trial. */
final class AccessApi extends Controller
{
    public function me(Request $r): Response
    {
        return $this->ok(['access' => Access::state(Users::current()), 'user' => Users::publicView(Users::current())]);
    }

    /** Deduplicated: one open request per user and plan. */
    public function requestAccess(Request $r): Response
    {
        $user = Users::require();
        $plan = $r->text('planId', 'premium-monthly');
        if (!DB::value('SELECT 1 FROM plans WHERE id = :p', ['p' => $plan])) throw HttpError::bad('Unknown plan.');
        RateLimit::enforce('access-request:' . $user['id'], 10, 86400);
        $key = $user['id'] . ':' . $plan;
        $existing = DB::one("SELECT * FROM access_requests WHERE open_key = :k AND status = 'open'", ['k' => $key]);
        if ($existing) return $this->ok(['duplicate' => true, 'requestId' => (int) $existing['id']]);
        $id = DB::insert('access_requests', ['user_id' => $user['id'], 'plan_id' => $plan, 'message' => Str::cleanMultiline($r->text('message'), 600),
            'status' => 'open', 'open_key' => $key, 'created_at' => Clock::sql()]);
        Analytics::bump('access_request', $plan);
        Audit::log('user:' . $user['id'], 'creator', 'access.request', 'user', (string) $user['id'], null, ['plan' => $plan]);
        Mail::queue('access-request:' . $id, Mail::internalTo(), 'Access request · ' . $plan . ' · ' . $user['email'],
            "{$user['email']} asked for $plan access.\n\nMessage: " . ($r->text('message') ?: '—') . "\n\nReview in the Lorcove dashboard → People & access.", null, 'access_request', $id);
        Mail::flushAfterResponse();
        return $this->ok(['duplicate' => false, 'requestId' => $id], 201);
    }
}
