<?php
/** @var Lorcove\Core\PageMeta $page */
use Lorcove\Domain\Occasions;
use Lorcove\Domain\Sponsors;
use Lorcove\Http\PageController;
$social = PageController::social();
$credit = $page->showSponsorFooter ? Sponsors::forPlacement('footer') : null;
$cols = [
    'Make' => [['All templates', url('/templates')], ['Custom design', url('/custom')], ['Pricing', url('/pricing')], ['My studio', url('/studio')]],
    'Occasions' => array_map(fn($k, $o) => [$o['label'], module_url($k)], array_keys(Occasions::all()), Occasions::all()),
    'Lorcove' => [['About', url('/about')], ['Help', url('/help')], ['Contact', url('/contact')], ['Privacy', url('/privacy')], ['Terms', url('/terms')], ['Rights and removal', url('/rights')]],
];
?>
<footer class="foot">
  <div class="wrap">
    <div class="foot-cols">
      <div class="foot-brand">
        <img src="<?= e(asset('brand/lorcove-light-96.webp')) ?>" srcset="<?= e(asset('brand/lorcove-light-96.webp')) ?> 2x, <?= e(asset('brand/lorcove-light-144.webp')) ?> 3x" alt="Lorcove" width="146" height="56" loading="lazy">
        <p>Animated invitations and greetings, made in the Philippines.</p>
        <a class="foot-mail" href="mailto:contact@lorcove.com"><?= icon('mail', 20) ?>contact@lorcove.com</a>
        <?php if ($social): ?><p class="foot-social"><?php foreach (['facebook' => 'Facebook', 'messenger' => 'Messenger', 'instagram' => 'Instagram'] as $k => $label) if (isset($social[$k])) echo '<a href="' . e($social[$k]) . '" rel="noopener" target="_blank">' . $label . '</a>'; ?></p><?php endif ?>
      </div>
      <?php foreach ($cols as $title => $items): ?><nav aria-label="<?= e($title) ?>"><h2><?= e($title) ?></h2><ul><?php foreach ($items as [$label, $href]): ?><li><a href="<?= e($href) ?>"><?= e($label) ?></a></li><?php endforeach ?></ul></nav><?php endforeach ?>
    </div>
    <div class="foot-end">
      <span>© <?= date('Y') ?> Lorcove</span>
      <?php if ($credit): ?><a class="foot-credit" href="<?= e($credit['url']) ?>" rel="sponsored noopener" target="_blank" data-sponsor="<?= (int) $credit['id'] ?>" data-placement="footer"><img src="<?= e($credit['logo']) ?>" alt="" width="24" height="24" loading="lazy">Sponsored by WaizEarn.com</a><?php endif ?>
    </div>
  </div>
</footer>
