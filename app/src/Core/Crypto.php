<?php
declare(strict_types=1);

namespace Lorcove\Core;

use RuntimeException;

final class Crypto
{
    public static function b64u(string $bin): string { return rtrim(strtr(base64_encode($bin), '+/', '-_'), '='); }

    public static function b64uDecode(string $s): string
    {
        $r = base64_decode(strtr($s, '-_', '+/') . str_repeat('=', (4 - strlen($s) % 4) % 4), true);
        return $r === false ? '' : $r;
    }

    public static function token(int $bytes = 32): string { return self::b64u(random_bytes($bytes)); }

    /** Lowercase alphanumerics without look-alikes, for human-visible codes. */
    public static function code(int $len = 6): string
    {
        $alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
        $out = '';
        for ($i = 0; $i < $len; $i++) $out .= $alphabet[random_int(0, strlen($alphabet) - 1)];
        return $out;
    }

    public static function hash(string $secret): string { return hash('sha256', $secret); }

    public static function key(): string
    {
        $k = Config::str('app.key');
        if (str_starts_with($k, 'base64:')) $k = base64_decode(substr($k, 7), true) ?: '';
        if (strlen($k) < 32) {
            if (Config::isProduction()) throw new RuntimeException('APP_KEY is missing or too short.');
            $k = hash('sha256', 'lorcove-local-development-key', true); // local only; never used in production
        }
        return substr($k, 0, 32);
    }

    /** Purpose-bound HMAC so one key never signs two kinds of data interchangeably. */
    public static function sign(string $purpose, string $data): string
    {
        return self::b64u(hash_hmac('sha256', $purpose . "\0" . $data, self::key(), true));
    }

    public static function verify(string $purpose, string $data, string $sig): bool
    {
        return hash_equals(self::sign($purpose, $data), $sig);
    }

    /**
     * Sealed with APP_KEY: libsodium (v1) where PHP has it, otherwise AES-256-GCM through OpenSSL (v2). Found 8 December
     * 2026: XAMPP's Apache on Windows loads no libsodium even when the command line does, and a host may switch it off;
     * OpenSSL is required anyway (bin/deploy.php checks it). Both kinds open wherever their extension is present.
     */
    public static function encrypt(string $plain): string
    {
        if (function_exists('sodium_crypto_secretbox')) {
            $nonce = random_bytes(SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);
            return 'v1:' . self::b64u($nonce . sodium_crypto_secretbox($plain, $nonce, self::key()));
        }
        $iv = random_bytes(12);
        $tag = '';
        $box = function_exists('openssl_encrypt') ? openssl_encrypt($plain, 'aes-256-gcm', self::gcmKey(), OPENSSL_RAW_DATA, $iv, $tag, 'lorcove', 16) : false;
        if ($box === false) throw new RuntimeException('Encryption needs the sodium or the openssl extension of PHP.');
        return 'v2:' . self::b64u($iv . $tag . $box);
    }

    public static function decrypt(string $boxed): ?string
    {
        if (str_starts_with($boxed, 'v2:')) {
            $raw = self::b64uDecode(substr($boxed, 3));
            if (strlen($raw) < 28 || !function_exists('openssl_decrypt')) return null;
            $plain = openssl_decrypt(substr($raw, 28), 'aes-256-gcm', self::gcmKey(), OPENSSL_RAW_DATA, substr($raw, 0, 12), substr($raw, 12, 16), 'lorcove');
            return $plain === false ? null : $plain;
        }
        if (!str_starts_with($boxed, 'v1:') || !function_exists('sodium_crypto_secretbox_open')) return null;
        $raw = self::b64uDecode(substr($boxed, 3));
        if (strlen($raw) <= SODIUM_CRYPTO_SECRETBOX_NONCEBYTES) return null;
        $plain = sodium_crypto_secretbox_open(substr($raw, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES), substr($raw, 0, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES), self::key());
        return $plain === false ? null : $plain;
    }

    /** The AES key is derived from APP_KEY, so the two kinds of box never share a key. */
    private static function gcmKey(): string { return hash_hmac('sha256', 'aes-256-gcm', self::key(), true); }

    /** One-way, keyed hash for IPs and other values we only compare (never store raw). */
    public static function fingerprint(string $value): string
    {
        return substr(hash_hmac('sha256', $value, self::key()), 0, 32);
    }
}
