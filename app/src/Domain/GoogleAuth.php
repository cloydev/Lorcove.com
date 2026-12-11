<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Clock;
use Lorcove\Core\Config;
use Lorcove\Core\Crypto;
use Lorcove\Core\Http;
use Lorcove\Core\HttpError;

/**
 * Verifies a Google Identity Services ID token on the server:
 * RS256 signature against Google's published certificates, issuer, audience
 * (our client ID), expiry and email verification. Accounts associate by `sub`.
 */
final class GoogleAuth
{
    private const CERTS_URL = 'https://www.googleapis.com/oauth2/v1/certs';

    public static function enabled(): bool { return Config::str('google.client_id') !== ''; }

    /** @return array{sub:string, email:string, email_verified:bool, name:string, picture:?string} */
    public static function verify(string $jwt): array
    {
        if (!self::enabled()) throw HttpError::bad('Google sign-in is not configured.');
        $parts = explode('.', $jwt);
        if (count($parts) !== 3) throw HttpError::bad('That Google sign-in response was malformed.');
        [$h64, $p64, $s64] = $parts;
        $header = json_decode(Crypto::b64uDecode($h64), true);
        $claims = json_decode(Crypto::b64uDecode($p64), true);
        if (!is_array($header) || !is_array($claims) || ($header['alg'] ?? '') !== 'RS256' || empty($header['kid'])) throw HttpError::bad('Unsupported Google token.');
        $pem = self::certs()[$header['kid']] ?? self::certs(true)[$header['kid']] ?? null;
        if (!$pem) throw HttpError::bad('Google signing key not recognised. Please try again.');
        $key = openssl_pkey_get_public($pem);
        if (!$key || openssl_verify("$h64.$p64", Crypto::b64uDecode($s64), $key, OPENSSL_ALGO_SHA256) !== 1) throw HttpError::bad('Google sign-in could not be verified.');
        $now = Clock::ts();
        if (!in_array($claims['iss'] ?? '', ['accounts.google.com', 'https://accounts.google.com'], true)) throw HttpError::bad('Unexpected token issuer.');
        if (($claims['aud'] ?? '') !== Config::str('google.client_id')) throw HttpError::bad('This sign-in was meant for a different site.');
        if ((int) ($claims['exp'] ?? 0) < $now - 30) throw HttpError::bad('That Google sign-in expired. Please try again.');
        if ((int) ($claims['iat'] ?? 0) > $now + 300) throw HttpError::bad('Token issued in the future.');
        if (empty($claims['sub']) || empty($claims['email'])) throw HttpError::bad('Google did not share an email address.');
        return ['sub' => (string) $claims['sub'], 'email' => (string) $claims['email'], 'email_verified' => (bool) ($claims['email_verified'] ?? false),
            'name' => (string) ($claims['name'] ?? ''), 'picture' => isset($claims['picture']) ? (string) $claims['picture'] : null];
    }

    /** Google's x509 certificates keyed by kid, cached per their Cache-Control max-age. */
    private static function certs(bool $refresh = false): array
    {
        $file = LC_STORAGE . '/cache/google-certs.json';
        if (!$refresh && is_file($file)) {
            $c = json_decode((string) file_get_contents($file), true);
            if (is_array($c) && ($c['expires'] ?? 0) > Clock::ts()) return $c['certs'];
        }
        $r = Http::request('GET', self::CERTS_URL, ['Accept' => 'application/json'], null, 6);
        $certs = json_decode($r['body'], true);
        if ($r['status'] !== 200 || !is_array($certs)) throw new HttpError(503, 'google_unavailable', 'Google sign-in is temporarily unavailable. Use email and password.');
        $maxAge = preg_match('/max-age=(\d+)/', (string) ($r['headers']['cache-control'] ?? ''), $m) ? (int) $m[1] : 3600;
        @file_put_contents($file, json_encode(['expires' => Clock::ts() + $maxAge, 'certs' => $certs]));
        return $certs;
    }
}
