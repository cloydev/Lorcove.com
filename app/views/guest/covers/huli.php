<?php
/**
 * Huli Ka!'s cover: a thunderstorm at night and a chismis card held up in the rain. "SPOTTED!" over a grainy CCTV
 * still: the guest's photo on one side, a hooded someone with a question mark on the other. Drawn by play-cover.php
 * (see Play::coverView); js/play/huli.js keeps the same sky over every scene, until the storm breaks.
 * @var array $def @var array $cast @var array $photos @var callable $n @var callable $img @var string $label
 */
?>
<div class="pl-cover hk-cv" role="button" tabindex="0" aria-label="<?= e($label) ?>">
  <div class="hk-sky raining" aria-hidden="true"><i class="hk-cloud c1"></i><i class="hk-cloud c2"></i><i class="hk-cloud c3"></i><div class="hk-rainbox"><i class="hk-rain r1"></i><i class="hk-rain r2"></i></div><i class="hk-flash"></i></div>
  <div class="hk-cv-card">
    <p class="hk-cv-tag"><?= e($def['coverEyebrow'] ?? 'Breaking chismis') ?></p>
    <h1 class="hk-cv-title">SPOTTED!</h1>
    <div class="hk-cv-pair" aria-hidden="true">
      <p class="hk-cv-cam"><i></i>REC · CAM 02</p>
      <?= $img('you', 'hk-cv-ph', true) ?>
      <div class="hk-cv-who"><i class="hk-hood-shape"></i><b>?</b></div>
    </div>
    <p class="hk-cv-line">Nakita ka raw, <b data-bind="to"><?= e($n('to')) ?></b>… 👀</p>
  </div>
  <p class="hk-cv-from">May chismis si <b data-bind="from"><?= e($n('from')) ?></b> para sa’yo</p>
  <p class="pl-tap"><i aria-hidden="true"><b class="ring"></b></i><span>Tap to see the evidence</span></p>
</div>
