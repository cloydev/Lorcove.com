<?php
/**
 * Mehppy Birthday's cover: the barn doors, still closed, with the sign over them. The title, and the guest's photo
 * pinned up as tonight's Birthday Star, with one goat in a party hat leaning in from the side. Drawn by
 * play-cover.php (see Play::coverView); js/play/goats.js opens the same doors.
 * @var array $def @var array $cast @var array $photos @var callable $n @var callable $img @var string $label
 */
$receiver = 'you';
$goat = '<svg viewBox="0 0 120 140" aria-hidden="true">'
    . '<ellipse class="fur" cx="60" cy="132" rx="38" ry="26"/>'
    . '<path class="horn" d="M45 31C41 15 31 9 24 13c8 2 13 9 15 20z"/><path class="horn" d="M75 31c4-16 14-22 21-18-8 2-13 9-15 20z"/>'
    . '<ellipse class="fur2" cx="22" cy="52" rx="19" ry="8.5" transform="rotate(-22 22 52)"/><ellipse class="ear" cx="22" cy="52" rx="12" ry="4" transform="rotate(-22 22 52)"/>'
    . '<ellipse class="fur2" cx="98" cy="52" rx="19" ry="8.5" transform="rotate(22 98 52)"/><ellipse class="ear" cx="98" cy="52" rx="12" ry="4" transform="rotate(22 98 52)"/>'
    . '<path class="fur" d="M60 22c22 0 30 16 28 36-2 22-10 42-28 46-18-4-26-24-28-46-2-20 6-36 28-36z"/>'
    . '<path class="fur2" d="M52 24c3-6 13-6 16 0-3 4-13 4-16 0z"/>'
    . '<ellipse cx="47" cy="56" rx="8.5" ry="7.5" fill="#fff"/><ellipse cx="73" cy="56" rx="8.5" ry="7.5" fill="#fff"/>'
    . '<rect x="42.5" y="54.3" width="9" height="3.6" rx="1.8" fill="#1d1a1a"/><rect x="68.5" y="54.3" width="9" height="3.6" rx="1.8" fill="#1d1a1a"/>'
    . '<circle cx="50" cy="53" r="1.4" fill="#fff"/><circle cx="76" cy="53" r="1.4" fill="#fff"/>'
    . '<ellipse class="muz" cx="60" cy="88" rx="16.5" ry="13"/><ellipse cx="54" cy="84" rx="2.4" ry="1.6" fill="#6b3b33"/><ellipse cx="66" cy="84" rx="2.4" ry="1.6" fill="#6b3b33"/>'
    . '<path class="fur2" d="M54 101c2 11 5 16 7 16 1-5 3-10 5-15z"/></svg>';
?>
<div class="pl-cover gt-cover" role="button" tabindex="0" aria-label="<?= e($label) ?>">
  <div class="gt-barn" aria-hidden="true"><i class="gt-wall"></i><i class="gt-glow"></i></div>
  <div class="gt-doors" aria-hidden="true"><i class="gt-door l"></i><i class="gt-door r"></i><p class="gt-sign">Goat choir · tonight only</p></div>
  <i class="gt-cv-shade" aria-hidden="true"></i>
  <h1 class="gt-cv-title"><em>Meh</em>ppy<br>Birthday</h1>
  <p class="gt-cv-sub">A goat choir has been booked for <b data-bind="to"><?= e($n('to')) ?></b>.</p>
  <div class="gt-cv-poster">
    <i class="gt-frame" aria-hidden="true"></i>
    <?= $img($receiver, 'gt-ph', true) ?>
    <p class="gt-plate"><small>Birthday star</small><b data-bind="to"><?= e($n('to')) ?></b></p>
  </div>
  <div class="gt-cv-goat gt-goat lead" aria-hidden="true"><div class="gt-gw"><i class="gt-svg"><?= $goat ?></i><i class="gt-mouth"></i><i class="gt-hat"></i><i class="gt-bow"></i></div></div>
  <p class="gt-cv-names">From <span data-bind="from"><?= e($n('from')) ?></span> &amp; the Goat Choir 🐐</p>
  <p class="pl-tap"><i aria-hidden="true"><b class="ring"></b></i><span>Tap to open the barn</span></p>
</div>
