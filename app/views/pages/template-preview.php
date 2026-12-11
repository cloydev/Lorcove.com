<?php /** @var array $card @var array $def */ ?>
<div id="preview-root"><noscript><div class="wrap page two">
  <img src="<?= e($card['gallery']['src']) ?>" alt="<?= e($card['alt']) ?>" width="720" height="900" style="border-radius:30px">
  <div><h1><?= e($def['name']) ?></h1><p class="lede"><?= e($def['summary']) ?></p><p><a class="btn lg" href="<?= e($card['createUrl']) ?>">Use this design</a></p></div>
</div></noscript></div>
