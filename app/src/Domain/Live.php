<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Clock;
use Lorcove\Core\Crypto;
use Lorcove\Core\DB;
use Lorcove\Core\HttpError;

/**
 * Live rooms: the creator of a Fun page plays it together with the one they invite, at the same time, each on their own
 * phone. The creator opens a room from the editor ("Play it live together") and sends the invite, the page's own link
 * with ?live=code; the first one to open it takes the other seat. Both phones talk through short polls of /{slug}/live
 * (no sockets: shared hosting), a few small events a second at most.
 *
 * Seats: "me" made the page, "you" opened the invite. An event is one of the game's own moves (a scene, a pick, taps,
 * a reveal) or a reaction from the fixed list in js/play/live.js: no free text travels between the two. A room and its
 * events are deleted two hours after it was opened.
 */
final class Live
{
    public const HOURS = 2;
    /** How long a seat counts as "here" after its phone last asked (the phones ask every 0.5–2 s, slower when hidden). */
    public const HERE_SECONDS = 9;
    private const TYPES = ['hello', 'scene', 'pick', 'pull', 'show', 'react', 'answer', 'end', 'bye'];
    private const PER_CALL = 8, PER_ROOM = 4000, DATA = 400;

    /** Opens a room for a published Fun page: its invite, and the creator's own way in (the secret stays in the #fragment). */
    public static function open(array $project): array
    {
        self::sweep();
        $link = Links::forProject((int) $project['id']);
        if (!$link || !Links::isOpen($link) || empty($link['live_publication_id'])) throw HttpError::bad('Publish it first, then play it live together.');
        if ((Occasions::get((string) $link['occasion'])['kind'] ?? '') !== 'play') throw HttpError::bad('Only Fun pages are played live.');
        $key = Crypto::token(24);
        $now = Clock::now();
        for ($try = 0; ; $try++) {
            $code = Crypto::code(8);
            try {
                DB::insert('play_rooms', ['code' => $code, 'link_id' => (int) $link['id'], 'host_key' => Crypto::hash($key), 'created_at' => Clock::sql($now),
                    'expires_at' => Clock::sql($now->modify('+' . self::HOURS . ' hours'))]);
                break;
            } catch (\Throwable $e) {
                if ($try >= 4 || !DB::isDuplicate($e)) throw $e;
            }
        }
        $invite = Links::url($link) . '?live=' . $code;
        return ['code' => $code, 'invite' => $invite, 'host' => $invite . '#k=' . $key, 'endsAt' => Clock::iso(Clock::sql($now->modify('+' . self::HOURS . ' hours')))];
    }

    /**
     * One poll from either phone: takes the seat (the first "you" without a key gets one), marks it here, stores what it
     * sends and returns what the other one sent after `after`.
     * @return array{key?: string, seat: string, here: array{me: bool, you: bool}, events: list<array>, last: int, endsAt: ?string}
     */
    public static function sync(array $link, array $def, array $draft, array $in): array
    {
        $code = strtolower((string) ($in['code'] ?? ''));
        $room = preg_match('/^[a-z0-9]{6,12}$/', $code) ? DB::one('SELECT * FROM play_rooms WHERE code = :c AND link_id = :l', ['c' => $code, 'l' => (int) $link['id']]) : null;
        if (!$room || Clock::fromSql($room['expires_at']) < Clock::now()) throw new HttpError(410, 'room_over', 'This live room has ended. The page still plays on its own.');
        $seat = ($in['as'] ?? '') === 'me' ? 'me' : 'you';
        $key = (string) ($in['key'] ?? '');
        $out = [];
        if ($seat === 'me') {
            if ($key === '' || !hash_equals($room['host_key'], Crypto::hash($key))) throw new HttpError(403, 'not_host', 'Open your side from the editor again.');
        } elseif ($key === '' || $room['guest_key'] === null || !hash_equals((string) $room['guest_key'], Crypto::hash($key))) {
            if ($room['guest_key'] !== null) throw new HttpError(409, 'seat_taken', 'Someone else is already playing in this live room. The page still plays on its own.');
            $key = Crypto::token(24);
            if (DB::exec('UPDATE play_rooms SET guest_key = :k WHERE id = :id AND guest_key IS NULL', ['k' => Crypto::hash($key), 'id' => $room['id']]) !== 1) throw new HttpError(409, 'seat_taken', 'Someone else is already playing in this live room.');
            $out['key'] = $key;
        }
        $now = Clock::sql();
        DB::exec('UPDATE play_rooms SET ' . ($seat === 'me' ? 'host_seen' : 'guest_seen') . ' = :n WHERE id = :id', ['n' => $now, 'id' => $room['id']]);
        $send = is_array($in['send'] ?? null) ? array_slice(array_values($in['send']), 0, self::PER_CALL) : [];
        if ($send && (int) $room['events'] + count($send) > self::PER_ROOM) throw new HttpError(429, 'room_full', 'This live room has had its fill. Open a new one from the editor.');
        foreach ($send as $e) {
            $type = is_array($e) ? (string) ($e['t'] ?? '') : '';
            if (!in_array($type, self::TYPES, true)) continue;
            $data = $e['d'] ?? null;
            if ($type === 'answer') $data = ['s' => $seat === 'you' ? Play::describe($def, $draft, $data) : '']; // said in words by the server, as the creator's list says it
            else $data = self::small($data); // a move is a few numbers and short codes: nothing anyone could read as a message
            $json = $data === [] ? '{}' : json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            if ($json === false || strlen($json) > self::DATA) continue;
            DB::insert('play_room_events', ['room_id' => $room['id'], 'who' => $seat, 'type' => $type, 'data' => $json, 'created_at' => $now]);
        }
        if ($send) DB::exec('UPDATE play_rooms SET events = events + :n WHERE id = :id', ['n' => count($send), 'id' => $room['id']]);
        // what the other one sent since the last poll, and again whatever came in the last three seconds: an insert that
        // committed late (after a newer one) still arrives; the phone drops what it already has by id
        $after = max(0, (int) ($in['after'] ?? 0));
        $top = (int) (DB::value('SELECT MAX(id) FROM play_room_events WHERE room_id = :r', ['r' => $room['id']]) ?? 0);
        $rows = DB::all('SELECT id, type, data FROM play_room_events WHERE room_id = :r AND who <> :w AND id <= :t AND (id > :a OR created_at >= :recent) ORDER BY id LIMIT 60',
            ['r' => $room['id'], 'w' => $seat, 't' => $top, 'a' => $after, 'recent' => Clock::sql(Clock::now()->modify('-3 seconds'))]);
        $last = count($rows) === 60 ? (int) end($rows)['id'] : $top; // a full page: the next poll asks from where it ended
        $seen = fn(?string $t) => $t !== null && Clock::ts() - (Clock::fromSql($t)?->getTimestamp() ?? 0) <= self::HERE_SECONDS;
        $fresh = DB::one('SELECT host_seen, guest_seen FROM play_rooms WHERE id = :id', ['id' => $room['id']]);
        return $out + [
            'seat' => $seat,
            'here' => ['me' => $seen($fresh['host_seen']), 'you' => $seen($fresh['guest_seen'])],
            'events' => array_map(fn($r) => ['id' => (int) $r['id'], 't' => $r['type'], 'd' => json_decode($r['data'], true)], $rows),
            'last' => max($after, $last),
            'now' => Clock::ms(),
            'endsAt' => Clock::iso($room['expires_at']),
        ];
    }

    /** Rooms past their two hours go, with their events. */
    /** A move's own data: up to 6 keys of a-z, each a number, a yes/no or a short code ([a-z0-9_-], 16 at most). */
    private static function small(mixed $d): array
    {
        $out = [];
        if (!is_array($d)) return $out;
        foreach (array_slice($d, 0, 6, true) as $k => $v) {
            if (!is_string($k) || !preg_match('/^[a-z]{1,8}$/', $k)) continue;
            if (is_int($v) || is_float($v)) $out[$k] = max(-1000000, min(1000000, $v));
            elseif (is_bool($v)) $out[$k] = $v;
            elseif (is_string($v) && preg_match('/^[a-z0-9_-]{0,16}$/', $v)) $out[$k] = $v;
        }
        return $out;
    }

    public static function sweep(): void
    {
        DB::exec('DELETE FROM play_rooms WHERE expires_at < :n LIMIT 200', ['n' => Clock::sql()]);
    }
}
