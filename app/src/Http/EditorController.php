<?php
declare(strict_types=1);

namespace Lorcove\Http;

use Lorcove\Core\Config;
use Lorcove\Core\HttpError;
use Lorcove\Core\Request;
use Lorcove\Core\Response;
use Lorcove\Core\Url;
use Lorcove\Domain\Access;
use Lorcove\Domain\Analytics;
use Lorcove\Domain\Draft;
use Lorcove\Domain\Media;
use Lorcove\Domain\Occasions;
use Lorcove\Domain\Play;
use Lorcove\Domain\Plans;
use Lorcove\Domain\Policy;
use Lorcove\Domain\Projects;
use Lorcove\Domain\Stock;
use Lorcove\Domain\Story;
use Lorcove\Domain\Templates;
use Lorcove\Domain\Users;

final class EditorController extends Controller
{
    /** /create/{template}: free templates start immediately; premium ones open as a read-only demo. */
    public function create(Request $r): Response
    {
        $row = Templates::row($r->params['template']);
        if (!$row || $row['status'] !== 'published') throw HttpError::notFound('That template does not exist.');
        $def = Templates::definition($row['id'], (int) $row['current_version']);
        // "Add your own photo first" brings the names already typed in the small form (?sender=…, ?partnerOne=…&partnerTwo=…).
        $typed = array_filter(array_map(fn($q) => $r->q($q['field']), array_column($def['quick'] ?? [], null, 'field')), fn($v) => $v !== '');
        $draft = $typed ? Draft::sanitize($def, ['fields' => $typed]) : Draft::defaults($def);
        return $this->editor($r, $def, $draft, null);
    }

    /** /edit/{project}: owners (account or private key in the URL fragment) continue editing. */
    public function edit(Request $r): Response
    {
        $p = Projects::byPublicId($r->params['project']);
        if (!$p) throw HttpError::notFound('This project does not exist or was deleted.');
        $user = Users::current();
        if ($p['owner_user_id'] !== null && (!$user || (int) $user['id'] !== (int) $p['owner_user_id'])) {
            if (!$user) return Response::redirect(Url::main('/signin?next=' . rawurlencode('/edit/' . $p['public_id'])));
            throw HttpError::forbidden('This project belongs to a different account.');
        }
        $def = Templates::definition($p['template_id'], (int) $p['template_version']);
        // Account-less projects authorise client-side with the key from the URL fragment (never sent in the path).
        return $this->editor($r, $def, null, $p);
    }

    private function editor(Request $r, array $def, ?array $draft, ?array $project): Response
    {
        $user = Users::current();
        $state = Access::state($user);
        $page = $this->page('Make your ' . $def['name'], 'create');
        $page->noindex = true;
        $page->bodyClass = 'is-editor';
        $page->styles = ['css/fonts.css', 'css/base.css', 'css/guest.css', 'css/story.css', 'css/quick.css', 'css/editor.css'];
        $page->scripts = ['js/editor.js'];
        $page->showSponsorFooter = false;
        $occ = Occasions::get($def['occasion']);
        $templateOk = Templates::rank($state['tier']) >= Templates::rank($def['access']);
        $view = $project && $project['owner_user_id'] !== null ? Projects::view($project) : null;
        $stock = Stock::list(null, $def['occasion']);
        $library = $user ? Media::library((int) $user['id']) : [];
        $play = null;
        if (Play::is($def)) { // a Fun page plays on the stage itself: its cover is drawn here, the game in js/play/
            array_push($page->styles, ...Play::styles($def));
            $page->bodyClass .= ' is-play';
            foreach (Play::COVER_FONTS[Play::game($def)] ?? [] as $font) $page->preloads[] = ['href' => Url::asset("fonts/$font"), 'as' => 'font', 'type' => 'font/woff2'];
            // A greeting opened with its private key shows nothing of it until the browser has the key.
            $seed = $draft ?? ($view['draft'] ?? ['fields' => []]);
            $media = ['stock' => array_column($stock, null, 'id'), 'uploads' => array_column($library, null, 'id')];
            $play = ['cast' => Play::cast($seed), 'photos' => (fn(array $pf) => ['me' => GuestController::firstPhoto($seed, $media, $pf['me']), 'you' => GuestController::firstPhoto($seed, $media, $pf['you'])])(Play::photoFields($seed))];
        }
        $page->data['lc-editor'] = [
            'template' => Templates::client($def),
            'project' => $project ? ($view ?? ['id' => $project['public_id'], 'needsKey' => true]) : null,
            'draft' => $draft,
            'sample' => $def['sample']['fields'] ?? [],
            'stock' => $stock,
            'uploads' => $library,
            'answers' => $play && $view ? Play::list((int) $project['id']) : null, // what the people who opened a Fun page chose
            'access' => $state,
            'user' => Users::publicView($user),
            'plans' => Plans::catalog(),
            'compare' => Plans::comparison(),
            'story' => Story::catalogue() + ['pages' => array_map(fn($b) => ['name' => Story::pageName($b), 'type' => $b['type']], Story::blocks($def))],
            'books' => Story::scenes(),
            'occasion' => $occ + ['key' => $def['occasion'], 'origin' => Url::moduleOrigin($def['occasion']), 'base' => Url::module($def['occasion'], '/')],
            'policy' => Policy::describe($def['occasion']),
            // A demo is a premium template opened by someone without access; an owned project is never a demo.
            'demo' => !$templateOk && !$project,
            'limits' => Media::limits(),
            'quota' => $user ? ['used' => Media::used((int) $user['id']), 'max' => Media::quota($state['tier'])] : null,
            'urls' => ['signin' => Url::main('/signin'), 'signup' => Url::main('/signup'), 'studio' => Url::main('/studio'), 'pricing' => Url::main('/pricing'), 'templates' => Url::main('/templates')],
            'googleClientId' => Config::str('google.client_id'),
            'tz' => $user['timezone'] ?? Config::str('app.timezone'),
        ];
        Analytics::bump('editor_open', $def['id']);
        return $this->view('pages/editor', ['def' => $def, 'occ' => $occ, 'play' => $play], $page, 'layouts/editor');
    }
}
