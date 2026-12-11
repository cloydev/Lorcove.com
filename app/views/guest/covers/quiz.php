<?php
/**
 * The Know-Me Show's cover: the studio a minute before air. The arch of bulbs chases, the logo glows, an old orange TV
 * shows the host (the sender's photo) and the lower third names tonight's contestant. Drawn by play-cover.php (see
 * Play::coverView); the studio is the same one js/play/quiz.js builds (set()).
 * @var array $def @var array $cast @var array $photos @var callable $n @var string $label
 */
$p = $photos['me'] ?? null; // the sender's first photo; mount.js keeps data-photo="from:0" in step with the editor
?>
<div class="pl-cover qz-cover" role="button" tabindex="0" aria-label="<?= e($label) ?>">
  <div class="qz-set" aria-hidden="true"><i class="qz-burst"></i><i class="qz-arch"><?php for ($i = 0; $i < 21; $i++): ?><b style="--a: <?= $i * 9 ?>deg; --i: <?= $i ?>"></b><?php endfor ?></i><i class="qz-floor"></i><i class="qz-beam l"></i><i class="qz-beam r"></i></div>
  <p class="qz-onair"><i></i><span>On air</span></p>
  <div class="qz-logo" role="img" aria-label="The Know-Me Show"><span class="t">The</span><span class="k">Know-Me</span><span class="s"><b>Show</b></span></div>
  <div class="qz-cv-tv" aria-hidden="true">
    <div class="qz-cv-scr"><img data-photo="from:0" src="<?= e($p['src'] ?? '') ?>"<?= !empty($p['srcset']) ? ' srcset="' . e($p['srcset']) . '" sizes="50vw"' : '' ?> alt="" decoding="async" fetchpriority="high"<?= $p ? '' : ' hidden' ?>></div>
    <div class="qz-cv-knobs"><i></i><i></i><span>Live</span></div>
  </div>
  <p class="qz-cv-host"><small>Your host</small><b data-bind="from"><?= e($n('from')) ?></b></p>
  <p class="qz-cv-lower"><small>Tonight’s contestant</small><b data-bind="to"><?= e($n('to')) ?></b></p>
  <p class="pl-tap"><i aria-hidden="true"><b class="ring"></b></i><span>Tap to start the show</span></p>
</div>
