<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Clock;
use Lorcove\Core\Config;
use Lorcove\Core\Crypto;
use Lorcove\Core\DB;

/**
 * Transactional mail through an outbox. Each message has an idempotency key,
 * a stable Message-ID for threading, bounded retries, and an "ambiguous" state
 * when a transport may have delivered without confirming. Exactly-once delivery
 * to an external mailbox is never promised.
 */
final class Mail
{
    private const BACKOFF = [60, 300, 1800, 7200, 43200];

    public static function from(): string { return (string) (MailSettings::get()['from'] ?? Config::str('mail.from')); }
    public static function fromName(): string { return (string) (MailSettings::get()['fromName'] ?? Config::str('mail.from_name')); }
    public static function internalTo(): string { return (string) (MailSettings::get()['internalTo'] ?? Config::str('mail.internal_to')); }

    public static function newMessageId(): string { return '<lc.' . Crypto::code(10) . '.' . Clock::ts() . '@lorcove.com>'; }

    /** Queues one message. Returns the outbox id (existing id when the key was already queued). */
    public static function queue(string $key, string $to, string $subject, string $text, ?string $html = null, ?string $relatedType = null, ?int $relatedId = null,
                                 ?string $replyTo = null, ?string $inReplyTo = null, ?string $messageId = null): int
    {
        $existing = DB::value('SELECT id FROM mail_outbox WHERE idempotency_key = :k', ['k' => $key]);
        if ($existing) return (int) $existing;
        try {
            return DB::insert('mail_outbox', ['idempotency_key' => substr($key, 0, 120), 'to_addr' => $to, 'reply_to' => $replyTo, 'subject' => mb_substr($subject, 0, 255),
                'body_text' => $text, 'body_html' => $html, 'message_id' => $messageId ?? self::newMessageId(), 'in_reply_to' => $inReplyTo,
                'related_type' => $relatedType, 'related_id' => $relatedId, 'status' => 'queued', 'attempts' => 0, 'next_attempt_at' => Clock::sql(), 'created_at' => Clock::sql()]);
        } catch (\PDOException $e) {
            if (DB::isDuplicate($e)) return (int) DB::value('SELECT id FROM mail_outbox WHERE idempotency_key = :k', ['k' => $key]);
            throw $e;
        }
    }

    /** Sends due messages. Safe to run from cron every minute and after responses. */
    public static function sendDue(int $limit = 10): array
    {
        $report = [];
        $due = DB::all("SELECT id FROM mail_outbox WHERE status = 'queued' AND next_attempt_at <= :n ORDER BY id LIMIT $limit", ['n' => Clock::sql()]);
        foreach ($due as $row) {
            // Claim atomically so two workers never send the same message.
            $claimed = DB::exec("UPDATE mail_outbox SET status = 'sending', attempts = attempts + 1 WHERE id = :id AND status = 'queued'", ['id' => $row['id']]);
            if (!$claimed) continue;
            $msg = DB::one('SELECT * FROM mail_outbox WHERE id = :id', ['id' => $row['id']]);
            $report[] = self::deliver($msg);
        }
        return $report;
    }

    public static function deliver(array $msg): array
    {
        $transport = MailSettings::transport();
        try {
            $result = $transport->send(self::mime($msg), $msg['to_addr'], self::from());
            $status = $transport->name() === 'file' ? 'captured' : 'sent';
            DB::update('mail_outbox', ['status' => $status, 'sent_at' => Clock::sql(), 'transport' => $transport->name(), 'transport_response' => mb_substr($result, 0, 255), 'last_error' => null], ['id' => $msg['id']]);
            if ($msg['related_type'] === 'inquiry' && $msg['related_id']) Inquiries::markMessageSent((int) $msg['related_id'], (int) $msg['id']);
            return ['id' => (int) $msg['id'], 'status' => $status];
        } catch (MailAmbiguous $e) {
            DB::update('mail_outbox', ['status' => 'ambiguous', 'transport' => $transport->name(), 'last_error' => mb_substr($e->getMessage(), 0, 500)], ['id' => $msg['id']]);
            return ['id' => (int) $msg['id'], 'status' => 'ambiguous'];
        } catch (\Throwable $e) {
            $attempts = (int) $msg['attempts'];
            $final = $attempts >= count(self::BACKOFF);
            DB::update('mail_outbox', ['status' => $final ? 'failed' : 'queued', 'transport' => $transport->name(), 'last_error' => mb_substr($e->getMessage(), 0, 500),
                'next_attempt_at' => Clock::sql(Clock::now()->modify('+' . (self::BACKOFF[min($attempts, count(self::BACKOFF) - 1)]) . ' seconds'))], ['id' => $msg['id']]);
            return ['id' => (int) $msg['id'], 'status' => $final ? 'failed' : 'retrying', 'error' => $e->getMessage()];
        }
    }

    public static function retry(int $id, string $by): void
    {
        DB::exec("UPDATE mail_outbox SET status = 'queued', next_attempt_at = :n, last_error = NULL WHERE id = :id AND status IN ('failed','ambiguous','queued')", ['n' => Clock::sql(), 'id' => $id]);
        Audit::log($by, null, 'mail.retry', 'mail', (string) $id);
    }

    /**
     * The messages above $parent in its thread, oldest first, ending with $parent: what "References" carries so that
     * every mail app keeps a long conversation together. Built from what this site sent and received.
     * @return string[]
     */
    private static function thread(string $parent): array
    {
        $ids = [$parent];
        for ($at = $parent, $i = 0; $i < 30; $i++) {
            $up = DB::value('SELECT in_reply_to FROM mail_outbox WHERE message_id = :m AND in_reply_to IS NOT NULL LIMIT 1', ['m' => $at])
                ?: DB::value('SELECT in_reply_to FROM inquiry_messages WHERE message_id = :m AND in_reply_to IS NOT NULL LIMIT 1', ['m' => $at]);
            if (!$up || in_array($up, $ids, true)) break;
            array_unshift($ids, $up); $at = $up;
        }
        return $ids;
    }

    public static function mime(array $m): string
    {
        $boundary = 'lc-' . Crypto::code(16);
        $enc = fn(string $s) => preg_match('/[^\x20-\x7E]/', $s) ? '=?UTF-8?B?' . base64_encode($s) . '?=' : $s;
        $h = [
            'Date: ' . Clock::now()->format('D, d M Y H:i:s O'),
            'From: ' . $enc(self::fromName()) . ' <' . self::from() . '>',
            'To: ' . $m['to_addr'],
            'Subject: ' . $enc($m['subject']),
            'Message-ID: ' . $m['message_id'],
            'MIME-Version: 1.0',
            'X-Lorcove-Outbox: ' . $m['id'],
        ];
        if ($m['reply_to']) $h[] = 'Reply-To: ' . $m['reply_to'];
        if ($m['in_reply_to']) { $h[] = 'In-Reply-To: ' . $m['in_reply_to']; $h[] = 'References: ' . implode("\r\n ", self::thread($m['in_reply_to'])); }
        if (!$m['body_html']) {
            $h[] = 'Content-Type: text/plain; charset=UTF-8';
            $h[] = 'Content-Transfer-Encoding: base64';
            return implode("\r\n", $h) . "\r\n\r\n" . chunk_split(base64_encode($m['body_text']));
        }
        $h[] = "Content-Type: multipart/alternative; boundary=\"$boundary\"";
        $body = "--$boundary\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($m['body_text']))
            . "--$boundary\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($m['body_html']))
            . "--$boundary--\r\n";
        return implode("\r\n", $h) . "\r\n\r\n" . $body;
    }

    /** Delivers queued mail after the HTTP response is flushed (no cron dependency for quick acknowledgments). */
    public static function flushAfterResponse(): void
    {
        register_shutdown_function(function () {
            if (function_exists('litespeed_finish_request')) litespeed_finish_request();
            elseif (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
            try { self::sendDue(5); } catch (\Throwable $e) { error_log('mail flush: ' . $e->getMessage()); }
        });
    }
}
