<?php /** @var array $old @var bool $sent */ ?>
<section class="au" data-auth="forgot">
  <?= Lorcove\Core\View::partial('partials/auth-show', ['mode' => 'forgot']) ?>
  <div class="au-side">
    <div class="au-card">
      <header class="au-head">
        <div class="au-badge" aria-hidden="true"><?= icon('mail', 26) ?></div>
        <h1>Reset your password</h1>
        <?php if (empty($sent)): ?><p>Type the email of your account and we will send you a link.</p><?php endif ?>
      </header>
      <?php if (!empty($sent)): ?>
        <div class="notice ok" role="status">If an account uses <?= e($old['email'] ?? 'that address') ?>, a link is on its way. It works once, for 60 minutes.</div>
      <?php else: ?>
        <form class="au-form" method="post" action="<?= e(url('/forgot')) ?>" data-au-form><?= csrf_field() ?>
          <div class="au-field"><input id="email" name="email" type="email" autocomplete="email" required placeholder=" "><label for="email">Email</label><?= icon('mail', 20) ?></div>
          <button class="btn block lg au-go" type="submit"><span>Send the link</span><?= icon('send', 20, 'ic go') ?></button>
        </form>
      <?php endif ?>
      <p class="au-back"><a href="<?= e(url('/signin')) ?>"><?= icon('back', 18) ?>Back to sign in</a></p>
    </div>
  </div>
</section>
