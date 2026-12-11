<?php
declare(strict_types=1);

namespace Lorcove\Http;

use Lorcove\Core\Request;
use Lorcove\Core\Response;
use Lorcove\Core\Url;
use Lorcove\Domain\Occasions;
use Lorcove\Domain\Sponsors;
use Lorcove\Domain\Templates;

/** Occasion module landing: wedding.lorcove.com, christmas.lorcove.com … */
final class ModuleController extends Controller
{
    public function landing(Request $r): Response
    {
        $key = (string) $r->module;
        $occ = Occasions::get($key);
        $templates = Templates::all($key);
        $page = $this->page($occ['title']);
        $page->description = $occ['lede'];
        $page->canonical = Url::module($key, '/');
        $page->module = $key;
        $page->nav = 'templates';
        $page->bodyClass = 'is-module m-' . $key;
        $page->scripts[] = 'js/gallery.js';
        if ($templates) {
            $dir = Templates::definition($templates[0]['id'])['art']['dir'];
            $page->ogImage = Url::absolute(Url::art("$dir/social-og.jpg"), Url::moduleOrigin($key));
            $page->ogImageWidth = 1200; $page->ogImageHeight = 630;
        }
        return $this->view('pages/module', ['occ' => $occ + ['key' => $key], 'templates' => $templates, 'others' => Occasions::all(), 'sponsor' => Sponsors::forPlacement('gallery')], $page);
    }
}
