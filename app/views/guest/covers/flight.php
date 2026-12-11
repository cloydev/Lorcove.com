<?php
/**
 * Fly With Me's cover: the departure hall a minute before boarding. Behind the glass the jet waits on the apron under the
 * moon, beacon blinking; in front of it the sender holds a welcome sign with the guest's name. Drawn by play-cover.php
 * (see Play::coverView); the hall is the same one js/play/flight.js builds (set(), jet()), its gradients named "-cv".
 * @var array $def @var array $cast @var array $photos @var callable $n @var string $label
 */
$p = $photos['me'] ?? null; // the sender's first photo; mount.js keeps data-photo="from:0" in step with the editor
$to = $n('to');
$win = '';
for ($i = 0; $i < 27; $i++) {
    $win .= '<rect x="' . number_format(72 + $i * 8.6, 1, '.', '') . '" y="49" width="3.7" height="5.2" rx="1.7"' . ($i % 7 === 3 || $i % 11 === 5 ? ' class="off"' : '') . '/>';
}
?>
<div class="pl-cover fw-cover" role="button" tabindex="0" aria-label="<?= e($label) ?>">
  <div class="fw-set" aria-hidden="true">
    <i class="fw-sky"></i><i class="fw-moon"></i><i class="fw-city"></i><i class="fw-tarmac"></i>
    <div class="fw-jetbox"><svg class="fw-jet" viewBox="0 0 400 110" aria-hidden="true">
<defs><linearGradient id="fw-body-cv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9d4e8"/><stop offset=".42" stop-color="#8797b6"/><stop offset="1" stop-color="#2c3852"/></linearGradient>
<linearGradient id="fw-fin-cv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1c3366"/><stop offset="1" stop-color="#0d1a38"/></linearGradient></defs>
<path class="gear" d="M60 72v20M206 80v14M214 80v14"/><circle class="tyre" cx="60" cy="95" r="4.6"/><circle class="tyre" cx="204" cy="97" r="5.6"/><circle class="tyre" cx="216" cy="97" r="5.6"/>
<path fill="url(#fw-fin-cv)" d="M298 41 L348 5 C350 3 352 2 356 2 L373 2 C377 2 379 4 378 8 L387 33 Z"/>
<path fill="url(#fw-body-cv)" d="M8 63 C10 51 26 43 54 41 L300 39 C330 38 352 35 374 31 L394 29 L396 34 C390 45 368 57 326 65 L84 75 C44 75 14 73 8 63 Z"/>
<path class="stripe" d="M30 59 L330 55"/>
<path class="wing" d="M140 64 L262 58 C270 58 276 59 280 61 L176 71 Z"/>
<path class="wing" d="M340 51 L394 44 L398 47 L350 55 Z"/>
<path class="pylon" d="M196 69 L212 63 L226 63 L222 70 Z"/>
<path class="eng" d="M168 77 C168 71 176 69 200 69 L232 70 C240 71 242 75 240 79 C238 83 232 84 224 84 L180 84 C172 84 168 82 168 77 Z"/>
<ellipse class="intake" cx="170" cy="76.6" rx="3" ry="6.4"/>
<path class="cockpit" d="M20 50 L32 46 L45 45.4 L43 50.6 L24 52.4 Z"/>
<g class="win"><?= $win ?></g>
<path class="heart" d="M362 26 C354 20 350 16 352 12 C354 8 360 8 362 13 C364 8 370 8 372 12 C374 16 370 20 362 26 Z"/>
</svg><b class="fw-bcn"></b><b class="fw-stb"></b></div>
    <i class="fw-glass"></i><i class="fw-floor"></i>
  </div>
  <p class="fw-cv-eyebrow"><i aria-hidden="true"></i><span><?= e($def['coverEyebrow'] ?? 'Now boarding') ?> · Gate 14</span></p>
  <h1 class="fw-cv-title">Fly with me<small>Sinta Air · flight ST 214</small></h1>
  <div class="fw-who">
    <div class="fw-pic"><img data-photo="from:0" src="<?= e($p['src'] ?? '') ?>"<?= !empty($p['srcset']) ? ' srcset="' . e($p['srcset']) . '" sizes="40vw"' : '' ?> alt="" decoding="async" fetchpriority="high"<?= $p ? '' : ' hidden' ?>></div>
    <p class="fw-sign" style="--n: <?= max(4, mb_strlen($to)) ?>"><small>Welcome</small><b data-bind="to"><?= e($to) ?></b><i aria-hidden="true"></i></p>
  </div>
  <p class="fw-cv-by">Your pilot tonight <span data-bind="from"><?= e($n('from')) ?></span></p>
  <p class="pl-tap"><i aria-hidden="true"><b class="ring"></b></i><span>Tap to check in</span></p>
</div>
