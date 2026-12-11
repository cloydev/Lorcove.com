<?php
declare(strict_types=1);
/** Tiny SMTP server for tests: php tests/fakes/smtp.php <port> <dir>. Behaviour per recipient: reject@, drop@ (no answer after DATA). */
[, $port, $dir] = $argv;
$srv = stream_socket_server("tcp://127.0.0.1:$port", $no, $err) ?: exit("$err\n");
echo "ready\n";
while ($c = @stream_socket_accept($srv, 60)) {
    fwrite($c, "220 fake ESMTP\r\n");
    $rcpt = ''; $auth = 0;
    while (($l = fgets($c)) !== false) {
        $l = rtrim($l);
        if (str_starts_with($l, 'EHLO')) fwrite($c, "250-fake\r\n250 AUTH LOGIN\r\n");
        elseif ($l === 'AUTH LOGIN') { $auth = 1; fwrite($c, "334 VXNlcm5hbWU6\r\n"); }
        elseif ($auth === 1) { $auth = 2; fwrite($c, "334 UGFzc3dvcmQ6\r\n"); }
        elseif ($auth === 2) { $auth = 0; fwrite($c, base64_decode($l) === 'right-password' ? "235 ok\r\n" : "535 5.7.8 Authentication failed\r\n"); }
        elseif (str_starts_with($l, 'MAIL FROM')) fwrite($c, "250 ok\r\n");
        elseif (str_starts_with($l, 'RCPT TO')) { $rcpt = $l; fwrite($c, str_contains($l, 'reject@') ? "550 5.1.1 No such user\r\n" : "250 ok\r\n"); }
        elseif ($l === 'DATA') {
            fwrite($c, "354 go\r\n");
            $msg = '';
            while (($d = fgets($c)) !== false && rtrim($d) !== '.') $msg .= $d;
            if (str_contains($rcpt, 'drop@')) { fclose($c); continue 2; }
            $n = count(glob("$dir/*.eml") ?: []) + 1;
            file_put_contents("$dir/$n.eml", $msg);
            fwrite($c, "250 2.0.0 queued as FAKE$n\r\n");
        } elseif ($l === 'QUIT') { fwrite($c, "221 bye\r\n"); break; }
        else fwrite($c, "500 what\r\n");
    }
    @fclose($c);
}
