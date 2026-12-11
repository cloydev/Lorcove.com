<?php
declare(strict_types=1);

namespace Lorcove\Domain;

interface MailTransport
{
    public function name(): string;
    /** @return string transport response (e.g. queue id) */
    public function send(string $mime, string $to, string $from): string;
}
