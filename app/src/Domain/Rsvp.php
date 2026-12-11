<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use DateTimeImmutable;
use DateTimeZone;
use Lorcove\Core\Clock;
use Lorcove\Core\Crypto;
use Lorcove\Core\DB;
use Lorcove\Core\HttpError;
use Lorcove\Core\Str;

/** Private RSVPs: stored per creator settings, visible only to the host. */
final class Rsvp
{
    public static function submit(array $link, array $def, array $draft, array $in): array
    {
        $cfg = $draft['rsvp'] ?? [];
        if (empty($def['rsvp']) || empty($cfg['enabled'])) throw HttpError::bad('This invitation does not take RSVPs.');
        $projectId = (int) $link['project_id'];
        if (!empty($cfg['deadline'])) {
            $tz = new DateTimeZone('Asia/Manila');
            $deadline = new DateTimeImmutable($cfg['deadline'] . ' 23:59:59', $tz);
            if (Clock::now() > $deadline) throw new HttpError(422, 'rsvp_closed', 'RSVPs closed on ' . $deadline->format('j F Y') . '. Please contact the hosts directly.');
        }
        $name = Str::clean((string) ($in['name'] ?? ''), 120);
        if (mb_strlen($name) < 2) throw HttpError::bad('Please enter your name.', ['field' => 'name']);
        $attending = (string) ($in['attending'] ?? '');
        if (!in_array($attending, ['yes', 'no'], true)) throw HttpError::bad('Let the hosts know if you can come.', ['field' => 'attending']);
        $max = max(1, (int) ($cfg['maxParty'] ?? 4));
        $party = $attending === 'yes' ? (int) ($in['partySize'] ?? 1) : 0;
        if ($attending === 'yes' && ($party < 1 || $party > $max)) throw HttpError::bad("Choose between 1 and $max guests.", ['field' => 'partySize']);
        $message = Str::cleanMultiline((string) ($in['message'] ?? ''), 600);
        $contact = null;
        if (!empty($cfg['contact'])) {
            $c = Str::clean((string) ($in['contact'] ?? ''), 190);
            if ($c !== '' && !filter_var($c, FILTER_VALIDATE_EMAIL) && !preg_match('/^\+?[0-9 ()-]{7,20}$/', $c)) throw HttpError::bad('Enter an email address or phone number.', ['field' => 'contact']);
            $contact = $c !== '' ? $c : null;
        }
        $submitKey = preg_match('/^[A-Za-z0-9_-]{8,64}$/', (string) ($in['submitKey'] ?? '')) ? $in['submitKey'] : Crypto::token(12);
        $nameKey = mb_strtolower(Str::ascii(preg_replace('/\s+/u', ' ', $name) ?? $name));

        return DB::tx(function () use ($projectId, $in, $name, $nameKey, $attending, $party, $message, $contact, $submitKey, $cfg) {
            DB::one('SELECT id FROM projects WHERE id = :p FOR UPDATE', ['p' => $projectId]);
            // Retry of the same submission returns the original result.
            $same = DB::one('SELECT * FROM rsvp_responses WHERE project_id = :p AND submit_key = :k', ['p' => $projectId, 'k' => $submitKey]);
            if ($same) return self::result($same, null, true);

            // Private correction: response id + edit token.
            $rid = (string) ($in['responseId'] ?? '');
            $token = (string) ($in['editToken'] ?? '');
            if ($rid !== '') {
                $row = DB::one('SELECT * FROM rsvp_responses WHERE public_id = :id AND project_id = :p', ['id' => $rid, 'p' => $projectId]);
                if (!$row || $token === '' || !hash_equals($row['edit_token_hash'], Crypto::hash($token))) throw HttpError::forbidden('This response can only be changed from the device that sent it.');
                self::checkCapacity($projectId, $cfg, $party - (int) $row['party_size']);
                DB::update('rsvp_responses', ['guest_name' => $name, 'name_key' => $nameKey, 'attending' => $attending, 'party_size' => $party, 'message' => $message ?: null,
                    'contact' => $contact, 'updated_at' => Clock::sql()], ['id' => $row['id']]);
                return self::result(DB::one('SELECT * FROM rsvp_responses WHERE id = :id', ['id' => $row['id']]), null, false, true);
            }
            if (empty($in['confirmDuplicate'])) {
                $dup = DB::value('SELECT 1 FROM rsvp_responses WHERE project_id = :p AND name_key = :n', ['p' => $projectId, 'n' => $nameKey]);
                if ($dup) throw HttpError::conflict('possible_duplicate', "Someone named $name has already replied. If you're a different guest, confirm to send yours too.");
            }
            self::checkCapacity($projectId, $cfg, $party);
            $editToken = Crypto::token(24);
            $id = DB::insert('rsvp_responses', ['public_id' => 'r' . Crypto::code(11), 'project_id' => $projectId, 'guest_name' => $name, 'name_key' => $nameKey,
                'contact' => $contact, 'attending' => $attending, 'party_size' => $party, 'message' => $message ?: null, 'edit_token_hash' => Crypto::hash($editToken),
                'submit_key' => $submitKey, 'created_at' => Clock::sql(), 'updated_at' => Clock::sql()]);
            return self::result(DB::one('SELECT * FROM rsvp_responses WHERE id = :id', ['id' => $id]), $editToken);
        });
    }

    private static function checkCapacity(int $projectId, array $cfg, int $adding): void
    {
        if (empty($cfg['capacity']) || $adding <= 0) return;
        $total = (int) DB::value("SELECT COALESCE(SUM(party_size),0) FROM rsvp_responses WHERE project_id = :p AND attending = 'yes'", ['p' => $projectId]);
        if ($total + $adding > (int) $cfg['capacity']) throw new HttpError(422, 'rsvp_full', 'The guest list is full. Please contact the hosts directly.');
    }

    private static function result(array $row, ?string $editToken, bool $replayed = false, bool $updated = false): array
    {
        return array_filter(['responseId' => $row['public_id'], 'editToken' => $editToken, 'attending' => $row['attending'], 'partySize' => (int) $row['party_size'],
            'name' => $row['guest_name'], 'replayed' => $replayed, 'updated' => $updated,
            'message' => $row['attending'] === 'yes' ? 'Thank you! The hosts will see your reply.' : 'Thank you for letting the hosts know.'], fn($v) => $v !== null);
    }

    public static function list(int $projectId): array
    {
        return array_map(fn($r) => ['id' => $r['public_id'], 'name' => $r['guest_name'], 'attending' => $r['attending'], 'partySize' => (int) $r['party_size'],
            'message' => $r['message'], 'contact' => $r['contact'], 'at' => $r['updated_at'] . 'Z'],
            DB::all('SELECT * FROM rsvp_responses WHERE project_id = :p ORDER BY created_at DESC', ['p' => $projectId]));
    }

    public static function stats(int $projectId): array
    {
        $row = DB::one("SELECT COUNT(*) responses, COALESCE(SUM(attending='yes'),0) yes, COALESCE(SUM(attending='no'),0) no, COALESCE(SUM(CASE WHEN attending='yes' THEN party_size END),0) guests FROM rsvp_responses WHERE project_id = :p", ['p' => $projectId]);
        return array_map('intval', $row);
    }

    public static function csv(int $projectId): string
    {
        $out = fopen('php://temp', 'w+');
        fputcsv($out, ['Name', 'Attending', 'Guests', 'Message', 'Contact', 'Replied (UTC)']);
        foreach (self::list($projectId) as $r) {
            fputcsv($out, array_map(fn($v) => Str::csvSafe((string) $v), [$r['name'], $r['attending'], $r['partySize'], $r['message'] ?? '', $r['contact'] ?? '', $r['at']]));
        }
        rewind($out);
        return "\xEF\xBB\xBF" . stream_get_contents($out);
    }

    public static function delete(int $projectId, string $publicId): void
    {
        DB::exec('DELETE FROM rsvp_responses WHERE project_id = :p AND public_id = :id', ['p' => $projectId, 'id' => $publicId]);
    }
}
