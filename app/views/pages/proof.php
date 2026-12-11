<?php /** @var array $proof @var array $def @var string $token @var bool $decided */ ?>
<div class="wrap page two proof">
  <div class="proof-frame"><div class="g-root g-flow" data-proof-root><section class="stage framed" data-proof-stage data-state="closed"></section><div class="g-sections"><div class="g-col" data-proof-blocks></div></div></div></div>
  <div class="panel-card stack stick">
    <div><h1><?= e($def['name']) ?></h1><p class="muted">Version <?= (int) $proof['revision'] ?>, only for you. This link works until <?= e(fmt_date($proof['expires_at'], 'Asia/Manila', 'F j, Y')) ?>. It is not the published page.</p></div>
    <?php if ($decided): ?>
      <div class="notice ok"><p>You <?= $proof['decision'] === 'accepted' ? 'approved this' : 'asked for changes' ?> on <?= e(fmt_date($proof['decided_at'], 'Asia/Manila', 'F j, Y g:i A')) ?>.</p></div>
      <?php if ($proof['decision_note']): ?><blockquote><?= e($proof['decision_note']) ?></blockquote><?php endif ?>
      <p class="muted">We will write to you. It goes live only after we have agreed on it together.</p>
    <?php else: ?>
      <p>Play it, scroll through it, then tell us what you think.</p>
      <form method="post" action="<?= e(url('/proof/' . $token)) ?>"><?= csrf_field() ?><div class="field"><label for="note">Notes for us</label><textarea id="note" name="note" rows="4" maxlength="2000" placeholder="For example: make the names a little larger"></textarea></div>
        <div class="row-do"><button class="btn" type="submit" name="decision" value="accept"><?= icon('check', 20) ?>I approve</button><button class="btn secondary" type="submit" name="decision" value="changes">Ask for changes</button></div></form>
    <?php endif ?>
  </div>
</div>
