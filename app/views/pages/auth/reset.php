<?php /** @var string $token @var array $errors */ ?>
<section class="au" data-auth="reset">
  <?= Lorcove\Core\View::partial('partials/auth-show', ['mode' => 'reset']) ?>
  <div class="au-side">
    <div class="au-card">
      <header class="au-head">
        <div class="au-badge" aria-hidden="true"><?= icon('lock', 26) ?></div>
        <h1>Choose a new password</h1>
        <p>Use at least 10 characters. You stay signed in on this device.</p>
      </header>
      <?php if (!empty($errors['form'])): ?><div class="form-summary" role="alert" tabindex="-1" data-autofocus><?= e($errors['form']) ?> <a href="<?= e(url('/forgot')) ?>">Ask for a new link</a></div><?php endif ?>
      <form class="au-form" method="post" action="<?= e(url('/reset/' . $token)) ?>" novalidate data-au-form><?= csrf_field() ?>
        <div class="au-field"><input id="password" name="password" type="password" autocomplete="new-password" minlength="10" required placeholder=" "<?= !empty($errors['password']) ? ' aria-invalid="true" aria-describedby="pw-err"' : ' aria-describedby="pw-meter"' ?>><label for="password">New password</label><?= icon('lock', 20) ?><button class="au-eye" type="button" aria-label="Show the password" aria-pressed="false" aria-controls="password" data-eye><?= icon('visible', 20) ?></button></div>
        <?php if (!empty($errors['password'])): ?><p class="err" id="pw-err"><?= icon('alert', 18) ?><?= e($errors['password']) ?></p><?php endif ?>
        <div class="au-meter" id="pw-meter" data-meter aria-live="polite"><i><b></b></i><i><b></b></i><i><b></b></i><i><b></b></i><span>At least 10 characters</span></div>
        <button class="btn block lg au-go" type="submit"><span>Save password</span><?= icon('check', 20, 'ic go') ?></button>
      </form>
    </div>
  </div>
</section>
