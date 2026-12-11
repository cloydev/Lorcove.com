<?php /** The staff dashboard on this PC, without WaizEarn around it. Not available in production. @var bool $signedIn */ ?><!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<meta name="csrf-token" content="<?= e(csrf_token()) ?>">
<title>Lorcove for staff, on this PC</title>
<link rel="icon" href="<?= e(asset('brand/favicon-32.png')) ?>" type="image/png">
<link rel="stylesheet" href="<?= e(asset('admin/lorcove-admin.css')) ?>">
<style>body{margin:0;background:#0d0722}.shell{max-width:1560px;margin:0 auto;padding:14px}.dev{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin:0 0 14px;padding:10px 18px;border-radius:18px;background:#33250a;color:#ffcf7a;font:500 15px/1.45 'Lorcove UI',system-ui,sans-serif}.dev button{padding:8px 14px;border:0;border-radius:12px;background:#ffcf7a;color:#33250a;font:inherit;font-weight:600;cursor:pointer}.door{display:grid;place-content:center;justify-items:center;gap:18px;min-height:80vh;text-align:center}.door img{width:110px}</style>
</head><body>
<div class="shell">
  <div class="dev" role="note"><span>Only on this PC. In production this dashboard is inside WaizEarn, under Lorcove.</span><?php if ($signedIn): ?><form method="post" action="<?= e(url('/staff/logout')) ?>"><?= csrf_field() ?><button type="submit">Leave</button></form><?php endif ?></div>
  <?php if (!$signedIn): ?>
    <form class="lca door" method="post" action="<?= e(url('/staff/login')) ?>"><?= csrf_field() ?><img src="<?= e(asset('brand/mark-256.webp')) ?>" alt="Lorcove"><h1>Lorcove for staff</h1><p class="muted">Open it as the owner, for testing on this PC.</p><button class="b main" type="submit">Open as the owner</button></form>
  <?php else: ?>
    <div data-lorcove-admin data-mode="direct" data-api="<?= e(Lorcove\Core\Url::base()) ?>/api/staff" data-links="hash" data-icons="<?= e(asset('icons-sprite.svg')) ?>" data-logo="<?= e(asset('brand/lorcove-light-96.webp')) ?>"></div>
    <script src="<?= e(asset('admin/lorcove-admin.js')) ?>"></script>
  <?php endif ?>
</div>
</body></html>
