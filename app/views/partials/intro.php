<?php
/** Lorcove's logo intro: the glass ℓ springs in, light crosses it, it flies into its place in the wordmark. Shown only when
 *  js/intro-gate.js marked <html class="lc-intro-on"> (first site page of a visit); site.js ends it. Styles: site.css (.lc-intro). */
$mark = asset('brand/mark-256.webp');
$word = asset('brand/lorcove-144.webp');
?>
<div class="lc-intro" id="lcIntro" aria-hidden="true">
  <div class="lc-intro-halo"></div>
  <div class="lc-intro-ring"></div>
  <div class="lc-intro-mark"><img src="<?= e($mark) ?>" alt="" width="88" height="112" decoding="async" fetchpriority="high"><div class="lc-intro-shine" style="--lc-mask:url('<?= e($mark) ?>')"><i></i></div></div>
  <div class="lc-intro-word"><img src="<?= e($word) ?>" alt="" width="220" height="83" decoding="async"></div>
  <p class="lc-intro-tag">Invitations and greetings, made personal</p>
</div>
