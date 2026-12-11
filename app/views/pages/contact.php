<?php /** @var array $social */ ?>
<div class="wrap page">
  <div class="page-head"><h1>We read every message</h1><p class="lede">For custom designs, help with a page, a removal or a partnership. We usually answer within two working days, Philippine time.</p></div>
  <p><a class="mailto" href="mailto:contact@lorcove.com"><?= icon('mail', 34) ?>contact@lorcove.com</a></p>
  <div class="tiles two-tiles">
    <a class="occ" href="<?= e(url('/custom')) ?>" style="--tint:#e9ddff"><?= icon('spark', 30) ?><b>Planning something special?</b><span>Ask for a design made only for you.</span></a>
    <a class="occ" href="<?= e(url('/help')) ?>" style="--tint:#dcebff;--accent:#2a66c4"><?= icon('inquiry', 30) ?><b>Need a quick answer?</b><span>Links, photos, plans and replies.</span></a>
    <a class="occ" href="<?= e(url('/rights')) ?>" style="--tint:#ffdfe2;--accent:#a3203a"><?= icon('alert', 30) ?><b>Something wrong on a page?</b><span>Report it or ask us to remove it.</span></a>
  </div>
  <?php if ($social): ?><p class="row-do"><?php foreach (['facebook' => 'Facebook', 'messenger' => 'Messenger', 'instagram' => 'Instagram'] as $k => $label) if (isset($social[$k])) echo '<a class="btn secondary" href="' . e($social[$k]) . '" target="_blank" rel="noopener">' . e($label) . '</a>'; ?></p><?php endif ?>
</div>
