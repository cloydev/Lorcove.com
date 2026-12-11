<?php
/**
 * Meme Tayo's cover: the sticker-bombed paper, the logo as two stickers, and the first meme of the dump already
 * waiting: the guest's photo with "POV:" on top and the sender's name underneath. Drawn by play-cover.php (see
 * Play::coverView); js/play/meme.js lays the same paper down for the feed.
 * @var array $def @var array $cast @var array $photos @var callable $n @var callable $img @var string $label
 */
$receiver = 'you';
?>
<div class="pl-cover mm-cv" role="button" tabindex="0" aria-label="<?= e($label) ?>">
  <div class="mm-bg" aria-hidden="true"><i class="mm-dots"></i><b class="mm-sk lol">LOL</b><b class="mm-sk cry">😂</b><b class="mm-sk w">W</b><b class="mm-sk dead">💀</b><b class="mm-sk sp">✨</b></div>
  <h1 class="mm-cv-logo"><b class="mm-l1">MEME</b><b class="mm-l2">TAYO</b></h1>
  <div class="mm-cv-card" aria-hidden="true">
    <p class="mm-tag"><b>Meme #1</b><span>1/5</span></p>
    <div class="mm-cv-pic">
      <?= $img($receiver, 'mm-ph', true) ?>
      <p class="mm-cap mm-up">POV:</p>
      <p class="mm-cap mm-dn"><span data-bind="from"><?= e($n('from')) ?></span> made memes about you</p>
    </div>
  </div>
  <p class="mm-cv-sub">5 memes about <b data-bind="to"><?= e($n('to')) ?></b>. React honestly. 😂 💀 😍</p>
  <p class="pl-tap"><i aria-hidden="true"><b class="ring"></b></i><span>Tap to open the meme dump</span></p>
</div>
