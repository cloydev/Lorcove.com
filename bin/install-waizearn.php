<?php
declare(strict_types=1);
/**
 * Installs Lorcove's staff section into a WaizEarn checkout.
 *
 *   php -d extension=gd bin/install-waizearn.php [--target=C:/xampp/htdocs/_public_html] [--dry-run] [--reconnect]
 *
 * It is additive and repeatable:
 *   • copies new files (dashboard/api/lorcove.php, dashboard/apps/lorcove/*, partner/lorcove-metric.php, dashboard/assets/lorcove/*)
 *   • inserts marked blocks into dashboard/routes.php and dashboard/index.php (backed up first)
 *   • writes protected/lorcove.local.php only when it does not exist (--reconnect rewrites it from this .env, keeping a backup)
 * Existing WaizEarn data, tables and pages are never touched.
 */
require dirname(__DIR__) . '/app/bootstrap.php';

use Lorcove\Core\Config;

$opts = getopt('', ['target::', 'dry-run', 'reconnect']);
$target = rtrim(str_replace('\\', '/', (string) ($opts['target'] ?? 'C:/xampp/htdocs/_public_html')), '/');
$dry = array_key_exists('dry-run', $opts);
$root = dirname(__DIR__);
$src = $root . '/integrations/waizearn/files';
if (!is_file("$target/dashboard/routes.php") || !is_file("$target/dashboard/index.php")) { fwrite(STDERR, "Not a WaizEarn checkout: $target\n"); exit(1); }
$backup = $root . '/integrations/waizearn/backup/' . gmdate('Ymd-His');
$log = fn(string $m) => print(($dry ? '[dry] ' : '') . $m . "\n");
$put = function (string $file, string $content) use ($dry, $log, $backup, $target) {
    $rel = substr($file, strlen($target) + 1);
    if (is_file($file)) {
        if (file_get_contents($file) === $content) { $log("unchanged  $rel"); return; }
        // Several patches may touch one file in a run: keep the first, untouched copy.
        if (!$dry && !is_file("$backup/$rel")) { @mkdir(dirname("$backup/$rel"), 0775, true); copy($file, "$backup/$rel"); }
        $log("updated    $rel  (backup kept)");
    } else $log("added      $rel");
    if (!$dry) { @mkdir(dirname($file), 0775, true); file_put_contents($file, $content); }
};

// 1. New files
$it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($src, FilesystemIterator::SKIP_DOTS));
foreach ($it as $f) $put($target . '/' . str_replace('\\', '/', substr($f->getPathname(), strlen($src) + 1)), (string) file_get_contents($f->getPathname()));
$put("$target/dashboard/assets/lorcove/lorcove-admin.js", (string) file_get_contents("$root/public/assets/admin/lorcove-admin.js"));
// The stylesheet finds its typeface next to it in the dashboard (on the site it is in ../fonts/).
$put("$target/dashboard/assets/lorcove/lorcove-admin.css", str_replace('url(../fonts/google-sans-flex.woff2)', 'url(google-sans-flex.woff2)', (string) file_get_contents("$root/public/assets/admin/lorcove-admin.css")));
$put("$target/dashboard/assets/lorcove/google-sans-flex.woff2", (string) file_get_contents("$root/public/assets/fonts/google-sans-flex.woff2"));
$put("$target/dashboard/assets/lorcove/icons-sprite.svg", (string) file_get_contents("$root/public/assets/icons-sprite.svg"));

// 2. Brand images for the dashboard (from the owner's logo files): the light wordmark for the dark header, the mark for the app list
$put("$target/dashboard/assets/lorcove/lorcove-light-96.webp", (string) file_get_contents("$root/public/assets/brand/lorcove-light-96.webp"));
$resize = function (string $from, int $w): string {
    if (!extension_loaded('gd')) return (string) file_get_contents($from);
    $im = imagecreatefrompng($from);
    $h = (int) round(imagesy($im) * $w / imagesx($im));
    $out = imagecreatetruecolor($w, $h);
    imagealphablending($out, false); imagesavealpha($out, true);
    imagecopyresampled($out, $im, 0, 0, 0, 0, $w, $h, imagesx($im), imagesy($im));
    ob_start(); imagepng($out, null, 9);
    return (string) ob_get_clean();
};
$put("$target/dashboard/assets/lorcove/lorcove-symbol-96.png", $resize("$root/public/assets/brand/icon-192.png", 96));

// 3. Routes and navigation (marked blocks; re-running replaces them in place)
$patch = function (string $file, string $marker, string $block, string $anchorRegex, string $where) use ($put, $log) {
    $s = (string) file_get_contents($file);
    $eol = str_contains($s, "\r\n") ? "\r\n" : "\n";
    $full = "/* lorcove:$marker:start */$eol" . str_replace("\n", $eol, rtrim($block)) . $eol . "/* lorcove:$marker:end */";
    if (preg_match('#/\* lorcove:' . $marker . ':start \*/.*?/\* lorcove:' . $marker . ':end \*/#s', $s)) {
        $new = preg_replace_callback('#/\* lorcove:' . $marker . ':start \*/.*?/\* lorcove:' . $marker . ':end \*/#s', fn() => $full, $s, 1);
    } else {
        if (!preg_match($anchorRegex, $s, $m, PREG_OFFSET_CAPTURE)) { fwrite(STDERR, "Anchor for $marker not found in $file — apply the block by hand (see docs/WAIZEARN-INTEGRATION.md).\n"); return; }
        $pos = $m[0][1] + ($where === 'after' ? strlen($m[0][0]) : 0);
        $new = $where === 'after' ? substr($s, 0, $pos) . $eol . $full . substr($s, $pos) : substr($s, 0, $pos) . $full . $eol . substr($s, $pos);
    }
    $put($file, (string) $new);
};

// The same names and order as the pages inside lorcove-admin.js.
$labels = ['overview' => 'Overview', 'templates' => 'Designs', 'library' => 'Library', 'projects' => 'Pages', 'people' => 'People', 'inquiries' => 'Custom requests', 'sponsorship' => 'Partner', 'mail' => 'Mail', 'settings' => 'Settings'];
$routes = "    // Lorcove (2026-12-03): the invitation studio's staff tools. One script renders every page\n    // (assets/lorcove/lorcove-admin.js ← api/lorcove.php → signed, single-use request to lorcove.com).\n";
foreach ($labels as $k => $l) $routes .= "    'lorcove-$k'=>['label'=>'" . str_replace('&', '&amp;', $l) . "','file'=>'apps/lorcove/$k.php','group'=>'lorcove'],\n";
$patch("$target/dashboard/routes.php", 'routes', $routes, '/^\];\s*$/m', 'before');

$items = implode(',', array_map(fn($k) => "'lorcove-$k'", array_keys($labels)));
$patch("$target/dashboard/index.php", 'group', "    'lorcove'=>['title'=>'Lorcove','items'=>[$items]],", "/^    'tracearn'=>\['title'=>'Tracearn'.*$/m", 'after');
$patch("$target/dashboard/index.php", 'primary', "    'lorcove'=>['page'=>'lorcove-overview','label'=>'Lorcove','logo'=>'assets/lorcove/lorcove-symbol-96.png'],", "/^    'tracearn'=>\['page'=>'tracearn-overview'.*$/m", 'after');
$patch("$target/dashboard/index.php", 'icons', "        'lorcove-overview'=>'home','lorcove-templates'=>'apps','lorcove-library'=>'canvas','lorcove-projects'=>'link','lorcove-people'=>'users','lorcove-inquiries'=>'support','lorcove-sponsorship'=>'megaphone','lorcove-mail'=>'broadcast','lorcove-settings'=>'settings',", "/^        'tracearn-overview'=>'home'.*$/m", 'after');

// The dashboard shell names every app in its stylesheet; these are the same rules it has for Tracearn.
$patch("$target/dashboard/assets/css/shell-nav.css", 'nav', <<<'CSS'
.waiz-admin[data-dashboard-group="lorcove"] .gm-secs[data-sec-group="lorcove"]{display:flex}
.waiz-admin[data-dashboard-group="lorcove"] #dashboardNav .gm-primary a[data-group="lorcove"]{background:var(--gm-selected);color:var(--gm-text);box-shadow:inset 0 0 0 1px rgba(137,215,193,.16)}
.waiz-admin[data-dashboard-group="lorcove"] .gm-tabbar a[data-group="lorcove"]{background:var(--gm-selected);color:var(--gm-text);box-shadow:inset 0 0 0 1px rgba(137,215,193,.2)}
/* Seven apps share one row on a phone (the bar was laid out for six). */
.waiz-admin .gm-tabbar{grid-template-columns:repeat(7,minmax(0,1fr))}
@media (max-width:430px){.waiz-admin .gm-tabbar a{font-size:9.5px}}
#dashboardNav:has([data-sec-group="lorcove"] .nav-count) .gm-primary a[data-group="lorcove"] .gm-dot{display:block}
.waiz-admin:has(#dashboardNav [data-sec-group="lorcove"] .nav-count) .gm-tabbar a[data-group="lorcove"] .gm-dot{display:block}
CSS, '/\z/', 'after');

// 4. Shared-secret configuration (never overwritten)
$cfg = "$target/protected/lorcove.local.php";
if (is_file($cfg) && !array_key_exists('reconnect', $opts)) $log('kept       protected/lorcove.local.php');
else {
    if (is_file($cfg) && !$dry) { @mkdir("$backup/protected", 0775, true); copy($cfg, "$backup/protected/lorcove.local.php"); }
    $content = "<?php\n// Lorcove connection (written by lorcove/bin/install-waizearn.php). Keep this file out of any public repository.\n// api_base: where Lorcove answers. secret / partner_secret: the same values as WAIZEARN_STAFF_SECRET / WAIZEARN_PARTNER_SECRET in Lorcove's .env.\nreturn [\n    'api_base' => " . var_export(Config::str('app.url'), true) . ",\n    'secret' => " . var_export(Config::str('waizearn.staff_secret'), true) . ",\n    'issuer' => " . var_export(Config::str('waizearn.staff_issuer', 'waizearn-dashboard'), true) . ",\n    'partner_secret' => " . var_export(Config::str('waizearn.partner_secret'), true) . ",\n];\n";
    if (!$dry) file_put_contents($cfg, $content);
    $log('wrote      protected/lorcove.local.php → ' . Config::str('app.url') . ' (secrets from this .env)');
}

// 5. Syntax check of everything touched
if (!$dry) {
    foreach (array_merge(["$target/dashboard/routes.php", "$target/dashboard/index.php", "$target/dashboard/api/lorcove.php", "$target/partner/lorcove-metric.php", $cfg], glob("$target/dashboard/apps/lorcove/*.php") ?: []) as $f) {
        exec('"' . PHP_BINARY . '" -l ' . escapeshellarg($f) . ' 2>&1', $o, $code);
        if ($code !== 0) { fwrite(STDERR, "SYNTAX ERROR in $f\n" . implode("\n", $o) . "\nRestore from $backup\n"); exit(1); }
    }
    $log('all files pass php -l');
    if (is_dir($backup)) $log("backups in $backup");
}
