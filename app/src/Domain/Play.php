<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Clock;
use Lorcove\Core\Crypto;
use Lorcove\Core\DB;
use Lorcove\Core\HttpError;
use Lorcove\Core\Str;
use Lorcove\Core\Url;

/**
 * Fun pages (occasion kind 'play'): a couple's own little game instead of a greeting. Her name and photos, his name and
 * photos, who sends it, three videos. The page itself lives in js/play/; this class keeps the server side of it:
 * who is who, what the person who opened it chose (sent to the creator) and the picture its link shows in Messenger.
 */
final class Play
{
    /** Every answer a game may send, and its shape. Anything else is dropped. */
    private const ANSWERS = [
        'flowers' => ['took' => 'bool', 'dodges' => 'int', 'kiss' => 'bool'],
        'date' => ['yes' => 'bool', 'noTries' => 'int', 'day' => 'text', 'time' => 'text', 'place' => 'text', 'food' => 'text', 'meet' => 'text', 'note' => 'text', 'excitement' => 'int'],
        'knockout' => ['winner' => 'side', 'score' => 'text', 'hits' => 'int', 'specials' => 'int', 'dodges' => 'int', 'rounds' => 'int'],
        'claw' => ['won' => 'text', 'first' => 'text', 'tries' => 'int', 'grabs' => 'int', 'plush' => 'bool'],
        'treat' => ['found' => 'int', 'order' => 'text', 'note' => 'text'],
        'quiz' => ['picks' => 'text', 'score' => 'int', 'points' => 'int', 'lifelines' => 'int'],
        'sorry' => ['anger' => 'int', 'offers' => 'text', 'refused' => 'int', 'forgiven' => 'text'],
        'scanner' => ['symptoms' => 'text', 'tries' => 'int', 'opinions' => 'int', 'dose' => 'text'],
        'tarot' => ['skeptic' => 'int', 'reshuffles' => 'int', 'destiny' => 'text'],
        'champ' => ['secs' => 'int', 'fireworks' => 'int', 'year' => 'text'],
        'meme' => ['laughs' => 'int', 'skulls' => 'int', 'hearts' => 'int', 'stars' => 'int', 'tier' => 'text'],
        'pareho' => ['matches' => 'int', 'rounds' => 'int', 'tug' => 'text', 'live' => 'bool', 'picks' => 'text'],
        'huli' => ['reaction' => 'text', 'enhanced' => 'int', 'forgave' => 'bool'],
        'videoke' => ['claps' => 'int', 'kilig' => 'int', 'sintunado' => 'int', 'encore' => 'bool', 'score' => 'int'],
        'goats' => ['notes' => 'int', 'bpm' => 'int', 'wished' => 'bool', 'candles' => 'int'],
        'arena' => ['won' => 'bool', 'score' => 'int', 'foe' => 'int', 'combo' => 'int', 'hits' => 'int', 'crits' => 'int', 'dodges' => 'int', 'taunts' => 'int', 'rematches' => 'int'],
        'flight' => ['yes' => 'bool', 'noTries' => 'int', 'day' => 'text', 'time' => 'text', 'place' => 'text', 'meet' => 'text', 'seat' => 'text', 'note' => 'text'],
    ];

    /** The Know-Me Show's questions (fields q1…q5, the sender's own answers), as the creator's summary names a miss. */
    public const QUIZ = ['q1' => 'your comfort food', 'q2' => 'what you do when sad', 'q3' => 'your love language', 'q4' => 'your dream date', 'q5' => 'who fell first'];

    /** Love Claw's coupons: [icon, title], the same ids as js/play/claw.js. */
    public const COUPONS = ['hug' => ['🤗', 'One free hug'], 'date' => ['🍽️', 'Date on me'], 'movie' => ['🎬', 'You pick the movie'], 'massage' => ['💆', 'A back massage'],
        'milktea' => ['🧋', 'Milk tea delivery'], 'kisses' => ['😘', 'Unlimited kisses'], 'breakfast' => ['🥞', 'Breakfast in bed'], 'argue' => ['🏳️', 'You win the next argument']];

    public const PICTURE_W = 1200;
    public const PICTURE_H = 630;
    private const PICTURE_MAX = 900 * 1024;

    public static function is(array $def): bool { return (Occasions::get((string) ($def['occasion'] ?? ''))['kind'] ?? '') === 'play'; }

    public static function game(array $def): string { return (string) ($def['play']['game'] ?? ''); }

    /** The styles a Fun page needs: the shared css/play.css, then its game's own css/play/<game>.css when it has one. */
    public static function styles(array $def): array
    {
        $game = preg_replace('/[^a-z0-9-]/', '', self::game($def));
        return $game !== '' && is_file(LC_PUBLIC . "/assets/css/play/$game.css") ? ['css/play.css', "css/play/$game.css"] : ['css/play.css'];
    }

    /** A game's own cover (views/guest/covers/<game>.php), when play-cover.php does not draw it itself. */
    public static function coverView(array $def): ?string
    {
        $game = preg_replace('/[^a-z0-9-]/', '', self::game($def));
        return $game !== '' && is_file(LC_APP . "/views/guest/covers/$game.php") ? "guest/covers/$game" : null;
    }

    /** The fonts each cover shows before anything else (preloaded on the guest page and in the editor). */
    public const COVER_FONTS = ['videoke' => ['lorcove-punch.woff2'], 'huli' => ['lorcove-punch.woff2'], 'pareho' => ['lorcove-punch.woff2'], 'flowers' => ['instrument-serif-italic.woff2'], 'date' => ['instrument-serif.woff2', 'instrument-serif-italic.woff2'], 'knockout' => ['lorcove-punch.woff2'], 'claw' => ['great-vibes.woff2', 'lorcove-round.woff2', 'instrument-serif-italic.woff2'], 'treat' => ['instrument-serif.woff2', 'instrument-serif-italic.woff2', 'great-vibes.woff2'], 'quiz' => ['lorcove-punch.woff2', 'lorcove-round.woff2', 'instrument-serif-italic.woff2'], 'sorry' => ['lorcove-round.woff2', 'instrument-serif-italic.woff2'], 'scanner' => ['lorcove-wide.woff2'], 'flight' => ['instrument-serif-italic.woff2', 'lorcove-round.woff2', 'great-vibes.woff2'], 'tarot' => ['instrument-serif-italic.woff2'], 'arena' => ['google-sans-flex.woff2'], 'goats' => ['lorcove-round.woff2'], 'meme' => ['lorcove-punch.woff2'], 'champ' => ['lorcove-punch.woff2']];

    /**
     * Who is who: "me" made the page and sends it, "you" opens it; names as typed. A page made before 11 December 2026
     * named her and him and said which of them sent it (herName, hisName, sender): it reads the same way, and "old" says
     * which of the two its her and him were (Kilig Knockout's answers once named the winner so).
     */
    public static function cast(array $draft): array
    {
        $f = $draft['fields'] ?? [];
        if (self::before($f)) {
            $her = trim((string) ($f['herName'] ?? '')); $him = trim((string) ($f['hisName'] ?? '')); $sheSent = ($f['sender'] ?? 'him') === 'her';
            [$me, $you] = $sheSent ? [$her, $him] : [$him, $her];
            $old = $sheSent ? ['her' => 'me', 'him' => 'you'] : ['her' => 'you', 'him' => 'me'];
        } else {
            $me = trim((string) ($f['myName'] ?? '')); $you = trim((string) ($f['yourName'] ?? ''));
            $old = ['her' => 'you', 'him' => 'me'];
        }
        return ['me' => $me, 'you' => $you, 'from' => $me, 'to' => $you, 'old' => $old];
    }

    /** Which photo field holds "me" and which "you" (on a page made before Me and You: herPhotos and hisPhotos, by who sent it). */
    public static function photoFields(array $draft): array
    {
        $f = $draft['fields'] ?? [];
        if (!self::before($f)) return ['me' => 'myPhotos', 'you' => 'yourPhotos'];
        return ($f['sender'] ?? 'him') === 'her' ? ['me' => 'herPhotos', 'you' => 'hisPhotos'] : ['me' => 'hisPhotos', 'you' => 'herPhotos'];
    }

    private static function before(array $f): bool
    {
        return !array_key_exists('myName', $f) && (array_key_exists('herName', $f) || array_key_exists('hisName', $f) || array_key_exists('sender', $f));
    }

    /** The answers of one play-through. A retry or a later step (a kiss sent back) updates the same row. */
    public static function submit(array $link, array $def, array $draft, array $in): array
    {
        $game = self::game($def);
        if (!isset(self::ANSWERS[$game]) || ($in['game'] ?? '') !== $game) throw HttpError::bad('This page does not take that answer.');
        $answers = self::clean($game, $in['answers'] ?? null);
        if (!$answers) throw HttpError::bad('Nothing to send yet.');
        $key = (string) ($in['submitKey'] ?? '');
        if (!preg_match('/^[A-Za-z0-9_-]{8,64}$/', $key)) throw HttpError::bad('Refresh the page and try again.');
        $projectId = (int) $link['project_id'];
        $quizKey = self::key($game, $def, $draft);
        $summary = mb_strimwidth(self::summary($game, $answers, self::cast($draft), $quizKey), 0, 300, '…');
        $now = Clock::sql();
        $row = DB::one('SELECT * FROM play_answers WHERE project_id = :p AND submit_key = :k', ['p' => $projectId, 'k' => $key]);
        if ($row) {
            $merged = array_merge(json_decode($row['answers'], true) ?: [], $answers);
            $summary = mb_strimwidth(self::summary($game, $merged, self::cast($draft), $quizKey), 0, 300, '…');
            DB::update('play_answers', ['answers' => json_encode($merged, JSON_UNESCAPED_UNICODE), 'summary' => $summary, 'updated_at' => $now], ['id' => $row['id']]);
            return ['id' => $row['public_id'], 'summary' => $summary, 'updated' => true];
        }
        $publicId = 'a' . substr(str_replace(['-', '_'], '', Crypto::token(12)), 0, 11);
        $id = DB::insert('play_answers', ['public_id' => $publicId, 'project_id' => $projectId, 'game' => $game, 'summary' => $summary,
            'answers' => json_encode($answers, JSON_UNESCAPED_UNICODE), 'submit_key' => $key, 'ip_hash' => null, 'created_at' => $now, 'updated_at' => $now]);
        self::tell($link, $id, $summary);
        return ['id' => $publicId, 'summary' => $summary, 'updated' => false];
    }

    /** Known answers only, each as its kind says (ANSWERS). */
    private static function clean(string $game, mixed $raw): array
    {
        $raw = is_array($raw) ? $raw : [];
        $answers = [];
        foreach (self::ANSWERS[$game] ?? [] as $key => $type) {
            if (!array_key_exists($key, $raw)) continue;
            $v = $raw[$key];
            $answers[$key] = match ($type) {
                'bool' => (bool) $v,
                'int' => max(0, min(999, is_numeric($v) ? (int) $v : 0)),
                'side' => in_array($v, ['you', 'me', 'her', 'him'], true) ? $v : 'you', // "you" opened it, "me" sent it (an old page's script may still say her or him)
                default => Str::clean(is_scalar($v) ? (string) $v : '', 60),
            };
        }
        return $answers;
    }

    /** What the other one just chose, in words, for the creator's live room (nothing stored): '' when it says nothing. */
    public static function describe(array $def, array $draft, mixed $raw): string
    {
        $game = self::game($def);
        $answers = self::clean($game, $raw);
        if (!$answers) return '';
        return mb_strimwidth(self::summary($game, $answers, self::cast($draft), self::key($game, $def, $draft)), 0, 200, '…');
    }

    /** What a game checks answers against: the Know-Me Show's right answers, or the creator's own picks in Pareho Tayo?. */
    private static function key(string $game, array $def, array $draft): array
    {
        if ($game === 'quiz') return self::quizKey($def, $draft);
        if ($game !== 'pareho') return [];
        $key = [];
        foreach ($def['fields'] ?? [] as $f) {
            $id = (string) ($f['id'] ?? '');
            if (($f['type'] ?? '') !== 'choice' || !preg_match('/^q[1-6]$/', $id)) continue;
            $ids = array_map(fn($c) => (string) ($c['id'] ?? ''), $f['choices'] ?? []);
            $v = (string) ($draft['fields'][$id] ?? '');
            $key[$id] = in_array($v, $ids, true) ? $v : (string) ($f['default'] ?? ($ids[0] ?? ''));
        }
        return $key;
    }

    /** The Know-Me Show's right answers: the sender's choice per question, as js/play/quiz.js reads them (draft, else default). */
    public static function quizKey(array $def, array $draft): array
    {
        $key = [];
        foreach ($def['fields'] ?? [] as $f) {
            $id = (string) ($f['id'] ?? '');
            if (!isset(self::QUIZ[$id])) continue;
            $ids = array_map(fn($c) => (string) ($c['id'] ?? ''), $f['choices'] ?? []);
            $v = (string) ($draft['fields'][$id] ?? '');
            $key[$id] = in_array($v, $ids, true) ? $v : (string) ($f['default'] ?? ($ids[0] ?? ''));
        }
        return $key;
    }

    /** One line the creator reads: in the email subject, My studio and the editor. $quizKey: see quizKey(). */
    public static function summary(string $game, array $a, array $cast, array $quizKey = []): string
    {
        $to = $cast['to'] !== '' ? $cast['to'] : 'They';
        if ($game === 'flowers') {
            if (empty($a['took'])) return "$to opened your flowers 💐";
            $n = (int) ($a['dodges'] ?? 0);
            return "$to took your flowers 💐" . ($n > 0 ? ' after trying to say no ' . ($n === 1 ? 'once' : "$n times") : ' right away') . (!empty($a['kiss']) ? ' and sent you a kiss 😘' : '');
        }
        if ($game === 'date') {
            if (empty($a['yes'])) return "$to opened your date invitation 🎬";
            $when = trim(($a['day'] ?? '') . (($a['time'] ?? '') !== '' ? ' at ' . $a['time'] : ''));
            $parts = array_values(array_filter([$when, $a['place'] ?? '', $a['food'] ?? '', $a['meet'] ?? ''], fn($x) => trim((string) $x) !== ''));
            return "$to said yes to a date 🎬" . ($parts ? ': ' . implode(' · ', $parts) : '') . (($a['note'] ?? '') !== '' ? ' · “' . $a['note'] . '”' : '');
        }
        if ($game === 'knockout') {
            $w = (string) ($a['winner'] ?? ''); $side = in_array($w, ['you', 'me'], true) ? $w : ($cast['old'][$w] ?? 'you');
            $winner = $cast[$side] !== '' ? $cast[$side] : ($side === 'me' ? 'You' : 'They');
            $bits = array_filter([isset($a['hits']) ? (int) $a['hits'] . ' punches' : '', !empty($a['specials']) ? (int) $a['specials'] . ' kiss attacks' : '', !empty($a['dodges']) ? (int) $a['dodges'] . ' dodges' : '']);
            return "$winner won the fight" . (($a['score'] ?? '') !== '' ? ' ' . $a['score'] : '') . ' 🥊' . ($bits ? ' · ' . implode(' · ', $bits) : '');
        }
        if ($game === 'claw') {
            $won = array_values(array_unique(array_filter(explode(',', (string) ($a['won'] ?? '')), fn($id) => isset(self::COUPONS[$id]))));
            $first = self::COUPONS[(string) ($a['first'] ?? '')] ?? null;
            if (!$won && empty($a['plush'])) return "$to opened your claw machine 🧸";
            $list = implode(', ', array_map(fn($id) => self::COUPONS[$id][1], $won));
            return (!empty($a['plush']) ? "$to won you in the claw machine 🧸" : "$to played your claw machine 🧸") . ($list !== '' ? " + $list" : '')
                . ($first ? ' · wants to use “' . $first[1] . '” first ' . $first[0] : ' · saving the coupons for later');
        }
        if ($game === 'treat') {
            $order = trim((string) ($a['order'] ?? ''));
            if ($order === '') return "$to opened your dinner treat 🍽️";
            $n = (int) ($a['found'] ?? 0);
            return "$to wants $order tonight 🍽️" . (($a['note'] ?? '') !== '' ? ' · “' . $a['note'] . '”' : '')
                . ' · found the shrimp ' . ($n === 0 ? 'zero times, the frog won 🐸' : ($n === 1 ? 'once 🍤' : "$n times 🍤"));
        }
        if ($game === 'quiz') {
            $picks = explode(',', (string) ($a['picks'] ?? ''));
            if (!isset($a['picks']) && !isset($a['score'])) return "$to opened your Know-Me Show 📺"; // ",,,,": played, and the clock won every time
            // with the key, the server counts (the page's own count is only a fallback)
            $score = 0; $missed = [];
            foreach (array_keys(self::QUIZ) as $i => $q) {
                if (!isset($quizKey[$q])) continue;
                if (($picks[$i] ?? '') !== '' && $picks[$i] === $quizKey[$q]) $score++; else $missed[] = self::QUIZ[$q];
            }
            if (!$quizKey) $score = min(count(self::QUIZ), (int) ($a['score'] ?? 0));
            $points = (int) ($a['points'] ?? 0);
            return "$to knows you $score/" . count(self::QUIZ) . ' 📺' . ($points > 0 ? " · $points points" : '')
                . ($score === count(self::QUIZ) ? ' · a perfect score 💯' : ($missed ? ' · missed ' . implode(', ', $missed) : ''));
        }
        if ($game === 'sorry') {
            $how = trim((string) ($a['forgiven'] ?? ''));
            if ($how === '') return "$to opened your sorry 🥺";
            $mood = [1 => 'medyo lang', 2 => 'tampo', 3 => 'galit', 4 => 'super galit'][(int) ($a['anger'] ?? 0)] ?? '';
            $took = trim((string) ($a['offers'] ?? '')); $n = (int) ($a['refused'] ?? 0);
            return "$to forgave you 🌈 “{$how}”" . ($mood !== '' ? " · was $mood" : '') . ($took !== '' ? " · took $took" : '')
                . ($n > 0 ? ' · said “kulang pa” ' . ($n === 1 ? 'once' : "$n times") : '');
        }
        if ($game === 'scanner') {
            $dose = trim((string) ($a['dose'] ?? ''));
            if ($dose === '') return "{$to} ran your kilig scan 🩺";
            $sym = trim((string) ($a['symptoms'] ?? '')); $ops = (int) ($a['opinions'] ?? 0); $slips = (int) ($a['tries'] ?? 0);
            return ($dose === 'Double' ? "{$to} took a double dose 💊💊" : "{$to} took the prescription 💊") . ($sym !== '' ? " · symptoms: {$sym}" : '')
                . ($ops > 0 ? ' · asked for ' . ($ops === 1 ? 'a second opinion' : "{$ops} more opinions") : '')
                . ($slips > 0 ? ' · let go of the scanner ' . ($slips === 1 ? 'once' : "{$slips} times") : '');
        }
        if ($game === 'flight') {
            if (empty($a['yes'])) return "{$to} opened your flight ✈️";
            $n = (int) ($a['noTries'] ?? 0);
            $miss = $n > 0 ? ' · tried to miss the flight ' . ($n === 1 ? 'once' : "{$n} times") : '';
            $when = trim(($a['day'] ?? '') . (($a['time'] ?? '') !== '' ? ' at ' . $a['time'] : ''));
            $parts = array_values(array_filter([$when, $a['place'] ?? '', $a['meet'] ?? ''], fn($x) => trim((string) $x) !== ''));
            if (!$parts) return "{$to} checked in for your flight ✈️" . $miss; // boarded the plane, still choosing the date
            $note = trim((string) ($a['note'] ?? ''));
            return "{$to} booked a flight with you ✈️ · " . implode(' · ', $parts) . ($note !== '' ? " · “{$note}”" : '') . $miss;
        }
        if ($game === 'tarot') {
            if (trim((string) ($a['destiny'] ?? '')) === '') return "{$to} had a reading 🔮";
            $re = (int) ($a['reshuffles'] ?? 0); $sk = (int) ($a['skeptic'] ?? 0) > 0;
            return "{$to} accepted their destiny ✨" . ($sk ? ' · said they don’t believe in this (and got read anyway)' : '')
                . ($re > 0 ? ' · reshuffled ' . ($re === 1 ? 'once' : "{$re} times") . ', and the same three cards came back' : '');
        }
        if ($game === 'champ') {
            if (empty($a['secs'])) return "{$to} stepped into Champ's corner 🥊";
            $s = (int) $a['secs']; $f = (int) ($a['fireworks'] ?? 0); $y = preg_replace('/\D/', '', (string) ($a['year'] ?? ''));
            return "{$to} knocked out the old year in {$s}s 🥊"
                . ($f > 0 ? " · launched {$f} " . ($f === 1 ? 'firework' : 'fireworks') . ($y !== '' ? " for {$y}" : '') . ' 🎆' : '');
        }
        if ($game === 'pareho') {
            $rounds = 6;
            $m = max(0, min($rounds, (int) ($a['matches'] ?? 0)));
            if (empty($a['live']) && $quizKey && isset($a['picks'])) { // alone: counted again against the creator's own answers
                $who = fn(string $side, string $c): string => $c === 'ako' ? $side : ($c === 'ikaw' ? ($side === 'me' ? 'you' : 'me') : $c);
                $picks = explode('.', (string) $a['picks']); $m = 0; $i = 0;
                foreach ($quizKey as $saved) { $p = $picks[$i++] ?? ''; if ($p !== '' && $who('you', $p) === $who('me', (string) $saved)) $m++; }
            }
            $tug = ['won' => ' · won Hila! 💪', 'lost' => ' · you won Hila! 💪', 'tie' => ' · Hila! was a tie 🤝'][$a['tug'] ?? ''] ?? '';
            return "{$to} matched you {$m} of {$rounds} 💞" . (!empty($a['live']) ? ' · played live' : '') . $tug;
        }
        if ($game === 'huli') {
            $said = ['sino' => '“Sino ’yan?! 😡”', 'hindi' => '“Hindi ako ’yan 😭”', 'edited' => '“Edited ’yan 🤨”'][$a['reaction'] ?? ''] ?? '';
            $zoom = max(0, min(3, (int) ($a['enhanced'] ?? 0)));
            return "{$to} saw the evidence 👀" . ($said !== '' ? ", said {$said}" : '')
                . ($zoom === 3 ? ', zoomed in three times and found you under the hood 🥸 Not guilty 😌' : ', and is still zooming in 🔍');
        }
        if ($game === 'videoke') {
            $c = (int) ($a['claps'] ?? 0); $k = (int) ($a['kilig'] ?? 0); $s = (int) ($a['sintunado'] ?? 0);
            return "{$to} gave your song a 100 🎤" . ($c + $k + $s > 0 ? " · 👏 {$c} · 💖 {$k} · 😂 {$s}" . ($s > $c + $k ? ' (sintunado daw)' : '') : '')
                . (!empty($a['encore']) ? ' · asked for an encore' : '');
        }
        if ($game === 'meme') {
            $l = (int) ($a['laughs'] ?? 0); $k = (int) ($a['skulls'] ?? 0); $hh = (int) ($a['hearts'] ?? 0);
            if ($l + $k + $hh === 0) return "{$to} opened your meme dump 😂";
            $st = (int) ($a['stars'] ?? 0); $tier = strtoupper(substr(preg_replace('/[^A-Za-z]/', '', (string) ($a['tier'] ?? '')), 0, 1));
            return "{$to} reacted to your memes: 😂 {$l} · 💀 {$k} · 😍 {$hh}"
                . ($st > 0 ? ($st < 5 ? " · rated you {$st}★ first (then 5★, as required)" : ' · rated you 5★ right away') : '')
                . ($tier !== '' ? " · ranked themselves {$tier} tier (overruled 👑)" : '');
        }
        if ($game === 'goats') {
            if (empty($a['notes'])) return "{$to} opened the barn 🐐";
            $bpm = (int) ($a['bpm'] ?? 0); $c = (int) ($a['candles'] ?? 0);
            return "{$to} conducted the goat choir 🐐🎶" . ($bpm > 0 ? " at {$bpm} BPM" : '') . (!empty($a['wished']) ? ' · made a wish ✨' : '')
                . ($c > 0 ? " · blew out {$c} " . ($c === 1 ? 'candle' : 'candles') . ' (then a goat ate the cake)' : '');
        }
        if ($game === 'arena') {
            if (!isset($a['score'])) return "{$to} stepped into your arena 🥊";
            $me = number_format((int) $a['score']); $foe = number_format((int) ($a['foe'] ?? 0));
            $times = fn(int $n) => $n === 1 ? 'once' : "{$n} times";
            $bits = array_filter([
                (int) ($a['combo'] ?? 0) > 2 ? 'best combo x' . (int) $a['combo'] : '',
                !empty($a['crits']) ? (int) $a['crits'] . ' criticals' : '',
                !empty($a['dodges']) ? 'dodged you ' . $times((int) $a['dodges']) : '',
                !empty($a['taunts']) ? 'teased you ' . $times((int) $a['taunts']) . ' 😜' : '',
                !empty($a['rematches']) ? 'asked for ' . ((int) $a['rematches'] === 1 ? 'a rematch' : (int) $a['rematches'] . ' rematches') : '',
            ]);
            return (!empty($a['won']) ? "{$to} beat you in Asaran Arena 🏆 {$me} to {$foe}" : "{$to} lost to you in Asaran Arena 🥊 {$me} to {$foe}") . ($bits ? ' · ' . implode(' · ', $bits) : '');
        }
        return "$to played your page";
    }

    /** The creator hears about each new play-through by email (if the page belongs to an account), a few a day at most. */
    private static function tell(array $link, int $answerId, string $summary): void
    {
        $p = DB::one('SELECT id, public_id, owner_user_id, title FROM projects WHERE id = :p', ['p' => $link['project_id']]);
        if (!$p || !$p['owner_user_id'] || !($u = Users::find((int) $p['owner_user_id'])) || ($u['email'] ?? '') === '') return;
        if (!\Lorcove\Core\RateLimit::hit('play-mail:' . $p['id'], 12, 86400)) return;
        [$text, $html] = Emails::render($summary, ['Someone just opened your page' . ($p['title'] !== '' ? ' “' . $p['title'] . '”' : '') . ' and this is what happened:', $summary],
            ['label' => 'See every answer', 'url' => Url::main('/studio/projects/' . $p['public_id'] . '#answers')], 'Only you see these answers. Your page: ' . Links::url($link));
        Mail::queue('play:' . $answerId, $u['email'], $summary, $text, $html, 'project', (int) $p['id']);
        Mail::flushAfterResponse();
    }

    /** Newest first, for My studio and the editor. */
    public static function list(int $projectId, int $limit = 60): array
    {
        return array_map(fn($r) => ['id' => $r['public_id'], 'game' => $r['game'], 'summary' => $r['summary'], 'answers' => json_decode($r['answers'], true) ?: [], 'at' => Clock::iso($r['updated_at'])],
            DB::all('SELECT * FROM play_answers WHERE project_id = :p ORDER BY id DESC LIMIT ' . max(1, min(200, $limit)), ['p' => $projectId]));
    }

    public static function delete(int $projectId, string $publicId): bool
    {
        return DB::exec('DELETE FROM play_answers WHERE project_id = :p AND public_id = :id', ['p' => $projectId, 'id' => $publicId]) === 1;
    }

    /** The picture a Fun page's link shows ("Jeo sent a magic"), drawn by the editor from the page itself. */
    public static function picturePath(string $projectPublicId): string { return LC_STORAGE . '/share/' . preg_replace('/[^A-Za-z0-9_-]/', '', $projectPublicId) . '.jpg'; }

    public static function savePicture(array $project, string $bytes): array
    {
        if ($bytes === '' || strlen($bytes) > self::PICTURE_MAX) throw HttpError::bad('That picture is too large.');
        $info = @getimagesizefromstring($bytes);
        if (!$info || $info[2] !== IMAGETYPE_JPEG || $info[0] !== self::PICTURE_W || $info[1] !== self::PICTURE_H) throw HttpError::bad('The link picture must be a 1200 × 630 JPEG.');
        $file = self::picturePath($project['public_id']); @mkdir(dirname($file), 0775, true);
        $tmp = $file . '.' . bin2hex(random_bytes(4));
        if (file_put_contents($tmp, $bytes) !== strlen($bytes) || !rename($tmp, $file)) { @unlink($tmp); throw new HttpError(500, 'storage', 'The picture could not be saved. Please try again.'); }
        return ['bytes' => strlen($bytes), 'version' => (int) filemtime($file)];
    }

    /** What the link shows in Messenger: the page's own picture, or the design's when there is none or the link is private (the picture names who sent it). */
    public static function linkPicture(array $link, array $def, array $draft): string
    {
        return (empty($draft['link']['private']) ? self::pictureUrl($link) : null) ?? Url::art($def['art']['dir'] . '/social-og.jpg');
    }

    /** Address of a page's own link picture, or null (then the design's own picture is used). */
    public static function pictureUrl(array $link): ?string
    {
        $pid = DB::value('SELECT public_id FROM projects WHERE id = :p', ['p' => $link['project_id']]);
        if (!is_string($pid) || !is_file($f = self::picturePath($pid))) return null;
        return Url::module($link['occasion'], '/' . Url::segment($link['slug']) . '/picture.jpg') . '?v=' . filemtime($f);
    }
}
