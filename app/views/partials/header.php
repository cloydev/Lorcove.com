<?php
/** @var Lorcove\Core\PageMeta $page */
use Lorcove\Domain\Occasions;
use Lorcove\Domain\Users;
$user = Users::current();
$links = ['templates' => ['Templates', url('/templates')], 'custom' => ['Custom design', url('/custom')], 'pricing' => ['Pricing', url('/pricing')]];
$logo = fn(string $k = '') => '<img src="' . e(asset("brand/lorcove$k-96.webp")) . '" srcset="' . e(asset("brand/lorcove$k-96.webp")) . ' 2x, ' . e(asset("brand/lorcove$k-144.webp")) . ' 3x" alt="Lorcove" width="125" height="48">';
?>
<header class="top" data-top>
  <div class="wrap">
    <a class="logo" href="<?= e(url('/')) ?>"><?= $logo() ?></a>
    <nav class="top-nav" aria-label="Main"><?php foreach ($links as $key => [$label, $href]): ?><a href="<?= e($href) ?>"<?= $page->nav === $key ? ' aria-current="page"' : '' ?>><?= e($label) ?></a><?php endforeach ?></nav>
    <div class="top-do">
      <a class="top-studio" href="<?= e(url('/studio')) ?>"<?= $page->nav === 'studio' ? ' aria-current="page"' : '' ?>><?= icon('folder', 24) ?><span>My studio</span></a>
      <a class="btn sm top-start" href="<?= e(url('/templates')) ?>">Start creating</a>
      <button class="top-menu" type="button" aria-label="Menu" aria-expanded="false" aria-controls="menu" data-menu><i></i><i></i><i></i></button>
    </div>
  </div>
</header>
<div id="menu" class="menu" hidden>
  <nav class="wrap" aria-label="Menu">
    <ul class="menu-main">
      <?php foreach ($links + ['about' => ['About', url('/about')], 'help' => ['Help', url('/help')], 'contact' => ['Contact', url('/contact')]] as $key => [$label, $href]): ?><li><a href="<?= e($href) ?>"<?= $page->nav === $key ? ' aria-current="page"' : '' ?>><?= e($label) ?></a></li><?php endforeach ?>
    </ul>
    <ul class="menu-occ"><?php foreach (Occasions::all() as $key => $o): ?><li><a href="<?= e(module_url($key)) ?>"><?= icon($o['icon'], 20) ?><?= e($o['label']) ?></a></li><?php endforeach ?></ul>
    <p><?php if ($user): ?><a class="btn block" href="<?= e(url('/studio')) ?>">My studio</a><?php else: ?><a class="btn block" href="<?= e(url('/templates')) ?>">Start creating</a><a class="btn block secondary" href="<?= e(url('/signin')) ?>">Sign in</a><?php endif ?></p>
  </nav>
</div>
