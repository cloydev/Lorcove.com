<?php
declare(strict_types=1);

namespace Lorcove\Domain;

/**
 * Small read-only IMAP client (TLS) for the studio mailbox. It never deletes, moves or marks mail:
 * bodies are fetched with PEEK, so messages stay unread for whoever uses the webmail.
 */
final class ImapClient
{
    private $fh = null;
    private int $tag = 0;

    public function __construct(private string $host, private int $port = 993, private string $encryption = 'ssl') {}

    public function connect(string $user, string $pass): void
    {
        $ctx = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'peer_name' => $this->host]]);
        $this->fh = @stream_socket_client(($this->encryption === 'none' ? 'tcp://' : 'ssl://') . $this->host . ':' . $this->port, $no, $err, 12, STREAM_CLIENT_CONNECT, $ctx);
        if (!$this->fh) throw new \RuntimeException("Mailbox connection failed: $err ($no)");
        stream_set_timeout($this->fh, 25);
        $greet = (string) fgets($this->fh, 2048);
        if (!str_starts_with($greet, '* OK')) throw new \RuntimeException('Unexpected mailbox greeting.');
        $this->command('LOGIN ' . self::quote($user) . ' ' . self::quote($pass), 'sign-in');
    }

    /** @return array{exists: int, uidvalidity: int, uidnext: int} */
    public function open(string $folder = 'INBOX'): array
    {
        $lines = implode("\n", array_column($this->command('EXAMINE ' . self::quote($folder)), 'line')); // EXAMINE = read-only SELECT
        $n = fn(string $re) => preg_match($re, $lines, $m) ? (int) $m[1] : 0;
        return ['exists' => $n('/\* (\d+) EXISTS/'), 'uidvalidity' => $n('/UIDVALIDITY (\d+)/'), 'uidnext' => $n('/UIDNEXT (\d+)/')];
    }

    /** @return int[] uids above $after (or received since $since when given), oldest first */
    public function search(int $after, ?\DateTimeImmutable $since = null): array
    {
        $q = $since ? 'SINCE ' . $since->format('d-M-Y') : 'UID ' . ($after + 1) . ':*';
        $uids = [];
        foreach ($this->command('UID SEARCH ' . $q) as $r) if (preg_match('/^\* SEARCH(.*)$/', $r['line'], $m)) $uids = array_merge($uids, array_map('intval', preg_split('/\s+/', trim($m[1]), -1, PREG_SPLIT_NO_EMPTY)));
        $uids = array_values(array_unique(array_filter($uids, fn($u) => $u > $after))); // "n:*" always returns the last message
        sort($uids);
        return $uids;
    }

    public function size(int $uid): int
    {
        foreach ($this->command("UID FETCH $uid (RFC822.SIZE)") as $r) if (preg_match('/RFC822\.SIZE (\d+)/', $r['line'], $m)) return (int) $m[1];
        return 0;
    }

    /** Raw message source, or its first $limit bytes. */
    public function fetch(int $uid, int $limit = 0): string
    {
        foreach ($this->command("UID FETCH $uid (BODY.PEEK[]" . ($limit > 0 ? "<0.$limit>" : '') . ')') as $r) if ($r['literal'] !== null) return $r['literal'];
        return '';
    }

    public function close(): void
    {
        if (!$this->fh) return;
        @fwrite($this->fh, 'Z LOGOUT' . "\r\n");
        @fclose($this->fh);
        $this->fh = null;
    }

    private static function quote(string $s): string { return '"' . addcslashes(str_replace(["\r", "\n"], '', $s), '"\\') . '"'; }

    /** @return array<int, array{line: string, literal: ?string}> untagged responses */
    private function command(string $cmd, string $what = ''): array
    {
        $tag = 'L' . ++$this->tag;
        fwrite($this->fh, "$tag $cmd\r\n");
        $out = [];
        while (true) {
            $line = fgets($this->fh, 65536);
            if ($line === false) throw new \RuntimeException('The mailbox server stopped answering.');
            $line = rtrim($line, "\r\n");
            $literal = null;
            while (preg_match('/\{(\d+)\}$/', $line, $m)) {
                $literal = $this->exactly((int) $m[1]);
                $line = substr($line, 0, -strlen($m[0])) . rtrim((string) fgets($this->fh, 65536), "\r\n");
            }
            if (str_starts_with($line, "$tag ")) {
                if (!str_starts_with($line, "$tag OK")) throw new \RuntimeException('Mailbox ' . ($what ?: strtok($cmd, ' ')) . ' refused: ' . substr($line, strlen($tag) + 1, 160));
                return $out;
            }
            $out[] = ['line' => $line, 'literal' => $literal];
        }
    }

    private function exactly(int $n): string
    {
        $s = '';
        while (strlen($s) < $n) {
            $c = fread($this->fh, min(65536, $n - strlen($s)));
            if ($c === '' || $c === false) throw new \RuntimeException('The mailbox server cut a message short.');
            $s .= $c;
        }
        return $s;
    }
}
