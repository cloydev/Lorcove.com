<?php
/**
 * Videoke Para Sa'yo's cover: the sala at a party, string lights, the TV already on the machine's blue screen with
 * song No. 143 reserved for the guest and the singer's photo beside it, the remote waiting underneath. Drawn by
 * play-cover.php (see Play::coverView); js/play/videoke.js starts in the same room.
 * @var array $def @var array $cast @var array $photos @var callable $n @var callable $img @var string $label
 */
$bulbs = '';
for ($i = 0; $i < 9; $i++) $bulbs .= '<i style="--i:' . $i . ';--y:' . round(4 * (1 - (($i - 4) / 4) ** 2), 2) . '"></i>';
?>
<div class="pl-cover vk-cv" role="button" tabindex="0" aria-label="<?= e($label) ?>">
  <i class="vk-wall" aria-hidden="true"></i>
  <div class="vk-lights" aria-hidden="true"><?= $bulbs ?></div>
  <i class="vk-floor" aria-hidden="true"></i>
  <h1 class="vk-cv-logo">Videoke<small>para sa’yo</small></h1>
  <div class="vk-tv on" aria-hidden="true">
    <div class="vk-glass">
      <div class="vk-cv-in">
        <?= $img('me', 'vk-cv-ph', true) ?>
        <div class="vk-cv-txt">
          <p class="vk-no"><small>No.</small><b>143</b></p>
          <p class="vk-title">A song for <span data-bind="to"><?= e($n('to')) ?></span></p>
          <p class="vk-for">Reserved by <span data-bind="from"><?= e($n('from')) ?></span> 🎤</p>
        </div>
      </div>
    </div>
    <i class="vk-scan"></i>
  </div>
  <i class="vk-cv-mic" aria-hidden="true"></i>
  <div class="vk-cv-mini" aria-hidden="true"><p class="vk-led"><span>1 4 3</span></p><i></i><i></i><i></i><i class="r"></i></div>
  <p class="pl-tap"><i aria-hidden="true"><b class="ring"></b></i><span>Tap to play the song</span></p>
</div>
