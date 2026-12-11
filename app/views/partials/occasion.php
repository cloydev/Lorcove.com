<?php /** @var string $key @var array $o */ ?>
<a class="occ" href="<?= e(module_url($key)) ?>" style="--tint:<?= e($o['tint']) ?>;--accent:<?= e($o['accent']) ?>"><?= icon($o['icon'], 30) ?><b><?= e($o['label']) ?></b><span><?= e(rtrim((string) preg_replace('#^https?://#', '', module_url($key)), '/')) ?></span></a>
