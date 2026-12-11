<?php /** @var int $status @var string $message @var array $details */ ?>
<section class="lost">
  <img src="<?= e(asset('brand/mark-256.webp')) ?>" alt="" width="120" height="154">
  <h1><?= $status === 404 ? 'This page is not here' : ($status === 410 ? 'This page is gone' : 'Something went wrong') ?></h1>
  <p class="lede"><?= e($message) ?></p>
  <?php if (!empty($details['errorId'])): ?><p class="small">Reference <?= e($details['errorId']) ?></p><?php endif ?>
  <p class="row-do"><a class="btn" href="<?= e(url('/templates')) ?>">Browse templates</a><a class="btn secondary" href="<?= e(url('/')) ?>">Home</a></p>
</section>
