<?php /** @var array $inq */ ?>
<section class="auth"><div class="panel-card">
  <img class="mark" src="<?= e(asset('brand/mark-256.webp')) ?>" alt="" width="54" height="70">
  <h1>Thank you, <?= e(Lorcove\Core\Str::firstName($inq['name'])) ?></h1>
  <p class="lede">Your request is with us. We sent a copy to <?= e($inq['email']) ?> and will answer there with an idea and a price.</p>
  <p class="linkbox"><?= e($inq['reference']) ?></p>
  <p class="muted">To add photos, reply to that email or write to <a href="mailto:contact@lorcove.com?subject=<?= rawurlencode($inq['reference']) ?>">contact@lorcove.com</a> with this number.</p>
  <a class="btn block" href="<?= e(url('/templates')) ?>">Browse templates</a>
</div></section>
