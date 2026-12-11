<?php
declare(strict_types=1);

namespace Lorcove\Http;

use Lorcove\Core\Clock;
use Lorcove\Core\DB;
use Lorcove\Core\HttpError;
use Lorcove\Core\Request;
use Lorcove\Core\Response;
use Lorcove\Core\Str;
use Lorcove\Domain\Analytics;
use Lorcove\Domain\Links;
use Lorcove\Domain\Media;
use Lorcove\Domain\Occasions;
use Lorcove\Domain\Projects;
use Lorcove\Domain\Rsvp;
use Lorcove\Domain\Templates;
use Lorcove\Domain\Users;

final class ProjectApi extends Controller
{
    public function create(Request $r): Response
    {
        $template = $r->text('templateId');
        $draft = $r->input('draft');
        $res = Projects::create($r, $template, is_array($draft) ? $draft : []);
        $out = ['project' => Projects::view($res['project'])];
        if ($res['ownerKey']) $out['ownerKey'] = $res['ownerKey'];
        return $this->ok($out, 201);
    }

    /** "Your name" + "Create" on the home page: a page of your own, live at once. */
    public function quick(Request $r): Response
    {
        $names = $r->input('names');
        return $this->ok(Projects::quickView(Projects::quick($r, $r->text('template'), is_array($names) ? $names : [])), 201);
    }

    public function show(Request $r): Response
    {
        $auth = Projects::authorize($r, $r->params['project']);
        // With an account the editor already has the whole library; without one, these are the photos of this greeting.
        $p = $auth['project']; $play = \Lorcove\Domain\Play::is(\Lorcove\Domain\Templates::definition($p['template_id'], (int) $p['template_version']));
        return $this->ok(['project' => Projects::view($p), 'uploads' => $auth['via'] === 'owner-key' ? Media::forProject((int) $p['id']) : [],
            'answers' => $play ? \Lorcove\Domain\Play::list((int) $p['id']) : null]);
    }

    /** A Fun page's link picture ("Jeo sent a magic"), drawn in the editor from the page itself: a 1200 × 630 JPEG. */
    public function picture(Request $r): Response
    {
        $p = Projects::authorize($r, $r->params['project'])['project'];
        if (!\Lorcove\Domain\Play::is(\Lorcove\Domain\Templates::definition($p['template_id'], (int) $p['template_version']))) throw HttpError::notFound();
        $file = $r->files['file'] ?? null;
        if (!$file || ($file['error'] ?? 1) !== UPLOAD_ERR_OK) throw HttpError::bad('The link picture did not arrive.');
        \Lorcove\Core\RateLimit::enforce('picture:' . $p['id'], 60, 3600);
        return $this->ok(\Lorcove\Domain\Play::savePicture($p, (string) file_get_contents($file['tmp_name'])));
    }

    public function saveDraft(Request $r): Response
    {
        $draft = $r->input('draft');
        if (!is_array($draft)) throw HttpError::bad('Missing draft.');
        $res = Projects::saveDraft($r, $r->params['project'], $draft, (int) $r->input('baseRevision', 0));
        return $this->ok(['revision' => $res['revision'], 'savedAt' => Clock::iso($res['savedAt']), 'draft' => $res['draft']]);
    }

    public function publish(Request $r): Response
    {
        $draft = $r->input('draft');
        $base = $r->input('baseRevision');
        $res = Projects::publish($r, $r->params['project'], is_array($draft) ? $draft : null, $base === null ? null : (int) $base,
            $r->text('slug'), $r->text('operationId'));
        return $this->ok(['publication' => $res]);
    }

    public function unpublish(Request $r): Response
    {
        $auth = Projects::authorize($r, $r->params['project']);
        Projects::unpublish($auth['project'], $auth['userId'] ? 'user:' . $auth['userId'] : 'owner-key');
        return $this->ok(['project' => Projects::view(Projects::byPublicId($r->params['project']))]);
    }

    public function delete(Request $r): Response
    {
        $auth = Projects::authorize($r, $r->params['project']);
        if ($r->input('confirm') !== 'delete') throw HttpError::bad('Confirm deletion first.');
        Projects::delete($auth['project'], $auth['userId'] ? 'user:' . $auth['userId'] : 'owner-key');
        return $this->ok(['deleted' => true]);
    }

    public function duplicate(Request $r): Response
    {
        $user = Users::require();
        $auth = Projects::authorize($r, $r->params['project']);
        $copy = Projects::duplicate($auth['project'], (int) $user['id']);
        return $this->ok(['project' => Projects::view($copy)], 201);
    }

    /** Moves an account-less greeting (proved by its owner key) into the signed-in account. */
    public function claim(Request $r): Response
    {
        $user = Users::require();
        $auth = Projects::authorize($r, $r->params['project']);
        if ($auth['via'] !== 'owner-key') return $this->ok(['project' => Projects::view($auth['project'])]);
        Projects::claim($auth['project'], (int) $user['id']);
        return $this->ok(['project' => Projects::view(Projects::byPublicId($r->params['project']))]);
    }

    public function slugCheck(Request $r): Response
    {
        $occasion = $r->q('occasion');
        if (!Occasions::exists($occasion)) throw HttpError::bad('Unknown occasion.');
        $slug = Str::vanity($r->q('slug'));
        $projectId = null;
        if ($r->q('project') !== '') { $p = Projects::byPublicId($r->q('project')); $projectId = $p ? (int) $p['id'] : null; }
        if ($slug === '') return $this->ok(['available' => false, 'slug' => '', 'reason' => 'Type a link name.']);
        $a = Links::availability($occasion, $slug, $projectId);
        return $this->ok(['slug' => $slug, 'available' => $a['available'], 'reason' => $a['reason'] ?? null,
            'alternatives' => $a['available'] ? [] : Links::alternatives($occasion, $slug, $projectId, $r->q('hint'))]);
    }

    public function deleteRsvp(Request $r): Response
    {
        $auth = Projects::authorize($r, $r->params['project']);
        Rsvp::delete((int) $auth['project']['id'], $r->params['rsvp']);
        return $this->ok();
    }

    /** A Fun page: forget one play-through (what someone chose). */
    /** "Play it live together": a live room for this published Fun page, its invite and the creator's own way in (Domain\Live). */
    public function live(Request $r): Response
    {
        $auth = Projects::authorize($r, $r->params['project']);
        \Lorcove\Core\RateLimit::enforce('live-open:' . $auth['project']['id'], 30, 3600, 'That is a lot of live rooms at once. Try again in a while.');
        return $this->ok(\Lorcove\Domain\Live::open($auth['project']));
    }

    public function deleteAnswer(Request $r): Response
    {
        $auth = Projects::authorize($r, $r->params['project']);
        \Lorcove\Domain\Play::delete((int) $auth['project']['id'], $r->params['answer']);
        return $this->ok();
    }
}
