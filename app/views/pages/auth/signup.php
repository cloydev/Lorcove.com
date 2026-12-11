<?php /** @var string $next @var array $errors @var array $old @var bool $google */
$err = fn($k) => !empty($errors[$k]) ? '<p class="err" id="' . e($k) . '-err">' . icon('alert', 18) . e($errors[$k]) . '</p>' : '';
$inv = fn($k) => !empty($errors[$k]) ? ' aria-invalid="true" aria-describedby="' . e($k) . '-err"' : '';
$q = $next !== '/studio' ? '?next=' . rawurlencode($next) : '';
?>
<section class="au" data-auth="signup">
  <?= Lorcove\Core\View::partial('partials/auth-show', ['mode' => 'signup']) ?>
  <div class="au-side">
    <div class="au-card">
      <nav class="au-switch" aria-label="Account">
        <a href="<?= e(url('/signin' . $q)) ?>">Sign in</a>
        <a href="<?= e(url('/signup' . $q)) ?>" aria-current="page">Create account</a>
        <i class="au-pill" aria-hidden="true"></i>
      </nav>
      <header class="au-head">
        <h1>Create your free account</h1>
        <p>Keep every greeting you make in one place. Free, no card.</p>
      </header>
      <?php if ($errors): ?><div class="form-summary" role="alert" tabindex="-1" data-autofocus><?= !empty($errors['form']) ? e($errors['form']) : 'Please check the marked fields.' ?></div><?php endif ?>
      <?php if ($google): ?><div id="g-signin" data-next="<?= e($next) ?>" data-text="signup_with"></div><p class="err" data-google-error role="alert" hidden></p><div class="divider">or with email</div><?php endif ?>
      <form class="au-form" method="post" action="<?= e(url('/signup')) ?>" novalidate data-au-form><?= csrf_field() ?><input type="hidden" name="next" value="<?= e($next) ?>">
        <div class="au-field"><input id="name" name="name" autocomplete="name" required placeholder=" " value="<?= e($old['name'] ?? '') ?>"<?= $inv('name') ?>><label for="name">Your name</label><?= icon('account', 20) ?></div><?= $err('name') ?>
        <div class="au-field"><input id="email" name="email" type="email" autocomplete="email" required placeholder=" " value="<?= e($old['email'] ?? '') ?>"<?= $inv('email') ?>><label for="email">Email</label><?= icon('mail', 20) ?></div><?= $err('email') ?>
        <div class="au-field"><input id="password" name="password" type="password" autocomplete="new-password" minlength="10" required placeholder=" "<?= $inv('password') ?: ' aria-describedby="pw-meter"' ?>><label for="password">Password</label><?= icon('lock', 20) ?><button class="au-eye" type="button" aria-label="Show the password" aria-pressed="false" aria-controls="password" data-eye><?= icon('visible', 20) ?></button></div><?= $err('password') ?>
        <div class="au-meter" id="pw-meter" data-meter aria-live="polite"><i><b></b></i><i><b></b></i><i><b></b></i><i><b></b></i><span>At least 10 characters</span></div>
        <label class="check au-terms"><input type="checkbox" name="terms" value="1" required<?= $inv('terms') ?>><span>I agree to the <a href="<?= e(url('/terms')) ?>">terms</a> and the <a href="<?= e(url('/privacy')) ?>">privacy notice</a>.</span></label><?= $err('terms') ?>
        <button class="btn block lg au-go" type="submit"><span>Create account</span><?= icon('arrow', 20, 'ic go') ?></button>
      </form>
      <p class="au-trust"><?= icon('lock', 16) ?>Free, no card. Your details stay private.</p>
    </div>
  </div>
</section>
