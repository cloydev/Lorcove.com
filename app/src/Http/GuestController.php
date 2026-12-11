<?php
declare(strict_types=1);

namespace Lorcove\Http;

use DateTimeImmutable;
use Lorcove\Core\Clock;
use Lorcove\Core\Crypto;
use Lorcove\Core\DB;
use Lorcove\Core\HttpError;
use Lorcove\Core\PageMeta;
use Lorcove\Core\RateLimit;
use Lorcove\Core\Request;
use Lorcove\Core\Response;
use Lorcove\Core\Str;
use Lorcove\Core\Url;
use Lorcove\Core\View;
use Lorcove\Domain\Analytics;
use Lorcove\Domain\Draft;
use Lorcove\Domain\GuestView;
use Lorcove\Domain\Links;
use Lorcove\Domain\Mail;
use Lorcove\Domain\Media;
use Lorcove\Domain\Occasions;
use Lorcove\Domain\Play;
use Lorcove\Domain\Projects;
use Lorcove\Domain\Rsvp;
use Lorcove\Domain\Sponsors;
use Lorcove\Domain\Story;
use Lorcove\Domain\Templates;

final class GuestController extends Controller
{
    /** wedding.lorcove.com/Jeo-&-Ghelee/invitation */
    public function show(Request $r): Response
    {
        $occasion = (string) $r->module;
        $slug = $r->params['slug'];
        $res = Links::resolve($occasion, $slug);
        $link = $res['link'];
        if (!$link) return $this->unavailable($r, 'missing');
        $suffix = Occasions::get($occasion)['suffix'];
        if ($res['redirect'] || $r->params['suffix'] !== $suffix || $link['occasion'] !== $occasion) {
            return Response::redirect(Links::url($link) . ($r->q('simple') ? '?simple=1' : ''), 301);
        }
        if (!Links::isOpen($link)) return $this->unavailable($r, $link['status'] === 'live' ? 'expired' : $link['status'], $link);

        $pub = DB::one('SELECT * FROM publications WHERE id = :id', ['id' => $link['live_publication_id']]);
        $snap = json_decode($pub['snapshot'], true);
        $def = Templates::definition($snap['templateId'], (int) $snap['templateVersion']);
        $draft = $snap['draft'];
        $public = GuestView::publicDraft($def, $draft);
        $occ = Occasions::get($occasion);
        $isFree = Draft::requiredTier($def, $draft)['tier'] === 'free';
        if (Play::is($def)) return $this->play($r, $link, $def, $draft, $public, $occ, $isFree);

        $page = new PageMeta();
        $share = GuestView::shareMeta($def, $draft);
        $page->title = $share['title'];
        $page->description = $share['description'];
        $page->noindex = true; // private-by-link pages are never indexed
        $page->canonical = Links::url($link);
        $page->ogImage = Url::absolute(Url::art($def['art']['dir'] . '/social-og.jpg'), Url::moduleOrigin($occasion));
        $page->ogImageWidth = 1200; $page->ogImageHeight = 630;
        $page->ogType = 'article';
        $page->module = $occasion;
        $page->bodyClass = 'guest t-' . $def['id'];
        $page->styles = ['css/fonts.css', 'css/guest.css', 'css/quick.css'];
        $page->scripts = ['js/guest.js'];
        $page->themeColor = $def['art']['stageBg'] ?? '#111';
        $dir = $def['art']['dir'];
        $cover = Templates::poster($def, $draft);
        $page->preloads[] = ['href' => Url::art("$dir/$cover--portrait--720.webp"), 'as' => 'image', 'media' => '(max-aspect-ratio: 1/1)', 'fetchpriority' => 'high',
            'imagesrcset' => Url::art("$dir/$cover--portrait--360.webp") . ' 360w, ' . Url::art("$dir/$cover--portrait--720.webp") . ' 720w, ' . Url::art("$dir/$cover--portrait--1080.webp") . ' 1080w', 'imagesizes' => '100vw'];
        $page->preloads[] = ['href' => Url::art("$dir/$cover--landscape--1920.webp"), 'as' => 'image', 'media' => '(min-aspect-ratio: 1/1)', 'fetchpriority' => 'high',
            'imagesrcset' => Url::art("$dir/$cover--landscape--960.webp") . ' 960w, ' . Url::art("$dir/$cover--landscape--1920.webp") . ' 1920w', 'imagesizes' => '100vw'];
        $page->data['lc-guest'] = GuestView::payload($def, $draft, $link, [
            'mode' => 'guest',
            'formToken' => GuestView::formToken((int) $link['id']),
            'rsvpUrl' => Url::module($occasion, '/' . Url::segment($link['slug']) . '/rsvp'),
            'icsUrl' => Url::module($occasion, '/' . Url::segment($link['slug']) . '/calendar.ics'),
        ]);
        if (!Analytics::isBot($r->header('User-Agent'))) Analytics::bump('guest_view', $def['id']);
        return Response::html(View::render('guest/show', [
            'def' => $def, 'draft' => $public, 'link' => $link, 'occ' => $occ + ['key' => $occasion],
            'cover' => $cover,
            // A sponsor card suits a holiday greeting, not the end of somebody's wedding or christening invitation.
            'sponsor' => $isFree && ($occ['kind'] ?? '') === 'greeting' ? Sponsors::forPlacement('greeting_end') : null,
            'isFree' => $isFree, 'media' => GuestView::media($def, $public, $link), 'story' => Story::resolve($def, $public),
            'formToken' => GuestView::formToken((int) $link['id']),
        ], 'layouts/guest', $page))->header('Cache-Control', 'no-cache')->header('X-Robots-Tag', 'noindex, nofollow');
    }


    /**
     * fun.lorcove.com/Jeo-&-Ghelee/surprise: a Fun page. No film and no storybook: the cover is the page's own first
     * screen (who sent it, "tap"), and js/play.js runs the game. Its link shows the page's own picture when the editor
     * drew one ("Jeo sent a magic"), otherwise the design's.
     */
    private function play(Request $r, array $link, array $def, array $draft, array $public, array $occ, bool $isFree): Response
    {
        $occasion = $link['occasion'];
        $page = new PageMeta();
        $share = GuestView::shareMeta($def, $draft);
        $page->title = $share['title'];
        $page->description = $share['description'];
        $page->noindex = true;
        $page->canonical = Links::url($link);
        $page->ogImage = Url::absolute(Play::linkPicture($link, $def, $draft), Url::moduleOrigin($occasion)); // a private link never shows who sent it
        $page->ogImageWidth = Play::PICTURE_W; $page->ogImageHeight = Play::PICTURE_H;
        $page->ogType = 'article';
        $page->module = $occasion;
        $page->bodyClass = 'guest play p-' . $def['id'];
        $page->styles = ['css/fonts.css', ...Play::styles($def), 'css/quick.css'];
        $page->scripts = ['js/play.js'];
        $page->themeColor = $def['art']['stageBg'] ?? '#111';
        $media = GuestView::media($def, $public, $link);
        $pf = Play::photoFields($public); $photos = ['me' => self::firstPhoto($public, $media, $pf['me']), 'you' => self::firstPhoto($public, $media, $pf['you'])];
        $first = $photos['me'];
        if ($first) $page->preloads[] = ['href' => $first['src'], 'as' => 'image', 'fetchpriority' => 'high'] + (!empty($first['srcset']) ? ['imagesrcset' => $first['srcset'], 'imagesizes' => '(min-aspect-ratio: 1/1) 40vw, 90vw'] : []);
        foreach (Play::COVER_FONTS[Play::game($def)] ?? [] as $font) $page->preloads[] = ['href' => Url::asset("fonts/$font"), 'as' => 'font', 'type' => 'font/woff2'];
        $page->data['lc-guest'] = GuestView::payload($def, $draft, $link, [
            'mode' => 'guest',
            'formToken' => GuestView::formToken((int) $link['id']),
            'answerUrl' => Url::module($occasion, '/' . Url::segment($link['slug']) . '/answer'),
            'liveUrl' => Url::module($occasion, '/' . Url::segment($link['slug']) . '/live'), // ?live=code: played together (Domain\Live)
        ]);
        if (!Analytics::isBot($r->header('User-Agent'))) Analytics::bump('guest_view', $def['id']);
        return Response::html(View::render('guest/play', [
            'def' => $def, 'draft' => $public, 'link' => $link, 'occ' => $occ + ['key' => $occasion], 'cast' => Play::cast($public),
            'isFree' => $isFree, 'photos' => $photos, 'formToken' => GuestView::formToken((int) $link['id']),
            'sponsor' => $isFree ? Sponsors::forPlacement('greeting_end') : null,
        ], 'layouts/guest', $page))->header('Cache-Control', 'no-cache')->header('X-Robots-Tag', 'noindex, nofollow');
    }

    /** The first photo in one of a Fun page's rows (myPhotos, yourPhotos; herPhotos, hisPhotos on a page made before Me and You). @return ?array{src: string, srcset: ?string} */
    public static function firstPhoto(array $draft, array $media, string $field): ?array
    {
        foreach ((array) ($draft['fields'][$field] ?? []) as $v) {
            $m = ($v['source'] ?? '') === 'upload' ? ($media['uploads'][$v['id']] ?? null) : ($media['stock'][$v['id']] ?? null);
            if ($m && ($m['url'] ?? '') !== '') return ['src' => $m['url'], 'srcset' => $m['srcset'] ?? null];
        }
        return null;
    }

    /** What the person who opened a Fun page chose. Goes to its creator (My studio, editor, email). */
    public function answer(Request $r): Response
    {
        \Lorcove\Core\Csrf::verifyOrigin($r);
        $link = $this->liveLink($r);
        if (!GuestView::checkFormToken((int) $link['id'], $r->text('token'))) throw new HttpError(403, 'csrf', 'This page expired. Refresh it and try again.');
        if (Analytics::isBot($r->header('User-Agent'))) throw HttpError::bad('This answer could not be sent.');
        RateLimit::enforce('answer:' . $link['id'] . ':' . Crypto::fingerprint($r->ip()), 40, 3600);
        [$def, $draft] = $this->liveSnapshot($link);
        if (!Play::is($def)) throw HttpError::notFound();
        $result = Play::submit($link, $def, $draft, ['game' => $r->text('game'), 'answers' => $r->input('answers'), 'submitKey' => $r->text('submitKey')]);
        if (!$result['updated']) Analytics::bump('play_answer', $def['id']);
        return $this->ok($result);
    }

    /** One poll of a live room: a Fun page played together, each on their own phone (Domain\Live). */
    public function live(Request $r): Response
    {
        \Lorcove\Core\Csrf::verifyOrigin($r);
        $link = $this->liveLink($r);
        if (!GuestView::checkFormToken((int) $link['id'], $r->text('token'))) throw new HttpError(403, 'csrf', 'This page expired. Refresh it and try again.');
        if (Analytics::isBot($r->header('User-Agent'))) throw HttpError::bad('Live rooms are for people.');
        [$def, $draft] = $this->liveSnapshot($link);
        if (!Play::is($def)) throw HttpError::notFound();
        if ($r->text('as') !== 'me' && $r->text('key') === '') RateLimit::enforce('live-seat:' . Crypto::fingerprint($r->ip()), 30, 3600); // taking a seat, or a wrong code
        return $this->ok(\Lorcove\Domain\Live::sync($link, $def, $draft, ['code' => $r->text('code'), 'as' => $r->text('as'), 'key' => $r->text('key'), 'after' => $r->input('after'), 'send' => $r->input('send')]));
    }

    /** The link picture of a Fun page, as Messenger and Facebook fetch it. */
    public function picture(Request $r): Response
    {
        $link = $this->liveLink($r);
        $pid = (string) DB::value('SELECT public_id FROM projects WHERE id = :p', ['p' => $link['project_id']]);
        $file = Play::picturePath($pid);
        if ($pid === '' || !is_file($file)) throw HttpError::notFound();
        return Response::text((string) file_get_contents($file), 200, 'image/jpeg')->header('Cache-Control', 'public, max-age=600')->header('X-Robots-Tag', 'noindex');
    }

    public function bare(Request $r): Response
    {
        $res = Links::resolve((string) $r->module, $r->params['slug']);
        if (!$res['link']) return $this->unavailable($r, 'missing');
        return Response::redirect(Links::url($res['link']), 301);
    }

    /** lorcove.com/g/{opaque}: the permanent short address. */
    public function opaque(Request $r): Response
    {
        $link = Links::byOpaque($r->params['opaque']);
        if (!$link) return $this->unavailable($r, 'missing');
        if (!Links::isOpen($link)) return $this->unavailable($r, $link['status'] === 'live' ? 'expired' : $link['status'], $link);
        return Response::redirect(Links::url($link), 302);
    }

    private function unavailable(Request $r, string $reason, ?array $link = null): Response
    {
        $page = new PageMeta();
        $page->title('This page is not available');
        $page->noindex = true;
        $page->module = $r->module;
        $page->styles = ['css/fonts.css', 'css/guest.css'];
        $page->scripts = [];
        $page->bodyClass = 'guest';
        $status = $reason === 'missing' ? 404 : 410;
        return Response::html(View::render('guest/unavailable', ['reason' => $reason, 'occ' => $r->module ? Occasions::get($r->module) + ['key' => $r->module] : null], 'layouts/guest', $page), $status)
            ->header('X-Robots-Tag', 'noindex, nofollow');
    }

    private function liveLink(Request $r): array
    {
        $res = Links::resolve((string) $r->module, $r->params['slug']);
        $link = $res['link'];
        if (!$link || !Links::isOpen($link)) throw new HttpError(410, 'unavailable', 'This page is no longer available.');
        return $link;
    }

    private function liveSnapshot(array $link): array
    {
        $pub = DB::one('SELECT * FROM publications WHERE id = :id', ['id' => $link['live_publication_id']]);
        $snap = json_decode($pub['snapshot'], true);
        $def = Templates::definition($snap['templateId'], (int) $snap['templateVersion']);
        return [$def, $snap['draft'], $pub];
    }

    /** Calendar file built only from published, visible values. A hidden venue never appears. */
    public function ics(Request $r): Response
    {
        $link = $this->liveLink($r);
        [$def, $draft] = $this->liveSnapshot($link);
        $public = GuestView::publicDraft($def, $draft);
        $event = null; $venue = null; $title = $def['name'];
        foreach ($def['fields'] as $f) {
            $v = $public['fields'][$f['id']] ?? null;
            if (!$event && in_array($f['type'], ['event', 'countdown'], true) && !empty($v['utc'])) $event = $v;
            if (!$venue && $f['type'] === 'venue' && is_array($v) && empty($v['hidden']) && !empty($v['name'])) $venue = $v;
        }
        if (!$event) throw HttpError::notFound('This page has no date to add to a calendar.');
        $f = $public['fields'];
        if (!empty($f['partnerOne']) && !empty($f['partnerTwo'])) $title = trim($f['partnerOne']) . ' & ' . trim($f['partnerTwo']) . ' · Wedding';
        elseif (!empty($f['childName'])) $title = 'Christening of ' . trim($f['childName']);
        elseif (!empty($event['label'])) $title = ucfirst((string) $event['label']);
        $start = new DateTimeImmutable($event['utc']);
        $hours = (int) ($def['eventDurationHours'] ?? 4);
        $esc = fn(string $s) => str_replace(["\\", ';', ',', "\n"], ["\\\\", '\;', '\,', '\n'], $s);
        $lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lorcove//Invitations//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
            'UID:' . $link['opaque_id'] . '@lorcove.com', 'DTSTAMP:' . Clock::now()->format('Ymd\THis\Z'),
            'DTSTART:' . $start->format('Ymd\THis\Z'), 'DTEND:' . $start->modify("+$hours hours")->format('Ymd\THis\Z'),
            'SUMMARY:' . $esc($title), 'URL:' . Links::url($link), 'DESCRIPTION:' . $esc('Details: ' . Links::url($link))];
        if ($venue) $lines[] = 'LOCATION:' . $esc(trim($venue['name'] . ($venue['address'] !== '' ? ', ' . $venue['address'] : '')));
        $lines = array_merge($lines, ['END:VEVENT', 'END:VCALENDAR']);
        $fold = fn(string $l) => rtrim(chunk_split($l, 74, "\r\n "), "\r\n ");
        return new Response(implode("\r\n", array_map($fold, $lines)) . "\r\n", 200, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Content-Disposition' => 'attachment; filename="' . preg_replace('/[^A-Za-z0-9-]+/', '-', Str::ascii($title)) . '.ics"',
            'Cache-Control' => 'no-cache', 'X-Robots-Tag' => 'noindex']);
    }

    public function media(Request $r): Response
    {
        $link = $this->liveLink($r);
        $m = DB::one("SELECT m.* FROM media m JOIN publication_media pm ON pm.media_id = m.id WHERE pm.publication_id = :p AND m.public_id = :id AND m.status = 'ready'",
            ['p' => $link['live_publication_id'], 'id' => $r->params['media']]);
        if (!$m) throw HttpError::notFound();
        return Media::stream($r, $m, $r->params['variant'], true);
    }

    public function rsvp(Request $r): Response
    {
        \Lorcove\Core\Csrf::verifyOrigin($r);
        $link = $this->liveLink($r);
        if (!GuestView::checkFormToken((int) $link['id'], $r->text('token'))) throw new HttpError(403, 'csrf', 'This form expired. Refresh the page and try again.');
        RateLimit::enforce('rsvp:' . $link['id'] . ':' . Crypto::fingerprint($r->ip()), 20, 3600);
        [$def, $draft] = $this->liveSnapshot($link);
        $result = Rsvp::submit($link, $def, $draft, $r->fields());
        Analytics::bump('rsvp', $def['id']);
        return $this->ok($result);
    }

    /**
     * The form under every free page: the guest types their name (two for a wedding) and gets their own page of the same
     * design, live at once. Works as a plain form (answers with a page) and from quick.js (JSON).
     * Only the names are taken from the form; nothing of the original is copied.
     */
    public function passOn(Request $r): Response
    {
        \Lorcove\Core\Csrf::verifyOrigin($r);
        $link = $this->liveLink($r);
        if (!GuestView::checkFormToken((int) $link['id'], $r->text('token'))) throw new HttpError(403, 'csrf', 'This form expired. Refresh the page and try again.');
        if ($r->text('website') !== '' || Analytics::isBot($r->header('User-Agent'))) throw HttpError::bad('This page could not be made.');
        [$def, $draft] = $this->liveSnapshot($link);
        if (Draft::requiredTier($def, $draft)['tier'] !== 'free') throw HttpError::notFound();
        $names = $r->input('names');
        $out = Projects::quickView(Projects::quick($r, $def['id'], is_array($names) ? $names : []));
        if ($r->wantsJson()) return $this->ok($out);
        $page = new PageMeta();
        $page->title('Your link is live');
        $page->noindex = true;
        $page->module = (string) $r->module;
        $page->styles[] = 'css/quick.css';
        return Response::html(View::render('guest/made', $out, 'layouts/site', $page))
            ->header('Cache-Control', 'no-store')->header('X-Robots-Tag', 'noindex, nofollow');
    }

    public function report(Request $r): Response
    {
        \Lorcove\Core\Csrf::verifyOrigin($r);
        $res = Links::resolve((string) $r->module, $r->params['slug']);
        $link = $res['link'] ?? throw HttpError::notFound();
        if (!GuestView::checkFormToken((int) $link['id'], $r->text('token'))) throw new HttpError(403, 'csrf', 'This form expired. Refresh the page and try again.');
        RateLimit::enforce('report:' . Crypto::fingerprint($r->ip()), 5, 3600);
        $reason = $r->text('reason', 'other');
        if (!in_array($reason, ['rights', 'privacy', 'abuse', 'other'], true)) $reason = 'other';
        $details = Str::cleanMultiline($r->text('details'), 1000);
        $contact = Str::clean($r->text('contact'), 190);
        $id = DB::insert('reports', ['link_id' => $link['id'], 'reason' => $reason, 'details' => $details, 'contact' => $contact !== '' ? $contact : null,
            'status' => 'open', 'ip_hash' => Crypto::fingerprint($r->ip()), 'created_at' => Clock::sql()]);
        Mail::queue('report:' . $id, Mail::internalTo(), "Page report #$id · $reason", "A guest reported a page.\n\nReason: $reason\nPage: " . Links::url($link) . "\nDetails: $details\nContact: " . ($contact ?: '—') . "\n\nReview it in the Lorcove dashboard → Pages & moderation.", null, 'report', $id);
        Mail::flushAfterResponse();
        return $this->ok(['message' => 'Thank you. Our team will review this page.']);
    }
}
