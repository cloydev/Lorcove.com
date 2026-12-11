<?php
/**
 * Countdown Champ's cover: the rooftop before the bell. The countdown billboard still shows the old year, the
 * challenger's gold card holds the guest's photo, and Champ (the tarsier coach) stands beside it with his gloves up.
 * Drawn by play-cover.php (see Play::coverView); js/play/champ.js builds the same rooftop and the same Champ.
 * @var array $def @var array $cast @var array $photos @var callable $n @var callable $img @var string $label
 */
$receiver = 'you';
$new = (int) date('n') >= 7 ? (int) date('Y') + 1 : (int) date('Y'); // the year being welcomed: from July on, the next one
$old = $new - 1;
// the skyline, the same every time (a fixed seed), two layers like the game's
$towers = function (int $count, float $tall, string $col, float $lit, int $seed): string {
    mt_srand($seed);
    $r = fn(float $a, float $b): float => $a + mt_rand() / mt_getrandmax() * ($b - $a);
    $x = -2.0; $rects = ''; $wins = '';
    for ($k = 0; $k < $count && $x < 102; $k++) {
        $w = $r(6, 11); $hh = $r(12, 38 * $tall);
        $rects .= sprintf('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f"/>', $x, 40 - $hh, $w, $hh + 1);
        for ($wy = 40 - $hh + 2; $wy < 38.5; $wy += 2.7) for ($wx = $x + 1.1; $wx < $x + $w - 1.4; $wx += 1.9) if (mt_rand() / mt_getrandmax() < $lit) $wins .= sprintf('<rect x="%.1f" y="%.1f" width=".9" height="1.25"/>', $wx, $wy);
        $x += $w + $r(0.3, 1.6);
    }
    mt_srand();
    return '<svg viewBox="0 0 100 40" preserveAspectRatio="none"><g fill="' . $col . '">' . $rects . '</g><g fill="#ffd98a" opacity=".75">' . $wins . '</g></svg>';
};
$bulbs = '';
foreach (range(1, 11) as $k) {
    $t = $k / 12; $x = (1 - $t) ** 2 * -2 + 2 * (1 - $t) * $t * 50 + $t * $t * 102; $y = (1 - $t) ** 2 * 8 + 2 * (1 - $t) * $t * 80 + $t * $t * 2;
    $bulbs .= sprintf('<i class="ch-bulb" style="left:%.1f%%;top:%.1f%%;--c:%s"></i>', $x, $y, ['#ffd98a', '#ff8fab', '#8ecae6', '#ffd98a', '#b9fbc0'][$k % 5]);
}
$glove = '<svg viewBox="0 0 100 100" aria-hidden="true"><path class="g1" d="M20 60C11 40 19 16 43 10c21-5 43 4 46 27 2 15-3 27-13 35l-4 4H29z"/><path fill="rgba(0,0,0,.18)" d="M21 61c9 9 32 13 55 11l-4 4H29z"/>'
    . '<path class="g1" d="M31 64c-12 2-21-6-19-16 1-8 9-12 15-7 7 6 9 17 4 23z"/><path class="g2" d="M28 74h45l-3 21H31z"/><path fill="#fff" d="M28.6 79h43.8l-.7 5H29.3z"/>'
    . '<path d="M42 19c11-4 25-1 31 9" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="5" stroke-linecap="round"/></svg>';
$champ = '<svg viewBox="0 0 160 200" aria-hidden="true">'
    . '<ellipse class="fur" cx="33" cy="42" rx="21" ry="26" transform="rotate(-22 33 42)"/><ellipse class="ear" cx="34" cy="44" rx="12" ry="16" transform="rotate(-22 34 44)"/>'
    . '<ellipse class="fur" cx="127" cy="42" rx="21" ry="26" transform="rotate(22 127 42)"/><ellipse class="ear" cx="126" cy="44" rx="12" ry="16" transform="rotate(22 126 44)"/>'
    . '<path class="fur" d="M54 120c0-14 11-24 26-24s26 10 26 24v32c0 13-11 21-26 21s-26-8-26-21z"/><ellipse class="face" cx="80" cy="134" rx="15" ry="18"/>'
    . '<path class="fur" d="M62 170l-5 17h-13c-5 0-5 7 1 7h25l3-23z"/><path class="fur" d="M98 170l5 17h13c5 0 5 7-1 7h-25l-3-23z"/>'
    . '<path class="trunks" d="M52 148h56l5 27c-10 4-22 4-30 1l-3-11-3 11c-8 3-20 3-30-1z"/><rect class="belt" x="51" y="144" width="58" height="9" rx="3"/><rect x="73" y="142.5" width="14" height="12" rx="2.5" fill="#fff3c4"/>'
    . '<circle class="fur" cx="80" cy="64" r="42"/><ellipse class="face" cx="80" cy="76" rx="33" ry="27"/>'
    . '<path class="band" d="M115 41l17-7-4 9 5 6-18-1z"/><path class="band" d="M42 40c22-11 54-11 76 0l-1 10c-22-10-52-10-74 0z"/>'
    . '<text x="80" y="41.5" text-anchor="middle" font-size="9.5" font-weight="900" fill="#fff" style="font-family:\'Lorcove Punch\',\'Google Sans Flex\',sans-serif;letter-spacing:.6px">' . $new . '</text>'
    . '<circle cx="61" cy="69" r="17.5" fill="#2a1a0c"/><circle cx="99" cy="69" r="17.5" fill="#2a1a0c"/><circle class="iris" cx="61" cy="69" r="14.5"/><circle class="iris" cx="99" cy="69" r="14.5"/>'
    . '<circle cx="61" cy="70" r="8.5" fill="#120a04"/><circle cx="99" cy="70" r="8.5" fill="#120a04"/>'
    . '<circle cx="56.5" cy="64" r="3.8" fill="#fff"/><circle cx="94.5" cy="64" r="3.8" fill="#fff"/><circle cx="65" cy="74" r="1.6" fill="#fff"/><circle cx="103" cy="74" r="1.6" fill="#fff"/>'
    . '<path d="M76.5 87h7l-3.5 3.6z" fill="#4a2a18"/><path d="M70 94q10 8 20 0" fill="none" stroke="#4a2a18" stroke-width="3" stroke-linecap="round"/></svg>';
?>
<div class="pl-cover ch-cv" role="button" tabindex="0" aria-label="<?= e($label) ?>">
  <div class="ch-city" aria-hidden="true">
    <i class="ch-sky"></i><i class="ch-stars"></i><i class="ch-moon"></i><i class="ch-spot l"></i><i class="ch-spot r"></i>
    <i class="ch-skyline back"><?= $towers(20, 0.95, '#1b2257', 0.26, 2026) ?></i>
    <div class="ch-board"><small>Countdown</small><b class="ch-yr"><?= $old ?></b></div>
    <i class="ch-skyline front"><?= $towers(14, 0.7, '#10153b', 0.4, 1231) ?></i>
    <i class="ch-roof"></i><i class="ch-lights"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M-2 8Q50 80 102 2"/></svg><?= $bulbs ?></i><i class="ch-pad"></i>
  </div>
  <i class="ch-cv-shade" aria-hidden="true"></i>
  <p class="ch-cv-eye"><span data-bind="from"><?= e($n('from')) ?></span> presents</p>
  <h1 class="ch-cv-title"><span>Countdown</span><em>Champ</em></h1>
  <div class="ch-cv-card">
    <p class="ch-corner">The challenger</p>
    <?= $img($receiver, 'ch-ph', true) ?>
    <p class="ch-cname" data-bind="to"><?= e($n('to')) ?></p>
  </div>
  <div class="ch-cv-champ" aria-hidden="true"><i class="ch-svg"><?= $champ ?></i><i class="ch-glove l"><?= $glove ?></i><i class="ch-glove r"><?= $glove ?></i></div>
  <p class="ch-cv-sub">Tonight: <b data-bind="to"><?= e($n('to')) ?></b> vs <?= $old ?> 🥊</p>
  <p class="pl-tap"><i aria-hidden="true"><b class="ring"></b></i><span>Tap to start the countdown</span></p>
</div>
