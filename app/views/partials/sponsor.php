<?php
/** @var ?array $sponsor (Sponsors::forPlacement) */
if (!$sponsor) return;
$m = $sponsor['metric'];
?>
<aside class="sponsor" aria-label="Sponsored by WaizEarn.com">
  <div style="display:grid;gap:10px">
    <span class="tag">Sponsored by WaizEarn.com</span>
    <div class="head">
      <img src="<?= e($sponsor['logo']) ?>" alt="WaizEarn" width="52" height="52" loading="lazy">
      <div><h3><?= e($sponsor['headline']) ?></h3><p><?= e($sponsor['body']) ?></p></div>
    </div>
    <?php if ($sponsor['apps']): ?>
      <div class="apps"><?php foreach ($sponsor['apps'] as $app): ?><span><img src="<?= e($app['logo']) ?>" alt="" width="22" height="22" loading="lazy"><?= e($app['name']) ?></span><?php endforeach ?></div>
    <?php endif ?>
  </div>
  <?php if ($m && $m['fresh']): ?>
    <div class="metric"><b><?= e($m['label']) ?></b><small>paid out to WaizEarn members · as of <?= e(fmt_date($m['asOf'], 'Asia/Manila', 'F j, Y')) ?></small></div>
  <?php elseif ($m): ?>
    <div class="metric"><b><?= e($m['label']) ?></b><small>paid out as of <?= e(fmt_date($m['asOf'], 'Asia/Manila', 'F j, Y')) ?> (latest confirmed figure)</small></div>
  <?php else: ?><div></div><?php endif ?>
  <a class="btn" href="<?= e($sponsor['url']) ?>" rel="sponsored noopener" target="_blank" data-sponsor="<?= (int) $sponsor['id'] ?>" data-placement="<?= e($sponsor['placement']) ?>"><?= e($sponsor['cta']) ?> <?= icon('chevron', 16) ?></a>
</aside>
