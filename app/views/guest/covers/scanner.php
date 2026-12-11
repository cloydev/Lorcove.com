<?php
/**
 * Kilig Scanner's cover: the love lab on standby. A glowing thumbprint pad with a scan line across it, the HUD's corners,
 * the title in the lab's wide letters. Drawn by play-cover.php (see Play::coverView); js/play/scanner.js powers the
 * same lab on like an old monitor.
 * @var array $def @var array $cast @var array $photos @var callable $n @var callable $img @var string $label
 */
// the same thumbprint the game draws (js/play/scanner.js, PRINT)
$print = '';
for ($i = 0; $i < 12; $i++) {
    $rx = 5 + $i * 4.6; $ry = 7 + $i * 5.6; $g = deg2rad(112 + (($i * 47) % 50)); $w = deg2rad(26 + ($i % 3) * 10);
    $p = fn(float $a): string => sprintf('%.1f %.1f', 60 + $rx * cos($a), 70 + $ry * sin($a));
    $print .= sprintf('<path d="M%sA%.1f %.1f 0 1 1 %s"/>', $p($g + $w / 2), $rx, $ry, $p($g - $w / 2 + 2 * M_PI));
}
for ($k = 0; $k < 3; $k++) { $y = 132 + $k * 6; $print .= sprintf('<path d="M%d %dQ60 %d %d %d"/>', 6 + $k * 6, $y, $y - 16 + $k * 3, 114 - $k * 6, $y); }
?>
<div class="pl-cover ks-cover" role="button" tabindex="0" aria-label="<?= e($label) ?>">
  <div class="ks-lab" aria-hidden="true"><i class="ks-bg"></i><i class="ks-grid"></i><i class="ks-band"></i><i class="ks-lines"></i><i class="ks-vig"></i>
    <div class="ks-hud"><b class="c1"></b><b class="c2"></b><b class="c3"></b><b class="c4"></b><span class="ks-tag l">LOVE LAB · KL-14</span><span class="ks-tag r"><i class="ks-live"></i>STANDBY</span></div></div>
  <p class="ks-cv-eye"><?= e($def['coverEyebrow'] ?? 'Love lab · diagnostic') ?></p>
  <h1 class="ks-cv-title"><span>KILIG</span><span>SCANNER</span></h1>
  <div class="ks-cv-pad" aria-hidden="true"><svg viewBox="0 0 120 150"><?= $print ?></svg><i class="ks-cv-scan"></i><i class="ks-cv-ring"></i></div>
  <p class="ks-cv-for">for <b data-bind="to"><?= e($n('to')) ?></b> · from <b data-bind="from"><?= e($n('from')) ?></b></p>
  <p class="pl-tap"><i aria-hidden="true"><b class="ring"></b></i><span>Tap to power on</span></p>
</div>
