<?php /** The last card of the gallery: a design made for one person. */ ?>
<article class="tc tc-custom" data-occasion="" data-find="custom design own different something else" style="--tint:#4a1fb0">
  <div class="tc-media">
    <i class="tc-glow" aria-hidden="true"></i>
    <a class="tc-shape" data-shape data-notch="1" href="<?= e(url('/custom')) ?>" tabindex="-1" aria-hidden="true"><img class="own" src="<?= e(asset('brand/mark-256.webp')) ?>" alt="" width="200" height="256" loading="lazy" draggable="false"><b>Made only<br>for you</b></a>
    <a class="tc-go" href="<?= e(url('/custom')) ?>" aria-label="Ask for a custom design"><?= icon('arrow', 22) ?></a>
  </div>
  <div class="tc-meta"><h3><a href="<?= e(url('/custom')) ?>">Custom design</a></h3><span>By request</span></div>
</article>
