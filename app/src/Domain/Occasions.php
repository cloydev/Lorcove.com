<?php
declare(strict_types=1);

namespace Lorcove\Domain;

/**
 * Occasion modules. Each one is served from its own subdomain
 * (wedding.lorcove.com …) and owns the published pages for that occasion:
 *   wedding.lorcove.com/Jeo-&-Ghelee/invitation
 *   christmas.lorcove.com/For-Ghelee/greeting
 *   fun.lorcove.com/Jeo-&-Ghelee/surprise   (kind 'play': interactive pages, see Play)
 * Adding an occasion = one entry here + its templates.
 */
final class Occasions
{
    private const LIST = [
        'wedding' => [
            'subdomain' => 'wedding', 'label' => 'Wedding', 'kind' => 'invitation', 'suffix' => 'invitation',
            'title' => 'Wedding invitations that open by themselves', 'icon' => 'wedding', 'order' => 5,
            'lede' => 'A bow comes undone and your names are inside. Then everything your guests need: date, place, map, calendar and RSVP.',
            'accent' => '#1c5a47', 'tint' => '#dfeee6', 'countdown' => false, 'event' => true,
        ],
        'christening' => [
            'subdomain' => 'christening', 'label' => 'Christening', 'kind' => 'invitation', 'suffix' => 'invitation',
            'title' => 'Christening invitations for your little one', 'icon' => 'christening', 'order' => 6,
            'lede' => 'The sun rises over soft clouds and a card shows your child’s name and photo, with the church, the godparents and the reception.',
            'accent' => '#2a66c4', 'tint' => '#dcebff', 'countdown' => false, 'event' => true,
        ],
        'birthday' => [
            'subdomain' => 'birthday', 'label' => 'Birthday', 'kind' => 'greeting', 'suffix' => 'greeting',
            'title' => 'Birthday greetings they will open twice', 'icon' => 'birthday', 'order' => 1,
            'lede' => 'An envelope opens or a gift box pops, and the card inside has your name and your photo on it.',
            'accent' => '#6a2be2', 'tint' => '#e9ddff', 'countdown' => false, 'event' => false,
        ],
        'christmas' => [
            'subdomain' => 'christmas', 'label' => 'Christmas', 'kind' => 'greeting', 'suffix' => 'greeting',
            'title' => 'Christmas greetings from home', 'icon' => 'christmas', 'order' => 2,
            'lede' => 'A capiz parol lights up, the card turns to your words, and the page counts down to Christmas wherever your family is.',
            'accent' => '#0b6a59', 'tint' => '#d6f0e7', 'countdown' => true, 'event' => false,
        ],
        'newyear' => [
            'subdomain' => 'newyear', 'label' => 'New Year', 'kind' => 'greeting', 'suffix' => 'greeting',
            'title' => 'New Year greetings for the first minute', 'icon' => 'new-year', 'order' => 3,
            'lede' => 'A paper lantern is lit on a moonlit bay, fireworks open over the water, and the page counts down to midnight.',
            'accent' => '#4b37b5', 'tint' => '#dfdafc', 'countdown' => true, 'event' => false,
        ],
        'holidays' => [
            'subdomain' => 'holidays', 'label' => 'Christmas & New Year', 'kind' => 'greeting', 'suffix' => 'greeting',
            'title' => 'Christmas and New Year in one greeting', 'icon' => 'dual-holiday', 'order' => 4,
            'lede' => 'One card for both days, each with its own words and its own countdown.',
            'accent' => '#a3203a', 'tint' => '#ffdfe2', 'countdown' => true, 'event' => false,
        ],
        'fun' => [
            'subdomain' => 'fun', 'label' => 'Fun', 'kind' => 'play', 'suffix' => 'surprise',
            'title' => 'Little surprises for the one you love', 'icon' => 'fun', 'order' => 0,
            'lede' => 'Flowers they have to catch, a date they plan with you, a fight that ends in a kiss. Your names, your photos, one link.',
            'accent' => '#d9405f', 'tint' => '#ffe0e6', 'countdown' => false, 'event' => false,
        ],
    ];

    public static function all(): array
    {
        $list = self::LIST;
        uasort($list, fn($a, $b) => $a['order'] <=> $b['order']);
        return $list;
    }

    public static function get(string $key): ?array { return self::LIST[$key] ?? null; }

    public static function exists(string $key): bool { return isset(self::LIST[$key]); }

    public static function bySubdomain(string $sub): ?string
    {
        foreach (self::LIST as $key => $o) if ($o['subdomain'] === $sub) return $key;
        return null;
    }

    /** Words a published slug may not take on a module host. */
    public static function reservedSlugs(): array
    {
        return ['templates', 'template', 'create', 'api', 'assets', 'media', 'm', 'g', 'edit', 'studio', 'about', 'help', 'admin', 'staff',
            'pricing', 'custom', 'contact', 'privacy', 'terms', 'rights', 'signin', 'signup', 'login', 'logout', 'healthz', 'robots.txt',
            'sitemap.xml', 'favicon.ico', 'www', 'mail', 'invitation', 'greeting', 'surprise', 'rsvp', 'report', 'answer', 'picture.jpg', 'manifest.webmanifest', 'sw.js', 'unlock'];
    }
}
