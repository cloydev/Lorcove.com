# Lorcove inside the WaizEarn dashboard

Lorcove's staff tools appear as a **Lorcove** app in the WaizEarn dashboard (sidebar, phone tab bar, Ctrl K search). WaizEarn keeps its own tables and ledger; Lorcove keeps its own database. No cookie, password or database is shared between the sites.

## How a staff click travels

```
browser ──(WaizEarn session + CSRF)──▶ waizearn.com/dashboard/api/lorcove.php
        ──(signed, single-use assertion)──▶ lorcove.com/api/staff/<action>
```

The adapter signs each request with HMAC-SHA256: audience `lorcove-staff`, issuer, staff identity and WaizEarn role, a 60-second expiry, a one-time nonce, the action name and a hash of the exact request. Lorcove rejects anything unsigned, altered, replayed, expired, aimed at another action or another audience (all tested), then applies its own roles and writes an audit record with a reason for sensitive actions.

## Connect Lorcove: one click (8 December 2026)

When a Lorcove page cannot open because the link is missing or broken (no keys, a link file copied from a PC that points at `localhost`, keys that differ, Lorcove's database without tables), the page shows **Connect Lorcove** instead of an error: four checks in plain words and one button. Settings has the same card ("Renew the keys"). The button:

1. **Pairs the sites.** `dashboard/api/lorcove-link.php` (admins only) makes two fresh 64-character keys and a one-time code, keeps them three minutes in `protected/lorcove-link-pending.php`, and sends only the code to `lorcove.com/api/link/pair`. Lorcove collects the keys with that code from the one WaizEarn address in its own settings file (`WAIZEARN_LINK_URL`, else `WAIZEARN_SITE_URL`; never an address from the request) at `partner/lorcove-link.php`, which answers once, only for a code it issued. Lorcove keeps the keys encrypted with `APP_KEY` in `storage/link.json` (they win over the `WAIZEARN_*` keys of its settings file); WaizEarn rewrites `protected/lorcove.local.php`.
2. **Sets Lorcove up.** Signed like every staff request, `POST lorcove.com/api/link/setup` runs `Domain\Release::apply()`, the same as `bin/deploy.php`: storage folders, missing tables (each migration once), the design catalogue (staff changes kept), a new asset version. Only adds. `GET /api/link/status` and `setup` work before any table exists (their one-use guard is a file) and only for a WaizEarn admin.

So a Hostinger site without a terminal is set up from the dashboard, and a wrong link file is repaired the same way. Do not copy `protected/lorcove.local.php` between computers; press Connect instead. On this PC `.env` has `WAIZEARN_LINK_URL=http://localhost/_public_html`, so local pairing never contacts the live site. Tests: `tests/run.php link` (signatures, replay, roles, pairing refusals, set-up on an empty database).

| WaizEarn role | Lorcove role (default) | Can |
|---|---|---|
| admin | owner | everything |
| manager | support | People (Premium ≤ 30 days), custom requests, replies, moderation, mail status/retry |
| (set in Lorcove › Settings) | designer | Designs (card picture, clip, music, the photos and video new pages start with, the 3D scene, the paper and how the pages open), Library, custom requests, quotes, proofs, Pages (view) |

**Names in the team history.** The adapter signs the WaizEarn admin as "Admin" and a manager by their agent name, and Lorcove keeps the name current at each sign-in. People's names in the history reach only the roles that may open People; designers read "a person".

**Today WaizEarn's dashboard admits admins only.** `dashboard/auth.php` sends managers to the agent area, so everyone who reaches Lorcove arrives as **owner**.

To give a person a narrower role:
1. Let them open Lorcove once.
2. In **Lorcove › Settings › Staff**, set them to designer or support. Their role applies from their next click.

The manager → support default takes effect only if WaizEarn later lets managers into the dashboard.

## WaizEarn files

Added (new, nothing replaced): `dashboard/api/lorcove.php`, `dashboard/apps/lorcove/` (9 pages: Overview, Designs, Library, Pages, People, Custom requests, Partner, Mail, Settings), `dashboard/assets/lorcove/` (script, styles, font, icons, logos), `partner/lorcove-metric.php`, `dashboard/api/lorcove-link.php` and `partner/lorcove-link.php` (Connect Lorcove), `protected/lorcove.local.php` (address of Lorcove + shared secrets; written by Connect).

Changed (marked `/* lorcove:… */` blocks only): `dashboard/routes.php` (9 page routes), `dashboard/index.php` (app group, primary entry, icons), `dashboard/assets/css/shell-nav.css` (active state; seven apps in the phone tab bar).

Local install/repair: `php -d extension=gd bin/install-waizearn.php` (repeatable; `--dry-run` shows what it would do; `--reconnect` rewrites `protected/lorcove.local.php` from this PC's `.env`). Originals before the first change: `integrations/waizearn/backup/20261202-073430/` and `…-073621/`.

## The WaizEarn figure on Lorcove's sponsor card

`partner/lorcove-metric.php` answers only requests signed with the partner secret (±5 minutes) and returns one number with its meaning:

> Confirmed rewards paid to WaizEarn members: SUM(`redeem_transactions.pesos`) where `status = 'success'`, in Philippine pesos.

Rows whose currency is empty are counted as pesos (the column is in pesos); USD rows are excluded. On the local copy: **₱34,154** as of August 23, 2026 (227 rows with an empty currency were counted as pesos; 3 USD rows excluded). **Owner decision:** confirm this meaning before approving it in Lorcove › Partner. Lorcove shows the figure only when approved and fresh (72 hours), shows it dated when older, and falls back to the brand credit if WaizEarn is unreachable (tested).

## Verification checklist (after uploading to waizearn.com)

1. Dashboard › Lorcove › Overview shows live numbers, and "Admin" at the top right (hover: "Lorcove role: owner").
2. Lorcove › Partner › Refresh now → "Fetched".
3. Opening `https://waizearn.com/partner/lorcove-metric.php` in a browser → `{"ok":false}` (unsigned requests are refused).
4. In Lorcove › Settings › Staff, set a second admin to **support**. That admin then sees People but gets "not allowed" for mail settings and Studio grants.

**Known WaizEarn quirk on Windows/XAMPP.** WaizEarn starts each request by writing and then deleting the same `uploads/sessions/.probe` file. When the dashboard sends several requests at once, Windows can refuse one of those writes. That request then uses a temporary session folder, looks signed out and is redirected to the login page. Lorcove works around it on its own side: inside WaizEarn its screens send their requests one at a time, so the probes never overlap (since then the access steps of the staff test, which used to fail now and then, have passed). If it still happens, the screens say "Your dashboard sign-in has ended. Reload…" and nothing is changed. Hostinger's Linux servers are unlikely to be affected. The fix belongs to WaizEarn's code: give each probe a unique name, in the four copies of the session start-up (`functions.php`, `includes/waiz/backend.php`, `learnify/functions.php`, `learnify/legacy.php`). For example: `$probe = $sessionPath . DIRECTORY_SEPARATOR . '.probe-' . bin2hex(random_bytes(6));`.
