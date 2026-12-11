<?php
declare(strict_types=1);

namespace Lorcove\Http;

use Lorcove\Core\HttpError;
use Lorcove\Core\Request;
use Lorcove\Core\Response;
use Lorcove\Core\Url;
use Lorcove\Domain\Analytics;
use Lorcove\Domain\Draft;
use Lorcove\Domain\GuestView;
use Lorcove\Domain\Occasions;
use Lorcove\Domain\Play;
use Lorcove\Domain\Sponsors;
use Lorcove\Domain\Stock;
use Lorcove\Domain\Story;
use Lorcove\Domain\Templates;

final class TemplateController extends Controller
{
    public function index(Request $r): Response
    {
        $occasion = $r->q('occasion');
        if ($occasion !== '' && !Occasions::exists($occasion)) $occasion = '';
        $page = $this->page('Templates', 'templates');
        $page->description = 'Animated designs for birthdays, Christmas, New Year, weddings and christenings. Watch them play, put your name on one and send the link. Free.';
        $page->canonical = Url::main('/templates');
        array_push($page->scripts, 'js/gallery.js', 'js/find.js');
        return $this->view('pages/templates', [
            'templates' => Templates::all(), 'occasion' => $occasion, 'q' => trim(preg_replace('/\s+/', ' ', mb_substr($r->q('q'), 0, 60))),
            'sponsor' => Sponsors::forPlacement('gallery'),
        ], $page);
    }

    /** Full-page preview (deep link). Gallery clicks open the same preview as an overlay. */
    public function show(Request $r): Response
    {
        $row = Templates::row($r->params['slug']);
        if (!$row || $row['status'] !== 'published') throw HttpError::notFound('That template does not exist.');
        if ($r->module !== null && $row['occasion'] !== $r->module) return Response::redirect(Url::main('/templates/' . $row['id']), 301);
        $def = Templates::definition($row['id'], (int) $row['current_version']);
        $card = Templates::card($row);
        $page = $this->page($def['name'] . ' · ' . (Occasions::get($def['occasion'])['label'] ?? '') . ' template', 'templates');
        $page->description = $def['summary'];
        $page->canonical = Url::main('/templates/' . $row['id']);
        $page->ogImage = Url::absolute(Url::art($def['art']['dir'] . '/social-og.jpg'));
        $page->ogImageWidth = 1200; $page->ogImageHeight = 630;
        if (Play::is($def)) return $this->playPreview($r, $row, $def, $card, $page);
        $page->bodyClass = 'is-preview-page';
        array_push($page->styles, 'css/guest.css', 'css/story.css');
        $page->scripts = ['js/preview-page.js'];
        $page->data['lc-preview'] = self::previewPayload($row['id']);
        $page->module = $r->module;
        return $this->view('pages/template-preview', ['card' => $card, 'def' => $def], $page);
    }

    /** A Fun design plays right in the page, in a phone-shaped frame, with the sample couple; nothing is sent anywhere. */
    private function playPreview(Request $r, array $row, array $def, array $card, \Lorcove\Core\PageMeta $page): Response
    {
        $draft = self::sampleDraft($def);
        $media = GuestView::media($def, $draft, null);
        $page->bodyClass = 'is-play-preview';
        array_push($page->styles, ...Play::styles($def));
        $page->scripts = ['js/site.js', 'js/play-preview.js']; // site.js ends the logo intro and runs the menu
        $page->data['lc-preview'] = ['template' => Templates::client($def), 'draft' => $draft, 'media' => $media, 'createUrl' => $card['createUrl'], 'mode' => 'preview'];
        $page->module = $r->module;
        $pf = Play::photoFields($draft); $photos = ['me' => GuestController::firstPhoto($draft, $media, $pf['me']), 'you' => GuestController::firstPhoto($draft, $media, $pf['you'])];
        return $this->view('pages/play-preview', ['card' => $card, 'def' => $def, 'cast' => Play::cast($draft), 'photos' => $photos, 'occ' => Occasions::get($def['occasion'])], $page);
    }

    /** The design with its sample names, checked like a creator's draft. */
    private static function sampleDraft(array $def): array
    {
        $draft = Draft::defaults($def);
        return Draft::sanitize($def, ['fields' => ($def['sample']['fields'] ?? []) + $draft['fields'], 'rsvp' => ['enabled' => !empty($def['rsvp'])] + $draft['rsvp'], 'effects' => array_fill_keys(array_column($def['effects'] ?? [], 'id'), true)], $draft);
    }

    /** Everything the preview needs: definition, sample draft and the media library entries it uses. */
    public static function previewPayload(string $id): array
    {
        $row = Templates::row($id) ?? throw HttpError::notFound();
        $def = Templates::definition($id, (int) $row['current_version']);
        $draft = Draft::defaults($def);
        // The whole design with everything switched on: every page, the video and photos it starts with, replies and all effects.
        // Sample content goes through the same validation as creator drafts (computes UTC instants, checks media).
        $draft = Draft::sanitize($def, ['fields' => ($def['sample']['fields'] ?? []) + $draft['fields'], 'rsvp' => ['enabled' => !empty($def['rsvp'])] + $draft['rsvp'], 'effects' => array_fill_keys(array_column($def['effects'] ?? [], 'id'), true)], $draft);
        return [
            'template' => Templates::client($def),
            'draft' => $draft,
            'stock' => Stock::list(null, $def['occasion']),
            'card' => Templates::card($row),
            'occasion' => Occasions::get($def['occasion']) + ['key' => $def['occasion']],
            'createUrl' => Url::main('/create/' . $id),
            'book' => Story::scene(Story::defaults($def)['look']),
            'sample' => true,
        ];
    }

    public function apiIndex(Request $r): Response
    {
        return $this->ok(['templates' => Templates::all()]);
    }

    public function apiShow(Request $r): Response
    {
        return $this->ok(self::previewPayload($r->params['slug']));
    }
}
