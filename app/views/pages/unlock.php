<?php
/** One of the short pages with ads that unlock a free upload (Http\UnlockController, Domain\Unlock).
 * @var int $step @var int $steps @var array $run @var int $wait @var string $link @var string $code @var int $perPass @var int $minutes @var ?string $error */
$kind = $run['kind'] === 'video' ? 'video' : 'photo';
$last = $step >= $steps;
$lines = [
    ['Your %s is almost ready', 'The ads on these short pages keep Lorcove free for everyone.'],
    ['Halfway there', 'Thank you for waiting. One more page after this one.'],
    ['Last step', 'Press the button and your %s opens on your greeting.'],
];
[$title, $sub] = $last ? $lines[2] : ($step === 1 ? $lines[0] : $lines[1]);
if (!$last && $step > 1 && $steps - $step > 1) $sub = 'Thank you for waiting. ' . ($steps - $step) . ' more pages after this one.';
$label = $last ? 'Unlock my ' . $kind : 'Continue';
$pass = $perPass > 1 ? "This unlocks $perPass uploads for $minutes minutes." : 'This unlocks one upload.';
?>
<section class="ul" data-unlock data-wait="<?= (int) $wait ?>" data-link="<?= e($link) ?>" data-step="<?= (int) $step ?>" data-steps="<?= (int) $steps ?>" style="--n: <?= (int) $steps ?>; --at: <?= (int) $step ?>">
  <div class="ul-glow" aria-hidden="true"><i></i><i></i><i></i></div>
  <div class="ul-card">
    <ol class="ul-track" aria-label="Step <?= (int) $step ?> of <?= (int) $steps ?>">
      <?php for ($i = 1; $i <= $steps; $i++): ?><li class="<?= $i < $step ? 'done' : ($i === $step ? 'now' : '') ?>"<?= $i === $step ? ' aria-current="step"' : '' ?>><span><?= $i < $step ? icon('check', 16) : $i ?><?= $i === $step ? '<i class="ul-ping"></i>' : '' ?></span></li><?php endfor ?>
    </ol>
    <div class="ul-lock<?= $last ? ' last' : '' ?>" aria-hidden="true" style="--open: <?= round(($step - 1) / max(1, $steps), 3) ?>">
      <div class="ul-shackle"><i></i></div>
      <div class="ul-body"><i class="ul-face"></i><i class="ul-hole"></i><i class="ul-shine"></i></div>
      <div class="ul-orbit"><?php for ($i = 0; $i < 6; $i++): ?><i style="--k: <?= $i ?>"></i><?php endfor ?></div>
      <div class="ul-kind"><?= icon($kind === 'video' ? 'video' : 'photo', 22) ?></div>
    </div>
    <p class="ul-eyebrow">Step <?= (int) $step ?> of <?= (int) $steps ?></p>
    <h1><?= e(sprintf($title, $kind)) ?></h1>
    <p class="ul-sub"><?= e(sprintf($sub, $kind)) ?></p>
    <?php if ($error): ?><p class="ul-err" role="alert"><?= icon('alert', 18) ?><?= e($error) ?></p><?php endif ?>
    <form method="post" action="<?= e(url('/unlock/' . $step)) ?>" data-unlock-form>
      <?= csrf_field() ?><input type="hidden" name="run" value="<?= e($run['id']) ?>">
      <button class="btn lg block ul-go" type="submit" data-go<?= $wait > 0 ? ' aria-disabled="true"' : '' ?>>
        <span class="ul-fill" aria-hidden="true"></span><i class="ul-gleam" aria-hidden="true"></i>
        <span class="ul-label" data-label="<?= e($label) ?>"><?= $wait > 0 ? 'Please wait <b data-count>' . (int) $wait . '</b>' : e($label) ?></span>
        <?= icon($last ? 'unlock' : 'arrow', 20, 'ic go') ?>
      </button>
    </form>
    <p class="ul-fine"><?= e($pass) ?> <a href="<?= e(url('/pricing')) ?>">Premium uploads without ads</a></p>
  </div>
  <?php if (trim($code) !== ''): ?>
  <aside class="ul-ads" aria-label="Advertisement"><small>Advertisement</small><?= $code /* the owner's own ad tags (dashboard › Settings), shown only on these pages */ ?></aside>
  <?php endif ?>
</section>
