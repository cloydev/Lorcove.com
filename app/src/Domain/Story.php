<?php
declare(strict_types=1);

namespace Lorcove\Domain;

/**
 * What happens under the opening film: every page opens in its own way as the guest scrolls to it, something drifts in the
 * air behind it, and something may fly out when it opens. The picture or video of a page plays inside a real 3D scene, and
 * every design has its own: a storybook, an instant camera, an old television, a capiz window, a pocket watch, a theatre, a
 * hot-air balloon. What the pages are made of (their "paper") belongs to the design too.
 *
 * A design comes with its own story ("story" in its definition, then whatever staff set in the dashboard). Every plan gets
 * that. Changing it is Premium, so a draft only keeps what its creator changed (draft.story: look, paper, pages.{block}.{part}).
 */
final class Story
{
    /** How a page opens. "of" is the world it comes from (a heading in the lists), "for" limits one to the blocks it makes sense for. */
    public const OPEN = [
        'veil' => ['label' => 'Bridal veil', 'about' => 'A veil of tulle is lifted', 'of' => 'Wedding'],
        'letter' => ['label' => 'Sealed letter', 'about' => 'The seal breaks and the letter slides out', 'of' => 'Wedding'],
        'turn' => ['label' => 'Turning page', 'about' => 'A page of a book turns over', 'of' => 'Wedding'],
        'popup' => ['label' => 'Pop-up', 'about' => 'It stands up like a pop-up book', 'of' => 'Wedding'],
        'scroll' => ['label' => 'Scroll', 'about' => 'A scroll unrolls', 'of' => 'Wedding'],
        'doors' => ['label' => 'Two doors', 'about' => 'Two gilded doors swing open', 'of' => 'Wedding'],
        'lid' => ['label' => 'Velvet lid', 'about' => 'A velvet lid with a gold medallion is lifted off', 'of' => 'Wedding'],
        'vellum' => ['label' => 'Vellum sheet', 'about' => 'A sheet of vellum is drawn off to the side', 'of' => 'Wedding'],
        'dome' => ['label' => 'Glass dome', 'about' => 'A glass dome is lifted off the page', 'of' => 'Wedding'],
        'petalfall' => ['label' => 'Falling rose petals', 'about' => 'Rose petals cover the page and fall away', 'of' => 'Wedding'],
        'clouds' => ['label' => 'Parting clouds', 'about' => 'Clouds drift apart and the light comes through', 'of' => 'Christening'],
        'sunrise' => ['label' => 'Sunrise', 'about' => 'The sun comes up and takes the night away', 'of' => 'Christening'],
        'candle' => ['label' => 'Baptism candle', 'about' => 'A candle is lit, and its light shows the words', 'of' => 'Christening'],
        'blanket' => ['label' => 'Baby quilt', 'about' => 'A soft quilt is folded back', 'of' => 'Christening'],
        'wings' => ['label' => 'Angel wings', 'about' => 'An angel’s wings open', 'of' => 'Christening'],
        'ribbon' => ['label' => 'Satin ribbon', 'about' => 'A bow comes undone and the wrapping opens', 'of' => 'Birthday'],
        'lift' => ['label' => 'Balloons', 'about' => 'A bunch of balloons brings the card and flies on', 'of' => 'Birthday'],
        'cake' => ['label' => 'Birthday cake', 'about' => 'The candles are blown out and the card rises behind the cake', 'of' => 'Birthday'],
        'pop' => ['label' => 'Bursting balloon', 'about' => 'A big balloon swells and bursts, the card was inside', 'of' => 'Birthday'],
        'lights' => ['label' => 'Lights come on', 'about' => 'The numbers light up one after the other', 'of' => 'Christmas', 'for' => ['countdown']],
        'parcel' => ['label' => 'Tied parcel', 'about' => 'Twine and pine come off and the brown paper unfolds', 'of' => 'Christmas'],
        'blind' => ['label' => 'Bamboo blind', 'about' => 'A bamboo blind is rolled up and warm light comes out', 'of' => 'Christmas'],
        'gates' => ['label' => 'Golden lift doors', 'about' => 'The doors of an old lift slide apart', 'of' => 'New Year'],
        'glow' => ['label' => 'Sky lantern', 'about' => 'A lantern lights up, floats away, and its light shows the words', 'of' => 'New Year'],
        'neon' => ['label' => 'Neon sign', 'about' => 'A neon sign flickers on', 'of' => 'New Year', 'for' => ['signature']],
        'curtain' => ['label' => 'Velvet curtain', 'about' => 'A small velvet curtain is drawn', 'of' => 'Theatre'],
        'ticket' => ['label' => 'Golden ticket', 'about' => 'A ticket is torn and the programme unfolds', 'of' => 'Theatre'],
        'spotlight' => ['label' => 'Spotlight', 'about' => 'A spotlight looks for the words and finds them', 'of' => 'Theatre'],
        'rise' => ['label' => 'Simple', 'about' => 'It rises into view'],
        'prints' => ['label' => 'Photo prints', 'about' => 'Photos drop onto the page one by one', 'of' => 'Photos', 'for' => ['gallery']],
        'cubes' => ['label' => 'Toy blocks', 'about' => 'Wooden blocks tumble into place, a photo on each', 'of' => 'Photos', 'for' => ['gallery']],
        'mobile' => ['label' => 'Baby mobile', 'about' => 'Photos hang from a wooden ring and turn gently', 'of' => 'Photos', 'for' => ['gallery']],
        'line' => ['label' => 'On a string of lights', 'about' => 'Photos hang from small pegs and swing', 'of' => 'Photos', 'for' => ['gallery']],
        'strip' => ['label' => 'Photo booth', 'about' => 'Strips of photos come out of the slot', 'of' => 'Photos', 'for' => ['gallery']],
        'baubles' => ['label' => 'Glass baubles', 'about' => 'Every photo in a glass ball on a pine branch', 'of' => 'Photos', 'for' => ['gallery']],
        'windows' => ['label' => 'City windows', 'about' => 'Windows light up in the night, a photo in each', 'of' => 'Photos', 'for' => ['gallery']],
        'frames' => ['label' => 'Gold frames', 'about' => 'Gold frames on a wall, each with its own light', 'of' => 'Photos', 'for' => ['gallery']],
        'lockets' => ['label' => 'Gold lockets', 'about' => 'Every photo in an oval gold locket that swings on its ring', 'of' => 'Photos', 'for' => ['gallery']],
        'cameos' => ['label' => 'Rose-gold cameos', 'about' => 'Every photo in a round rose-gold cameo with pearls', 'of' => 'Photos', 'for' => ['gallery']],
        'book' => ['label' => 'The 3D scene', 'about' => 'The scene you chose opens and the video plays in it', 'for' => ['film']],
    ];
    /** What drifts behind a page while it is read. */
    public const AIR = ['none' => 'Nothing', 'petals' => 'Falling petals', 'lights' => 'Soft lights', 'sparkle' => 'Golden dust', 'hearts' => 'Floating hearts', 'butterflies' => 'Butterflies', 'snow' => 'Snow', 'fireflies' => 'Fireflies', 'confetti' => 'Confetti', 'balloons' => 'Balloons', 'lanterns' => 'Sky lanterns', 'feathers' => 'White feathers', 'bubbles' => 'Soap bubbles', 'roses' => 'Rose petals'];
    /** What flies out of a page when it opens. */
    public const BURST = ['none' => 'Nothing', 'birds' => 'White doves', 'butterflies' => 'Butterflies', 'petals' => 'Petals', 'hearts' => 'Hearts', 'confetti' => 'Confetti', 'sparkle' => 'Golden sparks', 'balloons' => 'Balloons', 'lanterns' => 'Sky lanterns', 'fireworks' => 'Fireworks', 'feathers' => 'White feathers', 'bubbles' => 'Soap bubbles', 'roses' => 'Rose petals', 'streamers' => 'Paper streamers', 'photos' => 'Little photos', 'stars' => 'Golden stars'];
    /** The scene the photo or video plays in. Its 3D films are in public/assets/art/storybook (the books) and art/sets/<set>. */
    public const LOOK = [
        'ivory' => ['label' => 'Storybook, ivory and gold', 'swatch' => ['#efe6d3', '#c9a14a']], 'lilac' => ['label' => 'Storybook, lilac', 'swatch' => ['#a88be0', '#d9b65c']], 'coral' => ['label' => 'Storybook, coral', 'swatch' => ['#ee7a66', '#f0cf7a']],
        'crimson' => ['label' => 'Storybook, crimson', 'swatch' => ['#a41e2c', '#e6c46a']], 'midnight' => ['label' => 'Storybook, midnight blue', 'swatch' => ['#27316b', '#e6c46a']],
        'camera' => ['label' => 'Instant camera', 'swatch' => ['#9c7bf2', '#f6f1ff'], 'set' => 'camera'], 'tv' => ['label' => 'Party television', 'swatch' => ['#f2472c', '#ffe9c7'], 'set' => 'tv'], 'capiz' => ['label' => 'Capiz window', 'swatch' => ['#5b3217', '#ffc877'], 'set' => 'capiz'],
        'watch' => ['label' => 'Gold pocket watch', 'swatch' => ['#1b2266', '#eac676'], 'set' => 'watch'], 'theatre' => ['label' => 'Velvet theatre', 'swatch' => ['#a1111f', '#ecc877'], 'set' => 'theatre'], 'hotair' => ['label' => 'Hot-air balloon', 'swatch' => ['#7fb0ff', '#ffd3cf'], 'set' => 'hotair'],
        'gilt' => ['label' => 'Gilded frame by candlelight', 'swatch' => ['#141a3c', '#e2c07a'], 'set' => 'gilt'],
        'vanity' => ['label' => 'Bridal vanity mirror', 'swatch' => ['#f6dcd6', '#c98f78'], 'set' => 'vanity'],
    ];
    /** What the pages are made of. Their looks are in public/assets/css/papers.css. */
    public const PAPER = [
        'ivory' => ['label' => 'Ivory with gold lines', 'swatch' => ['#fffdf8', '#c9a14a']], 'cloud' => ['label' => 'Soft cloud with a satin bow', 'swatch' => ['#ffffff', '#8cb6ff']], 'pearl' => ['label' => 'Pearl glass', 'swatch' => ['#f3ecff', '#b79bff']],
        'party' => ['label' => 'Candy stripes', 'swatch' => ['#fffdf8', '#f2472c']], 'kraft' => ['label' => 'Handmade paper with red stitches', 'swatch' => ['#efe2c8', '#b3262a']], 'night' => ['label' => 'Night blue with gold foil', 'swatch' => ['#161047', '#e9c477']], 'playbill' => ['label' => 'Theatre programme', 'swatch' => ['#fbf1dc', '#8e1022']],
        'velvet' => ['label' => 'Midnight velvet with gold', 'swatch' => ['#141a3c', '#e2c07a']],
        'blush' => ['label' => 'Blush cotton with rose gold', 'swatch' => ['#fdf3f1', '#c98f78']],
    ];
    private const PARTS = ['open' => self::OPEN, 'air' => self::AIR, 'burst' => self::BURST];
    private const BY_TYPE = ['names' => 'doors', 'message' => 'letter', 'countdown' => 'popup', 'details' => 'turn', 'gallery' => 'prints', 'rsvp' => 'scroll', 'signature' => 'rise', 'film' => 'book'];
    private const BY_OCCASION = ['wedding' => ['ivory', 'petals', 'birds'], 'christening' => ['ivory', 'lights', 'birds'], 'birthday' => ['lilac', 'confetti', 'balloons'], 'christmas' => ['crimson', 'snow', 'sparkle'], 'newyear' => ['midnight', 'sparkle', 'fireworks'], 'holidays' => ['crimson', 'snow', 'sparkle']];

    /** The scenes whose film is here. One without its film would be an empty table, so only these can be chosen or shown. */
    public static function looks(): array
    {
        static $have = null;
        $there = function (array $v, string $id): bool { // both shapes, and where the paper lies in them
            $dir = LC_PUBLIC . '/assets/art/' . (isset($v['set']) ? "sets/{$v['set']}" : 'storybook'); $film = 'film' . (isset($v['set']) || $id === 'ivory' ? '' : "-$id");
            return is_file("$dir/film--portrait.json") && is_file("$dir/film--landscape.json") && is_file("$dir/$film--portrait--720.mp4") && is_file("$dir/$film--landscape--1440.mp4");
        };
        return $have ??= array_filter(self::LOOK, $there, ARRAY_FILTER_USE_BOTH) ?: ['ivory' => self::LOOK['ivory']];
    }

    /** Every block that is a page of the story, in order, also the ones inside tabs. @return array<string, array> id => block */
    public static function blocks(array $def): array
    {
        $out = [];
        foreach ($def['blocks'] ?? [] as $b) {
            if (($b['type'] ?? '') === 'tabs') { foreach ($b['tabs'] as $tab) foreach ($tab['blocks'] as $c) if (isset($c['id'])) $out[$c['id']] = $c + ['tab' => (string) ($tab['label'] ?? '')]; }
            elseif (isset($b['id'], self::BY_TYPE[$b['type']])) $out[$b['id']] = $b;
        }
        return $out;
    }

    /** May this block open that way? */
    public static function fits(string $part, string $id, array $block): bool
    {
        $it = self::PARTS[$part][$id] ?? null;
        if ($it === null) return false;
        if ($part !== 'open') return true;
        return isset($it['for']) ? in_array($block['type'], $it['for'], true) : $block['type'] !== 'film';
    }

    /** The story a design comes with: its definition, completed, with what staff set in the dashboard on top. */
    public static function defaults(array $def): array
    {
        [$look, $air, $burst] = self::BY_OCCASION[$def['occasion'] ?? ''] ?? ['ivory', 'lights', 'sparkle'];
        $own = (array) ($def['story'] ?? []); $set = (array) ($def['storySet'] ?? []);
        $pick = fn(?string $x, string $else): string => isset(self::looks()[$x]) ? $x : $else;
        $out = ['look' => $pick($set['look'] ?? null, $pick($own['look'] ?? null, $pick($look, 'ivory'))), 'paper' => 'ivory', 'pages' => []];
        foreach ([$set['paper'] ?? null, $own['paper'] ?? null] as $x) if (is_string($x) && isset(self::PAPER[$x])) { $out['paper'] = $x; break; }
        foreach (self::blocks($def) as $id => $b) {
            $page = ['open' => self::BY_TYPE[$b['type']], 'air' => $air, 'burst' => $b['type'] === 'film' ? $burst : 'none'];
            foreach ([$own['pages'][$id] ?? [], $set['pages'][$id] ?? []] as $src) foreach (['open', 'air', 'burst'] as $part) if (is_string($src[$part] ?? null) && self::fits($part, $src[$part], $b)) $page[$part] = $src[$part];
            $out['pages'][$id] = $page;
        }
        return $out;
    }

    /** Only what the creator changed, and only what exists. */
    public static function sanitize(array $def, mixed $in): array
    {
        $std = self::defaults($def); $in = is_array($in) ? $in : [];
        $out = ['look' => null, 'paper' => null, 'pages' => []];
        if (is_string($in['look'] ?? null) && isset(self::looks()[$in['look']]) && $in['look'] !== $std['look']) $out['look'] = $in['look'];
        if (is_string($in['paper'] ?? null) && isset(self::PAPER[$in['paper']]) && $in['paper'] !== $std['paper']) $out['paper'] = $in['paper'];
        foreach (self::blocks($def) as $id => $b) foreach (['open', 'air', 'burst'] as $part) {
            $v = is_array($in['pages'] ?? null) && is_array($in['pages'][$id] ?? null) ? ($in['pages'][$id][$part] ?? null) : null;
            if (is_string($v) && $v !== $std['pages'][$id][$part] && self::fits($part, $v, $b)) $out['pages'][$id][$part] = $v;
        }
        return $out;
    }

    public static function changed(array $story): bool { return !empty($story['look']) || !empty($story['paper']) || !empty($story['pages']); }

    /** The story a page shows: the design's own with the creator's changes. */
    public static function resolve(array $def, array $draft): array
    {
        $out = self::defaults($def); $mine = (array) ($draft['story'] ?? []);
        if (isset(self::looks()[$mine['look'] ?? ''])) $out['look'] = $mine['look'];
        if (isset(self::PAPER[$mine['paper'] ?? ''])) $out['paper'] = $mine['paper'];
        foreach ((array) ($mine['pages'] ?? []) as $id => $parts) if (isset($out['pages'][$id])) $out['pages'][$id] = array_merge($out['pages'][$id], array_intersect_key((array) $parts, $out['pages'][$id]));
        return $out;
    }

    /** data-* attributes of a page's section. */
    public static function attrs(array $story, array $block): string
    {
        $p = $story['pages'][$block['id'] ?? ''] ?? null;
        return $p ? ' data-page="' . e($block['id']) . '" data-open="' . e($p['open']) . '" data-air="' . e($p['air']) . '" data-burst="' . e($p['burst']) . '"' : '';
    }

    /** The choices a creator (Premium) or staff see. */
    public static function catalogue(): array
    {
        $list = fn(array $x) => array_map(fn($id, $v) => ['id' => $id] + (is_array($v) ? $v : ['label' => $v]), array_keys($x), $x);
        return ['open' => $list(self::OPEN), 'air' => $list(self::AIR), 'burst' => $list(self::BURST), 'look' => array_map(fn($x) => $x + ['art' => \Lorcove\Core\Url::art((isset($x['set']) ? "sets/{$x['set']}/" : 'storybook/') . 'poster' . (isset($x['set']) || $x['id'] === 'ivory' ? '' : "-{$x['id']}") . '--portrait--360.webp')], $list(self::looks())), 'paper' => $list(self::PAPER)];
    }

    /** A page's name in the editor and the dashboard. */
    public static function pageName(array $block): string
    {
        $name = $block['page'] ?? ['names' => 'Names', 'message' => 'Message', 'film' => 'Video', 'countdown' => 'Countdown', 'details' => 'Details', 'gallery' => 'Photos', 'rsvp' => 'Replies', 'signature' => 'Last page'][$block['type']] ?? ucfirst($block['id']);
        return ($block['tab'] ?? '') !== '' ? "{$block['tab']}: $name" : $name; // two holidays on one page: "Christmas: Countdown"
    }

    /**
     * The scene a photo or video plays in, as the scene player needs it: the same shape as a design, with the pictures of
     * one look. Its words and its picture are put on the paper by the page (renderer/story.js), exactly where the 3D scene
     * says they are. Definitions: app/story/<set>.json.
     */
    public static function scene(string $look): array
    {
        static $known = [];
        $set = self::LOOK[$look]['set'] ?? 'book';
        if (isset($known[$set])) return $known[$set];
        $dir = $set === 'book' ? 'storybook' : "sets/$set"; $src = [LC_APP . "/story/$set.json", LC_PUBLIC . "/assets/art/$dir/film--portrait.json", LC_PUBLIC . "/assets/art/$dir/film--landscape.json"];
        $file = LC_STORAGE . "/cache/scene-$set-" . \Lorcove\Core\Assets::build() . '-' . substr(md5(implode('|', array_map(fn($x) => (string) @filemtime($x), $src))), 0, 8) . '.json'; // a new film or a changed definition is read again
        if (!is_file($file) || !($def = json_decode((string) file_get_contents($file), true))) {
            $def = json_decode((string) file_get_contents(LC_APP . "/story/$set.json"), true, 64, JSON_THROW_ON_ERROR);
            foreach (['portrait' => [360, 720, 1080], 'landscape' => [960, 1920]] as $aspect => $widths) {
                $motion = json_decode((string) file_get_contents(LC_PUBLIC . "/assets/art/$dir/film--$aspect.json"), true, 64, JSON_THROW_ON_ERROR);
                $def = Templates::place($def, $aspect, $motion);
                $def['scene']['film']['fps'] = $motion['fps'];
                $def['scene'][$aspect] = ['widths' => $widths];
            }
            foreach (glob(LC_STORAGE . "/cache/scene-$set-*.json") ?: [] as $old) @unlink($old);
            @file_put_contents($file, json_encode($def));
        }
        return $known[$set] = array_intersect_key($def, array_flip(['id', 'fields', 'variants', 'scene', 'play'])) + ['art' => ['base' => \Lorcove\Core\Url::art("$dir/"), 'stageBg' => $def['table'] ?? '#d9cbb2', 'stageInk' => '#ffffff', 'alt' => $def['alt'] ?? 'A storybook'], 'tones' => $def['tones'] ?? []];
    }

    /** Every scene that can be chosen, for the editor: set id => definition. */
    public static function scenes(): array
    {
        $out = []; foreach (self::looks() as $id => $v) $out[$v['set'] ?? 'book'] ??= self::scene($id);
        return $out;
    }
}
