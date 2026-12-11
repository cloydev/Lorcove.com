<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Clock;
use Lorcove\Core\Config;
use Lorcove\Core\DB;

/** Idempotent seed: safe to run on every deploy. Fixtures are created only outside production. */
final class Seeder
{
    public static function run(): array
    {
        $log = [];
        $now = Clock::sql();

        // Templates and immutable versions. A changed definition becomes a new version; old ones stay
        // so published pages keep rendering exactly as approved.
        $order = array_flip(['flowers-for-you', 'date-night', 'kilig-knockout', 'love-claw', 'know-me-show', 'treat-ko', 'sorry-na', 'kilig-scanner', 'basahan-kita', 'asaran-arena', 'mehppy-birthday', 'meme-tayo', 'videoke-para-sayo', 'huli-ka', 'pareho-tayo', 'countdown-champ', 'fly-with-me', 'lilac-wishes', 'birthday-pop', 'paskong-parol', 'midnight-glow', 'sampaguita-vow', 'heirloom-box', 'forever-rose', 'first-light', 'ruby-season']);
        foreach (glob(LC_APP . '/templates/*.json') ?: [] as $file) {
            $def = Templates::compile($file);
            $id = $def['id'];
            $row = DB::one('SELECT * FROM templates WHERE id = :id', ['id' => $id]);
            $latest = $row ? DB::one('SELECT version, checksum FROM template_versions WHERE template_id = :id ORDER BY version DESC LIMIT 1', ['id' => $id]) : null;
            $version = $latest ? (int) $latest['version'] : 0;
            $def['version'] = $version ?: 1;
            $checksum = hash('sha256', json_encode(array_diff_key($def, ['version' => 1])));
            if (!$latest || $latest['checksum'] !== $checksum) {
                $version++;
                $def['version'] = $version;
                if (!$row) {
                    DB::insert('templates', ['id' => $id, 'name' => $def['name'], 'occasion' => $def['occasion'], 'access' => $def['access'], 'status' => 'published',
                        'current_version' => $version, 'sort_order' => $order[$id] ?? 50, 'featured' => 0, 'created_at' => $now, 'updated_at' => $now]);
                }
                DB::insert('template_versions', ['template_id' => $id, 'version' => $version, 'definition' => json_encode($def, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), 'checksum' => $checksum, 'created_at' => $now]);
                DB::update('templates', ['current_version' => $version, 'name' => $def['name'], 'access' => $def['access'], 'occasion' => $def['occasion'], 'updated_at' => $now], ['id' => $id]);
                $log[] = "template $id v$version";
            }
        }

        // The library that comes with Lorcove: pictures rendered from the same 3D scenes (studio3d/library.php). Staff add
        // their own pictures, clips and music in the dashboard; those rows have uploaded_by set and are never touched here.
        $art = fn(string $p) => '/assets/art/' . $p; // stored without the install folder; Url::pub() adds it on output
        $stock = [
            ['photo-star', 'Lit capiz star', 'free', 'christmas,holidays'],
            ['photo-ornaments', 'Glass ornaments and silk', 'free', 'christmas,newyear,holidays'],
            ['photo-lantern', 'Lantern on the bay', 'free', 'newyear,holidays'],
            ['photo-balloons', 'Balloons and confetti', 'free', 'birthday'],
            ['photo-ribbon', 'Glass ribbon', 'premium', 'birthday,newyear'],
            ['photo-flowers', 'Sampaguita and satin', 'free', 'wedding,christening'],
            ['photo-clouds', 'Clouds and golden stars', 'free', 'christening,birthday'],
            ['photo-rings', 'Two gold rings', 'free', 'wedding'],
            ['photo-storybook', 'A storybook and sampaguita', 'free', 'wedding,christening,birthday'],
            ['photo-doves', 'White doves above the clouds', 'free', 'christening,wedding'],
            ['photo-parcel', 'A parcel with a red ribbon', 'free', 'birthday'],
        ];
        $keep = function (string $id, array $files, array $rest) use ($now): void { // staff may rename, re-plan or hide an item: a deploy only refreshes its files
            if (!is_file(LC_PUBLIC . $files['url'])) { DB::exec("UPDATE stock_media SET status = 'hidden' WHERE id = :id", ['id' => $id]); return; }
            $files += ['bytes' => filesize(LC_PUBLIC . $files['url']), 'updated_at' => $now];
            if (DB::value('SELECT 1 FROM stock_media WHERE id = :id', ['id' => $id])) DB::update('stock_media', $files, ['id' => $id]);
            else DB::insert('stock_media', ['id' => $id] + $files + $rest + ['credit' => null, 'approval' => 'approved', 'status' => 'active', 'created_at' => $now]);
        };
        foreach ($stock as $i => [$id, $title, $tier, $occ]) {
            $f = fn(string $size) => $art("library/$id--$size.webp");
            $keep($id, ['url' => $f('720'), 'thumb_url' => $f('square'), 'srcset' => $f('360') . ' 360w, ' . $f('720') . ' 720w, ' . $f('1080') . ' 1080w', 'width' => 720, 'height' => 900],
                ['kind' => 'image', 'title' => $title, 'tier' => $tier, 'occasions' => $occ, 'sort_order' => $i, 'author' => 'Lorcove studio (rendered from our own 3D models)', 'license' => 'Owned by Lorcove; for use inside Lorcove pages']);
        }
        // Short videos for the storybook, made from those pictures (studio3d/clips.php). Designs start with one; staff can give them another.
        $clips = [
            ['clip-wedding', 'Sampaguita and satin', 'wedding'],
            ['clip-christening', 'Clouds and golden light', 'christening'],
            ['clip-birthday', 'Balloons and confetti', 'birthday'],
            ['clip-christmas', 'Parol and ornaments', 'christmas,holidays'],
            ['clip-newyear', 'Lanterns at midnight', 'newyear,holidays'],
        ];
        foreach ($clips as $i => [$id, $title, $occ]) $keep($id, ['url' => $art("library/$id.mp4"), 'poster_url' => $art("library/$id--poster.webp"), 'thumb_url' => $art("library/$id--square.webp"), 'width' => 720, 'height' => 900, 'duration_ms' => 9600],
            ['kind' => 'video', 'title' => $title, 'tier' => 'free', 'occasions' => $occ, 'sort_order' => 50 + $i, 'author' => 'Lorcove studio (made from our own 3D pictures)', 'license' => 'Owned by Lorcove; for use inside Lorcove pages']);
        // Original instrumental cues rendered offline by bin/compose-audio.php (listed only when the file exists).
        $music = [
            ['music-lilac', 'Lilac Wishes, glass keys', 'free', 'birthday'],
            ['music-parcel', 'Birthday Pop, marimba', 'free', 'birthday'],
            ['music-parol', 'Parol Lights, music box and bells', 'free', 'christmas,holidays'],
            ['music-midnight', 'Midnight Glow, warm pads and chimes', 'free', 'newyear,holidays'],
            ['music-noche', 'Noche Buena, strings and bells', 'premium', 'christmas,holidays,newyear'],
            ['music-sampaguita', 'Sampaguita, felt piano', 'premium', 'wedding'],
            ['music-heirloom', 'Heirloom Box, a waltz for felt piano', 'premium', 'wedding'],
            ['music-rose', 'Forever Rose, a music box nocturne', 'premium', 'wedding'],
            ['music-firstlight', 'First Light, lullaby', 'premium', 'christening'],
        ];
        // The Fun designs start with one real couple: a Pexels series by Samson Katt, and short clips from Pexels too. The
        // Pexels License lets us use and change them without credit; we keep the credit anyway (studio3d/fun-stock.php).
        $pexels = 'Pexels License (free to use and to change, no credit needed)';
        $people = [
            ['photo-her-1', 'Her, laughing on the street', 5225494], ['photo-her-2', 'Her, on a summer walk', 5225493], ['photo-her-3', 'Her, looking back', 5225491],
            ['photo-him-1', 'Him, leaning on a rail', 5225509], ['photo-him-2', 'Him, by the bikes', 5225499], ['photo-him-3', 'Him, on a quiet street', 5225500],
        ];
        foreach ($people as $i => [$id, $title, $px]) {
            $f = fn(string $size) => $art("library/$id--$size.webp");
            $keep($id, ['url' => $f('720'), 'thumb_url' => $f('square'), 'srcset' => $f('360') . ' 360w, ' . $f('720') . ' 720w, ' . $f('1080') . ' 1080w', 'width' => 720, 'height' => 900],
                ['kind' => 'image', 'title' => $title, 'tier' => 'free', 'occasions' => 'fun', 'sort_order' => 30 + $i, 'author' => 'Samson Katt (Pexels)', 'license' => $pexels, 'credit' => "Photo: Samson Katt, pexels.com/photo/$px"]);
        }
        $funClips = [
            ['clip-rose-hands', 'A red rose in her hands', 10536904], ['clip-sunset-hands', 'Hands at sunset', 28870907], ['clip-hilltop-walk', 'A walk on the hill', 28870908],
            ['clip-night-drive', 'City lights at night', 31845195], ['clip-hand-in-hand', 'Hand in hand', 3327617], ['clip-beach-sunset', 'The beach at sunset', 9241579],
            ['clip-pillow-fight', 'A pillow fight', 6657832],
        ];
        foreach ($funClips as $i => [$id, $title, $px]) $keep($id, ['url' => $art("library/$id.mp4"), 'poster_url' => $art("library/$id--poster.webp"), 'thumb_url' => $art("library/$id--square.webp"), 'width' => 720, 'height' => 1280, 'duration_ms' => 8000],
            ['kind' => 'video', 'title' => $title, 'tier' => 'free', 'occasions' => 'fun', 'sort_order' => 60 + $i, 'author' => 'Pexels', 'license' => $pexels, 'credit' => "Video: pexels.com/video/$px"]);
        array_push($music, ['music-bloom', 'Flowers for You, plucked strings', 'free', 'fun'], ['music-premiere', 'Date Night, brushed jazz', 'free', 'fun'], ['music-arena', 'Kilig Knockout, arena drums', 'free', 'fun'], ['music-arcade', 'Love Claw, arcade bleeps and bass', 'free', 'fun'], ['music-gameshow', 'The Know-Me Show, the studio band', 'free', 'fun'], ['music-dinner', 'Treat Ko!, candlelit bossa nova', 'free', 'fun'], ['music-rain', 'Sorry Na?, rainy-night piano', 'free', 'fun'], ['music-lab', 'Kilig Scanner, love-lab synths', 'free', 'fun'], ['music-skyline', 'Fly With Me, a night-flight lounge', 'free', 'fun'], ['music-mystic', 'Basahan Kita, fortune-tent strings', 'free', 'fun'], ['music-showdown', 'Asaran Arena, arcade sports funk', 'free', 'fun'], ['music-goats', 'Mehppy Birthday, the goat choir', 'free', 'fun'], ['music-meme', 'Meme Tayo, a goofy pizzicato bop', 'free', 'fun'], ['music-videoke', 'Videoke Para Sa’yo, a cheesy videoke ballad with a key change', 'free', 'fun'], ['music-storm', 'Huli Ka!, a stormy telenovela ballad', 'free', 'fun'], ['music-showtime', 'Pareho Tayo?, a game-show theme', 'free', 'fun'], ['music-countdown', 'Countdown Champ, Auld Lang Syne for a stadium', 'free', 'fun']);
        foreach ($music as $i => [$id, $title, $tier, $occ]) {
            $meta = json_decode((string) @file_get_contents(LC_PUBLIC . "/assets/audio/$id.json"), true) ?: [];
            $keep($id, ['url' => "/assets/audio/$id.m4a", 'duration_ms' => $meta['durationMs'] ?? null],
                ['kind' => 'audio', 'title' => $title, 'tier' => $tier, 'occasions' => $occ, 'sort_order' => 100 + $i, 'author' => 'Lorcove studio (original composition, synthesized offline)', 'license' => 'Owned by Lorcove; no third-party melody or samples']);
        }
        $log[] = 'stock library';

        // Plan catalogue: planned prices only. Nothing in this build can charge money.
        $plans = [
            ['free', 'Free', 'free', 'none', 0, null, 'available', 0, ['Every design, weddings and christenings too', 'Your name and the date on it', 'Your own photos and videos, no account needed', 'Your own link, ready to send']],
            ['premium-weekly', 'Premium Weekly', 'premium', 'week', 299, null, 'planned', 1, ['Choose your own link', 'Your own words, colors, lettering and layout', 'Write “To” with their name, if you like', 'Choose how every page opens, its effects and the music', 'RSVPs, saved drafts and a media library']],
            ['premium-monthly', 'Premium Monthly', 'premium', 'month', 799, 499, 'planned', 2, ['Everything in Premium Weekly', 'Planned first-month price for new accounts', 'Best value for planning an event']],
            ['studio-weekly', 'Studio Weekly', 'studio', 'week', 599, null, 'planned', 3, ['Everything in Premium', 'Every look of every design', 'Candlelight, balloons, sparklers and a midnight finale', 'RSVP spreadsheet and more storage']],
            ['studio-monthly', 'Studio Monthly', 'studio', 'month', 1499, null, 'planned', 4, ['Everything in Studio Weekly', 'For planners and families with several events']],
        ];
        foreach ($plans as [$id, $name, $tier, $interval, $price, $intro, $status, $sortOrder, $hl]) {
            self::upsert('plans', ['id' => $id], ['name' => $name, 'tier' => $tier, 'billing_interval' => $interval, 'price_cents' => $price, 'currency' => 'USD',
                'intro_price_cents' => $intro, 'status' => $status, 'sort_order' => $sortOrder, 'highlights' => json_encode($hl), 'updated_at' => $now, 'created_at' => $now]);
        }
        $free = ['publish', 'names', 'free_media', 'share'];
        $premium = [...$free, 'link', 'premium_templates', 'all_media', 'edit_text', 'sections', 'uploads', 'music', 'drafts', 'timing', 'effects', 'colors', 'layout', 'rsvp', 'event_details'];
        $caps = ['free' => $free, 'premium' => $premium, 'studio' => [...$premium, 'fabric_variants', 'extended_effects', 'rsvp_export', 'storage_plus']];
        DB::exec('DELETE FROM tier_capabilities');
        foreach ($caps as $tier => $list) foreach ($list as $cap) DB::insert('tier_capabilities', ['tier' => $tier, 'capability' => $cap]);
        $log[] = 'plans & capabilities';

        // Hosting policy. Local acceptance gets a clearly labelled example; production waits for the owner.
        if (Settings::get('policy') === null) {
            Settings::set('policy', Config::isProduction()
                ? ['mode' => 'unset']
                : ['mode' => 'example', 'label' => 'Example policy for local testing', 'freeLinkDays' => 90, 'eventLinkDays' => 365, 'customMonths' => 12], 'seeder');
            $log[] = 'hosting policy';
        }
        if (Settings::get('staff.roleMap') === null) Settings::set('staff.roleMap', ['admin' => 'owner', 'manager' => 'support'], 'seeder');
        // The paid-out total appears in production only after an owner approves its meaning in the dashboard.
        if (Settings::get('sponsor.metric') === null) Settings::set('sponsor.metric', ['enabled' => !Config::isProduction(), 'maxAgeHours' => 72, 'approvedBy' => null], 'seeder');

        // WaizEarn sponsorship: validated creative only.
        if (!DB::value("SELECT id FROM sponsor_campaigns WHERE sponsor = 'WaizEarn'")) {
            DB::insert('sponsor_campaigns', [
                'sponsor' => 'WaizEarn', 'name' => 'WaizEarn launch partner',
                'destination_url' => rtrim(Config::str('waizearn.site_url', 'https://waizearn.com'), '/') . '/?utm_source=lorcove&utm_medium=sponsor',
                'logo_url' => $art('sponsor/waizearn--provided.webp'),
                'app_marks' => json_encode([
                    ['name' => 'Learnify', 'logo' => $art('sponsor/learnify--provided.webp')],
                    ['name' => 'Hearnify', 'logo' => $art('sponsor/hearnify--provided.webp')],
                    ['name' => 'PaldEarn', 'logo' => $art('sponsor/paidearn--provided.webp')],
                ]),
                'headline' => 'Earn real rewards with WaizEarn', 'body' => 'Learn, listen and play in WaizEarn apps and redeem your rewards.',
                'cta' => 'Visit WaizEarn.com', 'placements' => 'gallery,footer,studio,greeting_end', 'frequency_cap' => 1, 'show_metric' => 1,
                'starts_at' => $now, 'ends_at' => null, 'status' => 'active', 'created_at' => $now, 'updated_at' => $now,
            ]);
            $log[] = 'sponsor campaign';
        }

        if (!Config::isProduction()) $log = array_merge($log, Fixtures::run());
        return $log;
    }

    public static function upsert(string $table, array $key, array $data): void
    {
        $where = implode(' AND ', array_map(fn($k) => "`$k` = :k_$k", array_keys($key)));
        $params = [];
        foreach ($key as $k => $v) $params["k_$k"] = $v;
        if (DB::value("SELECT 1 FROM `$table` WHERE $where", $params)) {
            unset($data['created_at']);
            DB::update($table, $data, $key);
        } else {
            DB::insert($table, $key + $data);
        }
    }
}
