<?php
declare(strict_types=1);

namespace Lorcove\Http;

use Lorcove\Core\Clock;
use Lorcove\Core\Config;
use Lorcove\Core\DB;
use Lorcove\Core\Request;
use Lorcove\Core\Response;
use Lorcove\Core\Url;
use Lorcove\Domain\Occasions;
use Lorcove\Domain\Plans;
use Lorcove\Domain\Sponsors;
use Lorcove\Domain\Templates;

final class PageController extends Controller
{
    /** The design shown in the hero, and the one "Create my link" on the home page makes. */
    private const HERO = 'lilac-wishes';

    public function home(Request $r): Response
    {
        $page = $this->page('Lorcove · Make every invite feel personal', 'home');
        $page->title = 'Lorcove · Make every invite feel personal';
        $page->canonical = Url::main('/');
        $page->ogImage = Url::absolute(Url::asset('brand/share.jpg'));
        $page->ogImageWidth = 1200; $page->ogImageHeight = 630;
        $page->styles[] = 'css/quick.css';
        array_push($page->scripts, 'js/gallery.js', 'js/find.js', 'js/home.js');
        $all = Templates::all();
        $lead = array_values(array_filter($all, fn($t) => $t['id'] === self::HERO))[0] ?? $all[0];
        $def = Templates::definition($lead['id']);
        return $this->view('pages/home', [
            'templates' => $all, 'occasions' => Occasions::all(), 'sponsor' => Sponsors::forPlacement('gallery'),
            'hero' => $lead + ['dir' => $def['art']['dir'], 'film' => $def['scene']['film']['width']['landscape'] ?? 1440],
        ], $page);
    }

    public function about(Request $r): Response
    {
        $page = $this->page('About Lorcove', 'about');
        $page->description = 'Lorcove is a small studio in the Philippines that films envelopes, lanterns and gift boxes opening with your name inside.';
        return $this->view('pages/about', ['occasions' => Occasions::all(), 'templates' => Templates::all()], $page);
    }

    public function custom(Request $r): Response
    {
        $page = $this->page('Custom design', 'custom');
        $page->description = 'An invitation made only for you, online for a full year. Tell us about your day and we answer with an idea and a price.';
        $page->scripts[] = 'js/forms.js';
        return $this->view('pages/custom', ['occasions' => Occasions::all(), 'errors' => [], 'old' => []], $page);
    }

    public function contact(Request $r): Response
    {
        $page = $this->page('Contact', 'contact');
        return $this->view('pages/contact', ['social' => self::social()], $page);
    }

    public function pricing(Request $r): Response
    {
        $page = $this->page('Pricing', 'pricing');
        $page->description = 'Every design is free with your name and photos. Premium adds your own link, words, colors and music; Studio adds every look of every design.';
        $page->scripts[] = 'js/pricing.js';
        return $this->view('pages/pricing', ['plans' => Plans::catalog()], $page);
    }

    public function help(Request $r): Response
    {
        $page = $this->page('Help', 'help');
        return $this->view('pages/help', [], $page);
    }

    public function privacy(Request $r): Response { return $this->view('pages/privacy', [], $this->page('Privacy')); }
    public function terms(Request $r): Response { return $this->view('pages/terms', [], $this->page('Terms of use')); }
    public function rights(Request $r): Response { return $this->view('pages/rights', [], $this->page('Rights, reports & removal')); }

    public function health(Request $r): Response
    {
        $db = false;
        try { $db = DB::value('SELECT 1') == 1; } catch (\Throwable) {}
        return Response::json(['ok' => $db, 'db' => $db, 'time' => Clock::now()->format(DATE_ATOM), 'env' => Config::str('app.env')], $db ? 200 : 503);
    }

    public function time(Request $r): Response
    {
        return Response::json(['now' => Clock::ms()], 200, ['Cache-Control' => 'no-store']);
    }

    public function robots(Request $r): Response
    {
        if ($r->module !== null) {
            // Guest pages are private-by-link: never indexed. Occasion landings may be.
            return Response::text("User-agent: *\nAllow: /\$\nDisallow: /\n");
        }
        return Response::text("User-agent: *\nDisallow: /api/\nDisallow: /studio\nDisallow: /edit/\nDisallow: /create/\nDisallow: /g/\nDisallow: /staff\nSitemap: " . Url::main('/sitemap.xml') . "\n");
    }

    public function sitemap(Request $r): Response
    {
        $urls = ['/', '/templates', '/pricing', '/about', '/custom', '/contact', '/help'];
        $xml = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';
        foreach ($urls as $u) $xml .= '<url><loc>' . e(Url::main($u)) . '</loc></url>';
        foreach (Templates::all() as $t) $xml .= '<url><loc>' . e(Url::main('/templates/' . $t['id'])) . '</loc></url>';
        foreach (Occasions::all() as $k => $o) $xml .= '<url><loc>' . e(Url::module($k, '/')) . '</loc></url>';
        return Response::text($xml . '</urlset>', 200, 'application/xml; charset=utf-8');
    }

    public function manifest(Request $r): Response
    {
        return Response::json([
            'name' => 'Lorcove', 'short_name' => 'Lorcove', 'start_url' => Url::base() . '/', 'display' => 'standalone',
            'background_color' => '#FAFAFE', 'theme_color' => '#6F31EC',
            'icons' => [
                ['src' => Url::asset('brand/icon-192.png'), 'sizes' => '192x192', 'type' => 'image/png'],
                ['src' => Url::asset('brand/icon-512.png'), 'sizes' => '512x512', 'type' => 'image/png'],
                ['src' => Url::asset('brand/icon-512.png'), 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'maskable'],
            ],
        ], 200, ['Content-Type' => 'application/manifest+json', 'Cache-Control' => 'public, max-age=86400']);
    }

    public static function social(): array
    {
        return array_filter([
            'facebook' => Url::safeExternal(Config::str('social.facebook'), ['facebook.com', 'fb.com']),
            'messenger' => Url::safeExternal(Config::str('social.messenger'), ['m.me', 'messenger.com', 'facebook.com']),
            'instagram' => Url::safeExternal(Config::str('social.instagram'), ['instagram.com']),
        ]);
    }
}
