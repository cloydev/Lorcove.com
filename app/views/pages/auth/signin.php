<?php /** @var string $next @var array $errors @var array $old @var bool $google */
$q = $next !== '/studio' ? '?next=' . rawurlencode($next) : '';
?>
<section class="au" data-auth="signin">
  <?= Lorcove\Core\View::partial('partials/auth-show', ['mode' => 'signin']) ?>
  <div class="au-side">
    <div class="au-card">
      <nav class="au-switch" aria-label="Account">
        <a href="<?= e(url('/signin' . $q)) ?>" aria-current="page">Sign in</a>
        <a href="<?= e(url('/signup' . $q)) ?>">Create account</a>
        <i class="au-pill" aria-hidden="true"></i>
      </nav>
      <header class="au-head">
        <h1>Welcome back</h1>
        <p>Your greetings, invitations and their replies are waiting.</p>
      </header>
      <?php if (!empty($errors['form'])): ?><div class="form-summary" role="alert" tabindex="-1" data-autofocus><?= e($errors['form']) ?></div><?php endif ?>
      <?php if ($google): ?><div id="g-signin" data-next="<?= e($next) ?>"></div><p class="err" data-google-error role="alert" hidden></p><div class="divider">or with email</div><?php endif ?>
      <form class="au-form" method="post" action="<?= e(url('/signin')) ?>" novalidate data-au-form><?= csrf_field() ?><input type="hidden" name="next" value="<?= e($next) ?>">
        <div class="au-field"><input id="email" name="email" type="email" autocomplete="email" required placeholder=" " value="<?= e($old['email'] ?? '') ?>"><label for="email">Email</label><?= icon('mail', 20) ?></div>
        <div class="au-field"><input id="password" name="password" type="password" autocomplete="current-password" required placeholder=" "><label for="password">Password</label><?= icon('lock', 20) ?><button class="au-eye" type="button" aria-label="Show the password" aria-pressed="false" aria-controls="password" data-eye><?= icon('visible', 20) ?></button></div>
        <p class="au-forgot"><a href="<?= e(url('/forgot')) ?>">Forgot your password?</a></p>
        <button class="btn block lg au-go" type="submit"><span>Sign in</span><?= icon('arrow', 20, 'ic go') ?></button>
      </form>
      <p class="au-trust"><?= icon('lock', 16) ?>Only you see your pages and their replies.</p>
    </div>
  </div>
</section>
