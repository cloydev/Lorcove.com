<?php
declare(strict_types=1);

use Lorcove\Core\Env;

/*
 * Configuration. Values come from the environment (.env locally, hPanel/.env in
 * production). Secrets are never committed: see .env.example for the names.
 */

$appUrl = rtrim(Env::get('APP_URL', 'http://lorcove.localhost:8080'), '/');
$parts = parse_url($appUrl) ?: [];
$host = strtolower($parts['host'] ?? 'lorcove.localhost');

return [
    'app' => [
        'name' => 'Lorcove',
        'env' => Env::get('APP_ENV', 'local'),              // local | testing | production
        'debug' => Env::bool('APP_DEBUG', false),
        'url' => $appUrl,
        'scheme' => $parts['scheme'] ?? 'http',
        'host' => $host,                                      // apex host, e.g. lorcove.com
        'port' => isset($parts['port']) ? (int) $parts['port'] : null,
        'base' => rtrim($parts['path'] ?? '', '/'),          // folder when not at a domain root, e.g. /lorcove under XAMPP
        'key' => Env::get('APP_KEY', ''),                     // base64:<32 bytes>
        'timezone' => Env::get('APP_TIMEZONE', 'Asia/Manila'), // default event zone (configurable)
        // subdomain: wedding.lorcove.com/Jeo-&-Ghelee/invitation
        // path:      lorcove.com/wedding/Jeo-&-Ghelee/invitation (when subdomains are not provisioned yet)
        'module_mode' => Env::get('MODULE_MODE', 'subdomain'),
        'trust_proxy' => Env::bool('TRUST_PROXY', false),
        'build' => Env::get('ASSET_BUILD', ''),
    ],
    'db' => [
        'host' => Env::get('DB_HOST', '127.0.0.1'),
        'port' => (int) Env::get('DB_PORT', '3306'),
        'name' => Env::get('DB_NAME', 'lorcove'),
        'user' => Env::get('DB_USER', 'root'),
        'pass' => Env::get('DB_PASS', ''),
    ],
    'mail' => [
        'transport' => Env::get('MAIL_TRANSPORT', 'file'),  // smtp | file (inspectable dev outbox)
        'from' => Env::get('MAIL_FROM', 'contact@lorcove.com'),
        'from_name' => Env::get('MAIL_FROM_NAME', 'Lorcove Studio'),
        'internal_to' => Env::get('MAIL_INTERNAL_TO', 'contact@lorcove.com'),
        'smtp_host' => Env::get('SMTP_HOST', ''),
        'smtp_port' => (int) Env::get('SMTP_PORT', '465'),
        'smtp_encryption' => Env::get('SMTP_ENCRYPTION', 'ssl'), // ssl | tls | none
        'smtp_user' => Env::get('SMTP_USER', ''),
        'smtp_pass' => Env::get('SMTP_PASS', ''),
        'imap_host' => Env::get('IMAP_HOST', ''),
        'imap_port' => (int) Env::get('IMAP_PORT', '993'),
        'imap_encryption' => Env::get('APP_ENV', 'local') === 'production' ? 'ssl' : Env::get('IMAP_ENCRYPTION', 'ssl'),
        'test_recipients' => array_filter(array_map('trim', explode(',', Env::get('MAIL_TEST_RECIPIENTS', 'contact@lorcove.com')))),
    ],
    'google' => [
        'client_id' => Env::get('GOOGLE_CLIENT_ID', ''),
    ],
    'waizearn' => [
        // Shared secret for staff assertions signed by the WaizEarn dashboard adapter.
        'staff_secret' => Env::get('WAIZEARN_STAFF_SECRET', ''),
        'staff_issuer' => Env::get('WAIZEARN_STAFF_ISSUER', 'waizearn-dashboard'),
        // Private, read-only partner aggregate (confirmed rewards paid).
        'partner_url' => Env::get('WAIZEARN_PARTNER_URL', ''),
        'partner_secret' => Env::get('WAIZEARN_PARTNER_SECRET', ''),
        'site_url' => Env::get('WAIZEARN_SITE_URL', 'https://waizearn.com'),
        // The one WaizEarn address "Connect Lorcove" may pair with (Domain\Link); empty = site_url. This PC: its own copy.
        'link_url' => Env::get('WAIZEARN_LINK_URL', ''),
    ],
    'social' => [
        'facebook' => Env::get('SOCIAL_FACEBOOK_URL', ''),
        'messenger' => Env::get('SOCIAL_MESSENGER_URL', ''),
        'instagram' => Env::get('SOCIAL_INSTAGRAM_URL', ''),
    ],
    'staff' => [
        // A local staff shell for development without the WaizEarn dashboard. Off in production.
        'local_login' => Env::bool('STAFF_LOCAL_LOGIN', false),
    ],
    'limits' => [
        'image_bytes' => (int) Env::get('LIMIT_IMAGE_BYTES', (string) (10 * 1024 * 1024)),
        'video_bytes' => (int) Env::get('LIMIT_VIDEO_BYTES', (string) (25 * 1024 * 1024)),
        'audio_bytes' => (int) Env::get('LIMIT_AUDIO_BYTES', (string) (10 * 1024 * 1024)),
        'video_seconds' => (int) Env::get('LIMIT_VIDEO_SECONDS', '30'),
        'audio_seconds' => (int) Env::get('LIMIT_AUDIO_SECONDS', '420'),
        // Free plan (with or without an account): own photos per greeting, own videos per account (a lifetime count).
        'free_images' => (int) Env::get('FREE_PHOTOS_PER_GREETING', '3'),
        'free_videos' => (int) Env::get('FREE_VIDEOS_PER_ACCOUNT', '1'),
        'free_storage_bytes' => (int) Env::get('QUOTA_FREE_BYTES', (string) (60 * 1024 * 1024)),
        'premium_storage_bytes' => (int) Env::get('QUOTA_PREMIUM_BYTES', (string) (150 * 1024 * 1024)),
        'studio_storage_bytes' => (int) Env::get('QUOTA_STUDIO_BYTES', (string) (750 * 1024 * 1024)),
        'guest_publish_per_hour' => (int) Env::get('LIMIT_GUEST_PUBLISH_PER_HOUR', '12'),
    ],
    'dev' => [
        // Lets automated local tests inject a server clock with the X-Lorcove-Test-Now header.
        'clock_header' => Env::bool('DEV_CLOCK_HEADER', false),
    ],
];
