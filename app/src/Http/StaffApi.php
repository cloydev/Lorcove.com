<?php
declare(strict_types=1);

namespace Lorcove\Http;

use Lorcove\Core\Clock;
use Lorcove\Core\Config;
use Lorcove\Core\Crypto;
use Lorcove\Core\DB;
use Lorcove\Core\HttpError;
use Lorcove\Core\Request;
use Lorcove\Core\Response;
use Lorcove\Core\Str;
use Lorcove\Core\Url;
use Lorcove\Domain\Access;
use Lorcove\Domain\Audit;
use Lorcove\Domain\Emails;
use Lorcove\Domain\Inquiries;
use Lorcove\Domain\Library;
use Lorcove\Domain\Links;
use Lorcove\Domain\Mail;
use Lorcove\Domain\MailboxSync;
use Lorcove\Domain\MailSettings;
use Lorcove\Domain\Occasions;
use Lorcove\Domain\Plans;
use Lorcove\Domain\Policy;
use Lorcove\Domain\Projects;
use Lorcove\Domain\Settings;
use Lorcove\Domain\SmtpTransport;
use Lorcove\Domain\Sponsors;
use Lorcove\Domain\StaffAuth;
use Lorcove\Domain\Stock;
use Lorcove\Domain\Story;
use Lorcove\Domain\Templates;
use Lorcove\Domain\Unlock;
use Lorcove\Domain\Users;

/**
 * Lorcove staff API, consumed by the WaizEarn dashboard (signed adapter) and the
 * local development shell. Reads are GET, changes are POST; every change is audited.
 */
final class StaffApi extends Controller
{
    private array $staff;
    private Request $r;

    public function handle(Request $r): Response
    {
        $action = $r->params['action'];
        $this->r = $r;
        $this->staff = StaffAuth::authenticate($r, $action);
        StaffAuth::allow($this->staff, $action);
        $method = 'a_' . str_replace(['.', '-'], '_', $action);
        if (!method_exists($this, $method)) throw HttpError::notFound('Unknown staff action.');
        $writes = !str_ends_with($action, '.list') && !str_ends_with($action, '.view') && !in_array($action, ['overview', 'search', 'analytics.summary', 'users.search', 'mail.status', 'settings.get', 'audit.list', 'moderation.reports', 'requests.list', 'inquiries.file', 'sponsors.list', 'staff.list'], true);
        if ($writes && $r->method !== 'POST') throw new HttpError(405, 'method', 'Use POST for changes.');
        $out = $this->$method();
        if ($out instanceof Response) return $out;
        return Response::json(['ok' => true, 'data' => $out, 'staff' => ['name' => $this->staff['name'], 'role' => $this->staff['role'], 'via' => $this->staff['via']]]);
    }

    private function in(string $k, mixed $d = null): mixed
    {
        $v = $this->r->method === 'GET' ? ($this->r->query[$k] ?? $d) : ($this->r->input($k) ?? $this->r->query[$k] ?? $d);
        return $v;
    }
    private function s(string $k, int $max = 500): string { $v = $this->in($k, ''); return is_scalar($v) ? Str::clean((string) $v, $max) : ''; }
    private function i(string $k, int $d = 0): int { return (int) $this->in($k, $d); }
    private function actor(): string { return 'staff:' . $this->staff['ref']; }
    private function reason(): string { $r = $this->s('reason', 500); if ($r === '') throw HttpError::bad('A reason is required.'); return $r; }

    /* ── overview & analytics ─────────────────────────────── */
    private function a_overview(): array
    {
        $now = Clock::now(); $n = Clock::sql(); $role = $this->staff['role']; $count = fn(string $sql, array $p = []) => (int) DB::value($sql, $p);
        $live = $count("SELECT COUNT(*) FROM links WHERE status = 'live'"); $days = fn(int $d) => ['d' => Clock::sql($now->modify("-$d days"))];
        $sum = fn(string $e) => $count('SELECT COALESCE(SUM(count), 0) FROM analytics_daily WHERE event = :e AND day >= :d', ['e' => $e, 'd' => $now->modify('-29 days')->format('Y-m-d')]);
        $mail = MailSettings::status()['effectiveTransport']; $todo = [];
        // What somebody has to do next, with the page that does it.
        $add = function (int $k, string $one, string $many, string $why, string $page, array $with = [], string $kind = '') use (&$todo): void { if ($k) $todo[] = ['n' => $k, 'title' => $k === 1 ? $one : sprintf($many, $k), 'why' => $why, 'page' => $page, 'with' => $with, 'kind' => $kind]; };
        if ($role !== 'designer') $add($count("SELECT COUNT(*) FROM reports WHERE status = 'open'"), 'A guest reported a page', '%d pages were reported', 'Look at the page and decide.', 'projects', ['reports' => 1], 'err');
        $add($count("SELECT COUNT(*) FROM inquiries WHERE status = 'new'"), 'A new custom request', '%d new custom requests', 'Say hello and start the conversation.', 'inquiries', ['status' => 'new']);
        $add($count("SELECT COUNT(*) FROM inquiries i WHERE i.status NOT IN ('new','closed','published') AND (SELECT m.direction FROM inquiry_messages m WHERE m.inquiry_id = i.id ORDER BY m.id DESC LIMIT 1) = 'in'"), 'A client is waiting for an answer', '%d clients are waiting for an answer', 'They wrote last.', 'inquiries', ['waiting' => 1]);
        $add($count("SELECT COUNT(DISTINCT i.id) FROM inquiries i JOIN proofs p ON p.inquiry_id = i.id WHERE i.status = 'proof' AND p.decision IS NOT NULL AND p.decided_at >= i.updated_at"), 'A client decided on a design', '%d clients decided on a design', 'Read it and take the next step.', 'inquiries', ['status' => 'proof']);
        if ($role !== 'designer') $add($count("SELECT COUNT(*) FROM access_requests WHERE status = 'open'"), 'Somebody asks for Premium', '%d people ask for Premium', 'Say yes or no; they get an email.', 'people', ['requests' => 1]);
        if ($role !== 'designer') $add($count("SELECT COUNT(*) FROM mail_outbox WHERE status IN ('failed','ambiguous')"), 'An email did not go out', '%d emails did not go out', 'Try them again or check the mailbox.', 'mail', [], 'err');
        if ($role === 'owner') { if ($mail !== 'smtp') $add(1, 'Connect the mailbox', '', 'Until then no email leaves this site.', 'mail', [], 'warn'); if (Policy::current()['mode'] !== 'owner') $add(1, 'Decide how long links stay online', '', 'Visitors see this before they publish.', 'settings', [], 'warn'); }
        $soon = $count("SELECT COUNT(*) FROM links WHERE status = 'live' AND hosting_ends_at BETWEEN :n AND :e", ['n' => $n, 'e' => Clock::sql($now->modify('+14 days'))]);
        $used = array_column(DB::all("SELECT p.template_id AS id, COUNT(*) AS projects, SUM(l.status = 'live') AS live FROM projects p LEFT JOIN links l ON l.project_id = p.id WHERE p.deleted_at IS NULL GROUP BY p.template_id"), null, 'id');
        $designs = array_map(fn($t) => ['id' => $t['id'], 'name' => $t['name'], 'image' => Url::absolute($t['gallery']['src']), 'projects' => (int) ($used[$t['id']]['projects'] ?? 0), 'live' => (int) ($used[$t['id']]['live'] ?? 0)], Templates::all()); usort($designs, fn($a, $b) => $b['projects'] <=> $a['projects']);
        return [
            'todo' => $todo, 'endingSoon' => $soon, 'mail' => $mail, 'env' => Config::str('app.env'), 'site' => Url::main('/'),
            'numbers' => ['live' => $live, 'opens' => $sum('guest_open'), 'views' => $sum('guest_view'), 'published' => $sum('publish'), 'passedOn' => $sum('pass_on'), 'people' => $count('SELECT COUNT(*) FROM users'), 'newPeople' => $count('SELECT COUNT(*) FROM users WHERE created_at >= :d', $days(30)), 'replies' => $count('SELECT COUNT(*) FROM rsvp_responses')],
            'designs' => array_slice($designs, 0, 8), 'recent' => $this->history(DB::all("SELECT actor, actor_role, action, subject_type, subject_id, reason, details, created_at FROM audit_log WHERE action <> 'staff.local_login' ORDER BY id DESC LIMIT 14")),
        ];
    }

    /**
     * The team history in words: who did it, and the name of what they changed, also when it is gone since.
     * People's names only reach roles that may open People; the others read "a person".
     */
    private function history(array $rows): array
    {
        $perms = StaffAuth::PERMS[$this->staff['role']] ?? []; $people = in_array('*', $perms, true) || in_array('users.view', $perms, true);
        $find = function (string $sql, array $ids): array {
            $ids = array_values(array_unique(array_filter($ids, fn($v) => $v !== null && $v !== ''))); if (!$ids) return [];
            $p = []; foreach ($ids as $i => $v) $p["x$i"] = (string) $v;
            return array_column(DB::all(sprintf($sql, ':' . implode(', :', array_keys($p))), $p), 'label', 'id');
        };
        $of = fn(string $type) => array_column(array_filter($rows, fn($r) => $r['subject_type'] === $type), 'subject_id');
        $actors = fn(string $prefix) => array_map(fn($a) => substr($a, strlen($prefix)), array_filter(array_column($rows, 'actor'), fn($a) => str_starts_with((string) $a, $prefix)));
        $names = [
            'design' => $find('SELECT id, name AS label FROM templates WHERE id IN (%s)', $of('design')),
            'library' => $find('SELECT id, title AS label FROM stock_media WHERE id IN (%s)', $of('library')),
            'project' => $find("SELECT public_id AS id, NULLIF(title, '') AS label FROM projects WHERE public_id IN (%s)", $of('project')),
            'proof' => $find('SELECT p.id, i.reference AS label FROM proofs p JOIN inquiries i ON i.id = p.inquiry_id WHERE p.id IN (%s)', $of('proof')),
            'report' => $find("SELECT r.id, NULLIF(pr.title, '') AS label FROM reports r JOIN links l ON l.id = r.link_id JOIN projects pr ON pr.id = l.project_id WHERE r.id IN (%s)", $of('report')),
            'inquiry' => $find('SELECT id, reference AS label FROM inquiries WHERE id IN (%s)', array_filter($of('inquiry'), 'ctype_digit')),
            'user' => $people ? $find("SELECT id, NULLIF(display_name, '') AS label FROM users WHERE id IN (%s)", [...$of('user'), ...$actors('user:')]) : [],
        ];
        $staff = $find('SELECT external_ref AS id, display_name AS label FROM staff_members WHERE external_ref IN (%s)', $actors('staff:'));
        return array_map(function (array $r) use ($names, $staff, $people) {
            $d = json_decode((string) $r['details'], true) ?: []; $id = (string) $r['subject_id']; $type = (string) $r['subject_type'];
            $label = $names[$type][$id] ?? match ($type) { 'library' => $d['title'] ?? null, 'inquiry' => str_starts_with($id, 'LC-') ? $id : null, 'user' => $people ? "person #$id" : 'a person', default => null };
            $a = (string) $r['actor'];
            $who = match (true) { str_starts_with($a, 'staff:') => $staff[substr($a, 6)] ?? null, str_starts_with($a, 'user:') => ($people ? $names['user'][substr($a, 5)] ?? null : null) ?? 'A person', $a === 'client' => 'The client', default => null };
            unset($r['details']);
            return $r + ['who' => $who, 'label' => $label, 'to' => $r['action'] === 'inquiry.status' ? ($d['to'] ?? null) : null];
        }, $rows);
    }

    /** One box for everything: pages, people, custom requests, designs. */
    private function a_search(): array
    {
        $q = $this->s('q', 80); if (mb_strlen($q) < 2) return ['results' => []]; $like = '%' . addcslashes($q, '%_\\') . '%'; $out = []; $role = $this->staff['role'];
        $put = function (string $group, array $rows, callable $make) use (&$out): void { foreach ($rows as $r) $out[] = ['group' => $group] + $make($r); };
        $put('Pages', DB::all('SELECT p.public_id, p.title, l.slug, l.occasion, l.status FROM projects p LEFT JOIN links l ON l.project_id = p.id WHERE p.deleted_at IS NULL AND (p.title LIKE :a OR l.slug LIKE :b) ORDER BY p.updated_at DESC LIMIT 6', ['a' => $like, 'b' => $like]), fn($r) => ['title' => $r['title'], 'sub' => $r['slug'] ? "{$r['occasion']} / {$r['slug']}" : 'Draft', 'page' => 'projects', 'with' => ['q' => $r['slug'] ?: $r['title']]]);
        if ($role !== 'designer') $put('People', DB::all('SELECT id, email, display_name FROM users WHERE email LIKE :a OR display_name LIKE :b ORDER BY id DESC LIMIT 6', ['a' => $like, 'b' => $like]), fn($r) => ['title' => $r['display_name'] ?: $r['email'], 'sub' => $r['email'], 'page' => 'people', 'with' => ['id' => (int) $r['id']]]);
        $put('Custom requests', DB::all('SELECT id, reference, name, occasion, status FROM inquiries WHERE reference LIKE :a OR name LIKE :b OR email LIKE :c ORDER BY updated_at DESC LIMIT 6', ['a' => $like, 'b' => $like, 'c' => $like]), fn($r) => ['title' => $r['name'], 'sub' => "{$r['reference']}, {$r['occasion']}, {$r['status']}", 'page' => 'inquiries', 'with' => ['id' => (int) $r['id']]]);
        if ($role !== 'support') $put('Designs', DB::all('SELECT id, name, occasion FROM templates WHERE name LIKE :a OR id LIKE :b LIMIT 6', ['a' => $like, 'b' => $like]), fn($r) => ['title' => $r['name'], 'sub' => Occasions::get($r['occasion'])['label'] ?? '', 'page' => 'templates', 'with' => ['id' => $r['id']]]);
        return ['results' => $out];
    }

    private function a_analytics_summary(): array
    {
        $since = Clock::now()->modify('-30 days')->format('Y-m-d');
        return ['since' => $since, 'events' => DB::all('SELECT event, dimension, SUM(count) AS n FROM analytics_daily WHERE day >= :d GROUP BY event, dimension ORDER BY event, n DESC', ['d' => $since]),
            'daily' => DB::all("SELECT day, SUM(CASE WHEN event='publish' THEN count ELSE 0 END) AS publishes, SUM(CASE WHEN event='guest_view' THEN count ELSE 0 END) AS opens FROM analytics_daily WHERE day >= :d GROUP BY day ORDER BY day", ['d' => $since])];
    }

    /* ── templates & stock ────────────────────────────────── */
    private function a_templates_list(): array
    {
        $n = fn(string $sql, string $id) => (int) DB::value($sql, ['t' => $id]); $abs = fn(?string $u) => $u ? Url::absolute($u) : null;
        return ['designs' => array_map(function ($t) use ($n, $abs) {
            $def = Templates::definition($t['id']); $audio = array_values(array_filter($def['fields'], fn($f) => $f['type'] === 'audio'))[0] ?? null;
            return ['id' => $t['id'], 'name' => $t['name'], 'occasion' => $t['occasion'], 'occasionLabel' => $t['occasionLabel'], 'access' => $t['access'], 'status' => $t['status'], 'summary' => $t['summary'], 'tint' => $t['tint'], 'image' => $abs($t['gallery']['src']), 'video' => $abs($t['video']), 'own' => $t['own'],
                'music' => $audio['default']['id'] ?? null, 'url' => $t['previewUrl'], 'createUrl' => $t['createUrl'], 'looks' => array_sum(array_map(fn($v) => count($v['options']), $def['variants'] ?? [])) ?: 1,
                // what every new page of it starts with, and how its pages open
                'starts' => array_values(array_map(fn($f) => ['id' => $f['id'], 'label' => $f['label'], 'many' => $f['type'] === 'gallery' ? (int) ($f['maxItems'] ?? 6) : 0, 'accept' => $f['type'] === 'gallery' ? ['image'] : ($f['accept'] ?? ['image']), 'now' => $f['type'] === 'gallery' ? array_values((array) ($f['default'] ?? [])) : array_values(array_filter([($f['default']['source'] ?? '') === 'stock' ? $f['default']['id'] : '']))], array_filter($def['fields'], fn($f) => in_array($f['type'], ['media', 'gallery'], true)))),
                'story' => Story::defaults($def), 'pages' => array_map(fn($b) => ['name' => Story::pageName($b), 'type' => $b['type']], Story::blocks($def)),
                'projects' => $n('SELECT COUNT(*) FROM projects WHERE template_id = :t AND deleted_at IS NULL', $t['id']), 'live' => $n("SELECT COUNT(*) FROM projects p JOIN links l ON l.project_id = p.id WHERE p.template_id = :t AND l.status = 'live'", $t['id'])];
        }, Templates::all(null, true)), 'music' => array_map(fn($m) => ['url' => Url::absolute($m['url'])] + $m, Stock::list('audio')), 'choices' => Story::catalogue(),
            'pictures' => array_map(fn($m) => ['id' => $m['id'], 'kind' => $m['kind'], 'title' => $m['title'], 'url' => Url::absolute($m['url']), 'thumb' => $abs($m['thumb'] ?? $m['poster'] ?? null)], [...Stock::list('video'), ...Stock::list('image')])];
    }

    private function a_templates_update(): array
    {
        $id = $this->s('id', 64); $row = Templates::row($id) ?? throw HttpError::notFound('That design does not exist.'); $upd = [];
        if (in_array($this->in('status'), ['published', 'hidden'], true)) $upd['status'] = $this->in('status');
        if (($track = $this->in('music')) !== null) {
            $m = Stock::get((string) $track); if (!$m || $m['kind'] !== 'audio' || $m['status'] !== 'active') throw HttpError::bad('Choose a track from the library.');
            $all = Settings::get('templates.music', []); $own = (array) ($all[$id] ?? []); $all[$id] = array_values(array_unique([...array_filter($own, fn($x) => $x !== $m['id']), $m['id']])); Settings::set('templates.music', $all, $this->actor()); $upd['default_music'] = $m['id'];
        }
        if (is_array($this->in('starts'))) $upd['starts'] = $this->designStarts($id, $this->in('starts'));
        if (is_array($this->in('story'))) $upd['story'] = $this->designStory($id, $this->in('story'));
        if (!$upd) throw HttpError::bad('Nothing to change.');
        DB::update('templates', array_diff_key($upd, ['starts' => 1, 'story' => 1]) + ['updated_at' => Clock::sql()], ['id' => $id]); Audit::log($this->actor(), $this->staff['role'], 'design.update', 'design', $id, null, $upd);
        return ['saved' => true];
    }

    /**
     * The photo, the video and the pictures every new page of a design starts with. Free pages show them until their owner
     * puts in their own. What was chosen before stays part of the design, so pages that have it keep it on any plan.
     * @param array $in field => library id, '' for nothing, or a list of ids for a page of photos
     */
    private function designStarts(string $id, array $in): array
    {
        $def = Templates::definition($id); $all = (array) Settings::get('templates.defaults', []); $own = (array) ($all[$id] ?? []); $out = [];
        foreach ($def['fields'] as $f) {
            if (!array_key_exists($f['id'], $in) || !in_array($f['type'], ['media', 'gallery'], true)) continue;
            $accept = $f['type'] === 'gallery' ? ['image'] : ($f['accept'] ?? ['image']);
            $one = function (mixed $x) use ($accept): string { $m = is_string($x) ? Stock::get($x) : null; if (!$m || $m['status'] !== 'active' || !in_array($m['kind'], $accept, true)) throw HttpError::bad('Choose something from the library that fits here.'); return $m['id']; };
            $v = $in[$f['id']]; $new = $f['type'] === 'gallery' ? array_slice(array_values(array_unique(array_map($one, array_values((array) $v)))), 0, (int) ($f['maxItems'] ?? 6)) : ($v === '' || $v === null ? '' : $one($v));
            $before = array_values(array_filter((array) ($own['fields'][$f['id']] ?? []), fn($x) => $x !== $new)); $own['fields'][$f['id']] = [...array_slice($before, -40), $new]; $out[$f['id']] = $new;
        }
        if (!$out) throw HttpError::bad('This design has no such picture.');
        $all[$id] = $own; Settings::set('templates.defaults', $all, $this->actor()); return $out;
    }

    /** How the pages of a design open, what drifts and flies there, the scene its video plays in and what the pages are made of, for everybody who has not chosen their own. */
    private function designStory(string $id, array $in): array
    {
        $def = Templates::definition($id); $all = (array) Settings::get('templates.defaults', []); $own = (array) ($all[$id] ?? []); $was = (array) ($own['story'] ?? []);
        $plain = $def; unset($plain['storySet']); $pages = (array) ($was['pages'] ?? []);
        foreach ((array) ($in['pages'] ?? []) as $page => $parts) if (is_string($page) && is_array($parts)) $pages[$page] = array_merge((array) ($pages[$page] ?? []), $parts);
        $own['story'] = Story::sanitize($plain, ['look' => $in['look'] ?? $was['look'] ?? null, 'paper' => $in['paper'] ?? $was['paper'] ?? null, 'pages' => $pages]);
        if (!Story::changed($own['story'])) unset($own['story']);
        $all[$id] = $own; Settings::set('templates.defaults', $all, $this->actor()); return $own['story'] ?? [];
    }

    /** The picture or the clip of a card in the gallery: a new file, "original", or no clip at all. */
    private function a_templates_card(): array
    {
        $id = $this->s('id', 64); $row = Templates::row($id) ?? throw HttpError::notFound('That design does not exist.'); $what = $this->in('what') === 'video' ? 'video' : 'image'; $col = "card_$what"; $file = $this->r->files['file'] ?? null;
        $new = $file ? ($what === 'image' ? Library::cardImage($file) : Library::cardVideo($file)) : ($what === 'video' && $this->in('use') === 'none' ? 'none' : null);
        DB::update('templates', [$col => $new, 'updated_at' => Clock::sql()], ['id' => $id]); Library::forget($row[$col]);
        Audit::log($this->actor(), $this->staff['role'], "design.card.$what", 'design', $id, null, ['from' => $row[$col], 'to' => $new]);
        $t = Templates::card(Templates::row($id)); return ['image' => Url::absolute($t['gallery']['src']), 'video' => $t['video'] ? Url::absolute($t['video']) : null, 'own' => $t['own']];
    }

    /** The order of the cards on the site. */
    private function a_templates_order(): array
    {
        $ids = array_values(array_filter((array) $this->in('ids', []), 'is_string')); $have = array_column(DB::all('SELECT id FROM templates'), 'id'); if (array_diff($have, $ids) || array_diff($ids, $have)) throw HttpError::conflict('changed', 'The list of designs has changed. Reload the page and sort again.');
        DB::tx(function () use ($ids) { foreach ($ids as $i => $id) DB::update('templates', ['sort_order' => $i, 'featured' => 0, 'updated_at' => Clock::sql()], ['id' => $id]); });
        Audit::log($this->actor(), $this->staff['role'], 'design.order', 'design', null, null, $ids); return ['saved' => true];
    }

    private function a_library_list(): array
    {
        $abs = fn(?string $u) => $u ? Url::absolute((string) Url::pub($u)) : null; $limit = fn(string $k) => (int) ini_parse_quantity((string) ini_get($k));
        return ['items' => array_map(fn($m) => ['id' => $m['id'], 'kind' => $m['kind'], 'title' => $m['title'], 'tier' => $m['tier'], 'occasions' => $m['occasions'] === '' ? [] : explode(',', $m['occasions']), 'status' => $m['status'], 'url' => $abs($m['url']), 'thumb' => $abs($m['thumb_url'] ?? $m['poster_url']),
                'seconds' => $m['duration_ms'] ? (int) round($m['duration_ms'] / 1000) : null, 'bytes' => (int) $m['bytes'], 'own' => $m['uploaded_by'] !== null, 'addedBy' => $m['uploaded_by'], 'createdAt' => Clock::iso($m['created_at']), 'use' => Library::usage($m['id'])], DB::all('SELECT * FROM stock_media ORDER BY uploaded_by IS NULL, sort_order, title')),
            'occasions' => array_map(fn($o) => $o['label'], Occasions::all()), 'max' => Library::MAX_BYTES, 'server' => min($limit('upload_max_filesize') ?: PHP_INT_MAX, $limit('post_max_size') ?: PHP_INT_MAX)];
    }

    private function a_library_upload(): array
    {
        if (!$this->in('mine')) throw HttpError::bad('Confirm that Lorcove may use this file.');
        $row = Library::add($this->r->files['file'] ?? null, $this->r->files['poster'] ?? null, ['title' => $this->in('title'), 'tier' => $this->in('tier'), 'occasions' => $this->in('occasions'), 'credit' => $this->in('credit')], $this->actor());
        Audit::log($this->actor(), $this->staff['role'], 'library.add', 'library', $row['id'], null, ['kind' => $row['kind'], 'title' => $row['title'], 'bytes' => $row['bytes']]); return ['id' => $row['id'], 'title' => $row['title']];
    }

    private function a_library_delete(): array
    {
        $id = $this->s('id', 64); $title = DB::value('SELECT title FROM stock_media WHERE id = :i', ['i' => $id]); // the history still names it once it is gone
        Library::remove($id, $this->actor()); Audit::log($this->actor(), $this->staff['role'], 'library.delete', 'library', $id, null, $title ? ['title' => $title] : []); return ['deleted' => true];
    }

    private function a_library_update(): array
    {
        $id = $this->s('id', 64); $title = DB::value('SELECT title FROM stock_media WHERE id = :id', ['id' => $id]); if ($title === null) throw HttpError::notFound('That item is not in the library.'); $upd = [];
        if (in_array($this->in('status'), ['active', 'hidden'], true)) $upd['status'] = $this->in('status'); if ($this->in('tier') !== null) $upd['tier'] = Library::tier($this->in('tier')); if ($this->in('occasions') !== null) $upd['occasions'] = Library::occasions($this->in('occasions'));
        if ($this->in('title') !== null && ($t = $this->s('title', 160)) !== '') $upd['title'] = $t; if (!$upd) throw HttpError::bad('Nothing to change.');
        DB::update('stock_media', $upd + ['updated_at' => Clock::sql()], ['id' => $id]); Audit::log($this->actor(), $this->staff['role'], 'library.update', 'library', $id, null, $upd + ['title' => $title]); return ['saved' => true];
    }

    /* ── people & access ──────────────────────────────────── */
    private function a_users_search(): array
    {
        $q = $this->s('q', 120);
        $rows = DB::all('SELECT id, email, display_name, email_verified_at, google_sub IS NOT NULL AS google, created_at, last_login_at, status FROM users WHERE email LIKE :q OR display_name LIKE :q2 ORDER BY id DESC LIMIT 50',
            ['q' => '%' . $q . '%', 'q2' => '%' . $q . '%']);
        return array_map(fn($u) => $u + ['tier' => Access::tier((int) $u['id']), 'projects' => (int) DB::value('SELECT COUNT(*) FROM projects WHERE owner_user_id = :u AND deleted_at IS NULL', ['u' => $u['id']])], $rows);
    }

    private function a_users_view(): array
    {
        $u = Users::find($this->i('id')) ?? throw HttpError::notFound('User not found.');
        return [
            'user' => array_diff_key($u, ['password_hash' => 1]),
            'access' => Access::state($u),
            'grants' => DB::all('SELECT * FROM entitlement_grants WHERE user_id = :u ORDER BY id DESC', ['u' => $u['id']]),
            'projects' => array_map(fn($p) => Projects::view($p), DB::all('SELECT * FROM projects WHERE owner_user_id = :u AND deleted_at IS NULL ORDER BY updated_at DESC LIMIT 50', ['u' => $u['id']])),
            'requests' => DB::all('SELECT * FROM access_requests WHERE user_id = :u ORDER BY id DESC', ['u' => $u['id']]),
        ];
    }

    private function a_access_grant(): array
    {
        $uid = $this->i('userId');
        if (!Users::find($uid)) throw HttpError::notFound('User not found.');
        $tier = $this->in('tier') === 'studio' ? 'studio' : 'premium';
        $days = $this->i('days', 30);
        if ($this->staff['role'] === 'support' && ($tier !== 'premium' || $days > 30)) throw HttpError::forbidden('Support can grant Premium for up to 30 days. Ask an owner for more.');
        $op = $this->s('op', 64) ?: Crypto::token(12);
        $id = Access::staffGrant($uid, $tier, $days, $this->actor(), $this->staff['role'], $this->reason(), $op);
        return ['grantId' => $id, 'access' => Access::state(Users::find($uid))];
    }

    private function a_access_revoke(): array
    {
        $g = DB::one('SELECT * FROM entitlement_grants WHERE id = :id', ['id' => $this->i('grantId')]) ?? throw HttpError::notFound('Grant not found.');
        if ($this->staff['role'] === 'support' && $g['tier'] === 'studio') throw HttpError::forbidden('Only an owner can revoke Studio access.');
        Access::revoke((int) $g['id'], $this->actor(), $this->staff['role'], $this->reason());
        return ['access' => Access::state(Users::find((int) $g['user_id']))];
    }

    private function a_requests_list(): array
    {
        return DB::all("SELECT r.*, u.email, u.display_name FROM access_requests r JOIN users u ON u.id = r.user_id WHERE r.status = :s ORDER BY r.id DESC LIMIT 100", ['s' => $this->s('status', 20) ?: 'open']);
    }

    private function a_requests_resolve(): array
    {
        $req = DB::one('SELECT * FROM access_requests WHERE id = :id', ['id' => $this->i('id')]) ?? throw HttpError::notFound();
        if ($req['status'] !== 'open') throw HttpError::conflict('resolved', 'This request was already handled.');
        $decision = $this->in('decision') === 'grant' ? 'granted' : 'declined';
        $reason = $this->reason();
        if ($decision === 'granted') {
            $tier = str_starts_with($req['plan_id'], 'studio') ? 'studio' : 'premium';
            $days = $this->i('days', 30);
            if ($this->staff['role'] === 'support' && ($tier !== 'premium' || $days > 30)) throw HttpError::forbidden('Support can grant Premium for up to 30 days.');
            Access::staffGrant((int) $req['user_id'], $tier, $days, $this->actor(), $this->staff['role'], $reason, 'request:' . $req['id']);
        }
        DB::update('access_requests', ['status' => $decision, 'open_key' => null, 'handled_by' => $this->actor(), 'handled_at' => Clock::sql()], ['id' => $req['id']]);
        Audit::log($this->actor(), $this->staff['role'], 'access.request.' . $decision, 'user', (string) $req['user_id'], $reason);
        $u = Users::find((int) $req['user_id']);
        if ($u) {
            [$text, $html] = Emails::render($decision === 'granted' ? 'Your Lorcove access is on' : 'About your Lorcove access request',
                [$decision === 'granted' ? 'Good news: complimentary access is active on your account. Open My studio to keep creating. Nothing will be charged.' : 'Thank you for asking. We cannot open extra access right now. Free editing and publishing remain available, and we will let you know when plans open.'],
                ['label' => 'Open My studio', 'url' => Url::main('/studio')]);
            Mail::queue('access-decision:' . $req['id'], $u['email'], $decision === 'granted' ? 'Your Lorcove access is on' : 'Your Lorcove access request', $text, $html, 'access_request', (int) $req['id']);
            Mail::flushAfterResponse();
        }
        return ['status' => $decision];
    }

    /* ── projects & moderation ────────────────────────────── */
    private function a_projects_list(): array
    {
        $q = $this->s('q', 120);
        $status = $this->s('status', 20); $design = $this->s('design', 64); $person = $this->i('person');
        $sql = 'SELECT p.*, u.email AS owner_email, u.display_name AS owner_name, l.slug, l.occasion AS link_occasion, l.status AS link_status, l.hosting_ends_at FROM projects p LEFT JOIN users u ON u.id = p.owner_user_id LEFT JOIN links l ON l.project_id = p.id WHERE p.deleted_at IS NULL';
        $params = [];
        if ($q !== '') { $sql .= ' AND (p.title LIKE :q OR l.slug LIKE :q2 OR u.email LIKE :q3 OR p.public_id = :q4)'; $params += ['q' => "%$q%", 'q2' => "%$q%", 'q3' => "%$q%", 'q4' => $q]; }
        if (in_array($status, ['live', 'unpublished', 'revoked'], true)) { $sql .= ' AND l.status = :s'; $params['s'] = $status; }
        if ($status === 'draft') $sql .= ' AND l.id IS NULL'; if ($status === 'ending') { $sql .= " AND l.status = 'live' AND l.hosting_ends_at BETWEEN :n AND :e"; $params += ['n' => Clock::sql(), 'e' => Clock::sql(Clock::now()->modify('+14 days'))]; }
        if ($design !== '') { $sql .= ' AND p.template_id = :d'; $params['d'] = $design; } if ($person) { $sql .= ' AND p.owner_user_id = :u'; $params['u'] = $person; }
        $rows = DB::all($sql . ' ORDER BY p.updated_at DESC LIMIT 100', $params); $names = array_column(DB::all('SELECT id, name FROM templates'), 'name', 'id'); $dirs = array_map(fn($id) => Templates::definition($id)['art']['dir'], array_combine(array_keys($names), array_keys($names)));
        return array_map(fn($p) => ['id' => $p['public_id'], 'title' => $p['title'], 'design' => $p['template_id'], 'designName' => $names[$p['template_id']] ?? $p['template_id'], 'image' => Url::absolute(Url::art(($dirs[$p['template_id']] ?? $p['template_id']) . '/poster--portrait--360.webp')), 'ownerId' => $p['owner_user_id'] ? (int) $p['owner_user_id'] : null, 'owner' => $p['owner_user_id'] ? ($p['owner_name'] ?: $p['owner_email']) : null,
            'status' => $p['link_status'] ?? 'draft', 'url' => $p['slug'] ? Url::publication($p['link_occasion'], $p['slug'], \Lorcove\Domain\Occasions::get($p['link_occasion'])['suffix']) : null,
            'updatedAt' => Clock::iso($p['updated_at']), 'hostingEndsAt' => Clock::iso($p['hosting_ends_at'])], $rows);
    }

    private function a_projects_unpublish(): array
    {
        $p = Projects::byPublicId($this->s('id', 24)) ?? throw HttpError::notFound('Project not found.');
        $mode = $this->in('mode') === 'revoke' ? 'revoked' : 'unpublished';
        if ($mode === 'revoked' && $this->staff['role'] !== 'owner' && $this->staff['role'] !== 'support') throw HttpError::forbidden();
        Projects::unpublish($p, $this->actor(), $this->reason(), $mode);
        return ['project' => Projects::view(Projects::byPublicId($p['public_id']))];
    }

    /** Contracted or renewed hosting (custom work, agreed start dates). Owner only, always with a reason. */
    private function a_projects_hosting(): array
    {
        $p = Projects::byPublicId($this->s('id', 24)) ?? throw HttpError::notFound('Project not found.');
        $link = Links::forProject((int) $p['id']) ?? throw HttpError::bad('Publish this project first, then set its hosting end.');
        $day = $this->s('endsOn', 10);
        $end = \DateTimeImmutable::createFromFormat('!Y-m-d', $day, new \DateTimeZone(Config::str('app.timezone', 'Asia/Manila')));
        if (!$end || $end->format('Y-m-d') !== $day) throw HttpError::bad('Choose a valid end date.');
        $end = $end->modify('+1 day -1 second');
        if ($end <= Clock::now()) throw HttpError::bad('The end date must be in the future. To take a page down now, use Unpublish.');
        $reason = $this->reason();
        DB::update('links', ['hosting_ends_at' => Clock::sql($end), 'updated_at' => Clock::sql()], ['id' => $link['id']]);
        Audit::log($this->actor(), $this->staff['role'], 'project.hosting', 'project', $p['public_id'], $reason, ['from' => $link['hosting_ends_at'], 'to' => Clock::sql($end)]);
        return ['hostingEndsAt' => Clock::iso(Clock::sql($end))];
    }

    private function a_moderation_reports(): array
    {
        return DB::all("SELECT r.*, l.slug, l.occasion, l.status AS link_status, p.public_id, p.title FROM reports r JOIN links l ON l.id = r.link_id JOIN projects p ON p.id = l.project_id WHERE r.status = :s ORDER BY r.id DESC LIMIT 100", ['s' => $this->s('status', 20) ?: 'open']);
    }

    private function a_moderation_resolve(): array
    {
        $rep = DB::one('SELECT r.*, l.project_id FROM reports r JOIN links l ON l.id = r.link_id WHERE r.id = :id', ['id' => $this->i('id')]) ?? throw HttpError::notFound();
        $reason = $this->reason();
        $takedown = $this->in('decision') === 'takedown';
        DB::tx(function () use ($rep, $reason, $takedown) {
            if ($takedown) {
                $p = DB::one('SELECT * FROM projects WHERE id = :id', ['id' => $rep['project_id']]);
                Projects::unpublish($p, $this->actor(), $reason, 'revoked');
            }
            DB::update('reports', ['status' => $takedown ? 'actioned' : 'dismissed', 'handled_by' => $this->actor(), 'handled_at' => Clock::sql()], ['id' => $rep['id']]);
            Audit::log($this->actor(), $this->staff['role'], 'report.' . ($takedown ? 'takedown' : 'dismiss'), 'report', (string) $rep['id'], $reason);
        });
        return ['status' => $takedown ? 'actioned' : 'dismissed'];
    }

    /* ── inquiries, quotes, proofs ────────────────────────── */
    private function a_inquiries_list(): array
    {
        $status = $this->s('status', 20);
        $sql = "SELECT i.id, i.reference, i.name, i.email, i.occasion, i.event_date, i.budget, i.status, i.assigned_to, i.created_at, i.updated_at, LEFT(i.direction, 160) AS direction, (SELECT m.direction FROM inquiry_messages m WHERE m.inquiry_id = i.id ORDER BY m.id DESC LIMIT 1) = 'in' AS waiting,
            (SELECT p.decision FROM proofs p WHERE p.inquiry_id = i.id AND p.revoked_at IS NULL ORDER BY p.id DESC LIMIT 1) AS decision FROM inquiries i";
        $params = [];
        if (in_array($status, Inquiries::FLOW, true)) { $sql .= ' WHERE status = :s'; $params['s'] = $status; }
        return DB::all($sql . ' ORDER BY updated_at DESC LIMIT 200', $params);
    }

    private function a_inquiries_view(): array
    {
        $id = $this->i('id');
        $inq = DB::one('SELECT * FROM inquiries WHERE id = :id', ['id' => $id]) ?? throw HttpError::notFound('Inquiry not found.');
        return [
            'inquiry' => $inq, 'next' => Inquiries::NEXT[$inq['status']] ?? [],
            'files' => DB::all('SELECT id, original_name, mime, bytes FROM inquiry_files WHERE inquiry_id = :i', ['i' => $id]),
            'events' => DB::all('SELECT * FROM inquiry_events WHERE inquiry_id = :i ORDER BY id DESC', ['i' => $id]),
            'messages' => DB::all('SELECT m.*, o.status AS delivery FROM inquiry_messages m LEFT JOIN mail_outbox o ON o.id = m.outbox_id WHERE m.inquiry_id = :i ORDER BY m.id', ['i' => $id]),
            'quotes' => DB::all('SELECT * FROM quotes WHERE inquiry_id = :i ORDER BY version DESC', ['i' => $id]),
            'proofs' => DB::all('SELECT id, project_id, revision, expires_at, revoked_at, decision, decision_note, decided_at, created_by, created_at FROM proofs WHERE inquiry_id = :i ORDER BY id DESC', ['i' => $id]),
        ];
    }

    private function a_inquiries_status(): array
    {
        $to = $this->s('to', 20);
        if ($this->staff['role'] === 'designer' && !in_array($to, ['designing', 'proof'], true)) throw HttpError::forbidden('Designers can move inquiries into design and proof.');
        return ['inquiry' => Inquiries::transition($this->i('id'), $to, $this->actor(), $this->staff['role'], $this->s('note', 1000) ?: null)];
    }

    private function a_inquiries_reply(): array
    {
        $res = Inquiries::reply($this->i('id'), (string) $this->in('body', ''), $this->actor(), $this->staff['role'], $this->s('op', 64) ?: Crypto::token(10));
        Mail::flushAfterResponse();
        return $res;
    }

    private function a_inquiries_note(): array
    {
        $id = $this->i('id');
        if (!DB::value('SELECT 1 FROM inquiries WHERE id = :id', ['id' => $id])) throw HttpError::notFound();
        DB::insert('inquiry_events', ['inquiry_id' => $id, 'actor' => $this->actor(), 'action' => 'note', 'note' => Str::cleanMultiline((string) $this->in('note', ''), 2000), 'created_at' => Clock::sql()]);
        return ['ok' => true];
    }

    /** Logs a customer email that arrived outside IMAP polling (keeps one thread). */
    private function a_inquiries_inbound(): array
    {
        $id = $this->i('id');
        $inq = DB::one('SELECT * FROM inquiries WHERE id = :id', ['id' => $id]) ?? throw HttpError::notFound();
        $msgId = '<manual.' . Crypto::code(10) . '@lorcove.com>';
        $last = DB::value('SELECT message_id FROM inquiry_messages WHERE inquiry_id = :i ORDER BY id DESC LIMIT 1', ['i' => $id]);
        Inquiries::recordInbound($msgId, $last ?: null, $inq['email'], 'Re: ' . $inq['reference'], Str::cleanMultiline((string) $this->in('body', ''), 20000), $this->actor());
        return ['ok' => true];
    }

    private function a_inquiries_file(): Response
    {
        $f = DB::one('SELECT * FROM inquiry_files WHERE id = :id', ['id' => $this->i('fileId')]) ?? throw HttpError::notFound();
        $path = LC_STORAGE . '/' . $f['path'];
        if (!is_file($path)) throw HttpError::notFound();
        return new Response((string) file_get_contents($path), 200, ['Content-Type' => $f['mime'], 'Content-Disposition' => 'attachment; filename="' . preg_replace('/[^A-Za-z0-9._-]/', '_', $f['original_name']) . '"', 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'no-store']);
    }

    private function a_quotes_create(): array
    {
        $iid = $this->i('inquiryId');
        if (!DB::value('SELECT 1 FROM inquiries WHERE id = :id', ['id' => $iid])) throw HttpError::notFound();
        $amount = (int) round(((float) $this->in('amount', 0)) * 100);
        if ($amount <= 0) throw HttpError::bad('Enter the quoted amount.');
        $currency = in_array($this->in('currency'), ['USD', 'PHP'], true) ? $this->in('currency') : 'USD';
        $deliverables = Str::cleanMultiline((string) $this->in('deliverables', ''), 3000);
        if ($deliverables === '') throw HttpError::bad('Describe the deliverables.');
        $version = (int) DB::value('SELECT COALESCE(MAX(version), 0) + 1 FROM quotes WHERE inquiry_id = :i', ['i' => $iid]);
        DB::exec("UPDATE quotes SET status = 'superseded' WHERE inquiry_id = :i AND status IN ('draft','sent')", ['i' => $iid]);
        $valid = (string) $this->in('validUntil', '');
        $id = DB::insert('quotes', ['inquiry_id' => $iid, 'version' => $version, 'amount_cents' => $amount, 'currency' => $currency, 'deliverables' => $deliverables,
            'revisions_included' => max(0, min(10, $this->i('revisions', 2))), 'hosting_months' => max(1, min(36, $this->i('hostingMonths', 12))),
            'renewal_terms' => $this->s('renewal', 255) ?: 'Renewal available at the end of the hosting year.', 'valid_until' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $valid) ? $valid : null,
            'status' => 'draft', 'created_by' => $this->actor(), 'created_at' => Clock::sql()]);
        Audit::log($this->actor(), $this->staff['role'], 'quote.create', 'inquiry', (string) $iid, null, ['quoteId' => $id, 'amount' => $amount, 'currency' => $currency]);
        return ['quote' => DB::one('SELECT * FROM quotes WHERE id = :id', ['id' => $id])];
    }

    private function a_quotes_send(): array
    {
        $q = DB::one('SELECT * FROM quotes WHERE id = :id', ['id' => $this->i('quoteId')]) ?? throw HttpError::notFound();
        $inq = DB::one('SELECT * FROM inquiries WHERE id = :id', ['id' => $q['inquiry_id']]);
        $body = "Here is our quote for your {$inq['occasion']} (version {$q['version']}):\n\nTotal: " . money((int) $q['amount_cents'], $q['currency'])
            . "\nIncludes: {$q['deliverables']}\nRevisions included: {$q['revisions_included']}\nHosting: {$q['hosting_months']} months from first publication\nRenewal: {$q['renewal_terms']}"
            . ($q['valid_until'] ? "\nValid until: {$q['valid_until']}" : '') . "\n\nReply to this email to accept or to ask questions. Payment details will follow separately once you accept.";
        $res = Inquiries::reply((int) $inq['id'], $body, $this->actor(), $this->staff['role'], 'quote-' . $q['id']);
        DB::update('quotes', ['status' => 'sent'], ['id' => $q['id']]);
        if ($inq['status'] === 'reviewing') Inquiries::transition((int) $inq['id'], 'quoted', $this->actor(), $this->staff['role'], 'Quote v' . $q['version'] . ' sent');
        Mail::flushAfterResponse();
        return $res;
    }

    private function a_proofs_create(): array
    {
        $iid = $this->i('inquiryId');
        $p = Projects::byPublicId($this->s('projectId', 24)) ?? throw HttpError::notFound('Project not found. Paste its id from the editor address (/edit/…).');
        $days = max(1, min(30, $this->i('days', 14)));
        $token = Crypto::token(24);
        $snapshot = ['templateId' => $p['template_id'], 'templateVersion' => (int) $p['template_version'], 'draft' => json_decode($p['draft'], true), 'revision' => (int) $p['draft_revision']];
        $id = DB::insert('proofs', ['inquiry_id' => $iid ?: null, 'project_id' => $p['id'], 'revision' => (int) $p['draft_revision'], 'snapshot' => json_encode($snapshot, JSON_UNESCAPED_UNICODE),
            'token_hash' => Crypto::hash($token), 'expires_at' => Clock::sql(Clock::now()->modify("+$days days")), 'created_by' => $this->actor(), 'created_at' => Clock::sql()]);
        if ($iid) DB::insert('inquiry_events', ['inquiry_id' => $iid, 'actor' => $this->actor(), 'action' => 'proof.created', 'note' => 'Revision ' . $p['draft_revision'], 'created_at' => Clock::sql()]);
        Audit::log($this->actor(), $this->staff['role'], 'proof.create', 'proof', (string) $id, null, ['project' => $p['public_id'], 'days' => $days]);
        return ['proofId' => $id, 'url' => Url::main('/proof/' . $token), 'expiresInDays' => $days];
    }

    private function a_proofs_revoke(): array
    {
        $id = $this->i('id');
        DB::update('proofs', ['revoked_at' => Clock::sql()], ['id' => $id]);
        Audit::log($this->actor(), $this->staff['role'], 'proof.revoke', 'proof', (string) $id);
        return ['revoked' => true];
    }

    /* ── mail ─────────────────────────────────────────────── */
    private function a_mail_status(): array
    {
        return ['settings' => MailSettings::status(),
            'sync' => ['configured' => MailboxSync::configured(), 'last' => Settings::get('mail.imapCursor')['at'] ?? null, 'error' => Settings::get('mail.imapError'), 'worker' => Settings::get('worker.last')],
            'counts' => DB::all('SELECT status, COUNT(*) AS n FROM mail_outbox GROUP BY status'),
            'outbox' => DB::all('SELECT id, to_addr, subject, status, attempts, last_error, transport, transport_response, created_at, sent_at FROM mail_outbox ORDER BY id DESC LIMIT 40'),
            'inbound' => DB::all('SELECT id, from_addr, subject, kind, inquiry_id, received_at FROM mail_inbound ORDER BY id DESC LIMIT 20'),
            'testRecipients' => array_values(array_unique(array_merge(Config::get('mail.test_recipients', []), [MailSettings::get()['internalTo']])))];
    }

    private function a_mail_connect(): array
    {
        $cfg = ['transport' => 'smtp', 'smtpHost' => $this->s('smtpHost', 190), 'smtpPort' => $this->i('smtpPort', 465), 'smtpEncryption' => in_array($this->in('smtpEncryption'), ['ssl', 'tls', 'none'], true) ? $this->in('smtpEncryption') : 'ssl',
            'smtpUser' => $this->s('smtpUser', 190), 'imapHost' => $this->s('imapHost', 190), 'imapPort' => $this->i('imapPort', 993),
            'from' => $this->s('from', 190) ?: 'contact@lorcove.com', 'fromName' => $this->s('fromName', 120) ?: 'Lorcove Studio', 'internalTo' => $this->s('internalTo', 190) ?: 'contact@lorcove.com'];
        if (!preg_match('/^[a-z0-9.-]+\.[a-z]{2,}$/i', $cfg['smtpHost'])) throw HttpError::bad('Enter the SMTP host, e.g. smtp.hostinger.com.');
        if ($cfg['smtpEncryption'] === 'none') throw HttpError::bad('Choose SSL or TLS. Lorcove never sends mailbox passwords over an unencrypted connection.');
        $password = (string) $this->in('password', '');
        $pw = $password !== '' ? $password : MailSettings::password();
        try { (new SmtpTransport($cfg['smtpHost'], $cfg['smtpPort'], $cfg['smtpEncryption'], $cfg['smtpUser'], $pw))->verify(); }
        catch (\Throwable $e) { throw HttpError::bad('Could not sign in to the mailbox: ' . $e->getMessage()); }
        Settings::set('mail.connection', $cfg + ['verifiedAt' => Clock::now()->format(DATE_ATOM)], $this->actor());
        if ($password !== '') Settings::set('mail.password', $password, $this->actor(), true);
        Audit::log($this->actor(), $this->staff['role'], 'mail.connect', 'mail', $cfg['smtpUser']);
        return ['settings' => MailSettings::status()];
    }

    /** Reads new customer replies now instead of waiting for the next scheduled run. */
    private function a_mail_sync(): array
    {
        $r = MailboxSync::run();
        Audit::log($this->actor(), $this->staff['role'], 'mail.sync', 'mail', null, null, $r);
        return $r;
    }

    private function a_mail_disconnect(): array
    {
        foreach (['mail.connection', 'mail.password', 'mail.imapCursor', 'mail.imapError'] as $k) Settings::forget($k);
        Audit::log($this->actor(), $this->staff['role'], 'mail.disconnect', 'mail', null);
        return ['settings' => MailSettings::status()];
    }

    private function a_mail_test(): array
    {
        $to = Users::normalizeEmail($this->s('to', 190));
        $allowed = $this->a_mail_status()['testRecipients'];
        if (!in_array($to, array_map('strtolower', $allowed), true)) throw HttpError::bad('Test emails can only go to an approved address: ' . implode(', ', $allowed));
        [$text, $html] = Emails::render('Lorcove mail test', ['This is a test from the Lorcove dashboard. If you can read it, sending works.'], null, 'Sent by ' . $this->staff['name']);
        $id = Mail::queue('mail-test:' . Crypto::token(8), $to, 'Lorcove mail test', $text, $html, 'mail_test', null);
        $res = Mail::deliver(DB::one('SELECT * FROM mail_outbox WHERE id = :id', ['id' => $id]));
        Audit::log($this->actor(), $this->staff['role'], 'mail.test', 'mail', (string) $id, null, $res);
        return $res + ['transport' => MailSettings::status()['effectiveTransport']];
    }

    private function a_mail_retry(): array { Mail::retry($this->i('id'), $this->actor()); Mail::sendDue(3); return ['ok' => true]; }

    /* ── sponsorship ──────────────────────────────────────── */
    private function a_sponsors_list(): array
    {
        $since = Clock::now()->modify('-30 days')->format('Y-m-d');
        // Absolute logo addresses: this list is drawn inside the WaizEarn dashboard, on another site.
        return ['campaigns' => array_map(fn($c) => ['logo_url' => Url::absolute((string) Url::pub($c['logo_url']))] + $c, DB::all('SELECT * FROM sponsor_campaigns ORDER BY id')),
            'stats' => DB::all('SELECT campaign_id, placement, SUM(impressions) AS impressions, SUM(clicks) AS clicks FROM sponsor_stats WHERE day >= :d GROUP BY campaign_id, placement', ['d' => $since]),
            'metric' => Sponsors::metric('WaizEarn'), 'metricSettings' => Settings::get('sponsor.metric', []),
            'metricHistory' => DB::all('SELECT metric, meaning, value_cents, currency, as_of, fetched_at FROM sponsor_metrics ORDER BY id DESC LIMIT 10'),
            'placements' => Sponsors::PLACEMENTS];
    }

    private function a_sponsors_update(): array
    {
        $id = $this->i('id');
        $c = DB::one('SELECT * FROM sponsor_campaigns WHERE id = :id', ['id' => $id]) ?? throw HttpError::notFound();
        $upd = ['updated_at' => Clock::sql()];
        foreach (['headline' => 120, 'body' => 300, 'cta' => 40] as $k => $max) if ($this->in($k) !== null) $upd[$k] = $this->s($k, $max);
        if ($this->in('status') !== null && in_array($this->in('status'), ['active', 'paused', 'ended'], true)) $upd['status'] = $this->in('status');
        if ($this->in('show_metric') !== null) $upd['show_metric'] = (int) (bool) $this->in('show_metric');
        if ($this->in('placements') !== null) {
            $pl = array_values(array_intersect((array) $this->in('placements'), array_keys(Sponsors::PLACEMENTS)));
            $upd['placements'] = implode(',', $pl);
        }
        if ($this->in('destination_url') !== null) {
            $u = Url::safeExternal($this->s('destination_url', 500), ['waizearn.com']);
            if (!$u) throw HttpError::bad('The destination must be an https://waizearn.com address.');
            $upd['destination_url'] = $u; $upd['destination_verified_at'] = null;
        }
        DB::update('sponsor_campaigns', $upd, ['id' => $id]);
        Audit::log($this->actor(), $this->staff['role'], 'sponsor.update', 'sponsor', (string) $id, null, $upd);
        return ['campaign' => DB::one('SELECT * FROM sponsor_campaigns WHERE id = :id', ['id' => $id])];
    }

    /** Confirms the destination answers over HTTPS (or HTTP locally) before it is shown as verified. */
    private function a_sponsors_verify(): array
    {
        $c = DB::one('SELECT * FROM sponsor_campaigns WHERE id = :id', ['id' => $this->i('id')]) ?? throw HttpError::notFound();
        try { $r = \Lorcove\Core\Http::request('HEAD', $c['destination_url'], [], null, 8); $ok = $r['status'] >= 200 && $r['status'] < 400; }
        catch (\Throwable $e) { $ok = false; }
        if ($ok) DB::update('sponsor_campaigns', ['destination_verified_at' => Clock::sql()], ['id' => $c['id']]);
        return ['verified' => $ok];
    }

    private function a_sponsors_refresh(): array { return Sponsors::refreshMetric(); }

    private function a_sponsors_metric(): array
    {
        $cfg = ['enabled' => (bool) $this->in('enabled', true), 'maxAgeHours' => max(1, min(720, $this->i('maxAgeHours', 72))), 'approvedBy' => $this->actor(), 'approvedAt' => Clock::now()->format(DATE_ATOM)];
        Settings::set('sponsor.metric', $cfg, $this->actor());
        Audit::log($this->actor(), $this->staff['role'], 'sponsor.metric', 'sponsor', null, null, $cfg);
        return $cfg;
    }

    /* ── settings, staff, audit ───────────────────────────── */
    private function a_settings_get(): array
    {
        return ['policy' => Policy::current(), 'policyText' => ['wedding' => Policy::describe('wedding'), 'christmas' => Policy::describe('christmas')],
            'roleMap' => Settings::get('staff.roleMap', []), 'google' => ['configured' => Config::str('google.client_id') !== ''],
            'social' => PageController::social(), 'moduleMode' => Config::str('app.module_mode'), 'appUrl' => Config::str('app.url'),
            'limits' => Config::get('limits'), 'env' => Config::str('app.env'), 'unlock' => Unlock::settings(), 'unlockUrl' => Url::main('/unlock'), 'swUrl' => Url::main('/sw.js'), 'plans' => Plans::catalog()];
    }

    /**
     * Free uploads and ads: the short pages with ads that unlock each free upload (Domain\Unlock), the Monetag direct
     * link their Continue button opens, the ad tags they carry and Monetag's verification code. Owner only (the ad tags run
     * on those pages); the history keeps the settings, not the tags themselves.
     */
    private function a_settings_unlock(): array
    {
        $was = Unlock::settings();
        $code = $this->in('code', $was['code']);
        $link = trim((string) $this->in('link', ''));
        $new = Unlock::clean(['enabled' => $this->in('enabled', $was['enabled']), 'steps' => $this->in('steps', $was['steps']), 'wait' => $this->in('wait', $was['wait']), 'perPass' => $this->in('perPass', $was['perPass']),
            'minutes' => $this->in('minutes', $was['minutes']), 'link' => $link, 'code' => is_string($code) ? str_replace(["\r\n", "\r"], "\n", $code) : '', 'meta' => trim((string) $this->in('meta', ''))]);
        if ($link !== '' && $new['link'] === '') throw HttpError::bad('The direct link must be a full https:// address.');
        Settings::set('ads.unlock', $new, $this->actor());
        $sum = fn(array $s) => array_diff_key($s, ['code' => 1]) + ['adTags' => strlen(trim($s['code'])) . ' characters'];
        Audit::log($this->actor(), $this->staff['role'], 'ads.unlock', 'settings', 'ads', null, ['from' => $sum($was), 'to' => $sum($new)]);
        return $new;
    }

    /** The price a plan shows and what it says it has. Only words on the site: nothing here can charge anybody. */
    private function a_settings_plan(): array
    {
        $id = $this->s('id', 40); $plan = DB::one('SELECT id, name, tier FROM plans WHERE id = :i', ['i' => $id]) ?? throw HttpError::notFound('That plan does not exist.');
        $cents = function (string $k): ?int { $v = trim((string) $this->s($k, 12)); if ($v === '') return null; if (!preg_match('/^\d{1,5}([.,]\d{1,2})?$/', $v)) throw HttpError::bad('Write the price as a number, such as 3.99.'); return (int) round((float) str_replace(',', '.', $v) * 100); };
        $list = array_values(array_filter(array_map(fn($x) => is_string($x) ? Str::clean($x, 90) : '', (array) $this->in('highlights', [])), fn($x) => $x !== '')); if (!$list) throw HttpError::bad('Say at least one thing this plan has.');
        $new = ['price_cents' => $plan['tier'] === 'free' ? 0 : $cents('price'), 'intro_price_cents' => $cents('intro'), 'highlights' => array_slice($list, 0, 8)];
        $all = (array) Settings::get('plans.own', []); $all[$id] = $new; Settings::set('plans.own', $all, $this->actor()); Audit::log($this->actor(), $this->staff['role'], 'plans.update', 'settings', $plan['name'], null, $new); return ['saved' => true];
    }

    private function a_settings_policy(): array
    {
        $p = ['mode' => 'owner', 'label' => 'Owner policy', 'freeLinkDays' => max(7, min(3650, $this->i('freeLinkDays', 90))), 'eventLinkDays' => max(30, min(3650, $this->i('eventLinkDays', 365))),
            'customMonths' => max(1, min(60, $this->i('customMonths', 12))), 'selectedBy' => $this->actor(), 'selectedAt' => Clock::now()->format(DATE_ATOM)];
        Settings::set('policy', $p, $this->actor());
        Audit::log($this->actor(), $this->staff['role'], 'policy.set', 'settings', 'policy', null, $p);
        return $p;
    }

    private function a_staff_list(): array { return ['members' => DB::all('SELECT * FROM staff_members ORDER BY id'), 'roleMap' => Settings::get('staff.roleMap', [])]; }

    private function a_staff_set(): array
    {
        $ref = $this->s('ref', 120);
        if (!preg_match('/^(waiz|local):[a-z]+:[A-Za-z0-9_.@-]{1,80}$|^local:owner$/', $ref)) throw HttpError::bad('Unknown staff reference.');
        $role = in_array($this->in('role'), ['owner', 'designer', 'support'], true) ? $this->in('role') : throw HttpError::bad('Choose a role.');
        $status = $this->in('status') === 'disabled' ? 'disabled' : 'active';
        if ($ref === $this->staff['ref'] && ($role !== 'owner' || $status !== 'active')) throw HttpError::bad('You cannot remove your own owner access.');
        DB::exec('INSERT INTO staff_members (external_ref, display_name, role, status, created_at, updated_at) VALUES (:r, :n, :ro, :s, :t, :t2) ON DUPLICATE KEY UPDATE role = VALUES(role), status = VALUES(status), updated_at = VALUES(updated_at)',
            ['r' => $ref, 'n' => $this->s('name', 120) ?: $ref, 'ro' => $role, 's' => $status, 't' => Clock::sql(), 't2' => Clock::sql()]);
        Audit::log($this->actor(), $this->staff['role'], 'staff.set', 'staff', $ref, $this->s('reason', 255) ?: null, ['role' => $role, 'status' => $status]);
        return $this->a_staff_list();
    }

    private function a_audit_list(): array
    {
        $sql = 'SELECT * FROM audit_log';
        $params = [];
        if (($t = $this->s('subjectType', 32)) !== '') { $sql .= ' WHERE subject_type = :t'; $params['t'] = $t; }
        return $this->history(DB::all($sql . ' ORDER BY id DESC LIMIT 200', $params));
    }
}
