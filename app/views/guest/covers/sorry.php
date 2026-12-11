<?php
/**
 * Sorry Na?'s cover: a rainy night seen through a steamed-up window. "Sorry na? 🥺" is written in the fog with a
 * fingertip, someone stands vague behind it (the sender's photo) and a heart is already wiped clear over the face, the
 * rain keeps falling. Drawn by play-cover.php (see
 * Play::coverView); js/play/sorry.js picks up the same fog as a canvas the guest wipes clear.
 * @var array $def @var array $cast @var array $photos @var callable $n @var callable $img @var string $label
 */
?>
<div class="pl-cover so-cover" role="button" tabindex="0" aria-label="<?= e($label) ?>">
  <div class="so-world" data-sky="drizzle" aria-hidden="true"><i class="so-sky"></i><i class="so-city"></i><div class="so-rain"><i class="so-r r1"></i><i class="so-r r2"></i></div><i class="so-mist"></i><i class="so-frame"></i></div>
  <div class="so-cv-who" aria-hidden="true"><?= $img('me', 'so-cv-ph', true) ?></div>
  <i class="so-cv-fog" aria-hidden="true"></i>
  <div class="so-cv-peek" aria-hidden="true"><?= $img('me', 'so-cv-ph', true) ?></div>
  <p class="so-cv-eye"><?= e($def['coverEyebrow'] ?? 'Someone’s at your window') ?></p>
  <h1 class="so-cv-title">Sorry na? 🥺</h1>
  <p class="so-cv-from">for <b data-bind="to"><?= e($n('to')) ?></b>, from <b data-bind="from"><?= e($n('from')) ?></b></p>
  <p class="pl-tap"><i aria-hidden="true"><b class="ring"></b></i><span>Tap to wipe the window</span></p>
</div>
