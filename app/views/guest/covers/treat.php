<?php
/**
 * Treat Ko!'s cover: a table set for two by candlelight. A silver cloche with steam rising behind it, and a tent card:
 * "Reserved for {to}", dinner by Chef {from}. Drawn by play-cover.php (see Play::coverView).
 * @var array $def @var array $cast @var array $photos @var callable $n @var string $label
 */
?>
<div class="pl-cover tr-cover" role="button" tabindex="0" aria-label="<?= e($label) ?>">
  <div class="tr-room" aria-hidden="true"><i class="tr-bokeh"></i><i class="tr-wood"></i><i class="tr-pool"></i><i class="tr-candle"><b></b></i></div>
  <header class="tr-cv-head">
    <p class="tr-cv-eye"><?= e($def['coverEyebrow'] ?? 'Dinner is served') ?></p>
    <h1 class="tr-cv-title">Treat <em>ko!</em></h1>
  </header>
  <div class="tr-cv-set" aria-hidden="true">
    <i class="tr-shadow"></i><i class="tr-steam"><b></b><b></b><b></b></i><i class="tr-plate"></i>
    <div class="tr-dome"><i class="tr-glint"><b></b></i><i class="tr-knob"></i><i class="tr-shine"></i><i class="tr-rim"></i></div>
  </div>
  <div class="tr-cv-tent">
    <p class="tr-cv-res">Reserved</p>
    <p class="tr-cv-for"><small>for</small> <b data-bind="to"><?= e($n('to')) ?></b></p>
    <p class="tr-cv-by">Dinner by Chef <span data-bind="from"><?= e($n('from')) ?></span></p>
    <p class="tr-cv-when">Table for two · tonight</p>
  </div>
  <p class="pl-tap"><i aria-hidden="true"><b class="ring"></b></i><span>Tap to be seated</span></p>
</div>
