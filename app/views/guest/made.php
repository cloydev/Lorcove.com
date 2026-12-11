<?php
/**
 * The answer to "Create" when the browser sends the plain form (no JavaScript). With JavaScript the same result
 * appears inside the page instead (quick.js). @var string $url @var string $kind @var string $openUrl @var ?string $editUrl @var ?string $studioUrl
 */
?>
<section class="auth"><div class="panel-card mk-done">
  <p class="mk-ok"><?= icon('check', 22) ?>Ready to send</p>
  <h1>Your link is live</h1>
  <p class="mk-lead">Copy it and paste it in Messenger, Viber or any chat.</p>
  <p class="mk-link linkbox"><span><?= e($url) ?></span></p>
  <p><a class="btn block" href="<?= e($url) ?>">Open it</a></p>
  <?php if ($kind === 'invitation'): ?><p class="mk-next"><?= icon('calendar', 22) ?><span>Your guests still need the date and the place. <a href="<?= e($openUrl) ?>">Add them now</a></span></p><?php endif ?>
  <?php if ($editUrl): ?><div class="mk-key"><p><b>Your private link.</b> Keep it to change or delete this page later. Do not send it to anyone.</p><div class="key"><input readonly value="<?= e($editUrl) ?>" aria-label="Private edit link"></div></div>
  <?php elseif ($studioUrl): ?><p class="mk-fine">It is saved in <a href="<?= e($studioUrl) ?>">My studio</a>.</p><?php endif ?>
</div></section>
