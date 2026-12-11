<?php
/** @var array $plans @var ?array $access @var ?array $user */
use Lorcove\Domain\Plans;
$tier = $access['tier'] ?? 'free';
$by = fn(string $id) => array_values(array_filter($plans, fn($p) => $p['id'] === $id))[0] ?? null;
$price = function (?array $week, ?array $month): string {
    if (!$week || $week['price'] === null) return '<p class="pl-price"><b>Soon</b><small>price to be announced</small></p>';
    return '<p class="pl-price"><b>' . e(money($week['price'])) . '</b><small>a week</small>' . ($month && $month['price'] !== null ? '<span>or ' . e(money($month['price'])) . ' a month' . ($month['intro'] ? ', first month ' . e(money($month['intro'])) : '') . '</span>' : '') . '</p>';
};
$list = fn(?array $p) => '<ul>' . implode('', array_map(fn($x) => '<li>' . icon('check', 18) . '<span>' . e($x) . '</span></li>', $p['highlights'] ?? [])) . '</ul>';
?>
<div class="wrap page">
  <div class="page-head center"><h1>Start free. Move up when you want more.</h1><p class="lede">Every design is free, weddings and christenings too. Premium changes the words, the design, the music and your link.</p></div>
  <div class="plans">
    <article class="pl-card<?= $user && $tier === 'free' ? ' mine' : '' ?>"><h2>Free</h2><p class="pl-price"><b>$0</b><small>for good</small></p><?= $list($by('free')) ?><p class="pl-do"><a class="btn block secondary" href="<?= e(url('/templates')) ?>">Choose a design</a></p></article>
    <?php foreach (['premium' => 'Premium', 'studio' => 'Studio'] as $id => $name): $top = $id === 'studio'; // Studio is the one we recommend ?>
    <article class="pl-card<?= $top ? ' want' : '' ?><?= $tier === $id ? ' mine' : '' ?>"><?php if ($top): ?><span class="pl-flag">Recommended</span><?php endif ?><h2><?= $name ?></h2><?= $price($by("$id-weekly"), $by("$id-monthly")) . $list($by("$id-weekly")) ?>
      <p class="pl-do"><?php if ($tier === $id): ?><span class="tier"><?= $name ?> is active</span><?php elseif (!$user): ?><a class="btn block<?= $top ? '' : ' secondary' ?>" href="<?= e(url('/signup?next=/pricing')) ?>">Create a free account</a><?php else: ?><button class="btn block<?= $top ? '' : ' secondary' ?>" type="button" data-request-access="<?= $id ?>-monthly">Ask for <?= $name ?></button><?php endif ?><span class="pl-fine">Not on sale yet: during the beta our team gives access on request.</span></p></article>
    <?php endforeach ?>
  </div>
  <p class="pl-note"><?= icon('alert', 18) ?>Planned prices. Paid plans open later; nothing in this beta charges you.</p>
  <section class="compare-all"><h2>Compare everything</h2><div class="table-wrap"><table class="compare">
    <thead><tr><th scope="col">What you get</th><th scope="col">Free</th><th scope="col">Premium</th><th scope="col">Studio</th></tr></thead>
    <tbody><?php foreach (Plans::comparison() as [$label, $f, $p, $s]): ?><tr><th scope="row"><?= e($label) ?></th><?php foreach ([$f, $p, $s] as $on): ?><td class="<?= $on ? 'y' : 'n' ?>"><?= is_string($on) ? e($on) : ($on ? icon('check', 20) . '<span class="sr-only">Included</span>' : '<span aria-hidden="true">–</span><span class="sr-only">Not included</span>') ?></td><?php endforeach ?></tr><?php endforeach ?></tbody>
  </table></div></section>
</div>
