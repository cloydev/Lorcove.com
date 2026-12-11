<?php
/**
 * Pareho Tayo?'s cover: a game-show studio at noon. Spotlights sweep an LED wall, the marquee sign blinks, and two
 * podiums wait: blue for the one who made it, pink for the one invited. Drawn by play-cover.php (see Play::coverView);
 * js/play/pareho.js keeps the same studio behind every round.
 * @var array $def @var array $cast @var array $photos @var callable $n @var callable $img @var string $label
 */
?>
<div class="pl-cover pt-cv" role="button" tabindex="0" aria-label="<?= e($label) ?>">
  <div class="pt-studio" aria-hidden="true"><i class="pt-glow"></i><i class="pt-beam l"></i><i class="pt-beam r"></i><i class="pt-dots"></i><i class="pt-floor"></i></div>
  <p class="pt-cv-tag"><?= e($def['coverEyebrow'] ?? 'A game show for two') ?></p>
  <div class="pt-sign"><i class="pt-bulbs" aria-hidden="true"></i><h1><span>Pareho</span><b>Tayo?</b></h1></div>
  <div class="pt-pods" aria-hidden="true">
    <figure class="pt-pod me"><?= $img('me', 'pt-face', true) ?><figcaption data-bind="from"><?= e($n('from')) ?></figcaption><i class="pt-block"></i></figure>
    <i class="pt-amp">&amp;</i>
    <figure class="pt-pod you"><?= $img('you', 'pt-face', true) ?><figcaption data-bind="to"><?= e($n('to')) ?></figcaption><i class="pt-block"></i></figure>
  </div>
  <p class="pt-cv-sub">Anim na tanong, isang lubid. Gaano tayo kapareho?</p>
  <p class="pl-tap"><i aria-hidden="true"><b class="ring"></b></i><span>Tap to play</span></p>
</div>
