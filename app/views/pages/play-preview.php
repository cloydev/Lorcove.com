<?php
/**
 * /templates/{fun design}: the design plays in a phone-shaped frame, with the sample couple.
 * @var array $card @var array $def @var array $cast @var array $photos @var array $occ
 */
?>
<div class="wrap pp-page">
  <div class="pp-phone">
    <div class="pl-root pl-<?= e($def['play']['game']) ?>" id="play" data-state="cover" data-game="<?= e($def['play']['game']) ?>">
      <?= Lorcove\Core\View::partial('guest/play-cover', ['def' => $def, 'cast' => $cast, 'photos' => $photos]) ?>
      <div class="pl-stage"></div>
      <div class="pl-fx" aria-hidden="true"></div>
      <button type="button" class="pl-sound" data-sound aria-pressed="false" aria-label="Turn the music on" hidden><i></i><i></i><i></i><i></i></button>
      <div class="pl-end" hidden><div class="pl-row"><button class="pl-btn ghost" type="button" data-again><span>Play again</span></button><a class="pl-btn" href="<?= e($card['createUrl']) ?>"><span>Use this design</span></a></div></div>
    </div>
  </div>
  <div class="pp-info">
    <p class="pp-back"><a href="<?= e(url('/templates?occasion=fun')) ?>"><?= icon('back', 18) ?>All Fun designs</a></p>
    <p class="eyebrow"><?= icon('fun', 18) ?><?= e($occ['label'] ?? 'Fun') ?></p>
    <h1><?= e($def['name']) ?></h1>
    <p class="lede"><?= e($def['summary']) ?></p>
    <p><a class="btn lg" href="<?= e($card['createUrl']) ?>">Use this design</a></p>
    <ul class="pp-free">
      <li><?= icon('check', 18) ?>Free: both your names and 3 photos of each of you. Each upload unlocks after a few short pages with ads</li>
      <li><?= icon('check', 18) ?>Messenger shows who sent it: “<?= e($cast['from'] !== '' ? $cast['from'] : 'Paolo') ?> sent a magic”</li>
      <li><?= icon('check', 18) ?>You see what they chose, in My studio and by email</li>
      <li><?= icon('lock', 18) ?>Premium: your own words, music and the photo &amp; video reel at the end</li>
    </ul>
    <p class="muted pp-tip">Tap the screen to play it, the way the person you send it to will.</p>
  </div>
</div>
