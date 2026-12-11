<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Clock;
use Lorcove\Core\Crypto;
use Lorcove\Core\DB;

/**
 * Brings customer replies from contact@lorcove.com into their inquiry threads.
 * Matching: verified reply headers first, then the LC-…-… reference. Messages are read, never changed.
 */
final class MailboxSync
{
    private const PER_RUN = 40;
    private const MAX_BYTES = 26214400;

    public static function configured(): bool
    {
        $s = MailSettings::get();
        return $s['transport'] === 'smtp' && $s['imapHost'] !== '' && $s['smtpUser'] !== '' && MailSettings::password() !== '';
    }

    /** @return array{status: string, seen: int, matched: int, bounces: int, files: int, error?: string} */
    public static function run(): array
    {
        $r = ['status' => 'ok', 'seen' => 0, 'matched' => 0, 'bounces' => 0, 'files' => 0];
        if (!self::configured()) return ['status' => 'not_configured'] + $r;
        $s = MailSettings::get();
        $cur = Settings::get('mail.imapCursor', ['uidvalidity' => 0, 'lastUid' => 0]);
        $imap = new ImapClient($s['imapHost'], $s['imapPort'], $s['imapEncryption']);
        try {
            $imap->connect($s['smtpUser'], MailSettings::password());
            $box = $imap->open();
            $fresh = (int) $cur['uidvalidity'] !== $box['uidvalidity'];
            $last = $fresh ? 0 : (int) $cur['lastUid'];
            // First connection (or a rebuilt mailbox): look back three days only; duplicates are skipped by Message-ID.
            $uids = $fresh ? $imap->search(0, Clock::now()->modify('-3 days')) : $imap->search($last);
            foreach (array_slice($uids, 0, self::PER_RUN) as $uid) {
                $size = $imap->size($uid);
                $raw = $imap->fetch($uid, $size > self::MAX_BYTES ? 262144 : 0);
                self::take($raw, $size > self::MAX_BYTES, strtolower($s['from']), $r);
                $last = $uid;
                Settings::set('mail.imapCursor', ['uidvalidity' => $box['uidvalidity'], 'lastUid' => $last, 'at' => Clock::now()->format(DATE_ATOM)], 'worker');
            }
            if (!$uids) Settings::set('mail.imapCursor', ['uidvalidity' => $box['uidvalidity'], 'lastUid' => max($last, $box['uidnext'] - 1), 'at' => Clock::now()->format(DATE_ATOM)], 'worker');
            Settings::forget('mail.imapError');
        } catch (\Throwable $e) {
            $r['status'] = 'failed';
            $r['error'] = $e->getMessage();
            Settings::set('mail.imapError', ['message' => mb_substr($e->getMessage(), 0, 200), 'at' => Clock::now()->format(DATE_ATOM)], 'worker');
        } finally {
            $imap->close();
        }
        return $r;
    }

    /** Files one message. Public so staff tools and tests can feed a raw email through the same path. */
    public static function take(string $raw, bool $truncated, string $own, array &$r): void
    {
        if (trim($raw) === '') return;
        $m = MailParser::parse($raw);
        if ($m['from'] === $own) return; // our own copy of something we sent
        $r['seen']++;
        if (preg_match('/^(mailer-daemon|postmaster)@/i', $m['from']) || preg_match('/undeliver|delivery (status|failure)|returned mail/i', $m['subject'])) {
            $r['bounces'] += self::bounce($m, $raw) ? 1 : 0;
            return;
        }
        if ($m['auto'] && !$m['references']) return; // out-of-office notices without a thread are noise
        $parent = null;
        foreach (array_reverse($m['references']) as $id) if (DB::value('SELECT 1 FROM inquiry_messages WHERE message_id = :m', ['m' => $id])) { $parent = $id; break; }
        $note = $truncated ? "\n\n[This message was larger than 25 MB. Open the mailbox to see its attachments.]" : '';
        $iid = Inquiries::recordInbound($m['id'], $parent ?? $m['inReplyTo'], $m['from'], $m['subject'], $m['text'] . $note);
        if (!$iid) return;
        $r['matched']++;
        $r['files'] += self::files($iid, $m['files']);
    }

    /** Photos and PDFs a customer sends back join the inquiry's reference files. */
    private static function files(int $iid, array $files): int
    {
        $n = 0;
        $room = max(0, 12 - (int) DB::value('SELECT COUNT(*) FROM inquiry_files WHERE inquiry_id = :i', ['i' => $iid]));
        foreach (array_slice($files, 0, min(5, $room)) as $f) {
            $isPdf = str_starts_with($f['data'], '%PDF-');
            $type = Media::sniff(substr($f['data'], 0, 16));
            if (strlen($f['data']) > 10485760 || (!$isPdf && (!$type || $type['kind'] !== 'image'))) continue;
            $dir = LC_STORAGE . '/uploads/inquiries/' . $iid;
            if (!is_dir($dir)) @mkdir($dir, 0700, true);
            $dest = $dir . '/' . Crypto::code(10) . '.' . ($isPdf ? 'pdf' : $type['ext']);
            if (file_put_contents($dest, $f['data']) === false) continue;
            DB::insert('inquiry_files', ['inquiry_id' => $iid, 'path' => substr($dest, strlen(LC_STORAGE) + 1), 'original_name' => mb_substr(preg_replace('/[^\w .()-]+/u', '', $f['name']) ?: 'file', 0, 160),
                'mime' => $isPdf ? 'application/pdf' : $type['mime'], 'bytes' => strlen($f['data']), 'created_at' => Clock::sql()]);
            $n++;
        }
        return $n;
    }

    /** A bounce names the message we sent: mark it failed and tell the thread. */
    private static function bounce(array $m, string $raw): bool
    {
        if (DB::value('SELECT 1 FROM mail_inbound WHERE message_id = :m', ['m' => $m['id']])) return false;
        $out = null;
        if (preg_match_all('/<lc\.[a-z0-9]+\.\d+@lorcove\.com>/i', $raw, $ids)) foreach (array_unique($ids[0]) as $id) if ($out = DB::one('SELECT * FROM mail_outbox WHERE message_id = :m', ['m' => $id])) break;
        $why = preg_match('/^Diagnostic-Code:\s*(.+)$/mi', $raw, $d) ? trim($d[1]) : $m['subject'];
        $iid = $out && $out['related_type'] === 'inquiry' ? (int) $out['related_id'] : null;
        DB::insert('mail_inbound', ['message_id' => $m['id'], 'in_reply_to' => $out['message_id'] ?? null, 'from_addr' => mb_substr($m['from'], 0, 190), 'subject' => mb_substr($m['subject'], 0, 255),
            'received_at' => Clock::sql(), 'inquiry_id' => $iid, 'kind' => 'bounce', 'created_at' => Clock::sql()]);
        if ($out) DB::update('mail_outbox', ['status' => 'failed', 'last_error' => mb_substr('Bounced: ' . $why, 0, 500)], ['id' => $out['id']]);
        if ($iid) DB::insert('inquiry_events', ['inquiry_id' => $iid, 'actor' => 'mailbox', 'action' => 'bounce', 'note' => mb_substr($why, 0, 255), 'created_at' => Clock::sql()]);
        return true;
    }
}
