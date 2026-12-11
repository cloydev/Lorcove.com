<?php
/** @var array $u @var array $state @var array $grants @var array $media @var array $quota @var bool $google */
$date = fn(?string $s) => $s ? fmt_date($s, 'Asia/Manila', 'M j, Y') : '';
?>
<div class="wrap page">
  <a class="link" href="<?= e(url('/studio')) ?>"><?= icon('back', 20) ?>My studio</a>
  <div class="st-head"><h1>Account</h1><form method="post" action="<?= e(url('/signout')) ?>"><?= csrf_field() ?><button class="btn secondary" type="submit">Sign out</button></form></div>
  <div class="two st-two">
    <section class="panel-card stack"><h2>You</h2>
      <dl class="kv"><dt>Name</dt><dd><?= e($u['display_name']) ?></dd><dt>Email</dt><dd><?= e($u['email']) ?> <span class="status <?= $u['email_verified_at'] ? 'live' : 'off' ?>"><?= $u['email_verified_at'] ? 'Confirmed' : 'Not confirmed' ?></span></dd><dt>Google</dt><dd><?= $u['google_sub'] ? 'Connected' : ($google ? 'Not connected' : 'Not available') ?></dd></dl>
      <?php if (!$u['email_verified_at']): ?><p><button class="btn sm" type="button" data-resend>Send the confirmation email</button></p><?php endif ?>
      <?php if ($google && !$u['google_sub']): ?><div><p class="muted">Connect Google to sign in with one tap.</p><div id="g-signin" data-text="continue_with" data-next="/studio/account"></div><p class="err" data-google-error role="alert" hidden></p></div><?php endif ?>
    </section>
    <section class="panel-card stack"><h2>Plan</h2>
      <p><span class="tier <?= e($state['tier']) ?>"><?= e(ucfirst($state['tier'])) ?></span><?php if ($state['endsAt']): ?> until <?= e(fmt_date(str_replace(['T', 'Z'], [' ', ''], $state['endsAt']))) ?><?php endif ?></p>
      <p class="muted">Paid plans are not open yet. In the beta, Premium and Studio come as access from our team. Nothing renews and nothing charges you.</p>
      <?php if ($grants): ?><div class="table-wrap"><table class="list"><thead><tr><th>Access</th><th>From</th><th>Ends</th></tr></thead><tbody><?php foreach ($grants as $g): ?><tr><td><?= e(ucfirst($g['tier'])) ?></td><td><?= e(['trial' => 'Free week', 'staff' => 'Lorcove team'][$g['source']] ?? ucfirst($g['source'])) ?></td><td><?= e($date($g['ends_at'])) ?><?= $g['revoked_at'] ? ' (stopped)' : '' ?></td></tr><?php endforeach ?></tbody></table></div><?php endif ?>
      <p><a class="btn sm secondary" href="<?= e(url('/pricing')) ?>">See plans</a></p>
    </section>
  </div>
  <section class="panel-card stack after"><div class="st-head slim"><h2>Your photos, video and music</h2><span class="meter" style="--p:<?= $quota['max'] > 0 ? min(100, round($quota['used'] / $quota['max'] * 100)) : 0 ?>%"><i></i><?= round($quota['used'] / 1048576, 1) ?> of <?= (int) round($quota['max'] / 1048576) ?> MB used</span></div>
    <?php if (!$media): ?><p class="muted">What you add in the editor appears here.</p>
    <?php else: ?><div class="uploads"><?php foreach ($media as $m): ?><div data-media="<?= e($m['id']) ?>"><?php if ($m['kind'] === 'image'): ?><img src="<?= e($m['thumb']) ?>" alt="" loading="lazy"><?php else: ?><span><?= icon($m['kind'] === 'video' ? 'video' : 'music', 34) ?></span><?php endif ?><?php if ($m['inUse']): ?><small>In use</small><?php else: ?><button class="icon-btn" type="button" aria-label="Delete this upload" data-del-media="<?= e($m['id']) ?>"><?= icon('remove', 18) ?></button><?php endif ?></div><?php endforeach ?></div><?php endif ?>
  </section>
</div>
