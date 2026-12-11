<?php
declare(strict_types=1);

namespace Lorcove\Http;

use Lorcove\Core\DB;
use Lorcove\Core\HttpError;
use Lorcove\Core\Request;
use Lorcove\Core\Response;
use Lorcove\Core\Url;
use Lorcove\Domain\Access;
use Lorcove\Domain\Media;
use Lorcove\Domain\Projects;
use Lorcove\Domain\Rsvp;
use Lorcove\Domain\Sponsors;
use Lorcove\Domain\Templates;
use Lorcove\Domain\Users;

final class StudioController extends Controller
{
    private function requireUser(Request $r): array|Response
    {
        $u = Users::current();
        if (!$u) return Response::redirect(Url::main('/signin?next=' . rawurlencode($r->path)));
        return $u;
    }

    public function index(Request $r): Response
    {
        $u = $this->requireUser($r);
        if ($u instanceof Response) return $u;
        $rows = DB::all('SELECT * FROM projects WHERE owner_user_id = :u AND deleted_at IS NULL ORDER BY updated_at DESC', ['u' => $u['id']]);
        $projects = array_map(function ($p) {
            $v = Projects::view($p);
            $v['poster'] = \Lorcove\Core\Url::art(Templates::definition($p['template_id'], (int) $p['template_version'])['art']['dir'] . '/poster--portrait--360.webp');
            $v['templateName'] = Templates::definition($p['template_id'], (int) $p['template_version'])['name'];
            return $v;
        }, $rows);
        $page = $this->page('My studio', 'studio');
        $page->noindex = true;
        $page->scripts[] = 'js/studio.js';
        $page->data['lc-studio'] = ['projects' => array_map(fn($p) => ['id' => $p['id'], 'url' => $p['link']['url'] ?? null], $projects)];
        $requests = DB::all("SELECT plan_id, status, created_at FROM access_requests WHERE user_id = :u ORDER BY id DESC LIMIT 5", ['u' => $u['id']]);
        return $this->view('pages/studio/index', ['projects' => $projects, 'state' => Access::state($u), 'quota' => ['used' => Media::used((int) $u['id']), 'max' => Media::quota(Access::tier((int) $u['id']))],
            'requests' => $requests, 'tab' => in_array($r->q('tab'), ['drafts', 'published'], true) ? $r->q('tab') : 'all', 'sponsor' => Sponsors::forPlacement('studio')], $page);
    }

    public function project(Request $r): Response
    {
        $u = $this->requireUser($r);
        if ($u instanceof Response) return $u;
        $p = Projects::byPublicId($r->params['project']);
        if (!$p || (int) $p['owner_user_id'] !== (int) $u['id']) throw HttpError::notFound('This project is not in your Studio.');
        $view = Projects::view($p);
        $def = Templates::definition($p['template_id'], (int) $p['template_version']);
        $page = $this->page($p['title'] ?: $def['name'], 'studio');
        $page->noindex = true;
        $page->scripts[] = 'js/studio.js';
        $page->data['lc-studio'] = ['projects' => [['id' => $view['id'], 'url' => $view['link']['url'] ?? null]]];
        $pubs = (int) DB::value('SELECT COUNT(*) FROM publications WHERE project_id = :p', ['p' => $p['id']]);
        $state = Access::state($u);
        return $this->view('pages/studio/project', ['p' => $view, 'def' => $def, 'rsvps' => !empty($def['rsvp']) ? Rsvp::list((int) $p['id']) : null,
            'rsvpStats' => !empty($def['rsvp']) ? Rsvp::stats((int) $p['id']) : null, 'publications' => $pubs,
            'canExport' => in_array('rsvp_export', $state['capabilities'], true), 'state' => $state,
            'answers' => \Lorcove\Domain\Play::is($def) ? \Lorcove\Domain\Play::list((int) $p['id']) : null], $page);
    }

    public function rsvpCsv(Request $r): Response
    {
        $u = Users::require();
        $p = Projects::byPublicId($r->params['project']);
        if (!$p || (int) $p['owner_user_id'] !== (int) $u['id']) throw HttpError::notFound();
        if (!Access::can((int) $u['id'], 'rsvp_export')) throw HttpError::locked('Spreadsheet export is part of Studio.', ['needed' => 'studio', 'reasons' => ['rsvp_export']]);
        $name = preg_replace('/[^A-Za-z0-9-]+/', '-', \Lorcove\Core\Str::ascii($p['title'])) ?: 'rsvps';
        return new Response(Rsvp::csv((int) $p['id']), 200, ['Content-Type' => 'text/csv; charset=utf-8', 'Content-Disposition' => 'attachment; filename="' . trim($name, '-') . '-rsvps.csv"', 'Cache-Control' => 'no-store']);
    }

    public function account(Request $r): Response
    {
        $u = $this->requireUser($r);
        if ($u instanceof Response) return $u;
        $page = $this->page('Account', 'studio');
        $page->noindex = true;
        $page->scripts[] = 'js/studio.js';
        if (\Lorcove\Domain\GoogleAuth::enabled() && !$u['google_sub']) { // "Connect Google": the same verified button links it to this account
            $page->scripts[] = 'js/auth.js';
            $page->googleSignIn = true;
            $page->data['lc-google'] = ['clientId' => \Lorcove\Core\Config::str('google.client_id')];
        }
        $grants = DB::all('SELECT tier, source, starts_at, ends_at, revoked_at FROM entitlement_grants WHERE user_id = :u ORDER BY ends_at DESC LIMIT 10', ['u' => $u['id']]);
        $media = DB::all("SELECT * FROM media WHERE owner_user_id = :u AND status = 'ready' ORDER BY id DESC", ['u' => $u['id']]);
        return $this->view('pages/studio/account', ['u' => $u, 'state' => Access::state($u), 'grants' => $grants,
            'media' => array_map(fn($m) => Media::client($m, null) + ['inUse' => Media::inUse((int) $m['id'])], $media),
            'quota' => ['used' => Media::used((int) $u['id']), 'max' => Media::quota(Access::tier((int) $u['id']))], 'google' => \Lorcove\Domain\GoogleAuth::enabled()], $page);
    }
}
