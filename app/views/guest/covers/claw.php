<?php
/**
 * Love Claw's cover: the machine glowing in a dark arcade before the first coin. The plush heart (the grand prize) wears
 * the sender's photo; the claw hangs right above it. Drawn by play-cover.php (see Play::coverView).
 * @var array $def @var array $cast @var array $photos @var callable $n @var string $label
 */
$p = $photos['me'] ?? null; // the sender's first photo; mount.js keeps data-photo="from:0" in step with the editor
$face = '<img data-photo="from:0" src="' . e($p['src'] ?? '') . '"' . (!empty($p['srcset']) ? ' srcset="' . e($p['srcset']) . '" sizes="30vw"' : '') . ' alt="" decoding="async" fetchpriority="high"' . ($p ? '' : ' hidden') . '>';
$prong = fn(int $i): string => '<svg viewBox="0 0 40 100" aria-hidden="true"><defs><linearGradient id="cwcv' . $i . '" x1="0" x2="1"><stop offset="0" stop-color="#4b525c"/><stop offset=".3" stop-color="#f4f6f9"/><stop offset=".55" stop-color="#8e96a1"/><stop offset=".78" stop-color="#e3e7ec"/><stop offset="1" stop-color="#454b54"/></linearGradient></defs>'
    . '<path d="M25 6C32 30 36 52 32 70 29 82 22 92 10 97L7 91C18 85 23 76 25 66 27 52 23 32 15 8Z" fill="url(#cwcv' . $i . ')" stroke="rgba(0,0,0,.4)" stroke-width=".8"/><path d="M10 97L7 91 3 93 6 99Z" fill="#26222c"/><rect x="14" y="0" width="12" height="11" rx="3" fill="#2d3038"/><circle cx="20" cy="5.5" r="2.4" fill="#9aa3ae"/></svg>';
// the same pile as the game (js/play/claw.js PILE), each capsule with a coupon inside
$colors = ['#ff4f9a', '#ffcc2e', '#35d9b8', '#a77bff', '#3fa9ff', '#ff7a3d'];
$icons = array_column(\Lorcove\Domain\Play::COUPONS, 0);
$pile = [[0.33, 0.075, -12], [0.47, 0.07, 8], [0.61, 0.075, -4], [0.75, 0.07, 14], [0.89, 0.075, -9], [0.4, 0.18, 6], [0.54, 0.175, -14], [0.82, 0.18, -6], [0.47, 0.29, -8], [0.89, 0.285, 12]];
?>
<div class="pl-cover cw-cover" role="button" tabindex="0" aria-label="<?= e($label) ?>">
  <i class="cw-room" aria-hidden="true"></i>
  <div class="cw-cab">
    <header class="cw-marquee">
      <i class="cw-bulbs" aria-hidden="true"><?= str_repeat('<b></b>', 16) ?></i>
      <p class="cw-neon on" aria-label="Love Claw"><span class="l">Love</span><span class="c">Claw</span></p>
      <p class="cw-by">one grand prize inside</p>
    </header>
    <div class="cw-glass cw-cv-glass" aria-hidden="true">
      <i class="cw-back"><span>win me ♥</span></i>
      <i class="cw-rail"></i>
      <div class="cw-pile">
<?php foreach ($pile as $i => [$x, $y, $r]): ?>
        <div class="cw-cap" style="--c: <?= $colors[$i % 6] ?>; --r: <?= $r ?>deg; left: <?= $x * 100 ?>%; bottom: <?= $y * 100 ?>%; z-index: <?= 9 - (int) round($y * 10) ?>"><i class="cb"></i><i class="cr"><b><?= $icons[$i % count($icons)] ?></b></i><i class="ct"></i><i class="cg"></i></div>
<?php endforeach ?>
        <div class="cw-plush" style="--r: -6deg; left: 68%; bottom: 30%; z-index: 4"><i class="pb"></i><div class="pp"><?= $face ?></div><i class="ps"><svg viewBox="0 0 24 24"><path d="M12 20.2s-6.8-4.2-9.1-8.5C1.6 8.7 3.2 5.2 6.7 4.8c2.1-.2 3.7.9 5.3 2.7 1.6-1.8 3.2-2.9 5.3-2.7 3.5.4 5.1 3.9 3.8 6.9-2.3 4.3-9.1 8.5-9.1 8.5z"/></svg></i><span class="ptag">Grand prize</span></div>
      </div>
      <div class="cw-chute"><i class="cw-chute-glass"></i><span>Prize</span></div>
      <div class="cw-car"><i class="cw-trolley"></i><div class="cw-arm"><i class="cw-cable"></i><div class="cw-claw"><i class="cw-head"><b></b></i><i class="cw-p m"><?= $prong(1) ?></i><i class="cw-p l"><?= $prong(2) ?></i><i class="cw-p r"><?= $prong(3) ?></i></div></div></div>
      <i class="cw-shine"></i>
    </div>
    <div class="cw-cv-panel">
      <p class="cw-cv-free">Free play for <b data-bind="to"><?= e($n('to')) ?></b></p>
      <p class="cw-cv-by">a claw machine by <span data-bind="from"><?= e($n('from')) ?></span></p>
      <p class="cw-cv-coin" aria-hidden="true">Insert coin</p>
    </div>
  </div>
  <p class="pl-tap"><i aria-hidden="true"><b class="ring"></b></i><span>Tap to play</span></p>
</div>
