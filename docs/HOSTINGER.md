# Putting Lorcove live on Hostinger

Nothing here has been done yet: going live needs your go-ahead. Each step says where to click.

## 0. Before you start

| Item | Status |
|---|---|
| Database `u450699559_lorcove` (host `srv1987.hstgr.io`, port 3306) | created by you; its password is in `.env.production` |
| Settings for the live site | `.env.production` (private; fresh keys, separate from this PC's) |
| WaizEarn side | `deploy/waizearn/protected/lorcove.local.php` (private; same shared secrets) |
| Google sign-in client ID | created by you and set in both settings files; two things to check in section 1 |
| Mailbox contact@lorcove.com | you connect it in the dashboard after launch (section 7) |

Keep `.env.production`, `deploy/` and `dist/` private. Never send them by chat or email.

## 1. Google sign-in (Google Cloud Console)

APIs & Services › **OAuth consent screen**: External · app name **Lorcove** · support email contact@lorcove.com · home page https://lorcove.com · privacy https://lorcove.com/privacy · terms https://lorcove.com/terms · authorised domain **lorcove.com** · no extra scopes · publishing status **In production** (in *Testing* only listed test users can sign in). Skip the logo for now: adding one starts Google's brand review.

APIs & Services › Credentials › **Create credentials › OAuth client ID** › **Web application**:

| Field | Value |
|---|---|
| Authorised JavaScript origins | `https://lorcove.com` |
| | `https://www.lorcove.com` (optional; www forwards to lorcove.com) |
| | `http://localhost` (testing on this PC at http://localhost/lorcove) |
| | `http://localhost:8080` (only if you test with the built-in server) |
| Authorised redirect URIs | **leave empty** — Lorcove uses Google's pop-up sign-in, which returns to the page itself. No address is redirected to. |

**Your client is already set** (2 December 2026). Two things to check in Google Cloud:
1. **Origins:** it lists only `https://lorcove.com`. Add `http://localhost` to try Google sign-in on this PC.
2. **The name people see:** the client was made in the Google project `waiz-earn`. Open the OAuth consent screen and make sure the app name is **Lorcove**. If that screen must keep saying WaizEarn, make a separate Google project for Lorcove and use its client ID instead.

If you ever replace it: copy the **Client ID** (ends in `.apps.googleusercontent.com`) into `GOOGLE_CLIENT_ID=` in `.env.production` (live) and `.env` (this PC). The client secret is not used; don't put it anywhere. Rebuild the package after changing `.env.production` (section 2).

Google blocks its sign-in inside Facebook/Messenger/Instagram's built-in browsers; email sign-in keeps working there.

## 2. Build the upload (on this PC)

```
C:\xampp\php\php.exe bin\package.php
```

Creates in `dist/`:
- `lorcove-release-<time>.zip` — the site in Hostinger's layout (`app/ bin/ database/ storage/ public_html/ .env`). It contains your live `.env`: private.
- `waizearn-lorcove-<time>.zip` — the Lorcove section for waizearn.com (section 8).

Your local data never goes in: no test accounts, uploads, emails, backups or local settings.

## 3. Upload

hPanel › Websites › lorcove.com › **File Manager** › open `domains/lorcove.com/` (the folder that **contains** `public_html`) › upload the release zip › **Extract**. If `public_html` still has Hostinger's default page (`default.php` or `index.html`), delete it. Then delete the zip from the server.

## 4. Settings and first run

hPanel › Advanced › **PHP Configuration**: PHP **8.2 or newer**; extensions pdo_mysql, mbstring, openssl, curl, iconv, gd, zip; `upload_max_filesize` and `post_max_size` at least **32M**.

hPanel › Advanced › **SSH Access**, then:

```
cd ~/domains/lorcove.com
php -v                       # must say 8.2 or newer (ask Hostinger's assistant for the PHP 8.2 path if not)
php bin/deploy.php --check   # looks only: PHP, settings, folders, database, subdomains
php bin/deploy.php           # creates the tables, loads the templates, publishes the asset version
```

`--check` changes nothing and stops on any problem. The database host: the site tries `localhost` first, then `srv1987.hstgr.io`. No SSH on your plan? Add a one-time cron job with `php /home/u450699559/domains/lorcove.com/bin/deploy.php`, read its output, then delete the job.

## 5. Subdomains (wedding.lorcove.com …)

hPanel › Domains › **Subdomains**: create `wedding`, `christening`, `birthday`, `christmas`, `newyear`, `holidays` for lorcove.com.

- **Best:** point each one at the same folder as lorcove.com (`public_html`).
- **If hPanel only offers its own folder:** accept `public_html/wedding` (and so on). The release already contains these folders; they forward everything to the main site, including images and music.

Until all six exist, set `MODULE_MODE=path` in `.env` on the server: pages then live at `lorcove.com/wedding/…`, and those links later forward to the subdomains automatically. `php bin/deploy.php --check` tells you when all six answer.

## 6. HTTPS and background jobs

hPanel › Security › **SSL**: install for lorcove.com, www and the six subdomains. The site forces HTTPS by itself.

hPanel › Advanced › **Cron Jobs**, every 5 minutes:

```
php /home/u450699559/domains/lorcove.com/bin/worker.php --quiet
```

It sends queued mail with retries, reads customer replies from the mailbox, refreshes the WaizEarn total and tidies old tokens. Access grants and hosting ends never depend on it.

## 7. After launch, in the WaizEarn dashboard › Lorcove

| Where | What |
|---|---|
| Mail | **Connect mailbox**: contact@lorcove.com, SMTP `smtp.hostinger.com` 465 SSL, IMAP `imap.hostinger.com` 993. Until then nothing is emailed (sign-up confirmations included). Then **Send test email**. |
| Settings | **Adopt this policy**: how long greeting and event links stay live. |
| Sponsorship | **Refresh now**, check the WaizEarn figure, then **Approve**. Without approval only the brand credit shows. |
| Templates & media | Mark library photos and music **approved** once their rights are confirmed. |

**Google Search Console** (9 December 2026): `public/google40ceff1428365071.html` proves to Google that lorcove.com is ours (served at `https://lorcove.com/google40ceff1428365071.html`). Nothing links to it on purpose: keep it in every upload and never remove it in a clean-up, or Search Console loses the verification.

## 8. WaizEarn (waizearn.com)

Unzip `waizearn-lorcove-<time>.zip` on your PC and follow its README:
- `add/` — new files; upload into the same folders on waizearn.com (nothing existing is replaced), including `protected/lorcove.local.php`.
- `changed/` — three WaizEarn files with the Lorcove menu added. Upload them only if waizearn.com still has the same versions as your local copy; otherwise paste the blocks from `LORCOVE-BLOCKS.txt`. Save copies of the live files first.

Details: docs/WAIZEARN-INTEGRATION.md.

## 9. Updates, backups, rollback

- **Update:** build a new package, extract it over the same folder (your `.env` and `storage/` stay), run `php bin/deploy.php`.
- **Update by hand (hPanel File Manager, no SSH):** upload the changed files over the old ones. The site checks its scripts and styles every five minutes and gives changed ones a new address (`/assets/v…/`), so phones stop using their year-long cached copies; `php bin/deploy.php` does the same at once. New database tables or columns still need `deploy.php`.
- **Backup:** Hostinger's daily backups, plus `php bin/backup.php` (database + uploads to `storage/backups/`; download, then delete it on the server). `php bin/backup.php --verify=<folder> --into=<an empty database>` proves a restore works.
- **Rollback:** extract the previous release zip over the folder and run `php bin/deploy.php`. Database changes are additive; to undo data, restore the backup taken before the update.
- Keep `APP_KEY` in `.env` unchanged forever: it unlocks the saved mailbox password.

## If lorcove.com says "This address is not part of Lorcove."

The server is reading a `.env` that is not the live one: Lorcove only answers the address in its `APP_URL` (plus `www.` and the six occasion subdomains). Seen on 7 December 2026: the whole project folder had been uploaded as the website folder, together with this PC's development `.env` (`APP_URL=http://localhost/lorcove`).

- **Check without logging in:** the page's `Content-Security-Policy` header ends its `form-action` list with the site's own address (`https://lorcove.com` is right; `http://localhost` means a development `.env`), and `https://lorcove.com/healthz` answers `"env":"production"` once the right file is in place.
- **Fix (since 8 December 2026):** on the server a `.env.production` next to the `app` folder wins over the `.env` there; only this PC (XAMPP on Windows) reads `.env`. Uploading the whole project folder therefore works as long as `.env.production` and the new `app/bootstrap.php` + `app/src/Core/Env.php` are uploaded with it. `php bin/deploy.php --check` names the settings file in use.
- **Older copies of the code:** the `.env` the site reads sits next to its `app` folder. Rename it (keep it as the way back), upload the live settings there as `.env`, reload the page.
- **Do not** extract a release zip into `domains/lorcove.com/` while the project folder is the website folder: the release replaces `public_html/.htaccess`, and what only that file was hiding would become downloadable: `dist/` (release zips that contain the live `.env`), `deploy/`, `studio3d/` and loose files such as `client_secret_….json`. Tidy the website folder first.

## Paste-ready prompt for Hostinger's assistant

> For my site lorcove.com (account u450699559): 1) Set PHP 8.2 or newer with pdo_mysql, mbstring, openssl, curl, iconv, gd and zip; set upload_max_filesize and post_max_size to at least 32M. 2) Create the subdomains wedding, christening, birthday, christmas, newyear and holidays on lorcove.com, each serving the same folder as the main site (domains/lorcove.com/public_html); if that isn't possible, use public_html/<name> and tell me. 3) Install SSL for lorcove.com, www and all six subdomains. 4) Keep the database u450699559_lorcove as it is and tell me which MySQL host the website itself should use. 5) Add a cron job every 5 minutes: php /home/u450699559/domains/lorcove.com/bin/worker.php --quiet. 6) Confirm that contact@lorcove.com exists and give me its SMTP and IMAP server names and ports, without passwords. 7) Confirm daily backups are on. Do not change waizearn.com or its database, and stop before anything that adds a charge.
