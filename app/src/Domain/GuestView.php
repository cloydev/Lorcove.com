<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use DateTimeImmutable;
use DateTimeZone;
use Lorcove\Core\Clock;
use Lorcove\Core\Crypto;
use Lorcove\Core\DB;
use Lorcove\Core\Url;

/**
 * Builds what a guest may see. Hidden sections and hidden venues are removed
 * here, before anything reaches markup, JSON, share tags, calendar files or maps.
 */
final class GuestView
{
    /** Draft reduced to public, visible content. */
    public static function publicDraft(array $def, array $draft): array
    {
        $out = $draft;
        $hiddenSections = array_keys(array_filter($draft['sections'] ?? [], fn($v) => !$v));
        foreach ($def['fields'] as $f) {
            $id = $f['id'];
            if (isset($f['section']) && in_array($f['section'], $hiddenSections, true)) { unset($out['fields'][$id]); continue; }
            if ($f['type'] === 'venue' && !empty($out['fields'][$id]['hidden'])) $out['fields'][$id] = ['hidden' => true];
        }
        unset($out['link']['slug']);
        if (!empty($out['rsvp'])) $out['rsvp'] = array_intersect_key($out['rsvp'], array_flip(['enabled', 'deadline', 'maxParty', 'contact']));
        return $out;
    }

    /** Media lookups for the renderer: stock items by id, uploads as same-origin guest URLs. */
    public static function media(array $def, array $draft, ?array $link, ?string $base = null): array
    {
        $stock = [];
        $uploads = [];
        foreach ($def['fields'] as $f) {
            $vals = match ($f['type']) {
                'media', 'audio' => [$draft['fields'][$f['id']] ?? null],
                'gallery' => $draft['fields'][$f['id']] ?? [],
                default => [],
            };
            foreach ($vals as $v) {
                if (!is_array($v)) continue;
                if (($v['source'] ?? '') === 'stock' && ($row = Stock::get((string) $v['id']))) $stock[$v['id']] = Stock::client($row);
                if (($v['source'] ?? '') === 'upload') {
                    $m = DB::one("SELECT * FROM media WHERE public_id = :p AND status = 'ready'", ['p' => $v['id']]);
                    if (!$m) continue;
                    $uploads[$v['id']] = Media::client($m, $link, $base);
                }
            }
        }
        return ['stock' => $stock, 'uploads' => $uploads];
    }

    /** Payload embedded in the guest page. */
    public static function payload(array $def, array $draft, ?array $link, array $extra = []): array
    {
        $public = self::publicDraft($def, $draft);
        return [
            'template' => Templates::client($def),
            'draft' => $public,
            'media' => self::media($def, $public, $link, $extra['mediaBase'] ?? null),
            'serverNow' => Clock::ms(),
            'story' => Story::resolve($def, $public),
            'book' => array_filter(Story::blocks($def), fn($b) => $b['type'] === 'film') ? Story::scene(Story::resolve($def, $public)['look']) : null, // the scene of its video page
            'link' => $link ? ['url' => Links::url($link), 'slug' => $link['slug'], 'occasion' => $link['occasion']] : null,
        ] + $extra;
    }

    /**
     * The words under the picture when a link is pasted in Messenger, Facebook or Viber. They say who it is from, which is
     * in the link itself anyway, so it reads like a message from a friend and not like an advert. A creator who would
     * rather keep names out of it can (link.private).
     */
    public static function shareMeta(array $def, array $draft): array
    {
        $occ = $def['occasion'] ?? ''; $f = $draft['fields']; $one = fn(string $k): string => mb_strimwidth(trim((string) ($f[$k] ?? '')), 0, 40, '…');
        $names = empty($draft['link']['private']);
        if ($occ === 'wedding') {
            $both = $one('partnerOne') !== '' && $one('partnerTwo') !== '' && $names;
            return ['title' => $both ? $one('partnerOne') . ' & ' . $one('partnerTwo') . ' are getting married 💍' : 'You’re invited to a wedding 💍', 'description' => 'You have an invitation. Tap to open it.'];
        }
        if ($occ === 'fun') { // "Jeo sent a magic": who sent it, in the owner's own words
            $c = Play::cast($draft); $from = $names ? mb_strimwidth($c['from'], 0, 40, '…') : ''; $to = $names ? mb_strimwidth($c['to'], 0, 40, '…') : '';
            return ['title' => $from !== '' ? "$from sent a magic ✨" : 'Someone sent you a magic ✨', 'description' => ($to !== '' ? "For $to. " : '') . 'Tap to open it. It is waiting for you 💌'];
        }
        if ($occ === 'christening') return ['title' => $names && $one('childName') !== '' ? 'You’re invited to ' . $one('childName') . '’s christening 🕊️' : 'You’re invited to a christening 🕊️', 'description' => 'You have an invitation. Tap to open it.'];
        [$what, $sign] = ['birthday' => ['birthday surprise', '🎂'], 'christmas' => ['Christmas surprise', '🎄'], 'newyear' => ['New Year surprise', '🎆'], 'holidays' => ['holiday surprise', '🎁']][$occ] ?? ['surprise', '💌'];
        $from = $names ? $one('sender') : ''; $to = $names ? $one('recipient') : '';
        return ['title' => $from !== '' ? "$from sent you a $what $sign" : ($to !== '' ? "A $what for $to $sign" : "You have a $what $sign"), 'description' => ($to !== '' ? "For $to. " : '') . 'It is waiting for you. Tap to open it 💌'];
    }

    /** Server-side countdown text for the first paint and no-JS readers. */
    public static function countdownText(?array $cd): ?array
    {
        if (!$cd || empty($cd['utc'])) return null;
        $target = new DateTimeImmutable($cd['utc']);
        $diff = $target->getTimestamp() - Clock::ts();
        $local = $target->setTimezone(new DateTimeZone($cd['tz']));
        return [
            'passed' => $diff <= 0,
            'days' => max(0, intdiv($diff, 86400)),
            'when' => $local->format('l, F j, Y · g:i A'),
            'zone' => str_replace('_', ' ', substr((string) strrchr('/' . $cd['tz'], '/'), 1)),
            'label' => $cd['label'] ?? '',
        ];
    }

    /** Cookie-less CSRF for guest forms: HMAC of link id and day, valid for 2 days. */
    public static function formToken(int $linkId, ?int $dayOffset = 0): string
    {
        $day = intdiv(Clock::ts(), 86400) - (int) $dayOffset;
        return $day . '.' . Crypto::sign('guest-form', $linkId . '|' . $day);
    }

    public static function checkFormToken(int $linkId, string $token): bool
    {
        [$day, $sig] = array_pad(explode('.', $token, 2), 2, '');
        $today = intdiv(Clock::ts(), 86400);
        if (!ctype_digit($day) || $today - (int) $day > 1 || (int) $day > $today) return false;
        return Crypto::verify('guest-form', $linkId . '|' . $day, $sig);
    }
}
