<?php
declare(strict_types=1);

namespace Lorcove\Core;

use RuntimeException;

/** An error that is safe to show: status, machine code and a human message. */
final class HttpError extends RuntimeException
{
    public function __construct(
        public readonly int $status,
        public readonly string $errorCode,
        string $message,
        public readonly array $details = [],
    ) {
        parent::__construct($message, $status);
    }

    public static function notFound(string $msg = 'This page could not be found.'): self { return new self(404, 'not_found', $msg); }
    public static function forbidden(string $msg = 'You do not have access to this.'): self { return new self(403, 'forbidden', $msg); }
    public static function unauthorized(string $msg = 'Please sign in to continue.'): self { return new self(401, 'unauthorized', $msg); }
    public static function bad(string $msg, array $details = []): self { return new self(422, 'invalid', $msg, $details); }
    public static function conflict(string $code, string $msg, array $details = []): self { return new self(409, $code, $msg, $details); }
    public static function tooMany(string $msg = 'Too many attempts. Please wait a moment and try again.'): self { return new self(429, 'rate_limited', $msg); }
    public static function locked(string $msg, array $details = []): self { return new self(402, 'entitlement_required', $msg, $details); }

    public function toArray(): array
    {
        return ['ok' => false, 'error' => ['code' => $this->errorCode, 'message' => $this->getMessage()] + ($this->details ? ['details' => $this->details] : [])];
    }
}
