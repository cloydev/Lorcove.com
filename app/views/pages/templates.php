<?php
/** @var array $templates (all, filtering happens in the page) @var string $occasion @var string $q @var ?array $sponsor */
use Lorcove\Core\View;
use Lorcove\Domain\Occasions;
$inUse = array_unique(array_column($templates, 'occasion'));
$on = fn(array $t) => ($occasion === '' || $t['occasion'] === $occasion || ($t['occasion'] === 'holidays' && in_array($occasion, ['christmas', 'newyear'], true))) && ($q === '' || !array_filter(explode(' ', mb_strtolower($q)), fn($w) => !str_contains(mb_strtolower($t['name'] . ' ' . $t['occasionLabel'] . ' ' . $t['find']), $w)));
?>
<div class="wrap page">
  <div class="find-head page-head wide">
    <div><h1>Find your next celebration</h1><p class="lede">Every design plays in its card. Tap one to see it full screen, with music.</p></div>
    <form class="search" role="search" action="<?= e(url('/templates')) ?>"><?= icon('search', 24) ?><input type="search" name="q" value="<?= e($q) ?>" placeholder="Search templates" aria-label="Search templates" data-search></form>
  </div>
  <nav class="chips stay" aria-label="Occasion"><a class="chip" href="<?= e(url('/templates')) ?>" data-filter=""<?= $occasion === '' ? ' aria-current="true"' : '' ?>>All</a><?php foreach (Occasions::all() as $k => $o) if ($k !== 'holidays' && in_array($k, $inUse, true)) echo '<a class="chip" href="' . e(url('/templates?occasion=' . $k)) . '" data-filter="' . e($k) . '"' . ($occasion === $k ? ' aria-current="true"' : '') . '>' . e($o['label']) . '</a>'; ?></nav>
  <div class="feed" data-cards data-url="1"><?php foreach ($templates as $i => $t) echo $on($t) ? View::partial('partials/template-card', ['t' => $t, 'eager' => $i < 2, 'level' => 'h2']) : str_replace('<article class="tc"', '<article class="tc" hidden', View::partial('partials/template-card', ['t' => $t, 'level' => 'h2'])); ?><?= View::partial('partials/custom-card') ?></div>
  <p class="none" data-none<?= array_filter($templates, $on) ? ' hidden' : '' ?>>No design matches that yet. <a href="<?= e(url('/custom')) ?>">Ask for a custom design</a></p>
  <?php if ($sponsor) echo View::partial('partials/sponsor', ['sponsor' => $sponsor]); ?>
</div>
