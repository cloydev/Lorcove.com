<?php
declare(strict_types=1);
/**
 * Builds what you upload to Hostinger. Nothing is uploaded or changed online.
 *   php bin/package.php [--waizearn=C:/xampp/htdocs/_public_html]
 *
 * dist/lorcove-release-{time}.zip   extract into domains/lorcove.com/  (PRIVATE: holds your production .env)
 * dist/waizearn-lorcove-{time}.zip   the Lorcove section for waizearn.com (PRIVATE: holds the shared secrets)
 *
 * Local data never goes in: no storage contents, no tests, no local .env, no test mail, no backups.
 */
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require dirname(__DIR__) . '/app/bootstrap.php';

use Lorcove\Domain\Occasions;

$root = LC_ROOT;
$opts = getopt('', ['waizearn::']);
$waiz = rtrim(str_replace('\\', '/', (string) ($opts['waizearn'] ?? 'C:/xampp/htdocs/_public_html')), '/');
$stamp = gmdate('Ymd-Hi');
$fail = fn(string $m) => exit("Stopped: $m\n");

// 1. The production settings must be complete before anything is packed.
is_file("$root/.env.production") || $fail('.env.production is missing (see docs/HOSTINGER.md).');
$env = [];
foreach (file("$root/.env.production", FILE_IGNORE_NEW_LINES) as $l) if (preg_match('/^([A-Z_]+)=(.*)$/', trim($l), $m)) $env[$m[1]] = $m[2];
($env['APP_ENV'] ?? '') === 'production' || $fail('APP_ENV must be production in .env.production.');
str_starts_with($env['APP_URL'] ?? '', 'https://') || $fail('APP_URL must start with https://.');
strlen((string) base64_decode(substr($env['APP_KEY'] ?? '', 7))) >= 32 || $fail('APP_KEY is missing.');
foreach (['DB_NAME', 'DB_USER', 'DB_PASS', 'WAIZEARN_STAFF_SECRET', 'WAIZEARN_PARTNER_SECRET'] as $k) ($env[$k] ?? '') !== '' || $fail("$k is empty in .env.production.");
foreach (['STAFF_LOCAL_LOGIN', 'DEV_CLOCK_HEADER', 'APP_DEBUG'] as $k) in_array($env[$k] ?? '0', ['0', 'false', ''], true) || $fail("$k must be 0 in production.");

@mkdir("$root/dist", 0700, true);
$zipPath = "$root/dist/lorcove-release-$stamp.zip";
$zip = new ZipArchive();
$zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) === true || $fail("cannot write $zipPath");
$count = 0; $bytes = 0;
$add = function (string $file, string $as) use ($zip, &$count, &$bytes) {
    $zip->addFile($file, $as);
    if (preg_match('/\.(webp|png|jpg|mp4|m4a|woff2|ico|zip)$/i', $as)) $zip->setCompressionName($as, ZipArchive::CM_STORE); // already compressed
    $count++; $bytes += filesize($file);
};
$tree = function (string $dir, string $as, array $skip = []) use ($add) {
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS));
    foreach ($it as $f) {
        $rel = str_replace('\\', '/', substr($f->getPathname(), strlen($dir) + 1));
        foreach ($skip as $re) if (preg_match($re, $rel)) continue 2;
        $add($f->getPathname(), "$as/$rel");
    }
};

// 2. Application (above the web folder)
$tree("$root/app", 'app');
$tree("$root/database", 'database');
foreach (['.htaccess', 'migrate.php', 'worker.php', 'deploy.php', 'backup.php'] as $f) $add("$root/bin/$f", "bin/$f"); // the image and music tools stay on your PC
$add("$root/storage/.htaccess", 'storage/.htaccess');
foreach (['cache', 'logs', 'sessions', 'media', 'uploads', 'mail-outbox', 'backups'] as $d) $zip->addEmptyDir("storage/$d");
$zip->addFromString('.env', (string) file_get_contents("$root/.env.production"));
$add("$root/.env.example", '.env.example');
// Only dotfiles are blocked here; this folder is above the web root and should never be served at all.
$zip->addFromString('.htaccess', "# Lorcove application folder (above public_html). Hide settings even if the domain is ever pointed here by mistake.\n<FilesMatch \"^\\.\">\n  Require all denied\n</FilesMatch>\n");

// 3. The web folder, plus one small forwarding folder per occasion subdomain
$tree("$root/public", 'public_html', ['#^router\.php$#', '#^media/#']);
$forward = "<?php\n// %s.lorcove.com: this folder only forwards to Lorcove's front controller one level up.\nrequire dirname(__DIR__) . '/index.php';\n";
$access = "# %s.lorcove.com shares the main site. Every request goes to index.php (it also serves the shared /assets files).\nDirectoryIndex index.php\n<IfModule mod_rewrite.c>\n  RewriteEngine On\n  RewriteCond %%{HTTPS} !=on\n  RewriteCond %%{HTTP:X-Forwarded-Proto} !https\n  RewriteCond %%{HTTP_HOST} !(localhost|^127\\.|^10\\.|^192\\.168\\.|^172\\.(1[6-9]|2[0-9]|3[01])\\.) [NC]\n  RewriteRule ^ https://%%{HTTP_HOST}%%{REQUEST_URI} [L,R=301]\n  RewriteRule ^index\\.php$ - [L]\n  RewriteRule ^ index.php [L,QSA]\n</IfModule>\n";
$subs = array_column(Occasions::all(), 'subdomain');
foreach ($subs as $s) { $zip->addFromString("public_html/$s/index.php", sprintf($forward, $s)); $zip->addFromString("public_html/$s/.htaccess", sprintf($access, $s)); }

$zip->addFromString('README-DEPLOY.txt', <<<TXT
Lorcove release $stamp (UTC)

PRIVATE: this archive contains your production .env (database password, keys). Delete it from the server after extracting.

1. hPanel › Websites › lorcove.com › File Manager. Open domains/lorcove.com/ (the folder that contains public_html).
   Upload this zip there and choose Extract. You get: app/ bin/ database/ storage/ public_html/ .env
   If public_html still has Hostinger's default page (default.php or index.html), delete it first.
2. Run once over SSH (hPanel › Advanced › SSH Access):
     cd ~/domains/lorcove.com && php bin/deploy.php --check
   When everything reads ok:
     php bin/deploy.php
3. Cron job (hPanel › Advanced › Cron Jobs), every 5 minutes:
     php /home/USER/domains/lorcove.com/bin/worker.php --quiet
4. Subdomains: {$subs[0]}, {$subs[1]}, {$subs[2]}, {$subs[3]}, {$subs[4]}, {$subs[5]} (.lorcove.com).
   Best: point each to the same folder as lorcove.com (public_html). If hPanel only allows its own folder,
   use public_html/<name> (already included here: it forwards to the main site).
5. Delete this zip from the server.

Full guide: docs/HOSTINGER.md in the project on your PC.

TXT);
$zip->close();
printf("Release: %s\n  %d files, %.1f MB unpacked, %.1f MB zip\n", $zipPath, $count, $bytes / 1048576, filesize($zipPath) / 1048576);

// 4. The Lorcove section for waizearn.com
if (!is_file("$waiz/dashboard/api/lorcove.php")) { echo "WaizEarn copy not found at $waiz (run bin/install-waizearn.php first); WaizEarn package skipped.\n"; exit; }
is_file("$root/deploy/waizearn/protected/lorcove.local.php") || $fail('deploy/waizearn/protected/lorcove.local.php is missing.');
$wz = new ZipArchive();
$wzPath = "$root/dist/waizearn-lorcove-$stamp.zip";
$wz->open($wzPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) === true || $fail("cannot write $wzPath");
$files = array_merge(['dashboard/api/lorcove.php', 'partner/lorcove-metric.php'],
    array_map(fn($f) => substr(str_replace('\\', '/', $f), strlen($waiz) + 1), array_merge(glob("$waiz/dashboard/apps/lorcove/*.php") ?: [], glob("$waiz/dashboard/assets/lorcove/*") ?: [])));
foreach ($files as $f) $wz->addFile("$waiz/$f", "add/$f");
foreach (['dashboard/routes.php', 'dashboard/index.php', 'dashboard/assets/css/shell-nav.css'] as $f) $wz->addFile("$waiz/$f", "changed/$f");
$wz->addFile("$root/deploy/waizearn/protected/lorcove.local.php", 'add/protected/lorcove.local.php');
// The inserted blocks on their own, for a site whose files differ from your local copy.
$blocks = '';
foreach (['dashboard/routes.php', 'dashboard/index.php', 'dashboard/assets/css/shell-nav.css'] as $f) {
    preg_match_all('#/\* lorcove:(\w+):start \*/.*?/\* lorcove:\1:end \*/#s', (string) file_get_contents("$waiz/$f"), $m);
    foreach ($m[0] as $b) $blocks .= "──── $f ────\n$b\n\n";
}
$wz->addFromString('changed/LORCOVE-BLOCKS.txt', "Only these marked blocks were added to WaizEarn's own files. Paste them in the same places if waizearn.com's copies differ from your local ones.\n(routes: inside the routes array, before its closing ]; index.php: after the matching Tracearn lines; shell-nav.css: at the end.)\n\n" . $blocks);
$wz->addFromString('README.txt', <<<TXT
Lorcove section for the WaizEarn dashboard ($stamp UTC). PRIVATE: protected/lorcove.local.php holds the shared secrets.

add/      New files. Upload into the matching folders of waizearn.com. Nothing existing is replaced.
changed/  Three WaizEarn files with Lorcove's menu lines added (marked /* lorcove:… */).
          Upload them only if waizearn.com still has the same versions as your local copy; otherwise paste the
          blocks from changed/LORCOVE-BLOCKS.txt into the live files. Keep a copy of the live files first.

Then: dashboard › Lorcove › Overview should show live numbers. Lorcove's own address is in protected/lorcove.local.php.

TXT);
$wz->close();
printf("WaizEarn: %s\n  %d new files, 3 changed files\n", $wzPath, count($files) + 1);
