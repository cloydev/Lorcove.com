<?php
declare(strict_types=1);

namespace Lorcove\Domain;

final class FileTransport implements MailTransport
{
    public function name(): string { return 'file'; }

    public function send(string $mime, string $to, string $from): string
    {
        $dir = LC_STORAGE . '/mail-outbox';
        @mkdir($dir, 0700, true);
        $file = $dir . '/' . gmdate('Ymd-His') . '-' . substr(md5($mime), 0, 8) . '.eml';
        file_put_contents($file, "X-Envelope-To: $to\r\n" . $mime);
        return 'captured:' . basename($file);
    }
}
