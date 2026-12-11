<?php
declare(strict_types=1);
/**
 * Service tests on a disposable database (lorcove_test) and a temporary storage folder.
 *   php -d extension=gd tests/run.php [filter]
 * Your development data is never touched.
 */
if (PHP_SAPI !== 'cli') exit;
$tmp = sys_get_temp_dir() . '/lorcove-test-' . getmypid();
foreach (['', '/cache', '/logs', '/sessions', '/mail-outbox', '/uploads', '/media', '/smtp', '/imap'] as $d) @mkdir($tmp . $d, 0700, true);
$smtpPort = random_int(20000, 29999); $imapPort = $smtpPort + 1;
foreach (['APP_ENV' => 'testing', 'APP_URL' => 'https://lorcove.test', 'MODULE_MODE' => 'subdomain', 'APP_DEBUG' => '1', 'DB_NAME' => 'lorcove_test', 'LC_STORAGE_DIR' => $tmp, 'MAIL_TRANSPORT' => 'file',
    'IMAP_ENCRYPTION' => 'none', 'WAIZEARN_PARTNER_URL' => '', 'MAIL_FROM' => 'contact@lorcove.com', 'MAIL_INTERNAL_TO' => 'contact@lorcove.com',
    'GOOGLE_CLIENT_ID' => 'lorcove-test-client.apps.googleusercontent.com'] as $k => $v) putenv("$k=$v");
if (!extension_loaded('gd')) echo "(GD is off: image re-encoding tests use the metadata-stripping path)\n";
require dirname(__DIR__) . '/app/bootstrap.php';

use Lorcove\Core\{Clock, Config, Crypto, DB, HttpError, Migrator, Request, Str, Url};
use Lorcove\Domain\{Access, AudioProbe, Draft, Fit, GuestView, Inquiries, Links, Mail, MailboxSync, Media, Mp4, Play, Projects, Rsvp, Seeder, Settings, SmtpTransport, Sponsors, Stock, Story, Templates, Text, Unlock, Users, Worker};

Config::set('waizearn.partner_url', ''); // never reach out to a real WaizEarn copy from here
$c = Config::get('db');
$root = new PDO('mysql:host=' . DB::hosts()[0] . ";port={$c['port']};charset=utf8mb4", $c['user'], $c['pass'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$root->exec('CREATE DATABASE IF NOT EXISTS lorcove_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
DB::exec('SET FOREIGN_KEY_CHECKS = 0');
foreach (array_column($root->query("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = 'lorcove_test'")->fetchAll(PDO::FETCH_ASSOC), 't') as $t) DB::pdo()->exec("DROP TABLE `$t`");
DB::exec('SET FOREIGN_KEY_CHECKS = 1');
Migrator::run(dirname(__DIR__) . '/database/migrations');
Seeder::run();
// Free uploads go through the pages with ads (Domain\Unlock). Tests that are not about them upload with the pages switched off.
Settings::set('ads.unlock', ['enabled' => false], 'tests');
$gate = function (bool $on, int $perPass = 1, int $wait = 0) { Settings::set('ads.unlock', ['enabled' => $on, 'wait' => $wait, 'perPass' => $perPass], 'tests'); Unlock::reset(); };
$unlock = function (string $kind = 'photo') { $run = Unlock::start($kind, '/edit/test'); for ($k = 1, $n = Unlock::settings()['steps']; $k <= $n; $k++) { Unlock::shown($k); Unlock::advance($run['id'], $k); } };

$filter = $argv[1] ?? '';
$pass = 0; $fail = [];
$test = function (string $name, callable $fn) use (&$pass, &$fail, $filter) {
    if ($filter !== '' && stripos($name, $filter) === false) return;
    Clock::set(null); Users::actAs(null);
    try { $fn(); $pass++; echo "  ok    $name\n"; }
    catch (Throwable $e) { $fail[] = "$name: " . $e->getMessage(); echo "  FAIL  $name\n        " . $e->getMessage() . ' (' . basename($e->getFile()) . ':' . $e->getLine() . ")\n"; }
};
function same(mixed $want, mixed $got, string $what = ''): void { if ($want !== $got) throw new RuntimeException(($what ? "$what: " : '') . 'expected ' . json_encode($want, JSON_UNESCAPED_UNICODE) . ', got ' . json_encode($got, JSON_UNESCAPED_UNICODE)); }
function yes(mixed $v, string $what): void { if (!$v) throw new RuntimeException($what); }
function refused(int $status, callable $fn, ?string $code = null): HttpError
{
    try { $fn(); } catch (HttpError $e) { same($status, $e->status, 'status (' . $e->getMessage() . ')'); if ($code) same($code, $e->errorCode, 'code'); return $e; }
    throw new RuntimeException("expected a $status refusal, nothing was refused");
}
$req = fn(array $headers = []) => new Request('POST', 'lorcove.test', '/', [], [], [], ['REMOTE_ADDR' => '203.0.113.' . random_int(1, 250)] + array_combine(array_map(fn($h) => 'HTTP_' . strtoupper(str_replace('-', '_', $h)), array_keys($headers)), $headers), []);
$at = fn(string $s) => Clock::set(new DateTimeImmutable($s));
$newUser = fn(bool $verified = true) => Users::create('u' . bin2hex(random_bytes(5)) . '@lorcove.test', 'password-123', 'Test Person', null, $verified);
$def = fn(string $id) => Templates::definition($id);
$greet = fn(array $extra = []) => ['fields' => ['sender' => 'Jeo'] + $extra];
$op = fn() => 'op-' . bin2hex(random_bytes(8));
$wedding = ['fields' => ['partnerOne' => 'Jeo', 'partnerTwo' => 'Ghelee', 'ceremony' => ['tz' => 'Asia/Manila', 'local' => '2027-02-14T15:00'], 'ceremonyVenue' => ['name' => 'San Agustin Church', 'address' => 'Intramuros', 'map' => '', 'hidden' => false]]];
$premiumUser = function (int $days = 30, string $tier = 'premium') use ($newUser) { $u = $newUser(); Access::staffGrant((int) $u['id'], $tier, $days, 'staff:test', 'owner', 'test', Crypto::token(8)); return $u; };

echo "Entitlements\n";
$test('no free trial: no trial state, no way to start one, a staff grant still ends to the second', function () use ($newUser, $at) {
    $u = $newUser();
    same(false, array_key_exists('trial', Access::state($u)), 'trial key in the access state');
    same(false, method_exists(Access::class, 'startTrial'), 'Access::startTrial still exists');
    yes(!str_contains((string) file_get_contents(dirname(__DIR__) . '/app/routes.php'), '/api/trials'), 'the /api/trials route is still registered');
    $at('2026-12-01T00:00:00Z'); Access::staffGrant((int) $u['id'], 'premium', 7, 'staff:test', 'owner', 'week', 'wk' . $u['id']);
    $at('2026-12-07T23:59:59Z'); same('premium', Access::tier((int) $u['id']), 'last second');
    $at('2026-12-08T00:00:00Z'); same('free', Access::tier((int) $u['id']), 'day seven'); same('expired', Access::state($u)['status']);
});
$test('overlapping grants: best tier wins, revoking Studio reveals Premium, each needs a reason', function () use ($newUser) {
    $id = (int) $newUser()['id'];
    Access::staffGrant($id, 'premium', 30, 's', 'owner', 'a', 'k1' . $id); $s = Access::staffGrant($id, 'studio', 7, 's', 'owner', 'b', 'k2' . $id);
    same('studio', Access::tier($id)); same(true, Access::can($id, 'rsvp_export'));
    refused(422, fn() => Access::revoke($s, 's', 'owner', ' '));
    Access::revoke($s, 's', 'owner', 'done'); same('premium', Access::tier($id)); same(false, Access::can($id, 'rsvp_export'));
    refused(422, fn() => Access::staffGrant($id, 'studio', 7, 's', 'owner', '', 'k3' . $id));
});
$test('future billing seam: a replayed provider reference grants once', function () use ($newUser) {
    $id = (int) $newUser()['id']; $a = Clock::now();
    same(Access::issueVerified($id, 'premium', $a, $a->modify('+30 days'), 'pay_1' . $id), Access::issueVerified($id, 'premium', $a, $a->modify('+30 days'), 'pay_1' . $id));
    same(1, (int) DB::value("SELECT COUNT(*) FROM entitlement_grants WHERE user_id = :u AND source = 'billing'", ['u' => $id]));
});

echo "Plan rules for drafts\n";
$test('every template starts at its own plan and no higher', function () {
    foreach (Templates::all(null, true) as $t) { $d = Templates::definition($t['id']); same($t['access'], Draft::requiredTier($d, Draft::defaults($d))['tier'], $t['id']); }
});
$test('each premium or Studio control is enforced on the server', function () use ($def) {
    $d = $def('lilac-wishes'); $base = Draft::defaults($d);
    $need = function (array $change) use ($d, $base) { return Draft::requiredTier($d, Draft::sanitize($d, $change, $base))['tier']; };
    same('free', $need(['fields' => ['sender' => 'Ma. Concepción Ñiño']]), 'your name');
    foreach ([['fields' => ['recipient' => 'Lola Remy']], ['fields' => ['greeting' => 'cheers']], ['fields' => ['music' => ['source' => 'none']]], ['fields' => ['music' => ['source' => 'stock', 'id' => 'music-midnight']]], ['fields' => ['message' => 'Mine']], ['fields' => ['message' => '']],
        ['sections' => ['message' => false]], ['effects' => ['motes' => false]], ['theme' => ['palette' => 'night']], ['theme' => ['typography' => 'round']], ['layout' => ['scale' => 1.2]], ['layout' => ['align' => 'center']], ['timing' => ['speed' => 0.75]]] as $ch) same('premium', $need($ch), json_encode($ch));
    same('studio', $need(['effects' => ['bokeh' => true]]), 'a Studio effect');
    foreach (Templates::all(null, true) as $t) { // every look of the 3D film costs what it says, and nothing unknown gets in
        $t = Templates::definition($t['id']); $b = Draft::defaults($t);
        foreach ($t['variants'] ?? [] as $v) foreach ($v['options'] as $o) same($o['id'] === $v['default'] ? 'free' : $o['tier'], Draft::requiredTier($t, Draft::sanitize($t, ['decor' => [$v['id'] => $o['id']]], $b))['tier'], "{$t['id']} {$o['id']}");
        foreach ($t['variants'] ?? [] as $v) same($v['default'], Draft::sanitize($t, ['decor' => [$v['id'] => '"><script>']], $b)['decor'][$v['id']], 'unknown look');
    }
});$test('drafts are data: markup stays text, bad links and foreign media are refused', function () use ($def, $newUser) {
    $d = $def('sampaguita-vow');
    $x = Draft::sanitize($d, ['fields' => ['partnerOne' => "<b>Jeo</b>\u{202E}\x07", 'evil' => 1]]);
    same('<b>Jeo</b>', $x['fields']['partnerOne']); yes(!isset($x['fields']['evil']), 'unknown field kept');
    foreach (['javascript:alert(1)', 'http://maps.google.com/x', 'https://evil.example/maps'] as $m) refused(422, fn() => Draft::sanitize($d, ['fields' => ['ceremonyVenue' => ['name' => 'X', 'map' => $m]]]));
    $owner = (int) $newUser()['id']; $other = (int) $newUser()['id'];
    DB::insert('media', ['public_id' => 'mforeign' . $owner, 'owner_user_id' => $owner, 'kind' => 'image', 'mime' => 'image/webp', 'variants' => '{}', 'status' => 'ready', 'created_at' => Clock::sql()]);
    refused(403, fn() => Draft::sanitize($d, ['fields' => ['couplePhoto' => ['source' => 'upload', 'id' => 'mforeign' . $owner]]], null, $other));
});

$test('junk payloads are cleaned or refused, never a crash', function () {
    $junk = [null, true, 7, -1.5, 'x', '', [], [[]], ['a' => ['b' => []]], [1, 2, 3], ['source' => 'stock'], ['source' => ['x'], 'id' => []], ['source' => 'upload', 'id' => 5, 'focal' => 'mid'], ['tz' => [], 'local' => []], ['name' => [], 'map' => 3], str_repeat('🎄', 5000)];
    $n = 0;
    foreach (Templates::all(null, true) as $t) {
        $d = Templates::definition($t['id']); $base = Draft::defaults($d);
        $try = function (array $in) use ($d, $base, &$n, $t) {
            $n++;
            try { $o = Draft::sanitize($d, $in, $base); Draft::requiredTier($d, $o); Draft::missingRequired($d, $o); json_encode(GuestView::payload($d, $o, null), JSON_THROW_ON_ERROR); GuestView::shareMeta($d, $o); Projects::title($d, $o); Links::suggest($d, $o); }
            catch (HttpError) {} catch (Throwable $e) { throw new RuntimeException($t['id'] . ' ← ' . mb_substr((string) json_encode($in, JSON_PARTIAL_OUTPUT_ON_ERROR), 0, 120) . ' → ' . $e->getMessage() . ' (' . basename($e->getFile()) . ':' . $e->getLine() . ')'); }
        };
        foreach (array_keys($base) as $k) foreach ($junk as $j) $try([$k => $j]);
        foreach ($d['fields'] as $f) foreach ($junk as $j) { $try(['fields' => [$f['id'] => $j]]); if ($f['type'] === 'gallery') $try(['fields' => [$f['id'] => [$j, $j]]]); }
        foreach (['layout' => ['align', 'scale', 'nudge'], 'theme' => ['palette', 'typography'], 'timing' => ['speed'], 'link' => ['slug', 'private'], 'story' => ['look', 'pages'], 'rsvp' => ['enabled', 'deadline', 'maxParty', 'capacity', 'contact']] as $g => $keys) foreach ($keys as $k) foreach ($junk as $j) $try([$g => [$k => $j]]);
        foreach ($d['variants'] ?? [] as $v) foreach ($junk as $j) $try(['decor' => [$v['id'] => $j]]);
        foreach (array_keys(Story::blocks($d)) as $page) foreach ($junk as $j) { $try(['story' => ['pages' => [$page => $j]]]); foreach (['open', 'air', 'burst'] as $part) $try(['story' => ['pages' => [$page => [$part => $j]]]]); }
    }
    echo "        ($n payloads)\n";
});

echo "Dates and countdowns\n";
$test('holiday countdown: before, on the day, after; never rolls over by itself', function () use ($at) {
    $at('2026-12-02T00:00:00Z'); $c = Draft::presetCountdown('christmas', 'Asia/Manila'); same('2026-12-25T00:00', $c['local']);
    $i = Draft::instant($c, true); same('2026-12-24T16:00:00Z', $i['utc'], 'Manila midnight in UTC');
    $at('2026-12-24T15:59:59Z'); same(false, GuestView::countdownText($i + ['label' => 'x'])['passed'], 'one second before');
    $at('2026-12-24T16:00:00Z'); same(true, GuestView::countdownText($i + ['label' => 'x'])['passed'], 'at midnight');
    $at('2027-03-01T00:00:00Z'); $late = GuestView::countdownText($i + ['label' => 'x']); same(true, $late['passed'], 'months later'); same(0, $late['days']);
    $at('2026-12-25T10:00:00Z'); same('2026-12-25T00:00', Draft::presetCountdown('christmas', 'Asia/Manila')['local'], 'made on Christmas Day');
    $at('2026-12-27T00:00:00Z'); same('2027-12-25T00:00', Draft::presetCountdown('christmas', 'Asia/Manila')['local'], 'made after Christmas');
    $at('2026-12-31T15:00:00Z'); same('2027-01-01T00:00', Draft::presetCountdown('newyear', 'Asia/Manila')['local']);
});
$test('time zones: same wall clock, different instants; DST and impossible dates', function () {
    same('2026-12-31T16:00:00Z', Draft::instant(['tz' => 'Asia/Manila', 'local' => '2027-01-01T00:00'], true)['utc']);
    same('2027-01-01T05:00:00Z', Draft::instant(['tz' => 'America/New_York', 'local' => '2027-01-01T00:00'], true)['utc']);
    same('2027-07-04T04:00:00Z', Draft::instant(['tz' => 'America/New_York', 'local' => '2027-07-04T00:00'], true)['utc'], 'summer time');
    refused(422, fn() => Draft::instant(['tz' => 'Asia/Manila', 'local' => '2027-02-30T10:00'], true));
    same('Asia/Manila', Draft::instant(['tz' => 'Mars/Base', 'local' => '2027-01-01T00:00'], true)['tz'], 'unknown zone');
});

echo "Links\n";
$test('readable names: ñ, &, spaces, emoji and length', function () use ($def) {
    foreach (['Jeo & Ghelee' => 'Jeo-&-Ghelee', 'Jeo&Ghelee' => 'Jeo-&-Ghelee', 'Niño Peñaflor' => 'Nino-Penaflor', '  A   --  B ' => 'A-B', '../../etc' => 'etc', '🎄 Pasko 2026' => 'Pasko-2026', '&&&' => ''] as $in => $want) same($want, Str::vanity($in), $in);
    yes(strlen(Str::vanity(str_repeat('Maria ', 40))) <= 60, 'length cap');
    same('concepcion-&-jeo', Links::suggest($def('sampaguita-vow'), ['fields' => ['partnerOne' => 'Ma. Concepción Ñiño-Dela Cruz', 'partnerTwo' => 'Jeo']]), 'lower case, short names');
    yes(preg_match('/^from-jeo-[a-z0-9]{4}$/', Links::random($def('lilac-wishes'), ['fields' => ['sender' => 'Jeo']], 'birthday', 0)) === 1, 'Free: the name and a random ending');
    same(false, Links::availability('wedding', 'templates', null)['available'], 'reserved word');
});
$test('taken names offer natural choices, case does not matter, old names keep working', function () use ($premiumUser, $wedding, $req, $op) {
    $a = $premiumUser(); $b = $premiumUser(); $name = 'Ana-&-Ben-' . bin2hex(random_bytes(2));
    Users::actAs($a); $p = Projects::create($req(), 'sampaguita-vow', $wedding)['project']; $r = Projects::publish($req(), $p['public_id'], null, null, $name, $op());
    same('https://wedding.lorcove.test/' . strtolower($name) . '/invitation', $r['url'], 'Premium chooses the link; it is kept in lower case');
    Users::actAs($b); $q = Projects::create($req(), 'sampaguita-vow', $wedding)['project'];
    $e = refused(409, fn() => Projects::publish($req(), $q['public_id'], null, null, strtoupper($name), $op()));
    yes(count($e->details['alternatives']) >= 3, 'alternatives');
    same(true, Links::resolve('wedding', $name)['redirect'], 'other capitals redirect to the address itself');
    Users::actAs($a); Projects::publish($req(), $p['public_id'], null, null, "$name-New", $op());
    $old = Links::resolve('wedding', $name); same(true, $old['redirect']); same(strtolower("$name-New"), $old['link']['slug'], 'renamed page');
    Users::actAs($b); refused(409, fn() => Projects::publish($req(), $q['public_id'], null, null, $name, $op()));
});

echo "Publishing\n";
$test('weddings and christenings are free in the standard design: names, date, place, own photos; words and design are not', function () use ($def, $wedding, $premiumUser) {
    $w = $def('sampaguita-vow'); $tier = fn(array $d, array $in) => Draft::requiredTier($d, Draft::sanitize($d, $in));
    same('free', $tier($w, $wedding)['tier'], 'names, date and place');
    same('free', $tier($w, ['fields' => $wedding['fields'] + ['reception' => ['tz' => 'Asia/Manila', 'local' => '2027-02-14T18:00'], 'receptionVenue' => ['name' => 'Casa Roces', 'hidden' => true]]])['tier'], 'reception');
    foreach ([['fields' => ['hostLine' => 'Mine']], ['fields' => ['dressCode' => 'Barong']], ['fields' => ['note' => 'Mine']], ['fields' => ['music' => ['source' => 'none']]], ['theme' => ['palette' => 'evergreen']], ['theme' => ['typography' => 'script']], ['effects' => ['petals' => false]], ['rsvp' => ['enabled' => true]], ['layout' => ['scale' => 1.1]]] as $ch) same('premium', $tier($w, $ch)['tier'], json_encode($ch));
    if (!Templates::row('first-light')) return; // its film is not finished yet
    $c = $def('first-light');
    same('free', $tier($c, ['fields' => ['childName' => 'Gabriel', 'parents' => 'Mark & Liza', 'godparents' => "Ninong Paolo\nNinang Carla", 'ceremony' => ['tz' => 'Asia/Manila', 'local' => '2027-01-10T10:00'], 'church' => ['name' => 'Quiapo']]])['tier'], 'christening');
    same('premium', $tier($c, ['fields' => ['blessingLine' => 'Mine']])['tier']);
});
$test('signed-out greeting: owner key edits, a public link never does', function () use ($req, $greet, $op) {
    $r = Projects::create($req(), 'lilac-wishes', $greet()); $id = $r['project']['public_id']; $key = $r['ownerKey'];
    yes(strlen($key) >= 40 && !str_contains(json_encode($r['project']), $key), 'key stored in clear');
    foreach ([[], ['X-Owner-Key' => 'nope'], ['X-Owner-Key' => DB::value('SELECT owner_key_hash FROM projects WHERE public_id = :p', ['p' => $id])]] as $h) refused(403, fn() => Projects::publish($req($h), $id, null, null, 'x-' . bin2hex(random_bytes(3)), $op()));
    $pub = Projects::publish($req(['X-Owner-Key' => $key]), $id, null, null, 'for-lola-' . bin2hex(random_bytes(3)), $op());
    yes(!str_contains($pub['url'], $key), 'key in public url');
});
$test('"Create": a name gives a free page at once, with a random ending; weddings take both names', function () use ($req) {
    $name = 'Ana' . bin2hex(random_bytes(2)); $low = strtolower($name);
    $a = Projects::quick($req(), 'lilac-wishes', ['sender' => $name]);
    yes(preg_match('/^from-' . $low . '-[a-z0-9]{4}$/', $a['slug']) === 1, 'link name: ' . $a['slug']);
    yes(strlen((string) $a['ownerKey']) >= 40 && !str_contains($a['url'], (string) $a['ownerKey']), 'private key missing or in the public link');
    $snap = json_decode((string) DB::value('SELECT pub.snapshot FROM links l JOIN publications pub ON pub.id = l.live_publication_id WHERE l.occasion = :o AND l.slug = :s', ['o' => 'birthday', 's' => $a['slug']]), true);
    same($name, $snap['draft']['fields']['sender'], 'sender');
    same('', trim((string) ($snap['draft']['fields']['recipient'] ?? '')), 'recipient left empty (it greets everybody)');
    same(Draft::defaults(Templates::definition('lilac-wishes'))['fields']['message'], $snap['draft']['fields']['message'], 'the design\'s own words, nothing else');
    $c = Projects::quick($req(), 'lilac-wishes', ['sender' => $name]); yes($c['slug'] !== $a['slug'] && str_starts_with($c['slug'], "from-$low-"), 'every page its own ending: ' . $c['slug']);
    $w = Projects::quick($req(), 'sampaguita-vow', ['partnerOne' => 'Jeo', 'partnerTwo' => 'Ghelee']);
    yes(preg_match('/^jeo-&-ghelee-[a-z0-9]{4}$/', $w['slug']) === 1, 'wedding link: ' . $w['slug']); same('invitation', Projects::quickView($w)['kind']);
    refused(422, fn() => Projects::quick($req(), 'sampaguita-vow', ['partnerOne' => 'Jeo']));
    refused(404, fn() => Projects::quick($req(), 'no-such-design', ['sender' => 'X']));
    foreach (Templates::all() as $t) if ($t['kind'] === 'greeting') { // without a "To" every card still says who it is from
        $d = Templates::definition($t['id']); $lines = array_map('strtolower', array_column(\Lorcove\Domain\Text::slotLines($d, Draft::sanitize($d, ['fields' => ['sender' => $name]]), $d['scene']['slots']['card']), 'text'));
        yes((bool) preg_grep('/^(from|with love,) ' . preg_quote($low, '/') . '$/', $lines), "{$t['id']}: " . implode(' / ', $lines)); // "from Ana" or the parol's "with love, Ana"
    }
});$test('Google sign-in: only a token signed by Google, for Lorcove, still valid, is accepted', function () {
    // A throw-away signing key stands in for Google's (its certificate goes where Google's cached certificates live).
    $xamppCnf = dirname(PHP_BINARY) . '/extras/openssl/openssl.cnf'; // Windows PHP cannot find OpenSSL's config on its own
    $cnf = array_filter(['config' => getenv('OPENSSL_CONF') ?: (is_file($xamppCnf) ? $xamppCnf : null)]);
    $newKey = fn() => openssl_pkey_new($cnf + ['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA]);
    $key = $newKey();
    openssl_x509_export(openssl_csr_sign(openssl_csr_new(['commonName' => 'google-stand-in'], $key, $cnf), null, $key, 1, $cnf), $pem);
    $kid = 'kid-' . bin2hex(random_bytes(4));
    file_put_contents(LC_STORAGE . '/cache/google-certs.json', json_encode(['expires' => Clock::ts() + 3600, 'certs' => [$kid => $pem]]));
    $b64 = fn(string $s) => rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
    $token = function (array $claims, $signer = null) use ($key, $kid, $b64) {
        $h = $b64(json_encode(['alg' => 'RS256', 'kid' => $kid, 'typ' => 'JWT'])); $p = $b64(json_encode($claims));
        openssl_sign("$h.$p", $sig, $signer ?? $key, OPENSSL_ALGO_SHA256);
        return "$h.$p." . $b64($sig);
    };
    $good = ['iss' => 'https://accounts.google.com', 'aud' => Config::str('google.client_id'), 'sub' => '10769150350006150715113082367', 'email' => 'gina@lorcove.test',
        'email_verified' => true, 'name' => 'Gina Santos', 'iat' => Clock::ts(), 'exp' => Clock::ts() + 600];
    $c = \Lorcove\Domain\GoogleAuth::verify($token($good));
    same(['10769150350006150715113082367', 'gina@lorcove.test', true], [$c['sub'], $c['email'], $c['email_verified']], 'accepted claims');
    foreach ([
        'meant for another site' => $token(['aud' => 'someone-else.apps.googleusercontent.com'] + $good),
        'expired' => $token(['exp' => Clock::ts() - 120] + $good),
        'wrong issuer' => $token(['iss' => 'https://accounts.evil.example'] + $good),
        'signed by someone else' => $token($good, $newKey()),
        'altered after signing' => (function () use ($token, $good, $b64) { [$h, , $s] = explode('.', $token($good)); return $h . '.' . $b64(json_encode(['email' => 'admin@lorcove.test'] + $good)) . '.' . $s; })(),
        'not a token' => 'not.a.token',
    ] as $what => $jwt) { try { \Lorcove\Domain\GoogleAuth::verify($jwt); throw new RuntimeException("accepted: $what"); } catch (HttpError $e) { yes($e->status === 422, "$what → {$e->status}"); } }
});
$test('double publish is one live version; a refused publish keeps the last one; drafts never leak', function () use ($premiumUser, $wedding, $req, $op) {
    $u = $premiumUser(); Users::actAs($u); $p = Projects::create($req(), 'sampaguita-vow', $wedding)['project']; $id = $p['public_id'];
    $o = $op(); $slug = 'Once-' . bin2hex(random_bytes(3));
    $one = Projects::publish($req(), $id, null, null, $slug, $o); $two = Projects::publish($req(), $id, null, null, $slug, $o);
    same([false, true], [$one['replayed'], $two['replayed']]); same(1, (int) DB::value('SELECT COUNT(*) FROM publications WHERE project_id = :p', ['p' => $p['id']]));
    $live = fn() => json_decode(DB::value('SELECT pub.snapshot FROM links l JOIN publications pub ON pub.id = l.live_publication_id WHERE l.project_id = :p', ['p' => $p['id']]), true)['draft']['fields']['partnerOne'];
    $d = json_decode(DB::value('SELECT draft FROM projects WHERE id = :p', ['p' => $p['id']]), true); $d['fields']['partnerOne'] = 'Secret Change';
    $rev = (int) DB::value('SELECT draft_revision FROM projects WHERE id = :p', ['p' => $p['id']]);
    Projects::saveDraft($req(), $id, $d, $rev); same('Jeo', $live(), 'draft leaked to guests');
    $bad = $d; $bad['fields']['ceremonyVenue']['name'] = '';
    refused(422, fn() => Projects::publish($req(), $id, $bad, null, $slug, $op())); same('Jeo', $live(), 'refused publish changed the live page');
    $stale = refused(409, fn() => Projects::saveDraft($req(), $id, $d, $rev)); same('Secret Change', $stale->details['draft']['fields']['partnerOne'], 'conflict returns the other version');
});
$test('expired plan: draft becomes read-only, the page stays until its hosting end, access returns to the same draft', function () use ($newUser, $wedding, $req, $op, $at) {
    $at('2026-12-01T00:00:00Z'); $u = $newUser(); Access::staffGrant((int) $u['id'], 'premium', 7, 'staff:test', 'owner', 'test', 'exp' . $u['id']); Users::actAs($u);
    $plain = Projects::create($req(), 'sampaguita-vow', $wedding)['project'];
    $own = $wedding; $own['fields']['hostLine'] = 'With joyful hearts';
    $p = Projects::create($req(), 'sampaguita-vow', $own)['project']; $r = Projects::publish($req(), $p['public_id'], null, null, 'Week-' . bin2hex(random_bytes(3)), $op());
    $at('2026-12-09T00:00:00Z'); $v = Projects::view(Projects::byPublicId($p['public_id'])); same(true, $v['readOnly']); same(true, $v['link']['open'], 'page closed with the plan');
    same(false, Projects::view(Projects::byPublicId($plain['public_id']))['readOnly'], 'a wedding in the standard design stays free to edit after the plan ends');
    Projects::publish($req(), $plain['public_id'], null, null, 'Plain-' . bin2hex(random_bytes(3)), $op());
    refused(402, fn() => Projects::saveDraft($req(), $p['public_id'], $v['draft'], $v['revision']));
    Access::staffGrant((int) $u['id'], 'premium', 30, 's', 'owner', 'restored', 'r' . $u['id']);
    Projects::saveDraft($req(), $p['public_id'], $v['draft'], $v['revision']);
    $end = new DateTimeImmutable($r['hostingEndsAt']); same('2027-12-01', $end->format('Y-m-d'), '365 days for an event');
    Clock::set($end->modify('-1 second')); yes(Links::isOpen(Links::forProject((int) $p['id'])), 'open until the end'); Clock::set($end); yes(!Links::isOpen(Links::forProject((int) $p['id'])), 'closed at the end');
    Access::staffGrant((int) $u['id'], 'premium', 30, 's', 'owner', 'later', 'r2' . $u['id']);
    refused(409, fn() => Projects::publish($req(), $p['public_id'], null, null, '', $op()), null);
});
$test('hidden venue and sections are absent from everything a guest receives', function () use ($def, $wedding) {
    $d = $def('sampaguita-vow'); $x = Draft::sanitize($d, ['fields' => ['ceremonyVenue' => ['name' => 'Secret Garden', 'address' => 'Tagaytay', 'map' => '', 'hidden' => true], 'note' => 'PRIVATE NOTE'] + $wedding['fields'], 'sections' => ['story' => false], 'link' => ['slug' => 'x', 'private' => false]]);
    $json = json_encode([GuestView::payload($d, $x, null), GuestView::shareMeta($d, $x)]);
    foreach (['Secret Garden', 'Tagaytay', 'PRIVATE NOTE'] as $s) yes(!str_contains(str_replace(json_encode($d['sample'] ?? []), '', $json), $s), "leaked: $s");
    yes(str_contains(GuestView::shareMeta($d, $x)['title'], 'Jeo'), 'the link preview says who it is from'); $x['link']['private'] = true; yes(!str_contains(json_encode(GuestView::shareMeta($d, $x)), 'Jeo'), 'names in a link preview that should not have them');
});

echo "Words on the card\n";
$test('the server prints them in the size they keep: every font is measured, long names shrink, short ones grow, the shape counts', function () use ($def) {
    $widths = (require LC_ROOT . '/app/type/widths.php')['widths'];
    foreach (Templates::all(null, true) as $t) {
        $d = $def($t['id']); foreach ($d['typography'] as $y) yes(isset($widths[$y['display'] . '|' . (int) ($y['weight'] ?? 400) . '|normal']), $t['id'] . ': run bin/measure-type.php for ' . $y['display']);
        if (Play::is($d)) continue; // a game: nothing printed on a card
        foreach ($d['scene']['slots'] as $key => $slot) {
            $who = array_column($d['quick'], 'field'); $size = [];
            foreach (['Jo', 'Maximiliana Concepción Villanueva-Dela Cruz'] as $n => $name) {
                $x = Draft::sanitize($d, ['fields' => array_fill_keys($who, $name)]); $lines = Text::slotLines($d, $x, $slot);
                foreach (['portrait', 'landscape'] as $a) { $f = Fit::of($d, $x, $lines, $slot['rect'][$a], $a); yes($f >= 0.4 && $f <= 1.22, $t['id'] . " $key $a: $f"); $size[$n][$a] = $f; }
            }
            foreach (['portrait', 'landscape'] as $a) yes($size[1][$a] <= $size[0][$a] + 0.001, $t['id'] . " $key $a: the long name is larger than the short one");
        }
    }
    // What Chrome measured for these lines on 4 December 2026.
    $d = $def('paskong-parol'); $x = Draft::sanitize($d, ['fields' => ['sender' => 'Ma. Concepción Ñiño-Dela Cruz']]); $cover = $d['scene']['slots']['cover']; $lines = Text::slotLines($d, $x, $cover);
    foreach (['portrait' => 0.840, 'landscape' => 0.666] as $a => $chrome) yes(abs(Fit::of($d, $x, $lines, $cover['rect'][$a], $a) / $chrome - 1) < 0.04, "$a: " . Fit::of($d, $x, $lines, $cover['rect'][$a], $a) . " instead of $chrome");
});

echo "The pages\n";
$test('every design has its story, and everybody gets it on Free', function () use ($def) {
    foreach (Templates::all(null, true) as $t) {
        $d = $def($t['id']); if (Play::is($d)) continue; // Fun designs are games with their own tests
        $s = Story::defaults($d); $film = array_filter(Story::blocks($d), fn($b) => $b['type'] === 'film');
        yes(count($film) === 1, $t['id'] . ' has no 3D scene'); yes(count($s['pages']) >= 4, $t['id'] . ' has only ' . count($s['pages']) . ' pages'); same($d['story']['look'], $s['look'], $t['id'] . ': its scene is not rendered'); same($d['story']['paper'], $s['paper']);
        foreach ($s['pages'] as $id => $p) foreach (['open', 'air', 'burst'] as $part) yes(Story::fits($part, $p[$part], Story::blocks($d)[$id]), $t['id'] . " $id $part");
        $draft = Draft::defaults($d); same('free', Draft::requiredTier($d, $draft)['tier'], $t['id'] . ' as it comes'); same('stock', $draft['fields']['film']['source'] ?? '', $t['id'] . ' starts with a video'); yes(count($draft['fields']['gallery'] ?? []) >= 2, $t['id'] . ' starts with photos');
        same([], Story::sanitize($d, $s)['pages'], 'the standard is not a change');
    }
});
$test('every design is its own world: no scene, no paper, no way of opening and no photo display is used by two of them', function () use ($def) {
    $seen = [];
    foreach (Templates::all(null, true) as $t) {
        if (Play::is($def($t['id']))) continue;
        $s = Story::defaults($def($t['id'])); $mine = ["scene {$s['look']}", "paper {$s['paper']}", ...array_map(fn($p) => "opening {$p['open']}", $s['pages'])];
        foreach (array_diff(array_unique($mine), ['opening book', 'opening rise']) as $x) { yes(!isset($seen[$x]), "$x: {$t['id']} and " . ($seen[$x] ?? '')); $seen[$x] = $t['id']; }
    }
    foreach (Story::OPEN as $id => $o) if ($id !== 'book') yes(is_int(strpos((string) file_get_contents(LC_PUBLIC . '/assets/js/renderer/story.js') . file_get_contents(LC_PUBLIC . '/assets/js/renderer/openings.js'), "open_$id(p)")), "nothing opens a page as \"$id\"");
    foreach (array_keys(Story::PAPER) as $id) yes($id === 'ivory' || str_contains((string) file_get_contents(LC_PUBLIC . '/assets/css/papers.css'), "[data-paper=\"$id\"] .g-card {"), "the paper \"$id\" has no look");
});
$test('a page made with an older version of a design opens the way the design opens now; what its owner chose stays', function () use ($def) {
    $id = 'sampaguita-vow'; $now = (int) DB::value('SELECT current_version FROM templates WHERE id = :i', ['i' => $id]); $old = $def($id); $old['story'] = ['look' => 'ivory', 'pages' => ['names' => ['open' => 'doors', 'air' => 'petals', 'burst' => 'petals']]];
    DB::insert('template_versions', ['template_id' => $id, 'version' => 9001, 'definition' => json_encode(array_diff_key($old, ['storySet' => 1])), 'created_at' => Clock::sql()] + (DB::one('SELECT * FROM template_versions WHERE template_id = :i AND version = :v', ['i' => $id, 'v' => $now]) ? array_diff_key(DB::one('SELECT * FROM template_versions WHERE template_id = :i AND version = :v', ['i' => $id, 'v' => $now]), ['id' => 1]) : []));
    $v = Templates::definition($id, 9001); same(Story::defaults($def($id))['pages']['names'], Story::defaults($v)['pages']['names'], 'follows the design');
    $mine = Draft::sanitize($v, ['story' => ['pages' => ['names' => ['open' => 'scroll']]]]); same('scroll', Story::resolve($v, $mine)['pages']['names']['open'], 'the owner\'s choice');
    DB::exec('DELETE FROM template_versions WHERE template_id = :i AND version = 9001', ['i' => $id]);
});
$test('the pictures and sounds of the pages are all there', function () {
    $js = file_get_contents(LC_PUBLIC . '/assets/js/renderer/openings.js') . file_get_contents(LC_PUBLIC . '/assets/js/renderer/story.js') . file_get_contents(LC_PUBLIC . '/assets/js/renderer/flock.js'); $css = file_get_contents(LC_PUBLIC . '/assets/css/papers.css') . file_get_contents(LC_PUBLIC . '/assets/css/story.css') . file_get_contents(LC_PUBLIC . '/assets/css/guest.css');
    preg_match_all("/\\.img\\('([a-z0-9-]+)'|top: '([a-z-]+)'|deco: '([a-z]+)'|picture\\(this\\.look\\.base, '([a-z]+)'/", $js, $a, PREG_SET_ORDER); preg_match_all('#\.\./art/story/([a-z0-9-]+)\.webp#', $css, $b);
    $need = array_unique([...array_map(fn($m) => ($m[3] ?? '') !== '' ? 'deco-' . $m[3] : implode('', array_slice($m, 1)), $a), ...$b[1]]); yes(count($need) > 30, count($need) . ' pictures');
    foreach ($need as $n) if ($n !== 'cloud-') yes(is_file(LC_PUBLIC . "/assets/art/story/$n.webp"), "picture $n.webp is missing");
    preg_match_all("/(?:HEARD|ALSO|FLOWN) = \\{([^}]*)\\}/", $js, $m); preg_match_all("/: '([a-z]+)'/", implode(' ', $m[1]), $h); $play = array_map(fn($l) => Story::scene($l)['play']['sound'] ?? '', array_keys(Story::looks()));
    foreach (array_unique([...$h[1], ...$play]) as $n) yes(is_file(LC_PUBLIC . "/assets/audio/fx-$n.m4a"), "sound fx-$n.m4a is missing");
});
$test('changing the story is Premium; nonsense is dropped; standard choices never ask for a plan', function () use ($def) {
    $d = $def('sampaguita-vow'); $std = Story::defaults($d);
    if (count(Story::looks()) < count(Story::LOOK)) { echo "        (waiting for the films of: ", implode(', ', array_diff(array_keys(Story::LOOK), array_keys(Story::looks()))), ")\n"; return; }
    $x = Draft::sanitize($d, ['story' => ['look' => 'midnight', 'paper' => 'night', 'pages' => ['names' => ['open' => 'scroll', 'air' => $std['pages']['names']['air'], 'burst' => 'nonsense'], 'film' => ['open' => 'letter', 'burst' => 'butterflies'], 'nothere' => ['open' => 'turn']]]]);
    same(['look' => 'midnight', 'paper' => 'night', 'pages' => ['names' => ['open' => 'scroll'], 'film' => ['burst' => 'butterflies']]], $x['story'], 'only real changes are kept'); // a film always opens as its scene
    same(null, Draft::sanitize($d, ['story' => ['look' => 'gold', 'paper' => ['x'], 'pages' => []]])['story']['paper'], 'nonsense'); same(['premium', true], [($q = Draft::requiredTier($d, Draft::sanitize($d, ['story' => ['paper' => 'cloud']])))['tier'], in_array('story', $q['reasons'], true)], 'only other paper');
    $need = Draft::requiredTier($d, $x); same('premium', $need['tier']); yes(in_array('story', $need['reasons'], true), 'reason');
    $r = Story::resolve($d, $x); same('midnight', $r['look']); same('night', $r['paper']); same('scroll', $r['pages']['names']['open']); same('book', $r['pages']['film']['open']);
    same('free', Draft::requiredTier($d, Draft::sanitize($d, ['story' => ['look' => $std['look'], 'paper' => $std['paper'], 'pages' => $std['pages']]]))['tier']);
});
$test('what staff choose for a design: new pages start with it, old pages keep theirs, Free stays Free', function () use ($def) {
    $fresh = function (): void { $p = new ReflectionProperty(Templates::class, 'defs'); $p->setValue(null, []); };
    $d = $def('lilac-wishes'); $old = Draft::defaults($d); $was = $old['fields']['film']['id'];
    Settings::set('templates.defaults', ['lilac-wishes' => ['fields' => ['film' => ['photo-star', 'clip-newyear'], 'gallery' => [['photo-star', 'photo-lantern']]], 'story' => ['look' => 'coral', 'paper' => 'kraft', 'pages' => ['message' => ['open' => 'scroll']]]]], 'test'); $fresh();
    $n = Templates::definition('lilac-wishes'); $new = Draft::defaults($n); same('clip-newyear', $new['fields']['film']['id']); same(['photo-star', 'photo-lantern'], array_column($new['fields']['gallery'], 'id')); same('free', Draft::requiredTier($n, $new)['tier'], 'a new page');
    same(isset(Story::looks()['coral']) ? 'coral' : 'ivory', Story::resolve($n, $new)['look']); same('kraft', Story::resolve($n, $new)['paper']); same('scroll', Story::resolve($n, $new)['pages']['message']['open']);
    $kept = Draft::sanitize($n, $old, $old); same($was, $kept['fields']['film']['id'], 'an old page keeps its video'); same('free', Draft::requiredTier($n, $kept)['tier'], 'and stays Free');
    $mid = $new; $mid['fields']['film'] = ['source' => 'stock', 'id' => 'photo-star', 'focal' => [0.5, 0.5]]; same('free', Draft::requiredTier($n, $mid)['tier'], 'something it had in between is part of it too');
    Settings::set('templates.defaults', ['lilac-wishes' => ['fields' => ['film' => ['']]]], 'test'); $fresh(); same('none', Draft::defaults(Templates::definition('lilac-wishes'))['fields']['film']['source'], 'staff can also start with nothing');
    Settings::forget('templates.defaults'); $fresh();
});

echo "RSVP\n";
$test('capacity, party size, duplicates, retries, private corrections, deadline, safe CSV', function () use ($premiumUser, $wedding, $req, $op, $def, $at) {
    $at('2026-12-02T00:00:00Z'); $u = $premiumUser(366); Users::actAs($u);
    $p = Projects::create($req(), 'sampaguita-vow', $wedding + ['rsvp' => ['enabled' => true, 'maxParty' => 3, 'capacity' => 4, 'contact' => true, 'deadline' => '2027-01-31']])['project'];
    Projects::publish($req(), $p['public_id'], null, null, 'Rsvp-' . bin2hex(random_bytes(3)), $op());
    $link = Links::forProject((int) $p['id']); $d = $def('sampaguita-vow'); $draft = json_decode(Projects::byPublicId($p['public_id'])['draft'], true);
    $send = fn(array $in) => Rsvp::submit($link, $d, $draft, $in + ['attending' => 'yes', 'partySize' => 1, 'submitKey' => $GLOBALS['op']()]);
    $GLOBALS['op'] = $op;
    $a = $send(['name' => '=HYPERLINK("http://evil")', 'partySize' => 2, 'message' => '+1 & -2', 'contact' => '0917 123 4567']);
    refused(422, fn() => $send(['name' => 'Big Group', 'partySize' => 4])); refused(422, fn() => $send(['name' => 'Bad Contact', 'contact' => 'call me']));
    $k = $op(); $b = $send(['name' => 'Ana Cruz', 'submitKey' => $k]); same(true, $send(['name' => 'Ana Cruz', 'submitKey' => $k])['replayed'], 'retry'); same(2, Rsvp::stats((int) $p['id'])['responses']);
    refused(409, fn() => $send(['name' => 'ána  cruz']), null); refused(422, fn() => $send(['name' => 'Over Capacity', 'partySize' => 2]), null);
    refused(403, fn() => $send(['name' => 'Ana Cruz', 'responseId' => $b['responseId'], 'editToken' => 'guess']));
    same(true, $send(['name' => 'Ana Cruz', 'attending' => 'no', 'responseId' => $b['responseId'], 'editToken' => $b['editToken']])['updated']); same(2, Rsvp::stats((int) $p['id'])['guests']);
    $csv = Rsvp::csv((int) $p['id']); yes(str_contains($csv, "'=HYPERLINK") && str_contains($csv, "'+1 & -2"), 'formula not neutralised');
    $at('2027-01-31T15:59:59Z'); $send(['name' => 'Last Minute']); $at('2027-01-31T16:00:01Z'); refused(422, fn() => $send(['name' => 'Too Late']), null);
});

echo "Uploads\n";
$test('files are recognised by their bytes, never their name', function () {
    foreach (["<?php echo 1;", '<svg onload=alert(1)>', '<html>', "MZ\x90", 'GIF89a......'] as $bad) same(null, Media::sniff(str_pad($bad, 64, "\0")), $bad);
    same('image', Media::sniff("\xFF\xD8\xFF\xE0")['kind']); same('video', Media::sniff("\0\0\0\x18ftypisom")['kind']); same('audio', Media::sniff("\0\0\0\x18ftypM4A ")['kind']);
    same(null, Media::sniff("\0\0\0\x18ftypqt  "), 'QuickTime');
});
$test('photos: GPS and comments go, rotation and colour stay', function () {
    $im = fn() => (function () { ob_start(); $i = imagecreatetruecolor(80, 60); imagejpeg($i, null, 80); return ob_get_clean(); })();
    $plain = extension_loaded('gd') ? $im() : base64_decode('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=');
    $tiff = "II\x2A\x00\x08\x00\x00\x00\x02\x00" . "\x12\x01\x03\x00\x01\x00\x00\x00\x06\x00\x00\x00" . "\x25\x88\x04\x00\x01\x00\x00\x00\x26\x00\x00\x00" . "\x00\x00\x00\x00" . 'GPS14.58N120.97E';
    $seg = fn(string $m, string $d) => "\xFF$m" . pack('n', strlen($d) + 2) . $d;
    $raw = substr($plain, 0, 2) . $seg("\xE1", "Exif\0\0" . $tiff) . $seg("\xE2", "ICC_PROFILE\0\x01\x01icc-data") . $seg("\xFE", 'shot by Jeo') . substr($plain, 2);
    same(6, Media::orientation($raw)); $clean = Media::stripMetadata($raw, 'image/jpeg');
    yes(!str_contains($clean, 'GPS14') && !str_contains($clean, 'shot by Jeo'), 'personal metadata kept'); yes(str_contains($clean, 'icc-data'), 'colour profile lost'); same(6, Media::orientation($clean), 'rotation lost');
    same(1, Media::orientation(Media::stripMetadata($plain, 'image/jpeg')));
});
$test('video: H.264 only, location blanked without moving a byte; music tags removed', function () use ($tmp) {
    exec('ffmpeg -version 2>&1', $o, $code); if ($code !== 0) { echo "        (ffmpeg not installed: skipped)\n"; return; }
    $v = "$tmp/a.mp4"; exec("ffmpeg -y -loglevel error -f lavfi -i testsrc=size=320x240:rate=10:duration=2 -c:v libx264 -pix_fmt yuv420p -metadata location=\"+14.5896+120.9747/\" -metadata title=\"Jeo at home\" \"$v\" 2>&1", $o1, $c1); same(0, $c1, implode(' ', $o1));
    $p = Mp4::probe($v); same(['avc1', true, 320], [$p['codec'], $p['hasVideo'], $p['width']]);
    $size = filesize($v); yes(str_contains(file_get_contents($v), 'Jeo at home'), 'fixture has metadata'); yes(Mp4::scrub($v) > 0, 'nothing scrubbed');
    $b = file_get_contents($v); yes(!str_contains($b, '14.5896') && !str_contains($b, 'Jeo at home'), 'location survived'); same($size, strlen($b), 'size changed');
    exec("ffmpeg -v error -i \"$v\" -f null - 2>&1", $o2, $c2); same(0, $c2, 'video no longer decodes'); same('', implode('', $o2));
    $h = "$tmp/h.mp4"; exec("ffmpeg -y -loglevel error -f lavfi -i testsrc=size=320x240:rate=10:duration=1 -c:v libx265 -tag:v hvc1 \"$h\" 2>&1", $o3, $c3); if ($c3 === 0) same('hvc1', Mp4::probe($h)['codec']);
    $m = "$tmp/a.mp3"; exec("ffmpeg -y -loglevel error -f lavfi -i sine=440:duration=3 -metadata artist=\"Private Person\" -write_id3v1 1 \"$m\" 2>&1", $o4, $c4);
    if ($c4 === 0) { $t = AudioProbe::withoutTags(file_get_contents($m)); yes(!str_contains($t, 'Private Person'), 'ID3 survived'); file_put_contents("$tmp/b.mp3", $t); $ms = AudioProbe::mp3("$tmp/b.mp3"); yes($ms > 2800 && $ms < 3300, "duration $ms"); }
});
$png = "$tmp/x.png"; // a real little picture
if (extension_loaded('gd')) { $im = imagecreatetruecolor(96, 120); imagefilledrectangle($im, 0, 0, 95, 119, imagecolorallocate($im, 240, 120, 90)); imagepng($im, $png); }
else { $row = "\0" . str_repeat("\xF0\x78\x5A", 96); $chunk = fn(string $t, string $d) => pack('N', strlen($d)) . $t . $d . pack('N', crc32($t . $d));
    file_put_contents($png, "\x89PNG\r\n\x1A\n" . $chunk('IHDR', pack('NNCCCCC', 96, 120, 8, 2, 0, 0, 0)) . $chunk('IDAT', gzcompress(str_repeat($row, 120))) . $chunk('IEND', '')); }
$photo = fn() => ['error' => UPLOAD_ERR_OK, 'tmp_name' => $png, 'name' => 'x.png'];
$test('Free plan photos: each one unlocked by the pages with ads, no account and no count; they belong to that greeting only', function () use ($req, $op, $photo, $wedding, $def, $newUser, $gate, $unlock) {
    $gate(true);
    $made = Projects::create($req(), 'sampaguita-vow', $wedding); $p = $made['project']; $key = $made['ownerKey'];
    $add = fn(array $keep = []) => Media::upload(null, $photo(), 'image', $p, $keep)['public_id'];
    $e = refused(403, fn() => $add(), 'unlock_needed'); same(['unlock', 'photo', 3], [$e->details['needed'], $e->details['kind'], $e->details['steps']], 'the editor is told to open the pages');
    $ids = []; for ($i = 0; $i < 5; $i++) { $unlock(); $ids[] = $add($ids); } // five photos: Free no longer counts them
    refused(403, fn() => $add($ids), 'unlock_needed'); // one pass, one upload
    $up = fn(string ...$x) => ['fields' => $wedding['fields'] + ['couplePhoto' => ['source' => 'upload', 'id' => $x[0]], 'gallery' => array_map(fn($id) => ['source' => 'upload', 'id' => $id], array_slice($x, 1))]];
    $d = $def('sampaguita-vow'); $tier = fn(array $in) => Draft::requiredTier($d, Draft::sanitize($d, $in, null, null, (int) $p['id']));
    same(['free', []], array_values($tier($up(...$ids))), 'five photos of your own stay Free');
    $pub = Projects::publish($req(['X-Owner-Key' => $key]), $p['public_id'], $up(...$ids), null, '', $op());
    same(5, (int) DB::value('SELECT COUNT(*) FROM publication_media pm JOIN links l ON l.live_publication_id = pm.publication_id WHERE l.slug = :s AND l.occasion = :o', ['s' => $pub['slug'], 'o' => 'wedding']), 'photos on the page');
    // not usable from any other greeting or account
    $other = Projects::create($req(), 'sampaguita-vow', $wedding)['project'];
    refused(403, fn() => Draft::sanitize($d, $up($ids[0]), null, null, (int) $other['id'])); refused(403, fn() => Draft::sanitize($d, $up($ids[0]), null, (int) $newUser()['id'], (int) $other['id']));
    // without a Premium library no original is kept, only the cleaned copies a page uses
    same(null, DB::value('SELECT original_path FROM media WHERE public_id = :p', ['p' => $ids[0]]));
    $unlock(); refused(422, fn() => Media::upload($newUser(), $photo())); // a photo always belongs to a greeting on Free
    same(1, Unlock::left(), 'a refused upload does not use the pass');
    // swapped-out photos do not pile up, and the ones in use are never touched
    $gate(false);
    for ($i = 0; $i < 16; $i++) $add([$ids[0], $ids[1]]);
    $n = (int) DB::value("SELECT COUNT(*) FROM media WHERE owner_project_id = :p AND status = 'ready'", ['p' => $p['id']]); yes($n <= 13, "$n photos kept");
    foreach ($ids as $id) same('image', DB::value("SELECT kind FROM media WHERE public_id = :p AND status = 'ready'", ['p' => $id]), 'a photo on the live page was deleted');
    // moving the greeting into an account takes its photos along; deleting it takes them away
    $u = $newUser(); Projects::claim(Projects::byPublicId($p['public_id']), (int) $u['id']);
    yes(in_array($ids[0], array_column(Media::library((int) $u['id']), 'id'), true), 'claimed photos are in the library');
    $gone = Media::upload(null, $photo(), 'image', $other)['public_id']; yes(is_dir(LC_STORAGE . "/media/$gone"), 'stored');
    Projects::delete($other, 'owner-key'); yes(!is_dir(LC_STORAGE . "/media/$gone"), 'photos of a deleted greeting stay behind');
});
$test('Free plan video: no account needed, each one unlocked by the pages; a failed upload keeps the pass; music needs Premium', function () use ($req, $greet, $newUser, $premiumUser, $tmp, $gate, $unlock) {
    $p = Projects::create($req(), 'lilac-wishes', $greet())['project'];
    $v = "$tmp/free.mp4"; exec("ffmpeg -y -loglevel error -f lavfi -i testsrc=size=320x240:rate=10:duration=1 -c:v libx264 -pix_fmt yuv420p \"$v\" 2>&1", $o, $code); if ($code !== 0) { echo "        (no ffmpeg: skipped)\n"; return; }
    $clip = fn(string $f) => ['error' => UPLOAD_ERR_OK, 'tmp_name' => $f, 'name' => 'clip.mp4'];
    $gate(true);
    same(['unlock_needed', 'video'], [($e = refused(403, fn() => Media::upload(null, $clip($v), 'video', $p)))->errorCode, $e->details['kind']], 'without the pages');
    $unlock('video'); same(1, Access::freeAllowance(null)['left']);
    file_put_contents("$tmp/broken.mp4", substr(file_get_contents($v), 0, 64) . str_repeat("\0", 2000));
    refused(422, fn() => Media::upload(null, $clip("$tmp/broken.mp4"), 'video', $p)); same(1, Access::freeAllowance(null)['left'], 'a broken file used up the pass');
    $m = Media::upload(null, $clip($v), 'video', $p); same(0, Access::freeAllowance(null)['left']);
    $d = Templates::definition('lilac-wishes'); same('free', Draft::requiredTier($d, Draft::sanitize($d, ['fields' => ['sender' => 'Jeo', 'photo' => ['source' => 'upload', 'id' => $m['public_id']]]], null, null, (int) $p['id']))['tier'], 'a greeting with your own video stays Free');
    $unlock('video'); $m2 = Media::upload($newUser(false), $clip($v), 'video', $p); yes($m2['public_id'] !== $m['public_id'], 'a second video, from an account that is not even confirmed');
    $a = "$tmp/song.mp3"; file_put_contents($a, "ID3\x03\0\0\0\0\0\0" . str_repeat("\xFF\xFB\x90\x00" . str_repeat("\0", 413), 60));
    $unlock(); same(['music'], refused(402, fn() => Media::upload(null, ['name' => 's.mp3'] + $clip($a), 'audio', $p))->details['reasons']); same(1, Unlock::left(), 'music is refused before the pass is touched');
    Unlock::reset(); $pro = $premiumUser(); Media::upload($pro, $clip($v), 'video'); Media::upload($pro, $clip($v), 'video'); // Premium never goes through the pages
    $gate(false);
});
$test('unlock pages: in order, each after its wait, only for this browser; a pass is for a number of uploads and a while', function () use ($gate, $unlock, $at) {
    $at('2026-12-10 10:00:00'); $gate(true, 2, 5);
    same(['gate' => true, 'left' => 0, 'steps' => 3, 'perPass' => 2, 'minutes' => 60], Unlock::state());
    $run = Unlock::start('video', '/edit/abc'); same(['video', '/edit/abc', 0], [$run['kind'], $run['back'], $run['done']]);
    same('/templates', Unlock::back('//evil.example/x'), 'only a path on this site'); same('/templates', Unlock::back('https://evil.example/'));
    refused(409, fn() => Unlock::advance($run['id'], 1), 'unlock_order'); // Continue before the page was shown
    Unlock::shown(1); refused(429, fn() => Unlock::advance($run['id'], 1), 'unlock_wait');
    $at('2026-12-10 10:00:03'); Unlock::shown(1); refused(429, fn() => Unlock::advance($run['id'], 1), 'unlock_wait'); // a reload does not restart the wait, nor end it
    $at('2026-12-10 10:00:05'); same(['done' => false, 'next' => 2], array_slice(Unlock::advance($run['id'], 1), 0, 2));
    same(2, Unlock::advance($run['id'], 3)['next'], 'a page further on sends back to the page that is due');
    refused(409, fn() => Unlock::advance('somebody-else', 2), 'unlock_run');
    Unlock::shown(2); $at('2026-12-10 10:00:11'); Unlock::advance($run['id'], 2);
    Unlock::shown(3); $at('2026-12-10 10:00:17'); $end = Unlock::advance($run['id'], 3);
    same([true, '/edit/abc', 'video'], [$end['done'], $end['back'], $end['kind']]); same(2, Unlock::left(), 'one pass, two uploads'); same(null, Unlock::run(), 'the run is over');
    yes(Unlock::take() && Unlock::take(), 'two uploads'); same(false, Unlock::take(), 'a third needs the pages again');
    Unlock::giveBack(); same(1, Unlock::left(), 'an upload that failed comes back');
    $at('2026-12-10 11:30:00'); same(0, Unlock::left(), 'a pass ends after its time');
    $gate(false); same(true, Unlock::take(), 'switched off: Free uploads go straight through'); same(false, Unlock::state()['gate']);
    // the dashboard keeps every number within its limits, a direct link must be https
    same(['steps' => 5, 'wait' => 30, 'perPass' => 1, 'link' => '', 'meta' => 'abc-123script'], array_intersect_key(Unlock::clean(['steps' => 9, 'wait' => 99, 'perPass' => 0, 'link' => 'http://x.example', 'meta' => 'abc-123<script>']), array_flip(['steps', 'wait', 'perPass', 'link', 'meta'])));
    same('https://example.com/ad?z=1', Unlock::clean(['link' => 'https://example.com/ad?z=1'])['link']);
    $plans = json_encode(\Lorcove\Domain\Plans::comparison()); yes(str_contains($plans, 'Uploads without ads'), 'the plans say Premium uploads without ads');
});
$test('abandoned photos are cleaned up after two weeks; published and account photos never', function () use ($req, $greet, $op, $photo, $newUser, $at) {
    $at('2026-12-01 10:00:00');
    $old = Projects::create($req(), 'lilac-wishes', $greet())['project']; $x = Media::upload(null, $photo(), 'image', $old)['public_id'];
    $live = Projects::create($req(), 'lilac-wishes', $greet()); $y = Media::upload(null, $photo(), 'image', $live['project'])['public_id'];
    Projects::publish($req(['X-Owner-Key' => $live['ownerKey']]), $live['project']['public_id'], $greet(['photo' => ['source' => 'upload', 'id' => $y]]), null, '', $op());
    $u = $newUser(); $mine = Projects::create($req(), 'lilac-wishes', $greet())['project']; $z = Media::upload($u, $photo(), 'image', $mine)['public_id'];
    $at('2026-12-10 10:00:00'); Worker::run(['cleanup']); yes(is_dir(LC_STORAGE . "/media/$x"), 'deleted too early');
    $at('2026-12-20 10:00:00'); Worker::run(['cleanup']);
    yes(!is_dir(LC_STORAGE . "/media/$x"), 'abandoned photo still there'); yes(is_dir(LC_STORAGE . "/media/$y"), 'published photo deleted'); yes(is_dir(LC_STORAGE . "/media/$z"), 'account photo deleted');
});
$test('size and storage limits are explained', function () use ($newUser, $premiumUser, $tmp, $photo, $png) {
    $f = $png; $file = $photo;
    $u = $premiumUser(); $was = Config::get('limits'); Config::set('limits.image_bytes', 10); $e = refused(422, fn() => Media::upload($u, $file())); yes(str_contains($e->getMessage(), 'limit'), $e->getMessage());
    Config::set('limits.image_bytes', $was['image_bytes']); Config::set('limits.premium_storage_bytes', 20); refused(413, fn() => Media::upload($u, $file())); Config::set('limits.premium_storage_bytes', $was['premium_storage_bytes']);
    file_put_contents("$tmp/fake.jpg", '<?php system($_GET[0]);'); refused(422, fn() => Media::upload($u, ['tmp_name' => "$tmp/fake.jpg"] + $file()));
});

echo "Fun pages\n";
$fun = fn(string $who = 'him', bool $private = false) => ['fields' => $who === 'her' ? ['myName' => 'Bea', 'yourName' => 'Paolo'] : ['myName' => 'Paolo', 'yourName' => 'Bea']] + ($private ? ['link' => ['private' => true]] : []); // 'her': Bea sends it
$test('fun: every Fun design is a whole game of its own: cover, fonts, module, look, answers, link picture, art', function () use ($def, $fun) {
    $games = []; $answers = (new ReflectionClassConstant(Play::class, 'ANSWERS'))->getValue();
    $read = fn(string $f) => (string) file_get_contents($f);
    [$mount, $pic, $cover, $css] = [$read(LC_PUBLIC . '/assets/js/play/mount.js'), $read(LC_PUBLIC . '/assets/js/play/picture.js'), $read(LC_ROOT . '/app/views/guest/play-cover.php'), $read(LC_PUBLIC . '/assets/css/play.css')];
    foreach (Templates::all(null, true) as $t) {
        $d = $def($t['id']); if (!Play::is($d)) continue;
        $g = Play::game($d); yes($g !== '' && !isset($games[$g]), "{$t['id']}: the game \"$g\" is empty or already used by " . ($games[$g] ?? '')); $games[$g] = $t['id'];
        same('each', $d['freePhotos'] ?? null, "{$t['id']}: Free photos are counted per person");
        yes(isset(Play::COVER_FONTS[$g]), "$g: no cover fonts"); foreach (Play::COVER_FONTS[$g] ?? [] as $font) yes(is_file(LC_PUBLIC . "/assets/fonts/$font"), "$g: font $font missing");
        yes(is_file(LC_PUBLIC . "/assets/js/play/$g.js"), "$g: no js/play/$g.js"); yes(str_contains($mount, "$g: () => import('./$g.js')"), "$g: not in GAMES (mount.js)");
        yes((bool) preg_match('/^  ' . preg_quote($g, '/') . ': \(/m', $mount), "$g: its cover leaves with no move of its own (EXITS in mount.js)");
        yes((bool) preg_match('/^\s+' . preg_quote($g, '/') . '\(x, /m', $pic), "$g: no link picture in picture.js");
        yes(str_contains($cover, "\$game === '$g'") || is_file(LC_ROOT . "/app/views/guest/covers/$g.php"), "$g: no cover (play-cover.php or views/guest/covers/$g.php)");
        yes(str_contains($css . (is_file($own = LC_PUBLIC . "/assets/css/play/$g.css") ? $read($own) : ''), ".pl-$g"), "$g: no look (play.css or css/play/$g.css)"); yes(isset($answers[$g]), "$g: takes no answers");
        yes(!str_contains(Play::summary($g, [], Play::cast($fun())), 'played your page'), "$g: no summary of its own");
        foreach (array_merge($d['play']['art'] ?? [], ['social-og.jpg']) as $file) yes(is_file(LC_PUBLIC . "/assets/art/{$d['art']['dir']}/$file"), "$g: art $file missing");
        foreach (['myName', 'yourName', 'myPhotos', 'yourPhotos', 'video1', 'video2', 'video3'] as $id) same('free', array_column($d['fields'], 'tier', 'id')[$id] ?? null, "{$t['id']}: $id is on Free");
        yes(!array_intersect(['herName', 'hisName', 'sender', 'herPhotos', 'hisPhotos'], array_column($d['fields'], 'id')), "{$t['id']}: still her, him and who sends it, not Me and You");
    }
    yes(count($games) >= 3, 'only ' . count($games) . ' Fun designs');
});
$test('fun: the link says who sent the magic, in their own words; a private link names nobody, not even in its picture', function () use ($def, $fun) {
    $d = $def('flowers-for-you');
    same('Paolo sent a magic ✨', GuestView::shareMeta($d, $fun('him'))['title']); same('Bea sent a magic ✨', GuestView::shareMeta($d, $fun('her'))['title']);
    yes(str_starts_with(GuestView::shareMeta($d, $fun('her'))['description'], 'For Paolo.'), 'the line for the one who opens it');
    $p = GuestView::shareMeta($d, $fun('him', true)); same('Someone sent you a magic ✨', $p['title']); yes(!str_contains(json_encode($p), 'Bea') && !str_contains(json_encode($p), 'Paolo'), 'a private link named them');
    $who = fn(array $c) => array_intersect_key($c, ['me' => 1, 'you' => 1, 'from' => 1, 'to' => 1]);
    same(['me' => 'Paolo', 'you' => 'Bea', 'from' => 'Paolo', 'to' => 'Bea'], $who(Play::cast(['fields' => ['myName' => ' Paolo ', 'yourName' => 'Bea']])));
    same(['me' => 'Bea', 'you' => 'Paolo', 'from' => 'Bea', 'to' => 'Paolo'], $who(Play::cast(['fields' => ['herName' => ' Bea ', 'hisName' => 'Paolo', 'sender' => 'her']])), 'a page made before Me and You');
    same('Paolo', Play::cast(['fields' => ['hisName' => 'Paolo', 'sender' => 'nobody']])['me'], 'before Me and You, anything else was him');
    same(['me' => 'herPhotos', 'you' => 'hisPhotos'], Play::photoFields(['fields' => ['herName' => 'Bea', 'sender' => 'her']])); same(['me' => 'myPhotos', 'you' => 'yourPhotos'], Play::photoFields(['fields' => []]));
    same('Bea won the fight 2–1 🥊', Play::summary('knockout', ['winner' => 'you', 'score' => '2–1'], Play::cast($fun())), 'the one who opened it won');
    same('Paolo won the fight 2–1 🥊', Play::summary('knockout', ['winner' => 'her', 'score' => '2–1'], Play::cast(['fields' => ['herName' => 'Paolo', 'hisName' => 'Bea', 'sender' => 'her']])), 'an answer saved before Me and You');
    same(LC_STORAGE . '/share/abc.jpg', Play::picturePath('../a/b/c'), 'no way out of the share folder');
});
$test('fun: what the other one chose reaches the creator: known answers only, one row per play-through, said in words', function () use ($req, $op, $def, $newUser, $fun) {
    $u = $newUser(); Users::actAs($u);
    $p = Projects::create($req(), 'flowers-for-you', $fun())['project']; Projects::publish($req(), $p['public_id'], null, null, 'Fun-' . bin2hex(random_bytes(3)), $op());
    Users::actAs(null);
    $link = Links::forProject((int) $p['id']); $d = $def('flowers-for-you'); $draft = Draft::sanitize($d, $fun());
    $send = fn(array $a, string $key = 'play-key-0001', string $game = 'flowers') => Play::submit($link, $d, $draft, ['game' => $game, 'answers' => $a, 'submitKey' => $key]);
    refused(422, fn() => $send(['took' => true], 'play-key-0001', 'date')); refused(422, fn() => $send(['nonsense' => 1])); refused(422, fn() => $send(['took' => true], 'bad key!'));
    $first = $send(['took' => true, 'dodges' => 3, 'html' => '<b>x</b>']);
    same('Bea took your flowers 💐 after trying to say no 3 times', $first['summary']); same(false, $first['updated']);
    $again = $send(['kiss' => 1]); same(true, $again['updated']); same($first['id'], $again['id'], 'the kiss joins the same play-through');
    same('Bea took your flowers 💐 after trying to say no 3 times and sent you a kiss 😘', $again['summary']);
    $send(['took' => true, 'dodges' => 0], 'play-key-0002');
    $list = Play::list((int) $p['id']); same(2, count($list)); same(['took' => true, 'dodges' => 3, 'kiss' => true], $list[1]['answers'], 'unknown answers are dropped');
    same('Bea took your flowers 💐 right away', $list[0]['summary']);
    same(2, (int) DB::value("SELECT COUNT(*) FROM mail_outbox WHERE to_addr = :e AND idempotency_key LIKE 'play:%'", ['e' => $u['email']]), 'one email per play-through');
    same(false, Play::delete((int) $p['id'] + 999, $list[0]['id']), 'another page deleted it'); same(true, Play::delete((int) $p['id'], $list[0]['id'])); same(1, count(Play::list((int) $p['id'])));
    $c = Play::cast($fun());
    same('Bea said yes to a date 🎬: Saturday at 7 PM · Rooftop · Ramen · I’ll pick you up · “wear red”', Play::summary('date', ['yes' => true, 'day' => 'Saturday', 'time' => '7 PM', 'place' => 'Rooftop', 'food' => 'Ramen', 'meet' => 'I’ll pick you up', 'note' => 'wear red'], $c));
    same('Bea won the fight 3–1 🥊 · 41 punches · 2 kiss attacks', Play::summary('knockout', ['winner' => 'her', 'score' => '3–1', 'hits' => 41, 'specials' => 2], $c));
    // The Know-Me Show: the key is the sender's own answers (draft, else the field's default); the server does the counting
    $quiz = $def('know-me-show'); $key = Play::quizKey($quiz, ['fields' => ['q1' => 'pizza', 'q3' => 'not-a-choice']]);
    same(['q1' => 'pizza', 'q2' => 'call', 'q3' => 'time', 'q4' => 'beach', 'q5' => 'me'], $key, 'a choice the field does not have falls back to its default');
    same('Bea knows you 3/5 📺 · 545 points · missed your love language, who fell first', Play::summary('quiz', ['picks' => 'pizza,call,words,beach,you', 'score' => 3, 'points' => 545], $c, $key));
    same('Bea knows you 5/5 📺 · 820 points · a perfect score 💯', Play::summary('quiz', ['picks' => 'pizza,call,time,beach,me', 'score' => 1, 'points' => 820], $c, $key), 'the page claimed 1 right; the server counts 5');
    same('Bea knows you 0/5 📺 · missed your comfort food, what you do when sad, your love language, your dream date, who fell first', Play::summary('quiz', ['picks' => ',,,,', 'score' => 4], $c, $key), 'no answer in time is a miss, whatever the page says');
    yes(str_starts_with(Play::summary('quiz', ['picks' => ',,,,', 'score' => 0], $c, $key), 'Bea knows you 0/5'), 'played and timed out every time is still a play-through');
    same('Bea opened your Know-Me Show 📺', Play::summary('quiz', [], $c, $key));
    // every game's line, with every answer it takes and with only its first: words of its own, never a PHP error
    // (Sorry Na's line once read “$how” as a variable named `$how”`, and its creator got nothing)
    foreach ((new ReflectionClassConstant(Play::class, 'ANSWERS'))->getValue() as $game => $types) {
        $full = array_map(fn($t) => match ($t) { 'bool' => true, 'int' => 2, 'side' => 'you', default => 'x' }, $types);
        foreach ([$full, array_slice($full, 0, 1, true)] as $a) {
            $line = Play::summary($game, $a, $c, $game === 'quiz' ? $key : []);
            yes(str_starts_with($line, 'Bea ') && $line !== 'Bea played your page', "$game: a line of its own, got “{$line}”");
        }
    }
});
$test('fun: the link picture is the page’s own 1200 × 630 JPEG and nothing else; without one, or on a private link, the design’s', function () use ($req, $op, $def, $fun) {
    $made = Projects::create($req(), 'kilig-knockout', $fun('her')); $p = $made['project'];
    Projects::publish($req(['X-Owner-Key' => $made['ownerKey']]), $p['public_id'], null, null, '', $op());
    $link = Links::forProject((int) $p['id']); $d = $def('kilig-knockout'); $design = Url::art($d['art']['dir'] . '/social-og.jpg');
    same(null, Play::pictureUrl($link)); same($design, Play::linkPicture($link, $d, $fun('her')), 'no picture yet');
    refused(422, fn() => Play::savePicture($p, '')); refused(422, fn() => Play::savePicture($p, '<?php echo 1; ?>'));
    if (!extension_loaded('gd')) return;
    $img = function (int $w, int $h, bool $png = false) { $im = imagecreatetruecolor($w, $h); imagefilledrectangle($im, 0, 0, $w - 1, $h - 1, imagecolorallocate($im, 200, 40, 60)); ob_start(); $png ? imagepng($im) : imagejpeg($im, null, 85); return (string) ob_get_clean(); };
    refused(422, fn() => Play::savePicture($p, $img(1200, 630, true)), null); refused(422, fn() => Play::savePicture($p, $img(1200, 600)));
    yes(Play::savePicture($p, $img(1200, 630))['bytes'] > 0, 'saved'); yes(is_file(Play::picturePath($p['public_id'])), 'stored');
    $own = Play::linkPicture($link, $d, $fun('her')); yes((bool) preg_match('#/picture\.jpg\?v=\d+$#', $own), "address: $own");
    same($design, Play::linkPicture($link, $d, $fun('her', true)), 'a private link showed the picture with their names');
});
$test('fun: Free photos of me and of you are not counted any more; the design holds three of each', function () use ($req, $photo, $def, $fun) {
    $p = Projects::create($req(), 'flowers-for-you', $fun())['project'];
    $add = fn(array $keep, array $count) => Media::upload(null, $photo(), 'image', $p, $keep, $count)['public_id'];
    $her = []; for ($i = 0; $i < 4; $i++) $her[] = $add($her, $her);
    $him = []; for ($i = 0; $i < 3; $i++) $him[] = $add([...$her, ...$him], $him);
    $d = $def('flowers-for-you'); $g = fn(array $ids) => array_map(fn($id) => ['source' => 'upload', 'id' => $id], $ids);
    $tier = fn(array $h, array $m) => Draft::requiredTier($d, Draft::sanitize($d, ['fields' => $fun()['fields'] + ['yourPhotos' => $g($h), 'myPhotos' => $g($m)]], null, null, (int) $p['id']));
    same('free', $tier(array_slice($her, 0, 3), $him)['tier'], 'three of each');
    $four = Draft::sanitize($d, ['fields' => $fun()['fields'] + ['yourPhotos' => $g($her), 'myPhotos' => $g($him)]], null, null, (int) $p['id']);
    same(array_slice($her, 0, 3), array_column($four['fields']['yourPhotos'], 'id'), 'the design holds three of you, a fourth is left out'); same('free', $tier($her, $him)['tier']);
});
echo "Mail\n";
$start = function (string $script, int $port, string $dir) { $p = proc_open([PHP_BINARY, __DIR__ . "/fakes/$script.php", (string) $port, $dir], [1 => ['pipe', 'w'], 2 => ['file', sys_get_temp_dir() . "/lorcove-$script.log", 'a']], $pipes); fgets($pipes[1]); return $p; };
$servers = [$start('smtp', $smtpPort, "$tmp/smtp"), $start('imap', $imapPort, "$tmp/imap")];
$connect = function (bool $on) use ($smtpPort, $imapPort) {
    foreach (['transport' => $on ? 'smtp' : 'file', 'smtp_host' => '127.0.0.1', 'smtp_port' => $smtpPort, 'smtp_encryption' => 'none', 'smtp_user' => 'contact@lorcove.com', 'smtp_pass' => 'right-password', 'imap_host' => $on ? '127.0.0.1' : '', 'imap_port' => $imapPort, 'imap_encryption' => 'none'] as $k => $v) Config::set("mail.$k", $v);
};
$inquiry = function (string $email, string $date = '2027-05-08') { $r = Inquiries::submit(['name' => 'Tita Baby Reyes', 'email' => $email, 'occasion' => 'Wedding', 'event_date' => $date, 'direction' => 'A garden wedding with capiz and sampaguita.', 'consent' => '1', 'submit_key' => 'k' . md5($email)], [], null, 'h'); return $r['inquiry']; };
$test('inquiry: one acknowledgment and one alert, even when the form is sent twice; wording with and without a date', function () use ($inquiry) {
    $a = $inquiry('tita1@example.test'); $again = $inquiry('tita1@example.test'); same($a['id'], $again['id']);
    $rows = DB::all("SELECT * FROM mail_outbox WHERE related_id = :i AND related_type LIKE 'inquiry%' ORDER BY id", ['i' => $a['id']]); same(2, count($rows));
    same('We received your Lorcove inquiry · ' . $a['reference'], $rows[0]['subject']); yes(str_contains($rows[0]['body_text'], 'received your request for May 8, 2027.'), $rows[0]['body_text']); same('tita1@example.test', $rows[1]['reply_to']);
    $b = $inquiry('tita2@example.test', ''); yes(str_contains(DB::value("SELECT body_text FROM mail_outbox WHERE to_addr = 'tita2@example.test'"), 'received your request. ') || str_contains(DB::value("SELECT body_text FROM mail_outbox WHERE to_addr = 'tita2@example.test'"), "received your request.\n"), 'clause without a date');
});
$test('SMTP: sent, refused, unreachable with back-off, and "not confirmed" is never sent twice', function () use ($connect, $smtpPort) {
    $connect(true); DB::exec("UPDATE mail_outbox SET status = 'captured' WHERE status = 'queued'");
    $ok = Mail::queue('t-ok', 'ok@example.test', 'Hello ñ', "Line\n.dot line", '<p>Hello</p>'); $no = Mail::queue('t-no', 'reject@example.test', 'x', 'x'); $drop = Mail::queue('t-drop', 'drop@example.test', 'x', 'x');
    $r = array_column(Mail::sendDue(), 'status', 'id'); same(['sent', 'retrying', 'ambiguous'], [$r[$ok], $r[$no], $r[$drop]]);
    $row = DB::one('SELECT * FROM mail_outbox WHERE id = :i', ['i' => $ok]); yes(str_contains($row['transport_response'], 'FAKE'), 'queue id'); yes(str_contains(file_get_contents(glob($GLOBALS['tmp'] . '/smtp/*.eml')[0]), $row['message_id']), 'message id on the wire');
    same([], Mail::sendDue(), 'nothing due again immediately'); Clock::set(Clock::now()->modify('+2 days')); $later = array_column(Mail::sendDue(), 'id'); yes(in_array($no, $later, true) && !in_array($drop, $later, true), 'ambiguous message was retried by itself');
    Clock::set(null); try { (new SmtpTransport('127.0.0.1', $smtpPort, 'none', 'x', 'wrong'))->verify(); throw new RuntimeException('wrong password accepted'); } catch (RuntimeException $e) { yes(str_contains($e->getMessage(), '(auth)'), $e->getMessage()); yes(!str_contains($e->getMessage(), base64_encode('wrong')), 'password in error'); }
});
$test('mailbox: replies join their inquiry, attachments too, duplicates and bounces are handled, mail is never changed', function () use ($connect, $inquiry, $tmp) {
    $connect(true); $q = $inquiry('tita3@example.test'); $ack = DB::one("SELECT * FROM inquiry_messages WHERE inquiry_id = :i", ['i' => $q['id']]);
    $png = base64_encode(base64_decode('iVBORw0KGgoAAAANSUhEUgAAAEAAAABAAQMAAACQp+OdAAAAA1BMVEX///+nxBvIAAAAD0lEQVQoz2NgGAWjgJ4AAAJAAAG4vyWoAAAAAElFTkSuQmCC'));
    $put = fn(int $uid, string $m) => file_put_contents("$tmp/imap/$uid.eml", str_replace("\n", "\r\n", $m));
    $put(1, "From: =?UTF-8?Q?Tita_Baby_Re=C3=B1a?= <tita3@example.test>\nTo: contact@lorcove.com\nSubject: Re: your quote\nMessage-ID: <r1@example.test>\nIn-Reply-To: {$ack['message_id']}\nReferences: {$ack['message_id']}\nMIME-Version: 1.0\nContent-Type: multipart/mixed; boundary=\"b1\"\n\n--b1\nContent-Type: text/plain; charset=UTF-8\nContent-Transfer-Encoding: quoted-printable\n\nGusto ko ng burgundy, ma=C3=B1ana na!\n\nOn Tue, Dec 1, 2026 at 9:00 AM Lorcove wrote:\n> old text\n--b1\nContent-Type: image/png; name=\"peg.png\"\nContent-Disposition: attachment; filename=\"peg.png\"\nContent-Transfer-Encoding: base64\n\n$png\n--b1\nContent-Type: application/octet-stream; name=\"x.exe\"\nContent-Disposition: attachment; filename=\"x.exe\"\nContent-Transfer-Encoding: base64\n\nTVqQAAM=\n--b1--\n");
    $put(2, "From: someone@else.test\nSubject: About {$q['reference']}\nMessage-ID: <r2@example.test>\nContent-Type: text/html; charset=ISO-8859-1\n\n<p>Is the 8th free?</p><blockquote>old</blockquote>");
    $put(3, "From: promo@spam.test\nSubject: Sale\nMessage-ID: <r3@spam.test>\n\nBuy now");
    $put(4, "From: MAILER-DAEMON@mx.test\nSubject: Undelivered Mail Returned to Sender\nMessage-ID: <b1@mx.test>\n\nDiagnostic-Code: smtp; 550 5.1.1 No such user\nMessage-ID: {$ack['message_id']}\n");
    $put(5, "From: contact@lorcove.com\nSubject: our own copy\nMessage-ID: <own@lorcove.com>\n\nx");
    $r = MailboxSync::run(); same('ok', $r['status'], json_encode($r)); same([4, 2, 1, 1], [$r['seen'], $r['matched'], $r['bounces'], $r['files']], json_encode($r));
    $in = DB::all("SELECT * FROM inquiry_messages WHERE inquiry_id = :i AND direction = 'in' ORDER BY id", ['i' => $q['id']]); same('Gusto ko ng burgundy, mañana na!', $in[0]['body_text']); same('Is the 8th free?', $in[1]['body_text']);
    same('peg.png', DB::value('SELECT original_name FROM inquiry_files WHERE inquiry_id = :i', ['i' => $q['id']])); same('failed', DB::value('SELECT status FROM mail_outbox WHERE message_id = :m', ['m' => $ack['message_id']]), 'bounced message');
    $again = MailboxSync::run(); same([0, 0], [$again['seen'], $again['matched']], 'second run'); Settings::forget('mail.imapCursor'); $full = MailboxSync::run(); same(0, count(DB::all("SELECT id FROM inquiry_messages WHERE inquiry_id = :i AND direction = 'in'", ['i' => $q['id']])) - 2, 'duplicates after a rebuilt mailbox');
    Config::set('mail.smtp_pass', 'wrong'); $bad = MailboxSync::run(); same('failed', $bad['status']); yes(Settings::get('mail.imapError')['message'] !== '', 'error kept for staff'); $connect(false); same('not_configured', MailboxSync::run()['status']);
});
$test('worker: repeats safely, recovers stuck sends, keeps creator data', function () use ($connect) {
    $connect(false); $id = Mail::queue('stuck', 'a@b.test', 's', 't'); DB::update('mail_outbox', ['status' => 'sending', 'next_attempt_at' => Clock::sql(Clock::now()->modify('-1 hour'))], ['id' => $id]);
    $n = (int) DB::value('SELECT COUNT(*) FROM projects'); $a = Worker::run(); same(1, $a['mail']['recovered']); same('ambiguous', DB::value('SELECT status FROM mail_outbox WHERE id = :i', ['i' => $id]));
    $b = Worker::run(); same(0, $b['mail']['recovered']); same($n, (int) DB::value('SELECT COUNT(*) FROM projects')); same('not_configured', $b['metric']['status']);
});

echo "Sponsor and addresses\n";
$test('paid-out total: fresh, dated when old, hidden when not approved', function () use ($at) {
    $at('2026-12-02T00:00:00Z'); DB::insert('sponsor_metrics', ['sponsor' => 'WaizEarn', 'metric' => 'confirmed_rewards_paid', 'meaning' => 'm', 'value_cents' => 3415424, 'currency' => 'PHP', 'as_of' => '2026-08-23 03:46:20', 'fetched_at' => Clock::sql(), 'source' => 't']);
    Settings::set('sponsor.metric', ['enabled' => true, 'maxAgeHours' => 72], 't'); same(['₱34,154', true], [Sponsors::metric('WaizEarn')['label'], Sponsors::metric('WaizEarn')['fresh']]);
    $at('2026-12-06T00:00:00Z'); same(false, Sponsors::metric('WaizEarn')['fresh']); Settings::set('sponsor.metric', ['enabled' => false], 't'); same(null, Sponsors::metric('WaizEarn'));
});
$test('addresses: subdomains, path mode and a sub-folder all build correct links', function () {
    $was = Config::get('app'); same('https://wedding.lorcove.test/Jeo-&-Ghelee/invitation', Url::publication('wedding', 'Jeo-&-Ghelee', 'invitation'));
    foreach (['scheme' => 'http', 'host' => 'localhost', 'base' => '/lorcove', 'module_mode' => 'path'] as $k => $v) Config::set("app.$k", $v);
    same('http://localhost/lorcove/wedding/Jeo-&-Ghelee/invitation', Url::publication('wedding', 'Jeo-&-Ghelee', 'invitation')); same('http://localhost/lorcove/studio', Url::main('/studio')); same('/lorcove/assets/art/x.webp', Url::art('x.webp'));
    same('/studio', Url::strip('/lorcove/studio')); same('/lorcovely', Url::strip('/lorcovely')); same('/', Url::strip('/lorcove')); yes(str_starts_with(Stock::client(Stock::get('music-lilac'))['url'], '/lorcove/assets/'), 'library media'); same(true, Url::isOwnOrigin('http://localhost')); same(false, Url::isOwnOrigin('http://localhost:81'));
    foreach ($was as $k => $v) Config::set("app.$k", $v);
});

echo "Files served by the front controller\n";
$test('static fallback: right bytes, ranges for phones, nothing outside the public folder', function () {
    $serve = function (string $uri, array $extra = []) { $_SERVER = ['REQUEST_METHOD' => 'GET', 'REQUEST_URI' => $uri] + $extra; ob_start(); $ok = Lorcove\Core\StaticFiles::serve(); return [$ok, ob_get_clean()]; };
    $css = file_get_contents(LC_PUBLIC . '/assets/css/guest.css');
    same([true, $css], $serve('/assets/v1a2b3/css/guest.css'), 'versioned asset');
    same([true, substr($css, 0, 10)], $serve('/assets/css/guest.css', ['HTTP_RANGE' => 'bytes=0-9']), 'range');
    same([true, substr($css, -5)], $serve('/assets/css/guest.css', ['HTTP_RANGE' => 'bytes=-5']), 'suffix range');
    foreach (['/assets/../../app/templates/lilac-wishes.json', '/assets/%2e%2e/%2e%2e/app/templates/lilac-wishes.json','/.htaccess', '/index.php', '/router.php', '/assets/css/../../index.php', '/assets/nope.css', "/assets/css/guest.css\0.png"] as $bad) same(false, $serve($bad)[0], $bad);
    $_SERVER = [];
});

$test('asset version: files uploaded by hand get a new version within five minutes, nothing else does', function () use ($tmp) {
    $dir = "$tmp/assets-v"; @mkdir("$dir/assets/js", 0700, true); @mkdir("$dir/assets/css", 0700, true);
    $files = ["$dir/assets/js/a.js", "$dir/assets/css/b.css"]; foreach ($files as $f) { file_put_contents($f, basename($f)); touch($f, time() - 3600); }
    $cache = "$dir/build-id"; $v = function (bool $live = true) use ($cache, $dir) { clearstatcache(); return Lorcove\Core\Assets::version($cache, "$dir/assets", $live); };
    $age = function (int $s) use ($cache) { touch($cache, time() - $s); };
    $first = $v(); same(2, count(explode("\n", file_get_contents($cache))), 'first visit: the version and the fingerprint it stands for');
    $age(600); same($first, $v(), 'nothing changed: the same version'); clearstatcache(); yes(time() - filemtime($cache) < 5, 'checked: the next five minutes start');
    touch($files[0], time() - 60); $age(30); same($first, $v(), 'within five minutes the file is believed as it is');
    $age(301); $second = $v(); yes($second !== $first && $second !== '', 'a script uploaded by hand: a new version after five minutes');
    foreach ($files as $f) touch($f, time() - 3600);
    file_put_contents($cache, 'deployed1'); $age(400); same('deployed1', $v(), 'one line (deploy.php, older code), newer than every asset: kept');
    same(2, count(explode("\n", file_get_contents($cache))), 'and the fingerprint is noted beside it');
    file_put_contents($cache, 'deployed2'); $age(400); touch($files[1], time() - 100); yes(!in_array($v(), ['deployed2', ''], true), 'one line, older than an asset: a new version');
    file_put_contents($cache, "bad id!\r\nzzz"); $age(0); same('badid', $v(), 'what the file says is cleaned before it goes into addresses');
    $local = $v(false); same($local, trim(file_get_contents($cache)), 'on this PC: worked out on every request');
});

// Last on purpose: the set-up test empties lorcove_test and builds it again.
echo "WaizEarn link (Connect Lorcove)\n";
Config::set('waizearn.staff_secret', bin2hex(random_bytes(32))); Config::set('waizearn.staff_issuer', 'waizearn-dashboard'); Config::set('waizearn.link_url', 'https://waizearn.test');
$sign = function (string $action, array $over = [], string $body = '', ?string $secret = null): string {
    $now = Clock::ts();
    $c = Crypto::b64u((string) json_encode(array_merge(['iss' => 'waizearn-dashboard', 'aud' => 'lorcove-staff', 'sub' => 'waiz:admin:t1', 'name' => 'Admin', 'role' => 'admin', 'iat' => $now, 'exp' => $now + 60,
        'jti' => Crypto::token(18), 'act' => $action, 'bh' => hash('sha256', $body)], $over)));
    return $c . '.' . Crypto::b64u(hash_hmac('sha256', $c, $secret ?? Config::str('waizearn.staff_secret'), true));
};
$linkReq = fn(string $method, string $assertion, string $body = '') => new Request($method, 'lorcove.test', '/api/link/x', [], [], [], ['REMOTE_ADDR' => '203.0.113.7', 'HTTP_X_LORCOVE_STAFF' => $assertion, 'QUERY_STRING' => '', 'CONTENT_TYPE' => 'application/json', 'HTTP_CONTENT_TYPE' => 'application/json'], [], $body);
$answer = fn(int $status, array $json) => fn(string $url, string $body): array => ['status' => $status, 'body' => (string) json_encode($json)];
$test('link: a signed admin request passes without the database, once; every other one is refused', function () use ($sign, $linkReq) {
    $a = $sign('link.status');
    same('admin', \Lorcove\Domain\Link::authorize($linkReq('GET', $a), 'link.status')['role'], 'a signed admin');
    refused(401, fn() => \Lorcove\Domain\Link::authorize($linkReq('GET', $a), 'link.status'));
    refused(401, fn() => \Lorcove\Domain\Link::authorize($linkReq('GET', $sign('link.status', [], '', str_repeat('x', 64))), 'link.status'));
    refused(401, fn() => \Lorcove\Domain\Link::authorize($linkReq('GET', $sign('link.setup')), 'link.status'));
    refused(401, fn() => \Lorcove\Domain\Link::authorize($linkReq('GET', $sign('link.status', ['iat' => Clock::ts() - 400, 'exp' => Clock::ts() - 100])), 'link.status'));
    refused(401, fn() => \Lorcove\Domain\Link::authorize($linkReq('POST', $sign('link.setup', [], '{}'), '{"more":1}'), 'link.setup'));
    refused(403, fn() => \Lorcove\Domain\Link::authorize($linkReq('GET', $sign('link.status', ['role' => 'manager', 'sub' => 'waiz:manager:7'])), 'link.status'));
});
$test('link: pairing takes keys only from the WaizEarn address in the settings, keeps them encrypted, and they win', function () {
    $code = Crypto::token(32); $staff = bin2hex(random_bytes(32)); $partner = bin2hex(random_bytes(32)); $asked = null;
    $out = \Lorcove\Domain\Link::pair($code, function (string $url, string $body) use (&$asked, $staff, $partner): array {
        $asked = [$url, json_decode($body, true)];
        return ['status' => 200, 'body' => (string) json_encode(['ok' => true, 'staff_secret' => $staff, 'partner_secret' => $partner, 'issuer' => 'waizearn-dashboard'])];
    });
    same(['https://waizearn.test/partner/lorcove-link.php', ['code' => $code]], $asked, 'asked the configured address, with only the code');
    same(true, $out['linked']);
    same($staff, Config::str('waizearn.staff_secret'), 'the new staff key is in use');
    same($partner, Config::str('waizearn.partner_secret'), 'the new partner key is in use');
    $raw = (string) file_get_contents(LC_STORAGE . '/link.json');
    yes(!str_contains($raw, $staff) && !str_contains($raw, $partner), 'storage/link.json keeps the keys encrypted');
    Config::set('waizearn.staff_secret', 'from-the-settings-file-' . str_repeat('z', 20)); \Lorcove\Domain\Link::overlay();
    same($staff, Config::str('waizearn.staff_secret'), 'at start-up the paired key wins over the settings file');
});
$test('link: pairing refuses bad or unconfirmed codes and unusable keys, and keeps the keys it had', function () use ($answer) {
    $before = \Lorcove\Domain\Link::stored();
    refused(422, fn() => \Lorcove\Domain\Link::pair('short'));
    refused(403, fn() => \Lorcove\Domain\Link::pair(Crypto::token(32), $answer(404, ['ok' => false])), 'link_refused');
    refused(502, fn() => \Lorcove\Domain\Link::pair(Crypto::token(32), $answer(200, ['ok' => true, 'staff_secret' => 'short', 'partner_secret' => 'short'])), 'link_refused');
    refused(502, fn() => \Lorcove\Domain\Link::pair(Crypto::token(32), fn(): array => throw new RuntimeException('no route')), 'link_unreachable');
    same($before['staff_secret'], \Lorcove\Domain\Link::stored()['staff_secret'], 'the keys from before are still there');
    Config::set('waizearn.link_url', ''); Config::set('waizearn.site_url', 'ftp://waizearn.test');
    refused(503, fn() => \Lorcove\Domain\Link::pair(Crypto::token(32)), 'link_not_configured');
    Config::set('waizearn.link_url', 'https://waizearn.test');
});
$test('link: set-up on an empty database creates every table and the designs; a second one changes nothing', function () {
    DB::exec('SET FOREIGN_KEY_CHECKS = 0');
    foreach (DB::all('SHOW TABLES') as $row) DB::exec('DROP TABLE `' . reset($row) . '`');
    DB::exec('SET FOREIGN_KEY_CHECKS = 1');
    $s = \Lorcove\Domain\Link::status();
    same([0, false], [$s['database']['tables'], $s['ready']], 'empty and not ready');
    yes(count($s['database']['pending']) >= 3, 'every migration is pending');
    $r = \Lorcove\Domain\Link::setup(['sub' => 'waiz:admin:t1']);
    yes(in_array('Applying 001_core.sql', $r['log'], true), 'the migrations ran');
    same([true, []], [$r['status']['ready'], $r['status']['database']['pending']], 'ready, nothing pending');
    yes($r['status']['database']['designs'] > 0 && $r['status']['database']['library'] > 0, 'designs and library loaded');
    same('link.setup', DB::value("SELECT action FROM audit_log WHERE action LIKE 'link.%' ORDER BY id DESC LIMIT 1"), 'written into the team history');
    $again = \Lorcove\Domain\Link::setup(['sub' => 'waiz:admin:t1']);
    yes(in_array('schema is up to date', $again['log'], true), 'a second set-up only checks');
    same($r['status']['database']['tables'], $again['status']['database']['tables'], 'no table more or less');
});

foreach ($servers as $p) proc_terminate($p);
foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($tmp, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST) as $f) $f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname());
@rmdir($tmp);
echo "\n$pass passed, " . count($fail) . " failed\n";
exit($fail ? 1 : 0);
