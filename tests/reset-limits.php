<?php
declare(strict_types=1);
/** Local only: forgets rate-limit counters so repeated test runs do not block each other. */
require dirname(__DIR__) . '/app/bootstrap.php';
if (Lorcove\Core\Config::isProduction()) { fwrite(STDERR, "Refusing to run in production.\n"); exit(1); }
$n = Lorcove\Core\DB::exec('DELETE FROM rate_limits');
echo "Cleared $n local rate-limit counters\n";
