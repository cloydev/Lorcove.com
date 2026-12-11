<?php
/**
 * Basahan Kita's cover: inside a fortune teller's tent. A plum valance with gold, curtains tied back, stars hung from
 * the ceiling, two candles, and a crystal ball that already holds someone's face (the sender's photo, in the mist).
 * Drawn by play-cover.php (see Play::coverView); js/play/tarot.js builds the same tent under every scene.
 * @var array $def @var array $cast @var array $photos @var callable $n @var callable $img @var string $label
 */
$stars = [[22, 14, -.4, 1.1], [31, 30, -2.1, .7], [44, 19, -1.2, .9], [57, 33, -2.7, .6], [66, 16, -.9, 1.2], [78, 27, -1.7, .8], [27, 42, -2.4, .6], [73, 40, -.2, .7], [50, 8, -1.5, .8], [86, 12, -2.9, .6]];
?>
<div class="pl-cover bk-cover" role="button" tabindex="0" aria-label="<?= e($label) ?>">
  <div class="bk-tent awake" data-at="ball" aria-hidden="true">
    <i class="bk-bg"></i>
    <div class="bk-stars"><?php foreach ($stars as [$x, $y, $d, $s]): ?><b style="left:<?= $x ?>%;top:<?= $y ?>%;animation-delay:<?= $d ?>s;--s:<?= $s ?>"></b><?php endforeach ?></div>
    <i class="bk-glow"></i>
    <div class="bk-table"><i class="bk-cloth"></i>
      <div class="bk-ball"><i class="bk-halo"></i><i class="bk-stand"></i><i class="bk-orb"><i class="bk-seer"><?= $img('me', 'bk-cv-ph', true) ?></i><i class="bk-mist"></i><i class="bk-mist m2"></i></i><i class="bk-shine"></i></div>
      <i class="bk-candle l"><b></b><i></i></i><i class="bk-candle r"><b></b><i></i></i>
    </div>
    <i class="bk-drape l"><b></b></i><i class="bk-drape r"><b></b></i><i class="bk-valance"></i>
  </div>
  <p class="bk-cv-eye"><?= e($def['coverEyebrow'] ?? 'Your fortune awaits') ?></p>
  <h1 class="bk-cv-title"><span>Basahan</span><span>Kita</span></h1>
  <p class="bk-cv-from">a reading for <b data-bind="to"><?= e($n('to')) ?></b>, from <b data-bind="from"><?= e($n('from')) ?></b></p>
  <p class="pl-tap"><i aria-hidden="true"><b class="ring"></b></i><span>Tap to enter the tent</span></p>
</div>
