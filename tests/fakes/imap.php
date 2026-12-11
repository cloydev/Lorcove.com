<?php
declare(strict_types=1);
/** Tiny read-only IMAP server for tests: php tests/fakes/imap.php <port> <dir>. Messages are {uid}.eml in <dir>. */
[, $port, $dir] = $argv;
$srv = stream_socket_server("tcp://127.0.0.1:$port", $no, $err) ?: exit("$err\n");
echo "ready\n";
while ($c = @stream_socket_accept($srv, 60)) {
    fwrite($c, "* OK fake IMAP4rev1\r\n");
    while (($l = fgets($c)) !== false) {
        [$tag, $cmd] = array_pad(explode(' ', rtrim($l), 2), 2, '');
        $uids = array_map(fn($f) => (int) basename($f, '.eml'), glob("$dir/*.eml") ?: []);
        sort($uids);
        if (preg_match('/^LOGIN "([^"]*)" "([^"]*)"/', $cmd, $m)) fwrite($c, $m[2] === 'right-password' ? "$tag OK signed in\r\n" : "$tag NO [AUTHENTICATIONFAILED] Invalid credentials\r\n");
        elseif (str_starts_with($cmd, 'EXAMINE')) fwrite($c, '* ' . count($uids) . " EXISTS\r\n* OK [UIDVALIDITY 77] ok\r\n* OK [UIDNEXT " . (($uids ? max($uids) : 0) + 1) . "] ok\r\n$tag OK [READ-ONLY] done\r\n");
        elseif (preg_match('/^UID SEARCH (?:UID (\d+):\*|SINCE \S+)$/', $cmd, $m)) {
            $hit = isset($m[1]) ? array_filter($uids, fn($u) => $u >= (int) $m[1]) : $uids;
            if (!$hit && isset($m[1]) && $uids) $hit = [max($uids)]; // real servers return the last message for "n:*"
            fwrite($c, rtrim('* SEARCH ' . implode(' ', $hit)) . "\r\n$tag OK done\r\n");
        } elseif (preg_match('/^UID FETCH (\d+) \((RFC822\.SIZE|BODY\.PEEK\[\](?:<0\.(\d+)>)?)\)$/', $cmd, $m)) {
            $raw = (string) @file_get_contents("$dir/{$m[1]}.eml");
            if ($m[2] === 'RFC822.SIZE') fwrite($c, "* 1 FETCH (UID {$m[1]} RFC822.SIZE " . strlen($raw) . ")\r\n$tag OK done\r\n");
            else { if (isset($m[3])) $raw = substr($raw, 0, (int) $m[3]); fwrite($c, "* 1 FETCH (UID {$m[1]} BODY[] {" . strlen($raw) . "}\r\n$raw)\r\n$tag OK done\r\n"); }
        } elseif ($cmd === 'LOGOUT') { fwrite($c, "* BYE\r\n$tag OK bye\r\n"); break; }
        else fwrite($c, "$tag BAD unexpected: $cmd\r\n"); // any write command (STORE, EXPUNGE, COPY…) would fail the test here
    }
    @fclose($c);
}
