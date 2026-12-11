<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Clock;
use Lorcove\Core\Config;
use Lorcove\Core\Crypto;
use Lorcove\Core\DB;
use Lorcove\Core\Http;
use Lorcove\Core\HttpError;
use Lorcove\Core\Request;

/**
 * The link with the WaizEarn dashboard: one "Connect Lorcove" click pairs the two sites and gets Lorcove ready
 * (owner, 8 December 2026: one click, no database shared, no terminal on the server).
 *
 * Pairing, without anybody typing or copying a key:
 *  1. The dashboard (a signed-in WaizEarn admin) makes fresh keys and a one-time code, keeps them for three minutes in
 *     its protected/ folder, and sends only the code here: POST /api/link/pair {code}.
 *  2. Lorcove collects the keys with that code from the one WaizEarn address it trusts (WAIZEARN_LINK_URL, else
 *     WAIZEARN_SITE_URL, both from its own settings file, never from the request): …/partner/lorcove-link.php.
 *     That address hands keys out once, only for a code it issued itself, so nobody else can pair this copy.
 *  3. The keys are kept encrypted with APP_KEY in storage/link.json and win over the WAIZEARN_* keys of the settings file.
 *
 * Then, signed with the new keys like every staff request (StaffAuth::claims), the dashboard reads the state and runs the
 * release without a terminal: GET /api/link/status, POST /api/link/setup. Both work before the database exists, so their
 * one-use guard is a small file instead of the staff_nonces table. Only a WaizEarn admin (Lorcove owner) may call them.
 */
final class Link
{
    private const STORE = '/link.json';

    /** At start-up (bootstrap.php): paired keys replace the ones in the settings file. Never throws. */
    public static function overlay(): void
    {
        $k = self::stored();
        if ($k === null) return;
        Config::set('waizearn.staff_secret', $k['staff_secret']);
        Config::set('waizearn.partner_secret', $k['partner_secret']);
        Config::set('waizearn.staff_issuer', $k['issuer']);
    }

    /** @return array{staff_secret: string, partner_secret: string, issuer: string, site: string, linkedAt: string}|null */
    public static function stored(): ?array
    {
        $raw = @file_get_contents(LC_STORAGE . self::STORE);
        if (!is_string($raw) || $raw === '') return null;
        $box = json_decode($raw, true);
        if (!is_array($box) || !is_string($box['keys'] ?? null)) return null;
        try { $plain = Crypto::decrypt($box['keys']); } catch (\Throwable) { return null; }
        $k = is_string($plain) ? json_decode($plain, true) : null;
        if (!is_array($k) || !self::usableKey($k['staff_secret'] ?? null) || !self::usableKey($k['partner_secret'] ?? null)) return null;
        return ['staff_secret' => $k['staff_secret'], 'partner_secret' => $k['partner_secret'], 'issuer' => self::usableIssuer($k['issuer'] ?? null) ? $k['issuer'] : 'waizearn-dashboard',
            'site' => (string) ($box['site'] ?? ''), 'linkedAt' => (string) ($box['linkedAt'] ?? '')];
    }

    /** The WaizEarn address this copy pairs with, from its own settings file; '' when it has none it may use. */
    public static function trusted(): string
    {
        $u = rtrim(Config::str('waizearn.link_url') ?: Config::str('waizearn.site_url'), '/');
        $scheme = strtolower((string) parse_url($u, PHP_URL_SCHEME));
        if (!parse_url($u, PHP_URL_HOST) || !in_array($scheme, ['https', 'http'], true)) return '';
        return Config::isProduction() && $scheme !== 'https' ? '' : $u;
    }

    /**
     * Step 2 of pairing.
     * @param null|callable(string $url, string $body): array{status: int, body: string} $fetch stands in for the HTTPS call in tests
     */
    public static function pair(string $code, ?callable $fetch = null): array
    {
        if (!preg_match('/^[A-Za-z0-9_-]{40,86}$/', $code)) throw HttpError::bad('That link code is not valid.');
        $site = self::trusted();
        if ($site === '') throw new HttpError(503, 'link_not_configured', 'This Lorcove has no WaizEarn address to link with (WAIZEARN_SITE_URL in its settings file).');
        self::throttle(30, 600);
        $fetch ??= static fn(string $url, string $body): array => Http::request('POST', $url, ['Content-Type' => 'application/json', 'Accept' => 'application/json'], $body, 15);
        try {
            $r = $fetch($site . '/partner/lorcove-link.php', (string) json_encode(['code' => $code]));
        } catch (\Throwable $e) {
            error_log('[lorcove link] ' . $e->getMessage());
            throw new HttpError(502, 'link_unreachable', "Lorcove could not reach $site to confirm the link.");
        }
        $d = json_decode((string) ($r['body'] ?? ''), true);
        if ((int) ($r['status'] ?? 0) !== 200 || !is_array($d) || ($d['ok'] ?? false) !== true) {
            throw new HttpError(403, 'link_refused', "$site did not confirm this link. Press Connect again.");
        }
        $keys = ['staff_secret' => $d['staff_secret'] ?? null, 'partner_secret' => $d['partner_secret'] ?? null, 'issuer' => $d['issuer'] ?? 'waizearn-dashboard'];
        if (!self::usableKey($keys['staff_secret']) || !self::usableKey($keys['partner_secret']) || !self::usableIssuer($keys['issuer']) || $keys['staff_secret'] === $keys['partner_secret']) {
            throw new HttpError(502, 'link_refused', "The keys from $site cannot be used. Press Connect again.");
        }
        self::save($keys, $site);
        self::overlay();
        self::audit('link.paired', 'WaizEarn dashboard', ['site' => $site]);
        return ['linked' => true, 'site' => $site];
    }

    /** For /api/link/status and /api/link/setup: a signed WaizEarn admin, each request once. @return array the claims */
    public static function authorize(Request $r, string $action): array
    {
        $c = StaffAuth::claims($r, $action);
        if (($c['role'] ?? '') !== 'admin') throw HttpError::forbidden('Only a WaizEarn admin can connect or set up Lorcove.');
        self::spend((string) $c['jti'], (int) $c['exp']);
        return $c;
    }

    /** What works, and what a set-up would do. Reads only; safe on an empty database. */
    public static function status(): array
    {
        $db = ['connected' => false, 'name' => Config::str('db.name'), 'tables' => 0, 'pending' => Release::pending([]), 'designs' => 0, 'library' => 0, 'error' => null];
        try {
            DB::value('SELECT 1');
            $db['connected'] = true;
            $tables = array_map(static fn(array $row): string => (string) reset($row), DB::all('SHOW TABLES'));
            $db['tables'] = count($tables);
            if (in_array('schema_migrations', $tables, true)) $db['pending'] = Release::pending(array_column(DB::all('SELECT version FROM schema_migrations'), 'version'));
            if (in_array('templates', $tables, true)) $db['designs'] = (int) DB::value('SELECT COUNT(*) FROM templates');
            if (in_array('stock_media', $tables, true)) $db['library'] = (int) DB::value("SELECT COUNT(*) FROM stock_media WHERE status <> 'hidden'");
        } catch (\Throwable $e) {
            $db['error'] = $e instanceof \PDOException ? 'MySQL error ' . (int) ($e->errorInfo[1] ?? $e->getCode()) : 'unavailable';
        }
        $writable = [];
        foreach (Release::FOLDERS as $d) $writable[$d] = is_dir(LC_STORAGE . "/$d") ? is_writable(LC_STORAGE . "/$d") : is_writable(LC_STORAGE);
        $k = self::stored();
        return [
            'lorcove' => ['url' => Config::str('app.url'), 'env' => Config::str('app.env'), 'php' => PHP_VERSION],
            'database' => $db,
            'storage' => $writable,
            'link' => ['site' => self::trusted(), 'paired' => $k !== null, 'linkedAt' => $k['linkedAt'] ?? null, 'partnerUrl' => Config::str('waizearn.partner_url') !== ''],
            'ready' => $db['connected'] && !$db['pending'] && $db['designs'] > 0,
        ];
    }

    /** The release (Release::apply, the same as bin/deploy.php), then the new state. */
    public static function setup(array $claims): array
    {
        @set_time_limit(180);
        $log = Release::apply();
        self::audit('link.setup', (string) ($claims['sub'] ?? 'WaizEarn dashboard'), ['steps' => $log]);
        return ['log' => $log, 'status' => self::status()];
    }

    private static function save(array $keys, string $site): void
    {
        $file = LC_STORAGE . self::STORE;
        $json = (string) json_encode(['v' => 1, 'site' => $site, 'linkedAt' => Clock::now()->format(DATE_ATOM), 'keys' => Crypto::encrypt((string) json_encode($keys))], JSON_UNESCAPED_SLASHES);
        $tmp = $file . '.' . bin2hex(random_bytes(4)) . '.tmp';
        $failed = new HttpError(500, 'link_storage', 'Lorcove could not save the link: its storage folder is not writable.');
        if (@file_put_contents($tmp, $json) === false) throw $failed;
        @chmod($tmp, 0600);
        if (!@rename($tmp, $file)) { @unlink($file); if (!@rename($tmp, $file)) { @unlink($tmp); throw $failed; } }
    }

    /** One use per signed request, without the database: a small file of the ids seen in the last minutes. */
    private static function spend(string $jti, int $exp): void
    {
        self::withFile('link-used', function (array $used) use ($jti, $exp): array {
            if (isset($used[$jti])) throw HttpError::unauthorized('This request was already used (replay refused).');
            $used[$jti] = $exp + 60;
            return $used;
        }, static fn($until): bool => (int) $until > Clock::ts());
    }

    /** Each pairing asks WaizEarn a question: at most $max tries in $seconds, everybody together. */
    private static function throttle(int $max, int $seconds): void
    {
        self::withFile('link-tries', function (array $tries) use ($max): array {
            if (count($tries) >= $max) throw new HttpError(429, 'link_busy', 'Too many link attempts. Wait ten minutes and press Connect again.');
            $tries[] = Clock::ts();
            return $tries;
        }, static fn($at): bool => (int) $at > Clock::ts() - $seconds);
    }

    /** Read, prune, change and write a small JSON file under one lock. */
    private static function withFile(string $name, callable $change, callable $keep): void
    {
        $file = LC_STORAGE . "/cache/$name.json";
        if (!is_dir(dirname($file))) @mkdir(dirname($file), 0700, true);
        $fh = @fopen($file, 'c+');
        if ($fh === false) throw new HttpError(500, 'link_storage', 'Lorcove could not write to its storage folder.');
        try {
            flock($fh, LOCK_EX);
            $data = json_decode((string) stream_get_contents($fh), true);
            $data = $change(array_filter(is_array($data) ? $data : [], $keep));
            ftruncate($fh, 0);
            rewind($fh);
            fwrite($fh, (string) json_encode($data));
            fflush($fh);
        } finally {
            flock($fh, LOCK_UN);
            fclose($fh);
        }
    }

    /** Into the team history when it exists (not before the first set-up), and one line in the error log, never the keys. */
    private static function audit(string $action, string $who, array $details): void
    {
        error_log("[lorcove link] $action");
        try { Audit::log('staff:' . (str_starts_with($who, 'waiz:') ? $who : 'waiz:admin:dashboard'), 'owner', $action, 'link', null, null, $details); }
        catch (\Throwable) { /* no audit table yet */ }
    }

    private static function usableKey(mixed $v): bool { return is_string($v) && preg_match('/^[A-Za-z0-9_-]{32,128}$/', $v) === 1; }
    private static function usableIssuer(mixed $v): bool { return is_string($v) && preg_match('/^[a-z0-9][a-z0-9.-]{2,59}$/', $v) === 1; }
}
