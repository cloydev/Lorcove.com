<?php
/**
 * Asaran Arena's cover: the bright arcade arena of the owner's reference game. The logotype in red and blue, the line
 * from the reference, and the two corners on the mat: the one who opens it (red, left) and the one who sent it (blue,
 * right), gloves up, a VS medal between them. Drawn by play-cover.php (see Play::coverView); js/play/arena.js builds the
 * same studio under every scene.
 * @var array $def @var array $cast @var array $photos @var callable $n @var callable $img @var string $label
 */
$receiver = 'you';
$glove = '<svg viewBox="0 0 100 100" aria-hidden="true"><path class="m" d="M20 60C11 40 19 16 43 10c21-5 43 4 46 27 2 15-3 27-13 35l-4 4H29z"/><path class="s" d="M21 61c9 9 32 13 55 11l-4 4H29z"/>'
    . '<path class="t" d="M31 64c-12 2-21-6-19-16 1-8 9-12 15-7 7 6 9 17 4 23z"/><path class="c" d="M28 74h45l-3 21H31z"/><path class="b" d="M28.6 79h43.8l-.7 5H29.3z"/><path class="hl" d="M42 19c11-4 25-1 31 9"/></svg>';
?>
<div class="pl-cover ar-cover" role="button" tabindex="0" aria-label="<?= e($label) ?>">
  <div class="ar-arena" aria-hidden="true"><i class="ar-bg"></i><i class="ar-grid"></i><i class="ar-spot l"></i><i class="ar-spot r"></i><i class="ar-floor"></i></div>
  <p class="ar-cv-chip"><i class="ar-mark"><?= $glove ?></i><span><?= e($def['coverEyebrow'] ?? 'Step into the ring') ?></span></p>
  <h1 class="ar-cv-title"><span>Asaran</span><span>Arena</span></h1>
  <p class="ar-cv-sub">Playful punch battle, arcade scoring, zero serious damage.</p>
  <div class="ar-cv-duel" aria-hidden="true">
    <i class="ar-mat"></i>
    <div class="ar-cv-f me"><?= $img($receiver, 'ar-ph', false) ?><i class="ar-glove"><?= $glove ?></i></div>
    <b class="ar-medal">VS</b>
    <div class="ar-cv-f foe"><?= $img('me', 'ar-ph', true) ?><i class="ar-glove"><?= $glove ?></i></div>
  </div>
  <p class="ar-cv-names"><b data-bind="to"><?= e($n('to')) ?></b> vs <b data-bind="from"><?= e($n('from')) ?></b></p>
  <p class="pl-tap"><i aria-hidden="true"><b class="ring"></b></i><span>Tap to enter the arena</span></p>
</div>
