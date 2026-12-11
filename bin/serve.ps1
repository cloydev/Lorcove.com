# Lorcove local development server (PHP built-in server, GD loaded for this process only).
# Usage:  powershell -File bin/serve.ps1   then open http://lorcove.localhost:8080
#         occasion modules: http://christmas.lorcove.localhost:8080 , http://wedding.lorcove.localhost:8080 …
$root = Split-Path -Parent $PSScriptRoot
& "C:\xampp\php\php.exe" -d extension=gd -d upload_max_filesize=40M -d post_max_size=48M -S 127.0.0.1:8080 -t "$root\public" "$root\public\router.php"
