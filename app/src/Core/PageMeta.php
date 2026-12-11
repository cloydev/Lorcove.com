<?php
declare(strict_types=1);

namespace Lorcove\Core;

/** Everything a layout needs for <head>, body classes and script loading. */
final class PageMeta
{
    public string $title = 'Lorcove · Animated invitations & greetings';
    public string $description = 'Animated invitations and greetings, made to share. Pick a design, put your name on it and send the link. Free to start.';
    public ?string $canonical = null;
    public bool $noindex = false;
    public ?string $ogTitle = null;
    public ?string $ogDescription = null;
    public ?string $ogImage = null;
    public ?int $ogImageWidth = null;
    public ?int $ogImageHeight = null;
    public string $ogType = 'website';
    public string $bodyClass = '';
    public string $nav = '';
    public string $themeColor = '#FAFAFE';
    /** @var string[] stylesheet asset paths (relative to /assets) */
    public array $styles = ['css/fonts.css', 'css/base.css', 'css/site.css'];
    /** @var string[] module entry points (relative to /assets) */
    public array $scripts = ['js/site.js'];
    /** @var array<int, array{href:string, as:string, type?:string, media?:string, imagesrcset?:string, imagesizes?:string, fetchpriority?:string}> */
    public array $preloads = [];
    /** @var array<string, mixed> JSON blocks emitted as <script type="application/json" id=…> */
    public array $data = [];
    public array $extraHead = [];
    public bool $showSponsorFooter = true;
    public ?string $module = null;
    public bool $googleSignIn = false;
    /** The logo intro on the first site page of a visit (partials/intro.php). Off where it would only be in the way. */
    public bool $intro = true;

    public function title(string $t, bool $suffix = true): self { $this->title = $suffix ? $t . ' · Lorcove' : $t; return $this; }
}
