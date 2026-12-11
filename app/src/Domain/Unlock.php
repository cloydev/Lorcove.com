<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Clock;
use Lorcove\Core\Crypto;
use Lorcove\Core\Session;

/**
 * Free uploads are paid for by ads, the way a short link is: a few short pages ("steps") that carry the owner's ads,
 * each with a short wait and a Continue button. Whoever gets through them earns a pass in this browser's session:
 * a number of uploads (photo or video) that last a while. Premium and Studio never see the pages.
 *
 * Everything is set in the dashboard (Settings › Free uploads and ads, StaffApi a_settings_unlock): on or off, how
 * many pages, the wait on each, uploads per pass, how long a pass lasts, the Monetag direct link the Continue button
 * opens, the ad tags the pages carry and Monetag's verification code.
 *
 * Session: lc_unlock = { left: int, until: ts, run: { id, done, shown, kind, back } }.
 */
final class Unlock
{
    public const DEFAULTS = ['enabled' => true, 'steps' => 3, 'wait' => 5, 'perPass' => 1, 'minutes' => 60, 'link' => '', 'code' => '', 'meta' => ''];
    public const KINDS = ['photo', 'video'];
    private const KEY = 'lc_unlock';

    /** What the owner set, on top of the defaults, always within the limits the dashboard allows. */
    public static function settings(): array
    {
        $s = array_replace(self::DEFAULTS, array_intersect_key((array) Settings::get('ads.unlock', []), self::DEFAULTS));
        return self::clean($s);
    }

    /** The same limits for what the dashboard sends and what is stored. */
    public static function clean(array $s): array
    {
        $int = fn($v, int $min, int $max, int $def) => is_numeric($v) ? max($min, min($max, (int) $v)) : $def;
        $link = trim((string) ($s['link'] ?? ''));
        return [
            'enabled' => filter_var($s['enabled'] ?? true, FILTER_VALIDATE_BOOLEAN),
            'steps' => $int($s['steps'] ?? 3, 1, 5, 3),
            'wait' => $int($s['wait'] ?? 5, 0, 30, 5),
            'perPass' => $int($s['perPass'] ?? 1, 1, 20, 1),
            'minutes' => $int($s['minutes'] ?? 60, 5, 1440, 60),
            'link' => preg_match('#^https://[^\s"<>]+$#i', $link) && strlen($link) <= 600 ? $link : '',
            'code' => mb_substr((string) ($s['code'] ?? ''), 0, 20000),
            'meta' => preg_replace('/[^A-Za-z0-9_.:-]/', '', mb_substr((string) ($s['meta'] ?? ''), 0, 200)) ?? '',
        ];
    }

    public static function enabled(): bool { return self::settings()['enabled']; }

    /** Pages carry ads (the owner's tags or the direct link), so they get the looser content policy. */
    public static function hasAds(): bool { $s = self::settings(); return trim($s['code']) !== '' || $s['link'] !== ''; }

    /** On the command line (the test suite) there is no browser session: the same state is kept in memory. */
    private static ?array $mem = null;
    private static function cli(): bool { return PHP_SAPI === 'cli' && session_status() !== PHP_SESSION_ACTIVE; }

    private static function data(): array
    {
        if (self::cli()) return self::$mem ?? [];
        $d = Session::get(self::KEY, []);
        return is_array($d) ? $d : [];
    }

    private static function save(array $d): void
    {
        if (self::cli()) { self::$mem = $d; return; }
        Session::put(self::KEY, $d);
    }

    /** A new browser (tests): no run, no pass. */
    public static function reset(): void { if (self::cli()) self::$mem = null; else Session::forget(self::KEY); }

    /** Uploads this browser may still make on its current pass (0 once the pass has run out). */
    public static function left(): int
    {
        $d = self::data();
        if ((int) ($d['left'] ?? 0) < 1) return 0;
        if ((int) ($d['until'] ?? 0) <= Clock::ts()) return 0;
        return (int) $d['left'];
    }

    /** Takes one upload from the pass before the work starts. false: there is none (the editor opens the pages). */
    public static function take(): bool
    {
        if (!self::enabled()) return true;
        if (self::left() < 1) return false;
        $d = self::data();
        $d['left'] = (int) $d['left'] - 1;
        self::save($d);
        return true;
    }

    /** The upload did not go through: the pass keeps it. */
    public static function giveBack(): void
    {
        if (!self::enabled()) return;
        $d = self::data();
        $d['left'] = (int) ($d['left'] ?? 0) + 1;
        if ((int) ($d['until'] ?? 0) <= Clock::ts()) $d['until'] = Clock::ts() + 600; // ten minutes to try again
        self::save($d);
    }

    /** A same-site path to come back to (the editor), never another site. */
    public static function back(string $path): string
    {
        $path = \Lorcove\Core\Url::strip(trim($path)); // the browser may send its own folder along (/lorcove/edit/… on this PC)
        return preg_match('#^/(?!/)[A-Za-z0-9/_\-.%]*$#', $path) && !str_contains($path, '..') ? $path : '/templates';
    }

    /** A new run through the pages; one that is under way for the same page and kind carries on. */
    public static function start(string $kind, string $back): array
    {
        $kind = in_array($kind, self::KINDS, true) ? $kind : 'photo';
        $back = self::back($back);
        $d = self::data();
        $run = $d['run'] ?? null;
        if (!is_array($run) || ($run['back'] ?? '') !== $back || ($run['kind'] ?? '') !== $kind || (int) ($run['at'] ?? 0) < Clock::ts() - 3600) {
            $run = ['id' => Crypto::token(12), 'done' => 0, 'shown' => 0, 'kind' => $kind, 'back' => $back, 'at' => Clock::ts()];
        }
        $d['run'] = $run;
        self::save($d);
        return $run;
    }

    public static function run(): ?array
    {
        $run = self::data()['run'] ?? null;
        return is_array($run) && isset($run['id']) ? $run : null;
    }

    /** The page of step $step was shown now: its wait starts here (only the first time, so a reload does not restart it). */
    public static function shown(int $step): void
    {
        $d = self::data();
        if (!isset($d['run']) || (int) $d['run']['done'] !== $step - 1) return;
        if ((int) ($d['run']['shownStep'] ?? 0) === $step && (int) $d['run']['shown'] > 0) return;
        $d['run']['shown'] = Clock::ts();
        $d['run']['shownStep'] = $step;
        self::save($d);
    }

    /** Seconds still to wait on step $step (0 when Continue may be pressed). */
    public static function waitLeft(int $step): int
    {
        $run = self::run();
        if (!$run || (int) ($run['shownStep'] ?? 0) !== $step) return self::settings()['wait'];
        return max(0, (int) $run['shown'] + self::settings()['wait'] - Clock::ts());
    }

    /**
     * Continue on step $step of run $id. Returns ['done' => bool, 'next' => int, 'back' => path, 'kind' => …].
     * Refuses a run that is not this browser's, a step out of order and a wait that has not passed.
     * @throws \Lorcove\Core\HttpError
     */
    public static function advance(string $id, int $step): array
    {
        $s = self::settings();
        $d = self::data();
        $run = $d['run'] ?? null;
        if (!is_array($run) || !hash_equals((string) ($run['id'] ?? ''), $id)) throw new \Lorcove\Core\HttpError(409, 'unlock_run', 'This page is out of date. Start again from your greeting.');
        $done = (int) $run['done'];
        if ($step !== $done + 1) return ['done' => false, 'next' => min($done + 1, $s['steps']), 'back' => $run['back'], 'kind' => $run['kind']];
        if ((int) ($run['shownStep'] ?? 0) !== $step) throw new \Lorcove\Core\HttpError(409, 'unlock_order', 'Open this page first, then continue.');
        // One second of grace for clocks and slow connections.
        if (Clock::ts() < (int) $run['shown'] + $s['wait'] - 1) throw new \Lorcove\Core\HttpError(429, 'unlock_wait', 'Wait for the timer, then continue.', ['wait' => self::waitLeft($step)]);
        $run['done'] = $step;
        $run['shown'] = 0;
        $run['shownStep'] = 0;
        if ($step >= $s['steps']) {
            $left = self::left();
            $d['left'] = $left + $s['perPass'];
            $d['until'] = Clock::ts() + $s['minutes'] * 60;
            unset($d['run']);
            self::save($d);
            return ['done' => true, 'next' => 0, 'back' => $run['back'], 'kind' => $run['kind']];
        }
        $d['run'] = $run;
        self::save($d);
        return ['done' => false, 'next' => $step + 1, 'back' => $run['back'], 'kind' => $run['kind']];
    }

    /** What the editor needs to know: whether uploads go through the pages, and how many are ready now. */
    public static function state(): array
    {
        $s = self::settings();
        return ['gate' => $s['enabled'], 'left' => $s['enabled'] ? self::left() : 0, 'steps' => $s['steps'], 'perPass' => $s['perPass'], 'minutes' => $s['minutes']];
    }

    /** Content policy for the pages that carry ads: third-party ad scripts, frames and pictures over https. */
    public static function csp(): string
    {
        return implode('; ', [
            "default-src 'self' https: data: blob:",
            "script-src 'self' 'unsafe-inline' 'unsafe-eval' https:",
            "style-src 'self' 'unsafe-inline' https:",
            "img-src 'self' data: blob: https:",
            "media-src 'self' blob: https:",
            "font-src 'self' data: https:",
            "connect-src 'self' https:",
            "frame-src https:",
            "worker-src 'self' blob:",
            "frame-ancestors 'self'",
            "form-action 'self'",
            "base-uri 'self'",
            "object-src 'none'",
        ]);
    }
}
