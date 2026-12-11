<?php
/** An occasion's own address: wedding.lorcove.com. @var array $occ @var array $templates @var array $others @var ?array $sponsor */
use Lorcove\Core\View;
$lead = $templates[0] ?? null; $host = rtrim((string) preg_replace('#^https?://#', '', module_url($occ['key'])), '/');
$example = ['wedding' => 'jeo-&-ghelee', 'christening' => 'baby-mika', 'birthday' => 'from-alex', 'christmas' => 'from-lola-remy', 'newyear' => 'from-the-reyes-family', 'holidays' => 'from-marco'][$occ['key']];
?>
<section class="wrap page two occ-hero" style="--tint:<?= e($occ['tint']) ?>">
  <div>
    <h1><?= e($occ['title']) ?></h1>
    <p class="lede"><?= e($occ['lede']) ?></p>
    <p class="urlbar"><?= icon('lock', 18) ?><span><?= e("$host/$example/{$occ['suffix']}") ?></span></p>
    <?php if ($lead): ?><p class="row-do"><a class="btn lg" href="<?= e($lead['createUrl']) ?>">Make yours</a><a class="btn lg secondary" href="<?= e($lead['previewUrl']) ?>" data-preview="<?= e($lead['id']) ?>"<?= $lead['music'] ? ' data-music="' . e($lead['music']) . '"' : '' ?>><?= icon('play', 20) ?>Watch it open</a></p><?php endif ?>
  </div>
  <?php if ($lead) echo View::partial('partials/template-card', ['t' => $lead, 'eager' => true, 'level' => 'h2']); ?>
</section>
<?php if (count($templates) > 1): ?><section class="wrap"><h2>More <?= e(strtolower($occ['label'])) ?> designs</h2><div class="feed"><?php foreach (array_slice($templates, 1) as $t) echo View::partial('partials/template-card', ['t' => $t]); ?></div></section><?php endif ?>
<?php if (!$templates): ?><section class="wrap"><div class="empty"><h2>New <?= e(strtolower($occ['label'])) ?> designs are on the way</h2><a class="btn" href="<?= e(url('/custom')) ?>">Ask for a custom design</a></div></section><?php endif ?>
<section class="wrap page"><h2>Every occasion has its own address</h2><div class="tiles"><?php foreach ($others as $k => $o) if ($k !== $occ['key']) echo View::partial('partials/occasion', ['key' => $k, 'o' => $o]); ?></div></section>
<?php if ($sponsor): ?><section class="wrap sp-row" aria-label="Partner"><?= View::partial('partials/sponsor', ['sponsor' => $sponsor]) ?></section><?php endif ?>
