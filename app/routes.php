<?php
declare(strict_types=1);

use Lorcove\Core\Router;
use Lorcove\Http\AccessApi;
use Lorcove\Http\AuthController;
use Lorcove\Http\EditorController;
use Lorcove\Http\EventsApi;
use Lorcove\Http\GuestController;
use Lorcove\Http\InquiryController;
use Lorcove\Http\LinkApi;
use Lorcove\Http\MediaApi;
use Lorcove\Http\ModuleController;
use Lorcove\Http\PageController;
use Lorcove\Http\ProjectApi;
use Lorcove\Http\StaffApi;
use Lorcove\Http\StaffShell;
use Lorcove\Http\StudioController;
use Lorcove\Http\TemplateController;
use Lorcove\Http\UnlockController;

return static function (Router $r): void {
    // ── Apex site: lorcove.com ─────────────────────────────────────────────
    $r->get('/', [PageController::class, 'home']);
    $r->get('/about', [PageController::class, 'about']);
    $r->get('/custom', [PageController::class, 'custom']);
    $r->get('/contact', [PageController::class, 'contact']);
    $r->get('/pricing', [PageController::class, 'pricing']);
    $r->get('/help', [PageController::class, 'help']);
    $r->get('/privacy', [PageController::class, 'privacy']);
    $r->get('/terms', [PageController::class, 'terms']);
    $r->get('/rights', [PageController::class, 'rights']);
    $r->get('/healthz', [PageController::class, 'health'], 'any');
    $r->get('/robots.txt', [PageController::class, 'robots'], 'any');
    $r->get('/sitemap.xml', [PageController::class, 'sitemap']);
    $r->get('/manifest.webmanifest', [PageController::class, 'manifest']);
    $r->get('/time', [PageController::class, 'time'], 'any');

    $r->get('/templates', [TemplateController::class, 'index']);
    $r->get('/templates/{slug:[a-z0-9-]+}', [TemplateController::class, 'show'], 'any');

    $r->get('/create/{template:[a-z0-9-]+}', [EditorController::class, 'create']);
    $r->get('/edit/{project:[A-Za-z0-9_-]+}', [EditorController::class, 'edit']);

    $r->get('/studio', [StudioController::class, 'index']);
    $r->get('/studio/projects/{project:[A-Za-z0-9_-]+}', [StudioController::class, 'project']);
    $r->get('/studio/projects/{project:[A-Za-z0-9_-]+}/rsvps.csv', [StudioController::class, 'rsvpCsv']);
    $r->get('/studio/account', [StudioController::class, 'account']);

    $r->get('/signin', [AuthController::class, 'signinForm']);
    $r->post('/signin', [AuthController::class, 'signin']);
    $r->get('/signup', [AuthController::class, 'signupForm']);
    $r->post('/signup', [AuthController::class, 'signup']);
    $r->post('/signout', [AuthController::class, 'signout']);
    $r->get('/forgot', [AuthController::class, 'forgotForm']);
    $r->post('/forgot', [AuthController::class, 'forgot']);
    $r->get('/reset/{token:[A-Za-z0-9_-]+}', [AuthController::class, 'resetForm']);
    $r->post('/reset/{token:[A-Za-z0-9_-]+}', [AuthController::class, 'reset']);
    $r->get('/verify/{token:[A-Za-z0-9_-]+}', [AuthController::class, 'verify']);
    $r->post('/verify/resend', [AuthController::class, 'resendVerification']);
    $r->post('/auth/google', [AuthController::class, 'google']);

    // Free uploads: a few short pages with ads unlock them (Domain\Unlock); Premium never sees them.
    $r->get('/unlock', [UnlockController::class, 'start']);
    $r->get('/unlock/{step:[1-9]}', [UnlockController::class, 'step']);
    $r->post('/unlock/{step:[1-9]}', [UnlockController::class, 'next']);
    $r->get('/api/unlock', [UnlockController::class, 'state']);

    $r->post('/custom', [InquiryController::class, 'submit']);
    $r->get('/custom/thanks/{ref:[A-Z0-9-]+}', [InquiryController::class, 'thanks']);
    $r->get('/proof/{token:[A-Za-z0-9_-]+}', [InquiryController::class, 'proof']);
    $r->post('/proof/{token:[A-Za-z0-9_-]+}', [InquiryController::class, 'proofDecision']);
    $r->get('/proof/{token:[A-Za-z0-9_-]+}/media/{media:[A-Za-z0-9_-]+}/{variant:[a-z0-9]+}', [InquiryController::class, 'proofMedia']);

    // Permanent opaque address of any publication → its current readable link.
    $r->get('/g/{opaque:[A-Za-z0-9]+}', [GuestController::class, 'opaque']);

    // ── JSON API (apex) ────────────────────────────────────────────────────
    $r->get('/api/templates', [TemplateController::class, 'apiIndex']);
    $r->get('/api/templates/{slug:[a-z0-9-]+}', [TemplateController::class, 'apiShow'], 'any');
    $r->get('/api/stock', [MediaApi::class, 'stock']);
    $r->post('/api/quick', [ProjectApi::class, 'quick']);
    $r->post('/api/projects', [ProjectApi::class, 'create']);
    $r->get('/api/projects/{project:[A-Za-z0-9_-]+}', [ProjectApi::class, 'show']);
    $r->add('PATCH|POST', '/api/projects/{project:[A-Za-z0-9_-]+}/draft', [ProjectApi::class, 'saveDraft']);
    $r->post('/api/projects/{project:[A-Za-z0-9_-]+}/publish', [ProjectApi::class, 'publish']);
    $r->post('/api/projects/{project:[A-Za-z0-9_-]+}/unpublish', [ProjectApi::class, 'unpublish']);
    $r->post('/api/projects/{project:[A-Za-z0-9_-]+}/duplicate', [ProjectApi::class, 'duplicate']);
    $r->post('/api/projects/{project:[A-Za-z0-9_-]+}/delete', [ProjectApi::class, 'delete']);
    $r->post('/api/projects/{project:[A-Za-z0-9_-]+}/claim', [ProjectApi::class, 'claim']);
    $r->post('/api/projects/{project:[A-Za-z0-9_-]+}/picture', [ProjectApi::class, 'picture']);
    $r->post('/api/projects/{project:[A-Za-z0-9_-]+}/rsvps/{rsvp:[A-Za-z0-9_-]+}/delete', [ProjectApi::class, 'deleteRsvp']);
    $r->post('/api/projects/{project:[A-Za-z0-9_-]+}/answers/{answer:[A-Za-z0-9_-]+}/delete', [ProjectApi::class, 'deleteAnswer']);
    $r->post('/api/projects/{project:[A-Za-z0-9_-]+}/live', [ProjectApi::class, 'live']);
    $r->get('/api/slug-check', [ProjectApi::class, 'slugCheck']);
    $r->get('/api/me/access', [AccessApi::class, 'me']);
    $r->post('/api/access-requests', [AccessApi::class, 'requestAccess']);
    $r->post('/api/media', [MediaApi::class, 'upload']);
    $r->get('/api/media', [MediaApi::class, 'index']);
    $r->post('/api/media/{media:[A-Za-z0-9_-]+}/delete', [MediaApi::class, 'delete']);
    $r->get('/m/{media:[A-Za-z0-9_-]+}/{variant:[a-z0-9]+}', [MediaApi::class, 'serveOwner']);
    $r->post('/api/inquiries', [InquiryController::class, 'apiSubmit']);
    $r->post('/api/events', [EventsApi::class, 'track'], 'any', ['nocsrf' => true]);

    // ── Staff (WaizEarn dashboard adapter or local shell) ─────────────────
    $r->add('GET|POST', '/api/staff/{action:[a-z0-9_.-]+}', [StaffApi::class, 'handle'], 'main', ['nocsrf' => true]);
    // "Connect Lorcove" in the WaizEarn dashboard: pairing (unsigned, verified by calling WaizEarn back), status and set-up (signed)
    $r->add('GET|POST', '/api/link/{action:[a-z]+}', [LinkApi::class, 'handle'], 'main', ['nocsrf' => true]);
    $r->get('/staff', [StaffShell::class, 'index']);
    $r->post('/staff/login', [StaffShell::class, 'login']);
    $r->post('/staff/logout', [StaffShell::class, 'logout']);

    // ── Occasion modules: wedding.lorcove.com … ───────────────────────────
    $r->get('/', [ModuleController::class, 'landing'], 'module');
    $r->get('/{slug:[A-Za-z0-9][A-Za-z0-9&-]*}/{suffix:invitation|greeting|surprise}', [GuestController::class, 'show'], 'module');
    $r->get('/{slug:[A-Za-z0-9][A-Za-z0-9&-]*}', [GuestController::class, 'bare'], 'module');
    $r->post('/{slug:[A-Za-z0-9][A-Za-z0-9&-]*}/rsvp', [GuestController::class, 'rsvp'], 'module', ['nocsrf' => true]);
    $r->get('/{slug:[A-Za-z0-9][A-Za-z0-9&-]*}/calendar.ics', [GuestController::class, 'ics'], 'module');
    $r->get('/{slug:[A-Za-z0-9][A-Za-z0-9&-]*}/media/{media:[A-Za-z0-9_-]+}/{variant:[a-z0-9]+}', [GuestController::class, 'media'], 'module');
    $r->post('/{slug:[A-Za-z0-9][A-Za-z0-9&-]*}/report', [GuestController::class, 'report'], 'module', ['nocsrf' => true]);
    $r->post('/{slug:[A-Za-z0-9][A-Za-z0-9&-]*}/make', [GuestController::class, 'passOn'], 'module', ['nocsrf' => true]);
    // Fun pages: what the person who opened it chose (sent to its creator), and its own link picture ("Jeo sent a magic").
    $r->post('/{slug:[A-Za-z0-9][A-Za-z0-9&-]*}/answer', [GuestController::class, 'answer'], 'module', ['nocsrf' => true]);
    // …and played together, live: each phone's short poll of its room (Domain\Live)
    $r->post('/{slug:[A-Za-z0-9][A-Za-z0-9&-]*}/live', [GuestController::class, 'live'], 'module', ['nocsrf' => true]);
    $r->get('/{slug:[A-Za-z0-9][A-Za-z0-9&-]*}/picture.jpg', [GuestController::class, 'picture'], 'module');
};
