<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Config;

/**
 * Mailbox connection. Staff connect the business mailbox in the dashboard
 * (credentials encrypted at rest); environment variables are the fallback.
 */
final class MailSettings
{
    public static function get(): array
    {
        $db = Settings::get('mail.connection') ?? [];
        $env = Config::get('mail');
        return [
            'transport' => $db['transport'] ?? $env['transport'],
            'from' => $db['from'] ?? $env['from'],
            'fromName' => $db['fromName'] ?? $env['from_name'],
            'internalTo' => $db['internalTo'] ?? $env['internal_to'],
            'smtpHost' => $db['smtpHost'] ?? $env['smtp_host'],
            'smtpPort' => (int) ($db['smtpPort'] ?? $env['smtp_port']),
            'smtpEncryption' => $db['smtpEncryption'] ?? $env['smtp_encryption'],
            'smtpUser' => $db['smtpUser'] ?? $env['smtp_user'],
            'imapHost' => $db['imapHost'] ?? $env['imap_host'],
            'imapPort' => (int) ($db['imapPort'] ?? $env['imap_port']),
            'imapEncryption' => $env['imap_encryption'] ?? 'ssl', // always TLS for a connected mailbox; "none" exists for the local test server
            'verifiedAt' => $db['verifiedAt'] ?? null,
            'source' => $db ? 'dashboard' : 'environment',
        ];
    }

    public static function password(): string
    {
        $secret = Settings::get('mail.password');
        return is_string($secret) && $secret !== '' ? $secret : Config::str('mail.smtp_pass');
    }

    public static function transport(): MailTransport
    {
        $s = self::get();
        if ($s['transport'] === 'smtp' && $s['smtpHost'] !== '') {
            return new SmtpTransport($s['smtpHost'], $s['smtpPort'], $s['smtpEncryption'], $s['smtpUser'], self::password());
        }
        return new FileTransport();
    }

    /** Public status for the dashboard (never includes the password). */
    public static function status(): array
    {
        $s = self::get();
        $transport = $s['transport'] === 'smtp' && $s['smtpHost'] !== '' ? 'smtp' : 'file';
        return $s + ['effectiveTransport' => $transport, 'hasPassword' => self::password() !== '',
            'note' => $transport === 'file' ? 'Development outbox: messages are written to storage/mail-outbox and NOT delivered.' : 'Live SMTP delivery.'];
    }
}
