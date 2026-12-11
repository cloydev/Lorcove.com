<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Clock;
use Lorcove\Core\DB;

final class Audit
{
    public static function log(string $actor, ?string $role, string $action, ?string $subjectType = null, ?string $subjectId = null, ?string $reason = null, array $details = []): void
    {
        DB::insert('audit_log', [
            'actor' => mb_substr($actor, 0, 120), 'actor_role' => $role, 'action' => $action,
            'subject_type' => $subjectType, 'subject_id' => $subjectId, 'reason' => $reason !== null ? mb_substr($reason, 0, 500) : null,
            'details' => $details ? json_encode($details, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) : null,
            'created_at' => Clock::sql(),
        ]);
    }
}
