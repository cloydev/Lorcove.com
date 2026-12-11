<?php
declare(strict_types=1);

/**
 * Minimal Chrome DevTools Protocol driver for Lorcove's end-to-end tests.
 * No dependencies: raw WebSocket over a TCP socket to a headless Chrome/Edge.
 */
final class Cdp
{
    private $sock;
    private int $id = 0;
    private array $events = [];
    private $proc = null;
    private bool $closed = false;
    public string $profile;

    public function __construct(?string $browser = null, ?int $port = null, string $gpu = '--disable-gpu')
    {
        self::sweep();
        $port ??= random_int(20000, 40000);
        $browser ??= is_file('C:/Program Files/Google/Chrome/Application/chrome.exe') ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
        $this->profile = sys_get_temp_dir() . '/lc-cdp-' . bin2hex(random_bytes(4));
        @mkdir($this->profile);
        $cmd = '"' . $browser . '" --headless=new ' . $gpu . ' --no-first-run --no-default-browser-check --disable-extensions --mute-audio '
            . '--autoplay-policy=user-gesture-required --remote-debugging-address=127.0.0.1 --remote-debugging-port=' . $port . ' --user-data-dir="' . $this->profile . '" about:blank';
        $this->proc = proc_open($cmd, [0 => ['pipe', 'r'], 1 => ['file', 'NUL', 'w'], 2 => ['file', 'NUL', 'w']], $pipes, null, null, ['bypass_shell' => true]);
        // The browser goes with this script however it ends (exit() skips "finally"); a script killed outright is cleaned up by the next sweep().
        register_shutdown_function([$this, 'close']);
        @file_put_contents($this->profile . '/.owner', json_encode(['php' => getmypid(), 'browser' => (int) (proc_get_status($this->proc)['pid'] ?? 0), 'exe' => basename($browser)]));
        $ws = null;
        for ($i = 0; $i < 60 && !$ws; $i++) {
            usleep(150000);
            $v = @file_get_contents("http://127.0.0.1:$port/json/version", false, stream_context_create(["http" => ["timeout" => 1]]));
            if ($v) $ws = json_decode($v, true)['webSocketDebuggerUrl'] ?? null;
        }
        if (!$ws) throw new RuntimeException('Browser did not start');
        $this->connect($ws);
    }

    private function connect(string $url): void
    {
        $p = parse_url($url);
        $this->sock = stream_socket_client('tcp://' . $p['host'] . ':' . $p['port'], $errno, $err, 10);
        if (!$this->sock) throw new RuntimeException("connect: $err");
        $key = base64_encode(random_bytes(16));
        fwrite($this->sock, "GET {$p['path']} HTTP/1.1\r\nHost: {$p['host']}:{$p['port']}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: $key\r\nSec-WebSocket-Version: 13\r\n\r\n");
        $resp = '';
        while (!str_contains($resp, "\r\n\r\n")) $resp .= fread($this->sock, 1);
        if (!str_contains($resp, ' 101 ')) throw new RuntimeException('WebSocket upgrade failed');
        stream_set_timeout($this->sock, 60);
    }

    private function send(string $text): void
    {
        $len = strlen($text);
        $head = chr(0x81);
        if ($len < 126) $head .= chr(0x80 | $len);
        elseif ($len < 65536) $head .= chr(0x80 | 126) . pack('n', $len);
        else $head .= chr(0x80 | 127) . pack('J', $len);
        $mask = random_bytes(4);
        $masked = '';
        for ($i = 0; $i < $len; $i++) $masked .= $text[$i] ^ $mask[$i % 4];
        fwrite($this->sock, $head . $mask . $masked);
    }

    private function readExact(int $n): string
    {
        $buf = '';
        while (strlen($buf) < $n) {
            $chunk = fread($this->sock, $n - strlen($buf));
            if ($chunk === '' || $chunk === false) {
                $meta = stream_get_meta_data($this->sock);
                if ($meta['timed_out']) throw new RuntimeException('CDP read timeout');
                if (feof($this->sock)) throw new RuntimeException('CDP connection closed');
                usleep(1000);
                continue;
            }
            $buf .= $chunk;
        }
        return $buf;
    }

    private function recv(): array
    {
        $msg = '';
        do {
            $h = $this->readExact(2);
            $fin = (ord($h[0]) & 0x80) !== 0;
            $len = ord($h[1]) & 0x7F;
            if ($len === 126) $len = unpack('n', $this->readExact(2))[1];
            elseif ($len === 127) $len = unpack('J', $this->readExact(8))[1];
            $msg .= $len ? $this->readExact($len) : '';
        } while (!$fin);
        return json_decode($msg, true) ?? [];
    }

    public function call(string $method, array $params = [], ?string $session = null): array
    {
        $id = ++$this->id;
        $payload = ['id' => $id, 'method' => $method, 'params' => (object) $params];
        if ($session) $payload['sessionId'] = $session;
        $this->send(json_encode($payload));
        while (true) {
            $m = $this->recv();
            if (($m['id'] ?? null) === $id) {
                if (isset($m['error'])) throw new RuntimeException("$method: " . json_encode($m['error']));
                return $m['result'] ?? [];
            }
            if (isset($m['method'])) $this->events[] = $m;
        }
    }

    public function waitEvent(string $method, ?string $session, float $timeout = 15): ?array
    {
        $end = microtime(true) + $timeout;
        foreach ($this->events as $i => $e) if ($e['method'] === $method && ($session === null || ($e['sessionId'] ?? null) === $session)) { unset($this->events[$i]); return $e; }
        while (microtime(true) < $end) {
            $m = $this->recv();
            if (($m['method'] ?? '') === $method && ($session === null || ($m['sessionId'] ?? null) === $session)) return $m;
            if (isset($m['method'])) $this->events[] = $m;
        }
        return null;
    }

    /** Pops queued events for a session (after pumping anything already buffered on the socket). */
    public function drain(string $session): array
    {
        stream_set_blocking($this->sock, false);
        try {
            while (true) {
                $peek = fread($this->sock, 1);
                if ($peek === '' || $peek === false) break;
                stream_set_blocking($this->sock, true);
                $m = $this->recvAfterFirstByte($peek);
                if (isset($m['method'])) $this->events[] = $m;
                stream_set_blocking($this->sock, false);
            }
        } finally {
            stream_set_blocking($this->sock, true);
        }
        $mine = [];
        foreach ($this->events as $i => $e) if (($e['sessionId'] ?? null) === $session) { $mine[] = $e; unset($this->events[$i]); }
        return $mine;
    }

    private function recvAfterFirstByte(string $b0): array
    {
        $msg = '';
        $first = true;
        do {
            $h = $first ? $b0 . $this->readExact(1) : $this->readExact(2);
            $first = false;
            $fin = (ord($h[0]) & 0x80) !== 0;
            $len = ord($h[1]) & 0x7F;
            if ($len === 126) $len = unpack('n', $this->readExact(2))[1];
            elseif ($len === 127) $len = unpack('J', $this->readExact(8))[1];
            $msg .= $len ? $this->readExact($len) : '';
        } while (!$fin);
        return json_decode($msg, true) ?? [];
    }

    /** A fresh, isolated browser context (own cookies and storage) — a second signed-out browser. */
    public function newContext(): string { return $this->call('Target.createBrowserContext', ['disposeOnDetach' => false])['browserContextId']; }

    public function newPage(?string $context = null, int $w = 390, int $h = 844, bool $mobile = true): Page
    {
        $params = ['url' => 'about:blank'];
        if ($context) $params['browserContextId'] = $context;
        $tid = $this->call('Target.createTarget', $params)['targetId'];
        $sid = $this->call('Target.attachToTarget', ['targetId' => $tid, 'flatten' => true])['sessionId'];
        $page = new Page($this, $sid, $tid);
        $this->call('Page.enable', [], $sid);
        $this->call('Runtime.enable', [], $sid);
        $this->call('Log.enable', [], $sid);
        $page->viewport($w, $h, $mobile);
        return $page;
    }

    public function close(): void
    {
        if ($this->closed) return;
        $this->closed = true;
        if ($this->sock) {
            stream_set_timeout($this->sock, 3);
            try { $this->call('Browser.close'); } catch (Throwable) {}
            @fclose($this->sock);
        }
        if ($this->proc) {
            $st = proc_get_status($this->proc);
            if (!empty($st['pid'])) @exec('taskkill /F /T /PID ' . (int) $st['pid'] . ' >NUL 2>&1');
            @proc_close($this->proc);
        }
        for ($i = 0; $i < 6 && is_dir($this->profile); $i++) { if ($i) usleep(250000); self::wipe($this->profile); } // the browser lets go of its files a moment after it ends
    }

    /** Removes what earlier runs left behind: a profile whose script is gone, and its browser if one still runs from it. */
    private static function sweep(): void
    {
        foreach (glob(sys_get_temp_dir() . '/lc-cdp-*', GLOB_ONLYDIR) ?: [] as $dir) {
            $own = json_decode((string) @file_get_contents("$dir/.owner"), true);
            if (!is_array($own)) { if (@filemtime($dir) < time() - 43200) self::wipe($dir); continue; } // from before owners were written down
            if (self::running((int) $own['php'], 'php.exe')) continue;
            if (self::running((int) $own['browser'], (string) $own['exe'])) {
                // Stop it only when that process really runs from this profile: a reused number may belong to someone's own browser.
                $line = (string) @shell_exec('powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter \'ProcessId=' . (int) $own['browser'] . '\').CommandLine"');
                if (!str_contains($line, basename($dir))) continue;
                @exec('taskkill /F /T /PID ' . (int) $own['browser'] . ' >NUL 2>&1');
                usleep(500000);
            }
            self::wipe($dir);
        }
    }

    private static function running(int $pid, string $image): bool
    {
        if ($pid <= 0) return false;
        exec('tasklist /FI "PID eq ' . $pid . '" /FO CSV /NH 2>NUL', $out);
        return str_contains(strtolower(implode("\n", $out)), '"' . strtolower($image) . '"');
    }

    private static function wipe(string $dir): void
    {
        @exec('rmdir /S /Q "' . str_replace('/', '\\', $dir) . '" >NUL 2>&1');
    }
}

final class Page
{
    public array $console = [];
    public function __construct(private Cdp $cdp, public string $sid, public string $tid) {}

    public function viewport(int $w, int $h, bool $mobile = true, float $dpr = 2): void
    {
        $this->cdp->call('Emulation.setDeviceMetricsOverride', ['width' => $w, 'height' => $h, 'deviceScaleFactor' => $dpr, 'mobile' => $mobile], $this->sid);
        if ($mobile) $this->cdp->call('Emulation.setTouchEmulationEnabled', ['enabled' => true, 'maxTouchPoints' => 5], $this->sid);
    }

    public function goto(string $url, float $timeout = 20): void
    {
        $this->cdp->call('Page.navigate', ['url' => $url], $this->sid);
        $this->cdp->waitEvent('Page.loadEventFired', $this->sid, $timeout);
    }

    public function eval(string $js, bool $await = true): mixed
    {
        $r = $this->cdp->call('Runtime.evaluate', ['expression' => $js, 'awaitPromise' => $await, 'returnByValue' => true, 'userGesture' => false], $this->sid);
        if (isset($r['exceptionDetails'])) throw new RuntimeException('JS: ' . ($r['exceptionDetails']['exception']['description'] ?? json_encode($r['exceptionDetails'])));
        return $r['result']['value'] ?? null;
    }

    public function waitFor(string $jsCondition, float $timeout = 10, string $what = ''): void
    {
        $end = microtime(true) + $timeout;
        while (microtime(true) < $end) {
            try { if ($this->eval("!!($jsCondition)")) return; } catch (Throwable) {}
            usleep(100000);
        }
        throw new RuntimeException('Timed out waiting for ' . ($what ?: $jsCondition));
    }

    /** Trusted click at the element centre (gives real user activation, e.g. for audio). */
    public function click(string $selector): void
    {
        $this->waitFor('document.querySelector(' . json_encode($selector) . ')', 10, $selector);
        // Like a finger: only tap once the element is really what sits under that point (a sliding sheet, a toast or a
        // bar on top would otherwise take the tap). Waits up to 2 s for motion to settle, then says what covers it.
        $js = '(() => { const el = document.querySelector(' . json_encode($selector) . '); el.scrollIntoView({block:"nearest", behavior:"instant"}); const r = el.getBoundingClientRect(); const x = r.left + r.width/2, y = r.top + r.height/2; const hit = document.elementFromPoint(x, y); const v = window.visualViewport || {offsetLeft: 0, offsetTop: 0, scale: 1};'
            . ' const ok = !!hit && (hit === el || el.contains(hit) || hit.contains(el)); const who = ok ? "" : !hit ? { tagName: "nothing (outside the window)", className: "", textContent: "" } : (hit.closest("button,a,label,[role]") || hit); return [(x - v.offsetLeft) * v.scale, (y - v.offsetTop) * v.scale, ok ? "" : who.tagName.toLowerCase() + (who.className && typeof who.className === "string" ? "." + who.className.trim().split(/\s+/).join(".") : "") + " “" + (who.textContent || "").trim().slice(0, 30) + "”"]; })()';
        $until = microtime(true) + 2;
        while (($box = $this->eval($js))[2] !== '' && microtime(true) < $until) usleep(100000);
        if ($box[2] !== '') throw new RuntimeException("$selector is covered by {$box[2]}");
        foreach (['mousePressed', 'mouseReleased'] as $type) {
            $this->cdp->call('Input.dispatchMouseEvent', ['type' => $type, 'x' => $box[0], 'y' => $box[1], 'button' => 'left', 'clickCount' => 1], $this->sid);
        }
    }

    public function type(string $selector, string $text, bool $clear = true): void
    {
        $this->click($selector);
        if ($clear) $this->eval('(() => { const el = document.querySelector(' . json_encode($selector) . '); el.select && el.select(); })()');
        $this->cdp->call('Input.insertText', ['text' => $text], $this->sid);
    }

    public function key(string $key): void
    {
        $codes = ['Enter' => 13, 'Escape' => 27, 'Tab' => 9, 'ArrowRight' => 39, 'ArrowLeft' => 37];
        foreach (['keyDown', 'keyUp'] as $type) $this->cdp->call('Input.dispatchKeyEvent', ['type' => $type, 'key' => $key, 'windowsVirtualKeyCode' => $codes[$key] ?? 0], $this->sid);
    }

    public function screenshot(string $file, bool $full = false): void
    {
        $params = ['format' => 'png'];
        if ($full) $params['captureBeyondViewport'] = true;
        for ($try = 1; ; $try++) { // right after a navigation Chrome may have no frame to give yet
            try { $d = $this->cdp->call('Page.captureScreenshot', $params, $this->sid); break; }
            catch (RuntimeException $e) { if ($try >= 4 || !str_contains($e->getMessage(), 'Unable to capture screenshot')) throw $e; usleep(400000); }
        }
        file_put_contents($file, base64_decode($d['data']));
    }

    public function sleep(float $s): void { usleep((int) ($s * 1e6)); }

    /** Extra request headers for this page (e.g. the injected local test clock). */
    public function headers(array $h): void
    {
        $this->cdp->call('Network.enable', [], $this->sid);
        $this->cdp->call('Network.setExtraHTTPHeaders', ['headers' => (object) $h], $this->sid);
    }

    /** Clicks something that opens a file chooser and supplies the given file(s). */
    public function upload(string $clickSelector, array $files): void
    {
        $sel = json_encode($clickSelector);
        if ($this->eval("(() => { const e = document.querySelector($sel); return !!e && e.type === 'file'; })()")) { // a plain file input needs no dialog
            $o = $this->cdp->call('Runtime.evaluate', ['expression' => "document.querySelector($sel)"], $this->sid);
            $this->cdp->call('DOM.setFileInputFiles', ['files' => $files, 'objectId' => $o['result']['objectId']], $this->sid);
            return;
        }
        $this->cdp->call('Page.setInterceptFileChooserDialog', ['enabled' => true], $this->sid);
        $this->click($clickSelector);
        $e = $this->cdp->waitEvent('Page.fileChooserOpened', $this->sid, 8);
        if (!$e) throw new RuntimeException('No file chooser opened by ' . $clickSelector);
        $this->cdp->call('DOM.setFileInputFiles', ['files' => $files, 'backendNodeId' => $e['params']['backendNodeId']], $this->sid);
        $this->cdp->call('Page.setInterceptFileChooserDialog', ['enabled' => false], $this->sid);
    }

    public function text(string $selector): string
    {
        return (string) $this->eval('(() => { const e = document.querySelector(' . json_encode($selector) . '); return e ? e.innerText : ""; })()');
    }

    public function url(): string { return (string) $this->eval('location.href'); }

    /** Console errors and uncaught exceptions seen so far on this page. */
    public function errors(): array
    {
        $out = [];
        foreach ($this->cdp->drain($this->sid) as $e) {
            if ($e['method'] === 'Runtime.exceptionThrown') {
                $d = $e['params']['exceptionDetails'];
                $out[] = 'exception: ' . ($d['exception']['description'] ?? $d['text'] ?? '?');
            } elseif ($e['method'] === 'Runtime.consoleAPICalled' && in_array($e['params']['type'], ['error', 'warning'], true)) {
                $out[] = $e['params']['type'] . ': ' . implode(' ', array_map(fn($a) => $a['description'] ?? $a['value'] ?? json_encode($a), $e['params']['args']));
            } elseif ($e['method'] === 'Log.entryAdded' && in_array($e['params']['entry']['level'], ['error'], true)) {
                $out[] = 'log: ' . $e['params']['entry']['text'] . ' ' . ($e['params']['entry']['url'] ?? '');
            }
        }
        return $out;
    }
}
