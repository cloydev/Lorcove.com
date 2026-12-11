<?php
/** @var array $p (Projects::view) @var array $def @var ?array $answers (a Fun page: what they chose) @var ?array $rsvps @var ?array $rsvpStats @var int $publications @var bool $canExport @var array $state */
$l = $p['link']; $open = $l && $l['open'];
$date = fn(?string $iso, string $f = 'M j, Y') => $iso ? (new DateTimeImmutable($iso))->setTimezone(new DateTimeZone('Asia/Manila'))->format($f) : '';
?>
<div class="wrap page">
  <a class="link" href="<?= e(url('/studio')) ?>"><?= icon('back', 20) ?>My studio</a>
  <div class="st-head"><div><h1><?= e($p['title']) ?></h1><p class="muted"><?= e($def['name']) ?>, saved <?= e($date($p['savedAt'], 'M j, Y g:i A')) ?></p></div>
    <div class="row-do"><a class="btn" href="<?= e(url('/edit/' . $p['id'])) ?>"><?= icon($p['readOnly'] ? 'preview' : 'edit', 20) ?><?= $p['readOnly'] ? 'View' : 'Edit' ?></a><button class="btn secondary" type="button" data-duplicate="<?= e($p['id']) ?>"><?= icon('duplicate', 20) ?>Make a copy</button></div></div>
  <div class="two st-two">
    <section class="panel-card stack">
      <h2>Your link</h2>
      <?php if ($l): ?>
        <span class="status <?= $open ? 'live' : 'off' ?>"><?= $open ? ($p['unpublishedChanges'] ? 'Live, with changes to publish' : 'Live') : ($l['status'] === 'unpublished' ? 'Offline' : e(ucfirst($l['status']))) ?></span>
        <div class="linkbox"><?= e(preg_replace('#^https?://#', '', $l['url'])) ?></div><input class="sr-only" value="<?= e($l['url']) ?>" readonly tabindex="-1" aria-hidden="true" data-url-input>
        <div class="row-do"><?php if ($open): ?><button class="btn" type="button" data-copy="<?= e($l['url']) ?>"><?= icon('copy', 20) ?>Copy link</button><button class="btn secondary" type="button" data-share="<?= e($l['url']) ?>"><?= icon('share', 20) ?>Share</button><a class="btn secondary" href="<?= e($l['url']) ?>" target="_blank" rel="noopener"><?= icon('external', 20) ?>Open it</a><?php else: ?><a class="btn" href="<?= e(url('/edit/' . $p['id'])) ?>">Put it back online</a><?php endif ?></div>
        <dl class="kv"><dt>First published</dt><dd><?= e($date($l['firstPublishedAt'])) ?></dd><dt>Online until</dt><dd><?= $l['hostingEndsAt'] ? e($date($l['hostingEndsAt'])) : 'No end date' ?></dd><dt>Short link</dt><dd><?= e(preg_replace('#^https?://#', '', $l['opaqueUrl'])) ?></dd><dt>Published</dt><dd><?= $publications ?> <?= $publications === 1 ? 'time' : 'times' ?></dd></dl>
      <?php else: ?><p class="muted">Not published yet. Open the editor and choose Publish when you are ready.</p><?php endif ?>
      <div class="row-do st-danger"><?php if ($open): ?><button class="btn sm ghost" type="button" data-unpublish="<?= e($p['id']) ?>"><?= icon('hidden', 18) ?>Take it offline</button><?php endif ?><button class="btn sm ghost" type="button" data-delete="<?= e($p['id']) ?>"><?= icon('remove', 18) ?>Delete</button></div>
    </section>
    <?php if ($answers !== null): ?><section class="panel-card stack" id="answers">
      <div class="st-head slim"><h2>What they chose</h2></div>
      <?php if (!$answers): ?><p class="muted">Nobody has played it yet. When they do, what they chose shows up here and in your email. Only you see it.</p>
      <?php else: ?><ul class="st-answers"><?php foreach ($answers as $a): ?>
        <li><p><b><?= e($a['summary']) ?></b><span class="muted"><?= e($date($a['at'], 'M j, Y g:i A')) ?></span></p><button class="icon-btn" type="button" aria-label="Delete this answer" data-del-answer="<?= e($a['id']) ?>" data-project="<?= e($p['id']) ?>"><?= icon('remove', 20) ?></button></li><?php endforeach ?></ul><?php endif ?>
    </section><?php endif ?>
    <?php if ($rsvps !== null): ?><section class="panel-card stack" id="rsvps">
      <div class="st-head slim"><h2>Replies</h2><?php if ($canExport): ?><a class="btn sm secondary" href="<?= e(url('/studio/projects/' . $p['id'] . '/rsvps.csv')) ?>"><?= icon('download', 18) ?>Spreadsheet</a><?php endif ?></div>
      <div class="counts"><p><b><?= (int) $rsvpStats['guests'] ?></b>guests coming</p><p><b><?= (int) $rsvpStats['yes'] ?></b>said yes</p><p><b><?= (int) $rsvpStats['no'] ?></b>said no</p></div>
      <?php if (!$rsvps): ?><p class="muted">No replies yet. Guests reply on your invitation; only you see this list.</p>
      <?php else: ?><div class="table-wrap"><table class="list"><thead><tr><th>Name</th><th>Reply</th><th>Guests</th><th>Message</th><th><span class="sr-only">Delete</span></th></tr></thead><tbody><?php foreach ($rsvps as $r): ?>
        <tr><td><?= e($r['name']) ?><?php if ($r['contact']): ?><br><span class="muted"><?= e($r['contact']) ?></span><?php endif ?></td><td><span class="status <?= $r['attending'] === 'yes' ? 'live' : 'off' ?>"><?= $r['attending'] === 'yes' ? 'Coming' : 'Not coming' ?></span></td><td><?= (int) $r['partySize'] ?></td><td><?= e((string) $r['message']) ?></td><td><button class="icon-btn" type="button" aria-label="Delete the reply from <?= e($r['name']) ?>" data-del-rsvp="<?= e($r['id']) ?>" data-project="<?= e($p['id']) ?>"><?= icon('remove', 20) ?></button></td></tr><?php endforeach ?></tbody></table></div><?php endif ?>
      <?php if (!$canExport): ?><p class="hint"><?= icon('lock', 16) ?> The spreadsheet is part of Studio.</p><?php endif ?>
    </section><?php endif ?>
  </div>
</div>
