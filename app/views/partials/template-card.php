<?php
/** One design in the gallery. It plays its own preview inside the card. @var array $t (Templates::card) @var bool $eager @var string $level */
$eager = $eager ?? false;
$level = $level ?? 'h3';
$tier = ['free' => 'Free', 'premium' => 'Premium', 'studio' => 'Studio'][$t['access']] ?? 'Free';
$open = 'href="' . e($t['previewUrl']) . '"' . ($t['kind'] === 'play' ? '' : ' data-preview="' . e($t['id']) . '"') /* a Fun design plays on its own page */ . ($t['music'] ? ' data-music="' . e($t['music']) . '"' : '');
?>
<article class="tc" data-template="<?= e($t['id']) ?>" data-find="<?= e(mb_strtolower($t['name'] . ' ' . $t['occasionLabel'] . ' ' . $t['find'])) ?>" data-occasion="<?= e($t['occasion']) ?>"<?= $t['video'] ? ' data-video="' . e($t['video']) . '"' : '' ?> style="--tint:<?= e($t['tint']) ?>">
  <div class="tc-media">
    <i class="tc-glow" aria-hidden="true"></i>
    <a class="tc-shape" data-shape data-notch="1" <?= $open ?> tabindex="-1" aria-hidden="true">
      <img src="<?= e($t['gallery']['src']) ?>" srcset="<?= e($t['gallery']['srcset']) ?>" sizes="(min-width: 1100px) 23vw, (min-width: 700px) 46vw, 82vw" width="720" height="900" alt="" <?= $eager ? 'fetchpriority="high"' : 'loading="lazy"' ?> decoding="async" draggable="false">
      <span class="tc-live"><i></i><i></i><i></i>Preview</span><span class="tc-bar"><span class="tc-fill"></span></span>
    </a>
    <a class="tc-go" href="<?= e($t['createUrl']) ?>" aria-label="Use <?= e($t['name']) ?>" title="Use this design"><?= icon('arrow', 22) ?></a>
  </div>
  <div class="tc-meta"><<?= $level ?>><a <?= $open ?>><?= e($t['name']) ?></a></<?= $level ?>><span><?php if ($t['access'] !== 'free') echo icon('lock', 14); ?><?= e($tier) ?></span></div>
</article>
