<?php
/** @var array $projects @var array $state @var array $quota @var array $requests @var string $tab @var ?array $sponsor @var array $user */
$drafts = array_values(array_filter($projects, fn($p) => !($p['link']['open'] ?? false))); $live = array_values(array_filter($projects, fn($p) => $p['link']['open'] ?? false));
$show = $tab === 'drafts' ? $drafts : ($tab === 'published' ? $live : $projects);
$date = fn(?string $iso) => $iso ? (new DateTimeImmutable($iso))->setTimezone(new DateTimeZone('Asia/Manila'))->format('M j, Y') : '';
?>
<div class="wrap page">
  <div class="st-head"><h1>Hello, <?= e(Lorcove\Domain\Users::publicView($user)['name']) ?></h1><a class="btn" href="<?= e(url('/templates')) ?>"><?= icon('plus', 22) ?>Make something new</a></div>
  <div data-claim hidden class="notice st-claim"><?= icon('link', 22) ?><span data-claim-text></span><button class="btn sm" type="button" data-claim-go>Move them here</button></div>
  <div class="st-plan">
    <span class="tier <?= e($state['tier']) ?>"><?= e(ucfirst($state['tier'])) ?></span>
    <?php if ($state['tier'] !== 'free' && $state['endsAt']): ?><p>Your access ends on <b><?= e($date($state['endsAt'])) ?></b>.</p>
    <?php elseif ($state['expired']): ?><p><?= e(ucfirst($state['expired']['tier'])) ?> ended on <?= e($date($state['expired']['endedAt'])) ?>. Your links stay live. Premium drafts can be read, not changed.</p><a class="btn sm secondary" href="<?= e(url('/pricing')) ?>">See plans</a>
    <?php else: ?><p>Every design is yours to use.</p><a class="btn sm secondary" href="<?= e(url('/pricing')) ?>">See plans</a><?php endif ?>
    <?php if ($quota['max'] > 0): ?><span class="meter" style="--p:<?= min(100, round($quota['used'] / $quota['max'] * 100)) ?>%"><i></i><?= round($quota['used'] / 1048576, 1) ?> of <?= (int) round($quota['max'] / 1048576) ?> MB used</span><?php endif ?>
    <a class="link" href="<?= e(url('/studio/account')) ?>"><?= icon('account', 20) ?>Account</a>
  </div>
  <?php if ($projects): ?><nav class="chips" aria-label="Show"><?php foreach ([['', 'all', 'All', $projects], ['?tab=published', 'published', 'Live', $live], ['?tab=drafts', 'drafts', 'Drafts and offline', $drafts]] as [$q, $key, $label, $set]): ?><a class="chip" href="<?= e(url('/studio' . $q)) ?>"<?= $tab === $key ? ' aria-current="true"' : '' ?>><?= e($label) ?> <small><?= count($set) ?></small></a><?php endforeach ?></nav><?php endif ?>
  <?php if (!$show): ?>
    <div class="empty"><img src="<?= e(asset('brand/mark-256.webp')) ?>" alt="" width="90" height="116"><h2><?= $projects ? 'Nothing here' : 'Make your first one' ?></h2><p>Pick a design, put your name on it and send the link. It takes a minute.</p><a class="btn" href="<?= e(url('/templates')) ?>">Browse templates</a></div>
  <?php else: ?>
    <div class="projects"><?php foreach ($show as $p): $l = $p['link']; $open = $l && $l['open']; ?>
      <article class="pcard" data-project="<?= e($p['id']) ?>">
        <a class="pcard-art" href="<?= e(url('/studio/projects/' . $p['id'])) ?>" tabindex="-1" aria-hidden="true"><img src="<?= e($p['poster']) ?>" alt="" width="104" height="130" loading="lazy"></a>
        <div><h2><a href="<?= e(url('/studio/projects/' . $p['id'])) ?>"><?= e($p['title']) ?></a></h2>
          <?php if ($open): ?><span class="status live"><?= $p['unpublishedChanges'] ? 'Live, with changes to publish' : 'Live' ?></span><?php elseif ($l && $l['status'] !== 'live'): ?><span class="status off"><?= $l['status'] === 'unpublished' ? 'Offline' : ucfirst(e($l['status'])) ?></span><?php else: ?><span class="status">Draft</span><?php endif ?>
          <p class="sub"><?= $open && $l['hostingEndsAt'] ? 'Online until ' . e($date($l['hostingEndsAt'])) : 'Saved ' . e($date($p['savedAt'])) ?><?= $p['readOnly'] ? ' · read only' : '' ?></p>
          <div class="acts"><?php if ($open): ?><button class="btn sm" type="button" data-copy="<?= e($l['url']) ?>"><?= icon('copy', 18) ?>Copy link</button><a class="btn sm secondary" href="<?= e(url('/edit/' . $p['id'])) ?>"><?= $p['readOnly'] ? 'View' : 'Edit' ?></a><?php else: ?><a class="btn sm" href="<?= e(url('/edit/' . $p['id'])) ?>"><?= $p['readOnly'] ? 'View' : 'Continue' ?></a><?php endif ?></div></div>
      </article><?php endforeach ?></div>
  <?php endif ?>
  <?php if ($requests): ?><section class="after"><h2>Your requests</h2><div class="table-wrap"><table class="list"><tbody><?php foreach ($requests as $rq): ?><tr><td><?= e(ucfirst(strtok($rq['plan_id'], '-'))) ?></td><td><?= e(ucfirst($rq['status'])) ?></td><td><?= e(fmt_date($rq['created_at'])) ?></td></tr><?php endforeach ?></tbody></table></div></section><?php endif ?>
  <?php if ($sponsor): ?><p class="after st-sponsor"><a href="<?= e($sponsor['url']) ?>" rel="sponsored noopener" target="_blank" data-sponsor="<?= (int) $sponsor['id'] ?>" data-placement="studio"><img src="<?= e($sponsor['logo']) ?>" alt="" width="24" height="24" loading="lazy">The Lorcove beta is sponsored by WaizEarn.com</a></p><?php endif ?>
</div>
