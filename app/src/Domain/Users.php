<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Clock;
use Lorcove\Core\Crypto;
use Lorcove\Core\DB;
use Lorcove\Core\HttpError;
use Lorcove\Core\Session;
use Lorcove\Core\Str;

final class Users
{
    private static ?array $current = null;
    private static bool $loaded = false;

    public static function current(): ?array
    {
        if (self::$loaded) return self::$current;
        self::$loaded = true;
        $id = Session::get('uid');
        if (!$id) return null;
        $u = DB::one("SELECT * FROM users WHERE id = :id AND status = 'active'", ['id' => (int) $id]);
        if (!$u) { Session::forget('uid'); return null; }
        return self::$current = $u;
    }

    /** Command-line tests only: acts as this account without a browser session. */
    public static function actAs(?array $user): void
    {
        if (PHP_SAPI !== 'cli') throw new \LogicException('Not available to web requests.');
        self::$current = $user;
        self::$loaded = true;
    }

    public static function require(): array
    {
        return self::current() ?? throw HttpError::unauthorized();
    }

    public static function find(int $id): ?array { return DB::one('SELECT * FROM users WHERE id = :id', ['id' => $id]); }

    public static function byEmail(string $email): ?array
    {
        return DB::one('SELECT * FROM users WHERE email = :e', ['e' => self::normalizeEmail($email)]);
    }

    public static function normalizeEmail(string $email): string { return strtolower(trim($email)); }

    public static function validEmail(string $email): bool
    {
        return (bool) filter_var($email, FILTER_VALIDATE_EMAIL) && strlen($email) <= 190;
    }

    public static function create(string $email, ?string $password, string $name, ?string $googleSub = null, bool $verified = false): array
    {
        $now = Clock::sql();
        $id = DB::insert('users', [
            'email' => self::normalizeEmail($email),
            'email_verified_at' => $verified ? $now : null,
            'password_hash' => $password !== null ? password_hash($password, PASSWORD_DEFAULT) : null,
            'display_name' => Str::clean($name, 120),
            'google_sub' => $googleSub,
            'status' => 'active', 'timezone' => 'Asia/Manila',
            'created_at' => $now, 'updated_at' => $now,
        ]);
        return self::find($id);
    }

    public static function login(array $user): void
    {
        Session::regenerate();
        Session::put('uid', (int) $user['id']);
        Session::put('auth_at', Clock::ts());
        Session::put('_csrf', Crypto::token(24));
        DB::update('users', ['last_login_at' => Clock::sql()], ['id' => $user['id']]);
        self::$current = $user;
        self::$loaded = true;
    }

    public static function logout(): void
    {
        Session::destroy();
        self::$current = null;
        self::$loaded = true;
    }

    /** Issues a single-use token; only its hash is stored. */
    public static function issueToken(int $userId, string $purpose, int $ttlMinutes, ?array $payload = null): string
    {
        $token = Crypto::token(32);
        DB::insert('user_tokens', ['user_id' => $userId, 'purpose' => $purpose, 'token_hash' => Crypto::hash($token),
            'payload' => $payload ? json_encode($payload) : null, 'expires_at' => Clock::sql(Clock::now()->modify("+$ttlMinutes minutes")), 'created_at' => Clock::sql()]);
        return $token;
    }

    public static function consumeToken(string $token, string $purpose): ?array
    {
        return DB::tx(function () use ($token, $purpose) {
            $row = DB::one('SELECT * FROM user_tokens WHERE token_hash = :h AND purpose = :p FOR UPDATE', ['h' => Crypto::hash($token), 'p' => $purpose]);
            if (!$row || $row['used_at'] !== null || Clock::fromSql($row['expires_at']) < Clock::now()) return null;
            DB::update('user_tokens', ['used_at' => Clock::sql()], ['id' => $row['id']]);
            return $row;
        });
    }

    public static function publicView(?array $u): ?array
    {
        if (!$u) return null;
        return ['id' => (int) $u['id'], 'name' => $u['display_name'] ?: Str::firstName((string) explode('@', (string) $u['email'])[0]), 'email' => $u['email'],
            'verified' => $u['email_verified_at'] !== null, 'google' => $u['google_sub'] !== null, 'avatar' => $u['avatar_url']];
    }
}
