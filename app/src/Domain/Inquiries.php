<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use DateTimeImmutable;
use Lorcove\Core\Clock;
use Lorcove\Core\Crypto;
use Lorcove\Core\DB;
use Lorcove\Core\HttpError;
use Lorcove\Core\Str;

/**
 * Custom commissions: new → reviewing → quoted → accepted → designing → proof → published → renewal/closed.
 * An inquiry and its two outbox messages are written in one transaction.
 */
final class Inquiries
{
    public const FLOW = ['new', 'reviewing', 'quoted', 'accepted', 'designing', 'proof', 'published', 'renewal', 'closed'];
    public const NEXT = [
        'new' => ['reviewing', 'closed'], 'reviewing' => ['quoted', 'closed'], 'quoted' => ['accepted', 'reviewing', 'closed'],
        'accepted' => ['designing', 'closed'], 'designing' => ['proof', 'closed'], 'proof' => ['designing', 'published', 'closed'],
        'published' => ['renewal', 'closed'], 'renewal' => ['published', 'closed'], 'closed' => ['reviewing'],
    ];

    public static function newReference(): string
    {
        do { $ref = 'LC-' . gmdate('ym') . '-' . strtoupper(Crypto::code(4)); } while (DB::value('SELECT 1 FROM inquiries WHERE reference = :r', ['r' => $ref]));
        return $ref;
    }

    /** @return array{errors: array, inquiry: ?array} */
    public static function submit(array $in, array $files, ?array $user, string $ipHash): array
    {
        $name = Str::clean((string) ($in['name'] ?? ''), 120);
        $email = Users::normalizeEmail((string) ($in['email'] ?? ''));
        $phone = Str::clean((string) ($in['phone'] ?? ''), 40);
        $occasion = Str::clean((string) ($in['occasion'] ?? ''), 60);
        $date = (string) ($in['event_date'] ?? '');
        $direction = Str::cleanMultiline((string) ($in['direction'] ?? ''), 3000);
        $budget = Str::clean((string) ($in['budget'] ?? ''), 60);
        $submitKey = preg_match('/^[A-Za-z0-9_-]{8,64}$/', (string) ($in['submit_key'] ?? '')) ? (string) $in['submit_key'] : Crypto::token(12);
        $errors = [];
        if (mb_strlen($name) < 2) $errors['name'] = 'Enter your name.';
        if (!Users::validEmail($email)) $errors['email'] = 'Enter an email address we can reply to.';
        if ($occasion === '') $errors['occasion'] = 'Choose the occasion.';
        if ($date !== '') {
            $d = DateTimeImmutable::createFromFormat('!Y-m-d', $date);
            if (!$d || $d->format('Y-m-d') !== $date) $errors['event_date'] = 'Use a valid date.';
            elseif ($d < Clock::now()->modify('-1 day')) $errors['event_date'] = 'The event date is in the past.';
        }
        if (mb_strlen($direction) < 20) $errors['direction'] = 'Tell us a little more (at least a sentence or two).';
        if (empty($in['consent'])) $errors['consent'] = 'Please agree so we can contact you about this request.';
        $uploads = self::validateFiles($files, $errors);
        if ($errors) return ['errors' => $errors, 'inquiry' => null];

        $existing = DB::one('SELECT * FROM inquiries WHERE submit_key = :k', ['k' => $submitKey]);
        if ($existing) return ['errors' => [], 'inquiry' => $existing]; // a retried submission

        $inquiry = DB::tx(function () use ($name, $email, $phone, $occasion, $date, $direction, $budget, $submitKey, $user, $ipHash, $uploads) {
            $ref = self::newReference();
            $now = Clock::sql();
            $id = DB::insert('inquiries', ['reference' => $ref, 'name' => $name, 'email' => $email, 'phone' => $phone ?: null, 'occasion' => $occasion,
                'event_date' => $date ?: null, 'direction' => $direction, 'budget' => $budget ?: null, 'status' => 'new', 'user_id' => $user['id'] ?? null,
                'consent_at' => $now, 'submit_key' => $submitKey, 'ip_hash' => $ipHash, 'created_at' => $now, 'updated_at' => $now]);
            foreach ($uploads as $u) {
                $dir = LC_STORAGE . '/uploads/inquiries/' . $id;
                @mkdir($dir, 0700, true);
                $dest = $dir . '/' . Crypto::code(10) . '.' . $u['ext'];
                if (!@move_uploaded_file($u['tmp'], $dest)) @copy($u['tmp'], $dest);
                DB::insert('inquiry_files', ['inquiry_id' => $id, 'path' => substr($dest, strlen(LC_STORAGE) + 1), 'original_name' => $u['name'], 'mime' => $u['mime'], 'bytes' => $u['bytes'], 'created_at' => $now]);
            }
            DB::insert('inquiry_events', ['inquiry_id' => $id, 'actor' => $user ? 'user:' . $user['id'] : 'visitor', 'action' => 'created', 'to_status' => 'new', 'created_at' => $now]);
            $inq = DB::one('SELECT * FROM inquiries WHERE id = :id', ['id' => $id]);
            self::queueAcknowledgment($inq);
            self::queueInternal($inq, count($uploads));
            return $inq;
        });
        Analytics::bump('inquiry');
        return ['errors' => [], 'inquiry' => $inquiry];
    }

    private static function validateFiles(array $files, array &$errors): array
    {
        $list = [];
        if (!isset($files['files'])) return [];
        $f = $files['files'];
        $count = is_array($f['name']) ? count($f['name']) : 0;
        for ($i = 0; $i < $count; $i++) {
            if (($f['error'][$i] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) continue;
            if ($f['error'][$i] !== UPLOAD_ERR_OK) { $errors['files'] = 'One of the files did not upload. Try again or email it to contact@lorcove.com.'; continue; }
            $head = (string) file_get_contents($f['tmp_name'][$i], false, null, 0, 16);
            $type = Media::sniff($head);
            $isPdf = str_starts_with($head, '%PDF-');
            if (!$isPdf && (!$type || $type['kind'] !== 'image')) { $errors['files'] = 'Reference files can be JPEG, PNG, WebP or PDF.'; continue; }
            $bytes = (int) filesize($f['tmp_name'][$i]);
            if ($bytes > 10 * 1048576) { $errors['files'] = 'Each reference file can be up to 10 MB.'; continue; }
            $list[] = ['tmp' => $f['tmp_name'][$i], 'name' => mb_substr(preg_replace('/[^\w .()-]+/u', '', (string) $f['name'][$i]) ?: 'file', 0, 160),
                'mime' => $isPdf ? 'application/pdf' : $type['mime'], 'ext' => $isPdf ? 'pdf' : $type['ext'], 'bytes' => $bytes];
        }
        if (count($list) > 3) $errors['files'] = 'Attach up to three files.';
        return $list;
    }

    /** Owner-specified acknowledgment wording, with grammatical optional clauses. */
    public static function queueAcknowledgment(array $inq): void
    {
        $first = Str::firstName($inq['name']);
        $datePhrase = $inq['event_date'] ? ' for ' . (new DateTimeImmutable($inq['event_date']))->format('F j, Y') : '';
        $occasion = mb_strtolower($inq['occasion']);
        $subject = 'We received your Lorcove inquiry · ' . $inq['reference'];
        [$text, $html] = Emails::render("Thank you, $first",
            ["Hi $first, thank you for sharing your ideas for your $occasion. Our studio received your request$datePhrase.",
             "We'll reply in this thread with availability, a design direction and a quote. You can reply with photos or references and include {$inq['reference']}."],
            null, 'Reference ' . $inq['reference']);
        $msgId = Mail::newMessageId();
        $outboxId = Mail::queue('inquiry-ack:' . $inq['id'], $inq['email'], $subject, $text, $html, 'inquiry', (int) $inq['id'], Mail::from(), null, $msgId);
        DB::insert('inquiry_messages', ['inquiry_id' => $inq['id'], 'direction' => 'out', 'message_id' => $msgId, 'from_addr' => Mail::from(), 'to_addr' => $inq['email'],
            'subject' => $subject, 'body_text' => $text, 'outbox_id' => $outboxId, 'author' => 'system', 'created_at' => Clock::sql()]);
    }

    public static function queueInternal(array $inq, int $files): void
    {
        $body = "New custom inquiry {$inq['reference']}\n\nName: {$inq['name']}\nEmail: {$inq['email']}\nPhone: " . ($inq['phone'] ?: '—') . "\nOccasion: {$inq['occasion']}\nEvent date: " . ($inq['event_date'] ?: '—')
            . "\nBudget: " . ($inq['budget'] ?: '—') . "\nReference files: $files\n\n{$inq['direction']}\n\nReply directly to this email to answer the customer, or manage it in the Lorcove dashboard.";
        Mail::queue('inquiry-internal:' . $inq['id'], Mail::internalTo(), '[' . $inq['reference'] . '] New custom inquiry · ' . $inq['occasion'] . ' · ' . $inq['name'],
            $body, null, 'inquiry_internal', (int) $inq['id'], $inq['email']);
    }

    /** Called when an outbound inquiry email is confirmed sent (keeps the thread record current). */
    public static function markMessageSent(int $inquiryId, int $outboxId): void
    {
        DB::exec('UPDATE inquiries SET updated_at = updated_at WHERE id = :id', ['id' => $inquiryId]);
    }

    public static function transition(int $id, string $to, string $actor, string $role, ?string $note = null): array
    {
        return DB::tx(function () use ($id, $to, $actor, $role, $note) {
            $inq = DB::one('SELECT * FROM inquiries WHERE id = :id FOR UPDATE', ['id' => $id]) ?? throw HttpError::notFound('Inquiry not found.');
            if (!in_array($to, self::NEXT[$inq['status']] ?? [], true)) throw HttpError::bad("An inquiry can't move from {$inq['status']} to $to.");
            DB::update('inquiries', ['status' => $to, 'updated_at' => Clock::sql()], ['id' => $id]);
            DB::insert('inquiry_events', ['inquiry_id' => $id, 'actor' => $actor, 'action' => 'status', 'from_status' => $inq['status'], 'to_status' => $to, 'note' => $note, 'created_at' => Clock::sql()]);
            Audit::log($actor, $role, 'inquiry.status', 'inquiry', $inq['reference'], $note, ['from' => $inq['status'], 'to' => $to]);
            return DB::one('SELECT * FROM inquiries WHERE id = :id', ['id' => $id]);
        });
    }

    /** Staff reply in the same email thread (In-Reply-To the latest message). */
    public static function reply(int $id, string $body, string $actor, string $role, string $opKey): array
    {
        $inq = DB::one('SELECT * FROM inquiries WHERE id = :id', ['id' => $id]) ?? throw HttpError::notFound('Inquiry not found.');
        $body = Str::cleanMultiline($body, 8000);
        if (mb_strlen($body) < 2) throw HttpError::bad('Write a reply first.');
        $last = DB::one('SELECT message_id, subject FROM inquiry_messages WHERE inquiry_id = :i AND message_id IS NOT NULL ORDER BY id DESC LIMIT 1', ['i' => $id]);
        $subject = 'Re: Your Lorcove inquiry · ' . $inq['reference'];
        [$text, $html] = Emails::render('Hi ' . Str::firstName($inq['name']) . ',', [$body], null, 'Reference ' . $inq['reference'] . ' · reply to this email to continue the conversation.');
        $msgId = Mail::newMessageId();
        $outboxId = Mail::queue('inquiry-reply:' . $id . ':' . $opKey, $inq['email'], $subject, $text, $html, 'inquiry', $id, Mail::from(), $last['message_id'] ?? null, $msgId);
        DB::insert('inquiry_messages', ['inquiry_id' => $id, 'direction' => 'out', 'message_id' => $msgId, 'in_reply_to' => $last['message_id'] ?? null, 'from_addr' => Mail::from(),
            'to_addr' => $inq['email'], 'subject' => $subject, 'body_text' => $body, 'outbox_id' => $outboxId, 'author' => $actor, 'created_at' => Clock::sql()]);
        DB::insert('inquiry_events', ['inquiry_id' => $id, 'actor' => $actor, 'action' => 'reply', 'note' => mb_substr($body, 0, 200), 'created_at' => Clock::sql()]);
        Audit::log($actor, $role, 'inquiry.reply', 'inquiry', $inq['reference']);
        return ['outboxId' => $outboxId, 'messageId' => $msgId];
    }

    /** Records an inbound customer email (from IMAP or logged by staff) on the right thread. */
    public static function recordInbound(string $messageId, ?string $inReplyTo, string $from, string $subject, string $body, ?string $actor = null): ?int
    {
        if (DB::value('SELECT 1 FROM mail_inbound WHERE message_id = :m', ['m' => $messageId])) return null; // de-duplicate
        $inquiryId = null;
        if ($inReplyTo) $inquiryId = DB::value('SELECT inquiry_id FROM inquiry_messages WHERE message_id = :m', ['m' => $inReplyTo]);
        if (!$inquiryId && preg_match('/LC-\d{4}-[A-Z0-9]{4}/', $subject . ' ' . $body, $m)) $inquiryId = DB::value('SELECT id FROM inquiries WHERE reference = :r', ['r' => $m[0]]);
        $bounce = (bool) preg_match('/^(mailer-daemon|postmaster)@/i', $from) || stripos($subject, 'Undelivered') !== false || stripos($subject, 'Delivery Status Notification') !== false;
        DB::insert('mail_inbound', ['message_id' => $messageId, 'in_reply_to' => $inReplyTo, 'from_addr' => mb_substr($from, 0, 190), 'subject' => mb_substr($subject, 0, 255),
            'received_at' => Clock::sql(), 'inquiry_id' => $inquiryId ?: null, 'kind' => $bounce ? 'bounce' : 'message', 'created_at' => Clock::sql()]);
        if ($inquiryId && !$bounce) {
            DB::insert('inquiry_messages', ['inquiry_id' => $inquiryId, 'direction' => 'in', 'message_id' => $messageId, 'in_reply_to' => $inReplyTo, 'from_addr' => mb_substr($from, 0, 190),
                'to_addr' => Mail::from(), 'subject' => mb_substr($subject, 0, 255), 'body_text' => mb_substr($body, 0, 60000), 'author' => $actor, 'created_at' => Clock::sql()]);
            DB::exec('UPDATE inquiries SET updated_at = :n WHERE id = :id', ['n' => Clock::sql(), 'id' => $inquiryId]);
        }
        return $inquiryId ? (int) $inquiryId : null;
    }
}
