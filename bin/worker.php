<?php
declare(strict_types=1);
/**
 * Background jobs. In hPanel → Advanced → Cron Jobs, every 5 minutes:
 *   /usr/bin/php /home/USER/domains/lorcove.com/bin/worker.php
 * Options: --only=mail,metric   --quiet
 */
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require dirname(__DIR__) . '/app/bootstrap.php';

use Lorcove\Domain\Worker;

$opts = getopt('', ['only::', 'quiet']);
$lock = fopen(LC_STORAGE . '/cache/worker.lock', 'c');
if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) exit(0); // the previous run is still busy
$out = Worker::run(array_filter(array_map('trim', explode(',', (string) ($opts['only'] ?? '')))));
if (!isset($opts['quiet'])) foreach ($out as $job => $r) echo str_pad($job, 9), json_encode($r, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), "\n";
flock($lock, LOCK_UN);
exit(array_filter($out, fn($r) => is_array($r) && isset($r['error'])) ? 1 : 0);
