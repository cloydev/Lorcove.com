# Lorcove on your PC (offline)

Everything runs on this computer: website, database, staff tools and email (captured, not sent). No internet is needed.

## Start

1. Open the **XAMPP Control Panel** and press **Start** next to **Apache** and **MySQL**.
2. Open **http://localhost/lorcove**

If the page says *Back in a moment*, it tells you what is missing (usually: MySQL is not started).

| What | Address |
|---|---|
| Website | http://localhost/lorcove |
| Occasion pages | http://localhost/lorcove/wedding, …/christening, …/birthday, …/christmas, …/newyear, …/holidays |
| A published invitation (first only the cover; tap it, then scroll) | http://localhost/lorcove/wedding/jeo-&-ghelee-ehx6/invitation |
| A published greeting (at the end: type a name, press **Create**, get your own link) | make one on the home page: type a name and press **Create** |
| Staff tools (inside WaizEarn) | your local WaizEarn dashboard › **Lorcove** (http://localhost/_public_html/dashboard/) |
| Staff tools (standalone, this PC only) | http://localhost/lorcove/staff |
| Database (phpMyAdmin) | http://localhost/phpmyadmin › `lorcove` |
| Emails the site "sent" | `storage/mail-outbox/*.eml` (open with any mail app) |

On the live site the same pages use subdomains: `wedding.lorcove.com/Jeo-&-Ghelee/invitation`. To preview subdomains on this PC, run the small built-in server (optional):

```
C:\xampp\php\php.exe -d extension=gd -S 127.0.0.1:8080 -t public public\router.php
```

then open http://lorcove.localhost:8080 and http://wedding.lorcove.localhost:8080 (keep it running in its window).

**Phones on the same Wi-Fi:** open `http://<this PC's IP>/lorcove` (find the IP with `ipconfig`; Windows may ask to allow Apache through the firewall).

## Local database

The local database is called `lorcove` (MariaDB in XAMPP, user `root`, no password). It never connects to Hostinger: your live data and this test data stay separate.

Create it, or bring it up to date after an update (run in a terminal inside `C:\xampp\htdocs\lorcove`):

```
C:\xampp\php\php.exe bin\migrate.php --create --seed
```

**Start over with a clean local database.** The automated checks leave test greetings, inquiries and `@lorcove.test` accounts behind. To clear them, run:

```
C:\xampp\php\php.exe bin\migrate.php --fresh --seed
```

This deletes every local account, greeting and reply, then puts the templates and test accounts back. It refuses to run in production or on any database that isn't on this PC.

Seeding adds the seven designs, plans, the music and photo library, an example hosting policy and three **test accounts that exist only on this PC** (never in production):

| Email | Password | Plan |
|---|---|---|
| free@lorcove.test | lorcove-local-1 | Free |
| premium@lorcove.test | lorcove-local-1 | Premium |
| studio@lorcove.test | lorcove-local-1 | Studio |

## Settings

`.env` holds the local settings (database, keys). `.env.production` holds the live ones for Hostinger. Both are private, blocked from the web and never packaged together. `.env.example` lists every setting name.

Google sign-in is set up in `.env`. To try it on this PC, first add `http://localhost` to your client's Authorised JavaScript origins in Google Cloud (see docs/HOSTINGER.md › Google sign-in).

## Checks

| Command (from the lorcove folder) | What it proves |
|---|---|
| `C:\xampp\php\php.exe -d extension=gd tests\run.php` | 50 rules on a throw-away database: plans and grant clock, links, publishing, "Create", how pages open, what staff set for new pages, Fun pages (answers, link picture, 3 + 3 photos), RSVP, uploads, mail and mailbox sync, addresses, junk input |
| `C:\xampp\php\php.exe tests\http-junk.php` | 306 malformed requests: no server errors, nothing leaked |
| `C:\xampp\php\php.exe tests\http-hosts.php` | with the live settings (production, https://lorcove.com): lorcove.com answers, www forwards once to https://lorcove.com, every other address is refused, sign-in and API work, a broken database login shows no details; also shows that development values on the server give "This address is not part of Lorcove." |
| `C:\xampp\php\php.exe -d extension=gd tests\e2e\slice.php http://localhost/lorcove out lilac-wishes` | the full guest journey in a real browser (Chrome or Edge); works with each greeting design: `lilac-wishes`, `birthday-pop`, `paskong-parol`, `midnight-glow`, `ruby-season` |
| `tests\e2e\free.php`, `premium.php`, `studio.php`, `christening.php`, `film.php`, `staff.php` | the Free plan (with a free wedding), wedding + team-granted Premium + RSVP, Studio effects, a Free christening on First Light, the 3D film player, the staff tools in WaizEarn (23 steps) |
| `tests\e2e\perf.php <guest page address> …` | page weight and timings on a throttled phone, and which element is the largest paint |
| `C:\xampp\php\php.exe -d extension=gd -d memory_limit=3G tests\e2e\work.php <page address>` | how much work a page asks of a weak phone at rest and while scrolling (this is what causes lag); add `--software` for a PC without graphics acceleration, `--top` for what takes the most time |
| `C:\xampp\php\php.exe bin\backup.php` then `--verify=<folder>` | backup and a real restore test |

`tests\reset-limits.php` clears the local "too many attempts" counters after many test runs.

## Tools that stay on this PC

`studio3d/` is Lorcove's own 3D renderer (see docs/HANDOFF.md › Real 3D). It runs in Chrome on this PC's graphics card and is never uploaded. Blender is not used: the folder `C:\Users\ASUS\AppData\Local\LorcoveTools` (893 MB) is left over from an earlier plan and can be deleted.

`bin/compose-audio.php` (the original music loops; needs ffmpeg), `bin/compose-sounds.php` (the short sounds of the pages and scenes: doors, pages, wings, a camera, a television, a curtain, candles, a balloon …; needs ffmpeg), `bin/install-waizearn.php` (adds the Lorcove section to the local WaizEarn copy), `bin/package.php` (builds the upload for Hostinger).
