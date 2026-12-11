<?php
/**
 * The first screen of a Fun page, before the tap: on the guest page, in the editor's stage and in the gallery preview.
 * js/play/mount.js keeps [data-bind] names and [data-photo] pictures in step with the draft.
 * @var array $def @var array $cast (Play::cast) @var array $photos ['me' => ?array, 'you' => ?array] (src, srcset): "me" sends it, "you" opens it
 */
$game = $def['play']['game'];
$n = fn(string $k): string => ($cast[$k] ?? '') !== '' ? $cast[$k] : (in_array($k, ['me', 'from'], true) ? 'Me' : 'You'); // an empty name in the editor
$img = function (string $who, string $cls, bool $eager = false) use ($photos): string {
    $p = $photos[$who] ?? null;
    return '<img class="' . e($cls) . '" data-photo="' . e($who) . ':0" src="' . e($p['src'] ?? '') . '"' . (!empty($p['srcset']) ? ' srcset="' . e($p['srcset']) . '" sizes="(min-aspect-ratio: 1/1) 30vw, 60vw"' : '') . ' alt="" decoding="async"' . ($eager ? ' fetchpriority="high"' : ' loading="lazy"') . ($p ? '' : ' hidden') . '>';
};
$label = 'Open the surprise from ' . $n('from');
?>
<?php if ($game === 'flowers'): ?>
<div class="pl-cover fl-cover" role="button" tabindex="0" aria-label="<?= e($label) ?>">
  <i class="fl-cv-light" aria-hidden="true"></i>
  <div class="fl-cv-hang">
    <i class="fl-cv-string" aria-hidden="true"></i>
    <div class="fl-cv-tag">
      <i class="fl-cv-hole" aria-hidden="true"></i>
      <p class="fl-cv-eyebrow"><?= e($def['coverEyebrow'] ?? 'A delivery for you') ?></p>
      <p class="fl-cv-to"><small>For</small><b data-bind="to"><?= e($n('to')) ?></b></p>
      <p class="fl-cv-from"><small>From</small><span data-bind="from"><?= e($n('from')) ?></span></p>
      <p class="fl-cv-note"><span>Fresh today</span><span>Handle with love</span></p>
      <i class="fl-cv-stamp" aria-hidden="true">♡</i>
    </div>
  </div>
  <p class="pl-tap"><i aria-hidden="true"><b class="ring"></b></i><span>Tap to open</span></p>
</div>
<?php elseif ($game === 'date'): ?>
<div class="pl-cover dt-cover" role="button" tabindex="0" aria-label="<?= e($label) ?>">
  <i class="dt-cv-haze" aria-hidden="true"></i>
  <div class="dt-cv-sign">
    <i class="dt-bulbs t" aria-hidden="true"><b></b><b></b></i><i class="dt-bulbs b" aria-hidden="true"><b></b><b></b></i>
    <p class="dt-cv-now">Now showing · one night only</p>
    <p class="dt-cv-presents"><span data-bind="from"><?= e($n('from')) ?></span> presents</p>
    <h1 class="dt-cv-title">Date <em>Night</em></h1>
    <p class="dt-cv-star">starring <span data-bind="to"><?= e($n('to')) ?></span></p>
  </div>
  <p class="dt-cv-ticket"><b>Admit one</b><span>Tap to open</span></p>
</div>
<?php elseif ($game === 'knockout'): ?>
<div class="pl-cover ko-cover" role="button" tabindex="0" aria-label="<?= e($label) ?>">
  <img class="ko-cv-bg" src="<?= e(\Lorcove\Core\Url::asset('art/' . $def['art']['dir'] . '/' . ($def['play']['art'][0] ?? 'ring--portrait--720.webp'))) ?>" alt="" decoding="async" fetchpriority="low">
  <i class="ko-cv-beams" aria-hidden="true"></i>
  <div class="ko-cv-side you"><?= $img('you', 'ko-cv-ph', true) ?><p><small>Red corner</small><b data-bind="you"><?= e($n('you')) ?></b></p></div>
  <div class="ko-cv-side me"><?= $img('me', 'ko-cv-ph', true) ?><p><small>Blue corner</small><b data-bind="me"><?= e($n('me')) ?></b></p></div>
  <p class="ko-cv-vs" aria-hidden="true">VS</p>
  <h1 class="ko-cv-title"><span>Kilig</span><span>Knockout</span></h1>
  <p class="ko-cv-sub">Tonight · 3 rounds · the loser pays</p>
  <p class="pl-tap"><i aria-hidden="true"><b class="ring"></b></i><span>Tap to enter the ring</span></p>
</div>
<?php elseif ($own = \Lorcove\Domain\Play::coverView($def)): /* a game with its cover in views/guest/covers/<game>.php */ ?>
<?= \Lorcove\Core\View::partial($own, ['def' => $def, 'cast' => $cast, 'photos' => $photos, 'n' => $n, 'img' => $img, 'label' => $label]) ?>
<?php endif ?>
