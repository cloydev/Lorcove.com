<?php
declare(strict_types=1);

namespace Lorcove\Domain;

final class SmtpTransport implements MailTransport
{
    private $fh = null;

    public function __construct(private string $host, private int $port, private string $encryption, private string $user, private string $pass) {}

    public function name(): string { return 'smtp'; }

    private function read(): string
    {
        $out = '';
        while (($line = fgets($this->fh, 1024)) !== false) {
            $out .= $line;
            if (strlen($line) < 4 || $line[3] === ' ') break;
        }
        if ($out === '') throw new \RuntimeException('SMTP server closed the connection.');
        return $out;
    }

    private function cmd(string $line, array $expect, bool $sensitive = false): string
    {
        fwrite($this->fh, $line . "\r\n");
        $resp = $this->read();
        if (!in_array((int) substr($resp, 0, 3), $expect, true)) {
            throw new \RuntimeException('SMTP ' . ($sensitive ? '(auth)' : explode(' ', $line)[0]) . ' failed: ' . trim(substr($resp, 0, 200)));
        }
        return $resp;
    }

    public function connect(): void
    {
        $ctx = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'peer_name' => $this->host]]);
        $scheme = $this->encryption === 'ssl' ? 'ssl://' : 'tcp://';
        $this->fh = @stream_socket_client($scheme . $this->host . ':' . $this->port, $errno, $errstr, 12, STREAM_CLIENT_CONNECT, $ctx);
        if (!$this->fh) throw new \RuntimeException("SMTP connect failed: $errstr ($errno)");
        stream_set_timeout($this->fh, 20);
        $greet = $this->read();
        if ((int) substr($greet, 0, 3) !== 220) throw new \RuntimeException('SMTP greeting failed: ' . trim($greet));
        $this->cmd('EHLO lorcove.com', [250]);
        if ($this->encryption === 'tls') {
            $this->cmd('STARTTLS', [220]);
            if (!stream_socket_enable_crypto($this->fh, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT)) throw new \RuntimeException('STARTTLS negotiation failed.');
            $this->cmd('EHLO lorcove.com', [250]);
        }
        if ($this->user !== '') {
            $this->cmd('AUTH LOGIN', [334]);
            $this->cmd(base64_encode($this->user), [334], true);
            $this->cmd(base64_encode($this->pass), [235], true);
        }
    }

    public function send(string $mime, string $to, string $from): string
    {
        $this->connect();
        try {
            $this->cmd('MAIL FROM:<' . $from . '>', [250]);
            $this->cmd('RCPT TO:<' . $to . '>', [250, 251]);
            $this->cmd('DATA', [354]);
            $data = preg_replace('/^\./m', '..', str_replace(["\r\n", "\r"], "\n", $mime));
            fwrite($this->fh, str_replace("\n", "\r\n", (string) $data) . "\r\n.\r\n");
            try {
                $resp = $this->read();
            } catch (\Throwable $e) {
                throw new MailAmbiguous('Connection dropped after the message body was sent; delivery is unconfirmed.');
            }
            if ((int) substr($resp, 0, 3) !== 250) throw new \RuntimeException('SMTP DATA rejected: ' . trim(substr($resp, 0, 200)));
            @fwrite($this->fh, "QUIT\r\n");
            return trim(substr($resp, 4, 200));
        } finally {
            if ($this->fh) @fclose($this->fh);
            $this->fh = null;
        }
    }

    /** Connection + authentication check for the dashboard's "Connect mailbox". */
    public function verify(): void
    {
        $this->connect();
        @fwrite($this->fh, "QUIT\r\n");
        @fclose($this->fh);
        $this->fh = null;
    }
}
