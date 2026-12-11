<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Clock;
use Lorcove\Core\Config;
use Lorcove\Core\Crypto;
use Lorcove\Core\DB;
use Lorcove\Core\HttpError;
use Lorcove\Core\RateLimit;
use Lorcove\Core\Request;
use Lorcove\Core\Str;
use Lorcove\Core\Url;

final class Projects
{
    public const KEEP_REVISIONS = 30;

    public static function byPublicId(string $publicId): ?array
    {
        return DB::one('SELECT * FROM projects WHERE public_id = :p AND deleted_at IS NULL', ['p' => $publicId]);
    }

    /**
     * Edit authority: the signed-in owner, or the private owner key of an
     * account-less greeting (sent in a header, never in the guest URL).
     * @return array{project: array, userId: ?int, via: string}
     */
    public static function authorize(Request $req, string $publicId): array
    {
        $p = self::byPublicId($publicId) ?? throw HttpError::notFound('This project does not exist or was deleted.');
        $user = Users::current();
        if ($p['owner_user_id'] !== null) {
            if ($user && (int) $user['id'] === (int) $p['owner_user_id']) return ['project' => $p, 'userId' => (int) $user['id'], 'via' => 'account'];
            throw HttpError::forbidden('Sign in to the account that owns this project.');
        }
        $key = (string) ($req->header('X-Owner-Key') ?? '');
        if ($key !== '' && $p['owner_key_hash'] !== null && hash_equals($p['owner_key_hash'], Crypto::hash($key))) {
            return ['project' => $p, 'userId' => $user ? (int) $user['id'] : null, 'via' => 'owner-key'];
        }
        throw HttpError::forbidden('Open this project from its private edit link.');
    }

    public static function create(Request $req, string $templateId, array $inputDraft): array
    {
        $row = Templates::row($templateId);
        if (!$row || $row['status'] !== 'published') throw HttpError::notFound('That template is not available.');
        $def = Templates::definition($templateId, (int) $row['current_version']);
        $user = Users::current();
        $uid = $user ? (int) $user['id'] : null;
        Access::requireTier($uid, $def['access'], ['template']);
        if (!$uid) {
            $limit = Config::int('limits.guest_publish_per_hour', 12);
            RateLimit::enforce('project-create:' . Crypto::fingerprint($req->ip()), $limit, 3600, 'You have started many greetings in the last hour. Please try again later or sign in.');
        }
        $draft = Draft::sanitize($def, $inputDraft, null, $uid);
        $ownerKey = $uid ? null : Crypto::token(32);
        $now = Clock::sql();
        $id = DB::insert('projects', [
            'public_id' => 'p' . substr(str_replace(['-', '_'], '', Crypto::token(12)), 0, 11),
            'owner_user_id' => $uid, 'owner_key_hash' => $ownerKey ? Crypto::hash($ownerKey) : null,
            'template_id' => $templateId, 'template_version' => (int) $row['current_version'], 'occasion' => $row['occasion'],
            'title' => self::title($def, $draft), 'draft' => json_encode($draft, JSON_UNESCAPED_UNICODE), 'draft_revision' => 1,
            'draft_saved_at' => $now, 'status' => 'draft', 'created_ip_hash' => Crypto::fingerprint($req->ip()), 'created_at' => $now, 'updated_at' => $now,
        ]);
        DB::insert('project_revisions', ['project_id' => $id, 'revision' => 1, 'data' => json_encode($draft, JSON_UNESCAPED_UNICODE), 'author' => $uid ? "user:$uid" : 'owner-key', 'created_at' => $now]);
        Analytics::bump('project_create', $templateId);
        return ['project' => DB::one('SELECT * FROM projects WHERE id = :id', ['id' => $id]), 'ownerKey' => $ownerKey];
    }

    public static function title(array $def, array $draft): string
    {
        $f = $draft['fields'];
        $parts = array_filter([
            $f['partnerOne'] ?? null, $f['partnerTwo'] ?? null, $f['childName'] ?? null, $f['recipient'] ?? null,
        ], fn($v) => is_string($v) && trim($v) !== '');
        $who = match (true) {
            isset($f['partnerOne'], $f['partnerTwo']) && trim((string) $f['partnerOne']) !== '' => trim($f['partnerOne']) . ' & ' . trim((string) $f['partnerTwo']),
            Play::is($def) && ($c = Play::cast($draft))['me'] . $c['you'] !== '' => implode(' & ', array_filter([$c['me'], $c['you']], 'strlen')), // a Fun page: me & you
            $parts !== [] => (string) reset($parts),
            default => trim((string) ($f['sender'] ?? '')) !== '' ? 'from ' . trim((string) $f['sender']) : '',
        };
        return Str::clean($who !== '' ? $def['name'] . ' · ' . $who : $def['name'], 160);
    }

    /** Autosave for entitled drafts, with optimistic concurrency (409 on a stale revision). */
    public static function saveDraft(Request $req, string $publicId, array $input, int $baseRevision): array
    {
        $auth = self::authorize($req, $publicId);
        $p = $auth['project'];
        $uid = $auth['userId'];
        if (!Access::can($uid, 'drafts')) throw HttpError::locked('Saving drafts is part of Premium.', ['needed' => 'premium', 'reasons' => ['drafts']]);
        $def = Templates::definition($p['template_id'], (int) $p['template_version']);
        $prev = json_decode($p['draft'], true);
        $draft = Draft::sanitize($def, $input, $prev, $uid, (int) $p['id']);
        $need = Draft::requiredTier($def, $draft);
        Access::requireTier($uid, $need['tier'], $need['reasons']);
        return DB::tx(function () use ($p, $draft, $baseRevision, $uid, $def) {
            $now = Clock::sql();
            // Saving exactly what guests already see is not an "unpublished change".
            $live = DB::value('SELECT pub.snapshot FROM links l JOIN publications pub ON pub.id = l.live_publication_id WHERE l.project_id = :p', ['p' => $p['id']]);
            $differs = $live === null || json_encode(json_decode((string) $live, true)['draft'] ?? null) !== json_encode($draft);
            $n = DB::exec('UPDATE projects SET draft = :d, draft_revision = draft_revision + 1, draft_saved_at = :t, updated_at = :t2, title = :title,
                           has_unpublished_changes = IF(status = \'published\', :diff, has_unpublished_changes) WHERE id = :id AND draft_revision = :rev',
                ['d' => json_encode($draft, JSON_UNESCAPED_UNICODE), 't' => $now, 't2' => $now, 'title' => self::title($def, $draft), 'diff' => $differs ? 1 : 0, 'id' => $p['id'], 'rev' => $baseRevision]);
            if ($n === 0) {
                $cur = DB::one('SELECT draft, draft_revision, draft_saved_at FROM projects WHERE id = :id', ['id' => $p['id']]);
                throw HttpError::conflict('stale_revision', 'This project was changed in another tab or device.', [
                    'currentRevision' => (int) $cur['draft_revision'], 'savedAt' => $cur['draft_saved_at'], 'draft' => json_decode($cur['draft'], true)]);
            }
            $rev = $baseRevision + 1;
            DB::insert('project_revisions', ['project_id' => $p['id'], 'revision' => $rev, 'data' => json_encode($draft, JSON_UNESCAPED_UNICODE), 'author' => $uid ? "user:$uid" : 'owner-key', 'created_at' => $now]);
            DB::exec('DELETE FROM project_revisions WHERE project_id = :p AND revision <= :r', ['p' => $p['id'], 'r' => $rev - self::KEEP_REVISIONS]);
            return ['revision' => $rev, 'savedAt' => $now, 'draft' => $draft];
        });
    }

    /**
     * Publishes an immutable snapshot and atomically switches the stable link to it.
     * The client operation id makes retries return the same result.
     */
    public static function publish(Request $req, string $publicId, ?array $input, ?int $baseRevision, string $slugInput, string $opId): array
    {
        if (!preg_match('/^[A-Za-z0-9_-]{8,64}$/', $opId)) throw HttpError::bad('Missing operation id.');
        $auth = self::authorize($req, $publicId);
        return self::publishAs($req, $auth['project'], $auth['userId'], $input, $baseRevision, $slugInput, $opId);
    }

    /**
     * "Your name" + "Create": a name (two for a wedding) makes somebody's own page of a design, live at once. It is an
     * ordinary project, the design's own words plus the names, made and published through the same rules, limits and
     * plan checks as the editor; nothing of the page it was made from is copied. The link gets a random ending.
     * An invitation goes live with its names; the date and the place can follow in the editor.
     * @param array<string, mixed> $names field => what was typed, for the fields the design lists under "quick"
     * @return array publish result + projectId, ownerKey (null when an account owns it)
     */
    public static function quick(Request $req, string $templateId, array $names): array
    {
        $row = Templates::row($templateId);
        $def = $row && $row['status'] === 'published' && $row['access'] === 'free' ? Templates::definition($templateId, (int) $row['current_version']) : [];
        if (empty($def['quick'])) throw HttpError::notFound('That design is not available.');
        $fields = [];
        foreach ($def['quick'] as $q) {
            if (!empty($q['choices'])) { $v = $names[$q['field']] ?? ''; $fields[$q['field']] = in_array($v, $q['choices'], true) ? $v : $q['choices'][0]; continue; }
            $fields[$q['field']] = Str::clean(is_string($names[$q['field']] ?? null) ? $names[$q['field']] : '', 40);
            if ($fields[$q['field']] === '') throw HttpError::bad(count(array_filter($def['quick'], fn($x) => empty($x['choices']))) > 1 ? 'Type both names first.' : 'Type the name first.', ['field' => $q['field']]);
        }
        $made = self::create($req, $templateId, ['fields' => $fields]);
        $p = $made['project'];
        $slug = Links::random($def, json_decode($p['draft'], true), $p['occasion'], (int) $p['id']);
        $result = self::publishAs($req, $p, $p['owner_user_id'] !== null ? (int) $p['owner_user_id'] : null, null, null, $slug, 'quick-' . $p['public_id'], true);
        Analytics::bump('pass_on', $templateId);
        return $result + ['projectId' => $p['public_id'], 'ownerKey' => $made['ownerKey']];
    }

    /** What the maker sees after "Create". The private key travels after "#", so it never reaches a server log or a referrer. */
    public static function quickView(array $made): array
    {
        $edit = Url::main('/edit/' . $made['projectId']) . ($made['ownerKey'] ? '#k=' . $made['ownerKey'] : '');
        return [
            'url' => $made['url'], 'kind' => Occasions::get($made['occasion'])['kind'] ?? 'greeting', 'hostingEndsAt' => $made['hostingEndsAt'], 'policy' => $made['policy'],
            'openUrl' => $edit, 'editUrl' => $made['ownerKey'] ? $edit : null, 'studioUrl' => $made['ownerKey'] ? null : Url::main('/studio'),
        ];
    }

    private static function publishAs(Request $req, array $p, ?int $uid, ?array $input, ?int $baseRevision, string $slugInput, string $opId, bool $quick = false): array
    {
        $publicId = $p['public_id'];
        $done = DB::one('SELECT * FROM publications WHERE project_id = :p AND operation_id = :o', ['p' => $p['id'], 'o' => $opId]);
        if ($done) return self::publishResult($p, $done, true);

        $def = Templates::definition($p['template_id'], (int) $p['template_version']);
        $prev = json_decode($p['draft'], true);
        $draft = $input !== null ? Draft::sanitize($def, $input, $prev, $uid, (int) $p['id']) : $prev;
        $need = Draft::requiredTier($def, $draft);
        Access::requireTier($uid, $need['tier'], $need['reasons']);
        $missing = $quick ? [] : Draft::missingRequired($def, $draft);
        if ($missing) throw HttpError::bad('Fill in ' . implode(', ', array_column($missing, 'label')) . ' before publishing.', ['missing' => $missing]);
        if (!$uid) RateLimit::enforce('publish:' . Crypto::fingerprint($req->ip()), Config::int('limits.guest_publish_per_hour', 12) * 2, 3600);

        $existingLink = Links::forProject((int) $p['id']);
        if ($quick || Access::can($uid, 'link')) $slug = strtolower(Str::vanity($slugInput !== '' ? $slugInput : ($draft['link']['slug'] ?: ($existingLink['slug'] ?? ''))));
        else $slug = $existingLink['slug'] ?? ''; // Free: the link is made for them once, and stays the same
        if ($slug === '') $slug = Access::can($uid, 'link') ? Links::suggest($def, $draft) : Links::random($def, $draft, $p['occasion'], (int) $p['id']);
        $draft['link']['slug'] = $slug;

        $result = DB::tx(function () use ($p, $def, $draft, $baseRevision, $uid, $slug, $opId, $input) {
            $locked = DB::one('SELECT * FROM projects WHERE id = :id FOR UPDATE', ['id' => $p['id']]);
            $again = DB::one('SELECT * FROM publications WHERE project_id = :p AND operation_id = :o', ['p' => $p['id'], 'o' => $opId]);
            if ($again) return ['pub' => $again, 'replayed' => true];
            if ($baseRevision !== null && (int) $locked['draft_revision'] !== $baseRevision && Access::can($uid, 'drafts')) {
                throw HttpError::conflict('stale_revision', 'This project was changed in another tab or device. Reload to publish the latest version.', ['currentRevision' => (int) $locked['draft_revision']]);
            }
            $now = Clock::sql();
            $rev = (int) $locked['draft_revision'];
            if ($input !== null && json_encode($draft, JSON_UNESCAPED_UNICODE) !== $locked['draft']) {
                $rev++;
                DB::insert('project_revisions', ['project_id' => $p['id'], 'revision' => $rev, 'data' => json_encode($draft, JSON_UNESCAPED_UNICODE), 'author' => $uid ? "user:$uid" : 'owner-key', 'created_at' => $now]);
            }
            $snapshot = [
                'templateId' => $p['template_id'], 'templateVersion' => (int) $p['template_version'], 'occasion' => $p['occasion'],
                'revision' => $rev, 'draft' => $draft, 'title' => self::title($def, $draft), 'publishedAt' => $now,
            ];
            $pubId = DB::insert('publications', ['project_id' => $p['id'], 'template_id' => $p['template_id'], 'template_version' => (int) $p['template_version'],
                'revision' => $rev, 'snapshot' => json_encode($snapshot, JSON_UNESCAPED_UNICODE), 'operation_id' => $opId,
                'published_by' => $uid ? "user:$uid" : 'owner-key', 'published_at' => $now]);
            foreach (self::uploadRefs($def, $draft) as $mediaPublicId) {
                $mid = DB::value("SELECT id FROM media WHERE public_id = :m AND status = 'ready'", ['m' => $mediaPublicId]);
                if (!$mid) throw HttpError::bad('One of your uploads is no longer available. Choose it again.');
                DB::exec('INSERT IGNORE INTO publication_media (publication_id, media_id) VALUES (:p, :m)', ['p' => $pubId, 'm' => $mid]);
            }
            Links::assign($locked, $slug, $pubId);
            DB::update('projects', ['draft' => json_encode($draft, JSON_UNESCAPED_UNICODE), 'draft_revision' => $rev, 'status' => 'published',
                'has_unpublished_changes' => 0, 'title' => self::title($def, $draft), 'updated_at' => $now, 'draft_saved_at' => $now], ['id' => $p['id']]);
            return ['pub' => DB::one('SELECT * FROM publications WHERE id = :id', ['id' => $pubId]), 'replayed' => false];
        });
        if (!$result['replayed']) Analytics::bump('publish', $p['template_id']);
        return self::publishResult(self::byPublicId($publicId), $result['pub'], $result['replayed']);
    }

    private static function publishResult(array $p, array $pub, bool $replayed): array
    {
        $link = Links::forProject((int) $p['id']);
        return [
            'url' => Links::url($link), 'opaqueUrl' => Links::opaqueUrl($link), 'slug' => $link['slug'], 'occasion' => $link['occasion'],
            'revision' => (int) $pub['revision'], 'publishedAt' => Clock::iso($pub['published_at']), 'replayed' => $replayed,
            'hostingEndsAt' => $link['hosting_ends_at'] ? Clock::iso($link['hosting_ends_at']) : null,
            'policy' => Policy::describe($link['occasion']), 'status' => $link['status'],
        ];
    }

    /** Media public ids of creator uploads referenced by a draft. */
    public static function uploadRefs(array $def, array $draft): array
    {
        $ids = [];
        foreach ($def['fields'] as $f) {
            $v = $draft['fields'][$f['id']] ?? null;
            if (in_array($f['type'], ['media', 'audio'], true) && ($v['source'] ?? '') === 'upload') $ids[] = $v['id'];
            if ($f['type'] === 'gallery' && is_array($v)) foreach ($v as $item) if (($item['source'] ?? '') === 'upload') $ids[] = $item['id'];
        }
        return array_values(array_unique($ids));
    }

    public static function unpublish(array $p, string $actor, ?string $reason = null, string $status = 'unpublished'): void
    {
        DB::tx(function () use ($p, $actor, $reason, $status) {
            $link = Links::forProject((int) $p['id']);
            if ($link) DB::update('links', ['status' => $status, 'status_reason' => $reason, 'updated_at' => Clock::sql()], ['id' => $link['id']]);
            DB::update('projects', ['status' => 'unpublished', 'updated_at' => Clock::sql()], ['id' => $p['id']]);
        });
        if (str_starts_with($actor, 'staff:')) Audit::log($actor, null, 'project.' . $status, 'project', $p['public_id'], $reason);
    }

    public static function delete(array $p, string $actor): void
    {
        DB::tx(function () use ($p, $actor) {
            $link = Links::forProject((int) $p['id']);
            if ($link) {
                Links::retire($link);
                DB::update('links', ['status' => 'revoked', 'status_reason' => 'Deleted by owner', 'updated_at' => Clock::sql()], ['id' => $link['id']]);
                // Free the unique slug while keeping it reserved through slug_history.
                DB::update('links', ['slug_key' => 'deleted:' . $link['id'], 'opaque_id' => 'x' . $link['id'] . Crypto::code(6)], ['id' => $link['id']]);
            }
            DB::update('projects', ['deleted_at' => Clock::sql(), 'owner_key_hash' => null, 'updated_at' => Clock::sql()], ['id' => $p['id']]);
        });
        Media::deleteWithProject((int) $p['id']);
    }

    /** Moves an account-less greeting, with the photos added to it, into the account of the person holding its edit key. */
    public static function claim(array $p, int $uid): void
    {
        DB::tx(function () use ($p, $uid) {
            DB::update('projects', ['owner_user_id' => $uid, 'owner_key_hash' => null, 'updated_at' => Clock::sql()], ['id' => $p['id']]);
            DB::exec('UPDATE media SET owner_user_id = :u WHERE owner_project_id = :p AND owner_user_id IS NULL', ['u' => $uid, 'p' => $p['id']]);
        });
    }

    public static function duplicate(array $p, int $uid): array
    {
        $def = Templates::definition($p['template_id'], (int) $p['template_version']);
        $draft = json_decode($p['draft'], true);
        $draft['link'] = ['slug' => '', 'private' => false];
        DB::exec('UPDATE media SET owner_user_id = :u WHERE owner_project_id = :p AND owner_user_id IS NULL', ['u' => $uid, 'p' => $p['id']]); // the copy shows the same photos
        $now = Clock::sql();
        $id = DB::insert('projects', ['public_id' => 'p' . substr(str_replace(['-', '_'], '', Crypto::token(12)), 0, 11), 'owner_user_id' => $uid, 'owner_key_hash' => null,
            'template_id' => $p['template_id'], 'template_version' => (int) $p['template_version'], 'occasion' => $p['occasion'],
            'title' => self::title($def, $draft) . ' (copy)', 'draft' => json_encode($draft, JSON_UNESCAPED_UNICODE), 'draft_revision' => 1,
            'draft_saved_at' => $now, 'status' => 'draft', 'created_at' => $now, 'updated_at' => $now]);
        DB::insert('project_revisions', ['project_id' => $id, 'revision' => 1, 'data' => json_encode($draft, JSON_UNESCAPED_UNICODE), 'author' => "user:$uid", 'created_at' => $now]);
        return DB::one('SELECT * FROM projects WHERE id = :id', ['id' => $id]);
    }

    /** Client view of a project for the editor and studio. */
    public static function view(array $p, ?int $viewerUid = null): array
    {
        $link = Links::forProject((int) $p['id']);
        $def = Templates::definition($p['template_id'], (int) $p['template_version']);
        $draft = json_decode($p['draft'], true);
        $need = Draft::requiredTier($def, $draft);
        $tier = Access::tier($p['owner_user_id'] ? (int) $p['owner_user_id'] : null);
        return [
            'id' => $p['public_id'], 'templateId' => $p['template_id'], 'templateVersion' => (int) $p['template_version'], 'occasion' => $p['occasion'],
            'title' => $p['title'], 'status' => $p['status'], 'revision' => (int) $p['draft_revision'], 'savedAt' => $p['draft_saved_at'] ? Clock::iso($p['draft_saved_at']) : null,
            'unpublishedChanges' => (bool) $p['has_unpublished_changes'], 'draft' => $draft, 'owned' => $p['owner_user_id'] !== null,
            'requires' => $need, 'readOnly' => Templates::rank($tier) < Templates::rank($need['tier']),
            'link' => $link ? ['url' => Links::url($link), 'opaqueUrl' => Links::opaqueUrl($link), 'slug' => $link['slug'], 'status' => $link['status'],
                'open' => Links::isOpen($link), 'hostingEndsAt' => $link['hosting_ends_at'] ? Clock::iso($link['hosting_ends_at']) : null,
                'firstPublishedAt' => $link['first_published_at'] ? Clock::iso($link['first_published_at']) : null] : null,
            'updatedAt' => Clock::iso($p['updated_at']), 'createdAt' => Clock::iso($p['created_at']),
        ];
    }
}
