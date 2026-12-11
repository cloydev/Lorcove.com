<?php
/** The showcase beside the sign-in forms (css/auth.css): real Lorcove designs fanned out in 3D on a night sky, the glass ℓ,
 *  hearts and sparks rising, and one line about what Lorcove is. Decorative: screen readers skip it.
 *  @var string $mode signin|signup|forgot|reset */
use Lorcove\Domain\Templates;
$want = ['midnight-glow', 'lilac-wishes', 'sampaguita-vow', 'birthday-pop', 'paskong-parol'];
$cards = [];
try { foreach (Templates::all() as $t) if (in_array($t['id'], $want, true) && !empty($t['gallery']['src'])) $cards[$t['id']] = $t; } catch (Throwable) { $cards = []; }
$cards = array_values(array_filter(array_map(fn($id) => $cards[$id] ?? null, $want)));
$lines = [
    'signin' => ['Welcome back to', 'your', 'moments.'],
    'signup' => ['Make someone’s day', 'in a', 'minute.'],
    'forgot' => ['Everything you made', 'is', 'safe.'],
    'reset' => ['A fresh start for', 'your', 'account.'],
][$mode] ?? ['Make someone’s day', 'in a', 'minute.'];
?>
<aside class="au-show" aria-hidden="true">
  <div class="au-sky"><i class="au-stars"></i><i class="au-beam b1"></i><i class="au-beam b2"></i><i class="au-orb"></i></div>
  <div class="au-stage" data-au-stage>
    <div class="au-fan">
      <?php foreach ($cards as $i => $t): ?>
      <figure class="au-c au-c<?= $i ?>"><div class="au-c-in"><div class="au-c-bob">
        <img src="<?= e($t['gallery']['src']) ?>" srcset="<?= e($t['gallery']['srcset'] ?? '') ?>" sizes="(max-width: 979px) 30vw, 16vw" alt="" width="720" height="900" decoding="async"<?= $i === 2 ? ' fetchpriority="high"' : '' ?>>
        <i class="au-gloss"></i><?php if ($i === 2): ?><i class="au-glint"></i><?php endif ?>
      </div></div></figure>
      <?php endforeach ?>
    </div>
    <div class="au-rise"><?php for ($k = 0; $k < 10; $k++): ?><i class="<?= $k % 3 === 0 ? 'h' : 's' ?>" style="--k: <?= $k ?>"></i><?php endfor ?></div>
  </div>
  <div class="au-copy">
    <div class="au-mark"><img src="<?= e(asset('brand/mark-256.webp')) ?>" alt="" width="54" height="70" decoding="async"><i class="au-mark-shine"><b></b></i></div>
    <h2><span><?= e($lines[0]) ?></span> <?= e($lines[1]) ?> <em><?= e($lines[2]) ?></em></h2>
    <ul class="au-chips">
      <li style="--d: 0"><?= icon('wedding', 18) ?>Weddings &amp; christenings</li>
      <li style="--d: 1"><?= icon('birthday', 18) ?>Birthdays &amp; holidays</li>
      <li style="--d: 2"><?= icon('fun', 18) ?>Fun surprises</li>
    </ul>
  </div>
</aside>
