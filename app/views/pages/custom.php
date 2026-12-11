<?php
/** @var array $occasions @var array $errors @var array $old */
$v = fn($k) => e((string) ($old[$k] ?? ''));
$err = fn($k) => !empty($errors[$k]) ? '<p class="err" id="' . e($k) . '-err">' . icon('alert', 18) . e($errors[$k]) . '</p>' : '';
$inv = fn($k) => !empty($errors[$k]) ? ' aria-invalid="true" aria-describedby="' . e($k) . '-err"' : '';
$labels = ['name' => 'Your name', 'email' => 'Email', 'occasion' => 'Occasion', 'event_date' => 'Event date', 'direction' => 'Your ideas', 'consent' => 'Consent', 'files' => 'Files', 'form' => 'Form'];
?>
<div class="wrap page two wide-left">
  <div class="stick">
    <h1>One of a kind, <span class="shine">just for you.</span></h1>
    <p class="lede">For the day that deserves its own film, its own music and its own link. We design it with you and keep it online for a full year.</p>
    <ul class="marks">
      <li><?= icon('inquiry', 22) ?><div><b>Tell us the story</b><span>Names, date, colors, and photos you love.</span></div></li>
      <li><?= icon('mail', 22) ?><div><b>Get an idea and a price</b><span>By email, usually within two working days.</span></div></li>
      <li><?= icon('preview', 22) ?><div><b>See it first</b><span>You get a private link and say yes before anyone else sees it.</span></div></li>
      <li><?= icon('calendar', 22) ?><div><b>One year online</b><span>Counted from the day it goes live. You can renew it.</span></div></li>
    </ul>
    <p>Rather write to us? <a href="mailto:contact@lorcove.com">contact@lorcove.com</a></p>
  </div>
  <div class="panel-card" id="request">
    <h2>Ask for a custom design</h2>
    <?php if ($errors): ?><div class="form-summary" role="alert" tabindex="-1" data-autofocus><?= !empty($errors['form']) ? e($errors['form']) : 'Please check:' ?><?php if (empty($errors['form'])): ?><ul><?php foreach ($errors as $k => $msg): ?><li><a href="#f-<?= e($k) ?>"><?= e($labels[$k] ?? $k) ?></a>: <?= e($msg) ?></li><?php endforeach ?></ul><?php endif ?></div><?php endif ?>
    <form method="post" action="<?= e(url('/custom')) ?>" enctype="multipart/form-data" novalidate data-inquiry>
      <?= csrf_field() ?><input type="hidden" name="submit_key" value="<?= e((string) ($old['submit_key'] ?? Lorcove\Core\Crypto::token(12))) ?>">
      <div class="field"><label for="f-name">Your name</label><input id="f-name" name="name" autocomplete="name" required value="<?= $v('name') ?>"<?= $inv('name') ?>><?= $err('name') ?></div>
      <div class="field"><label for="f-email">Email for our reply</label><input id="f-email" name="email" type="email" autocomplete="email" required value="<?= $v('email') ?>"<?= $inv('email') ?>><?= $err('email') ?></div>
      <div class="field"><label for="f-occasion">Occasion</label><select id="f-occasion" name="occasion" required<?= $inv('occasion') ?>><option value="">Choose one</option><?php foreach (array_merge(array_column($occasions, 'label'), ['Debut', 'Anniversary', 'Graduation', 'Corporate event', 'Something else']) as $o): ?><option<?= ($old['occasion'] ?? '') === $o ? ' selected' : '' ?>><?= e($o) ?></option><?php endforeach ?></select><?= $err('occasion') ?></div>
      <div class="field"><label for="f-direction">Your ideas</label><textarea id="f-direction" name="direction" rows="5" required placeholder="Colors, mood, music, and how you will share it"<?= $inv('direction') ?>><?= $v('direction') ?></textarea><?= $err('direction') ?></div>
      <details class="more"<?= ($old['event_date'] ?? '') . ($old['phone'] ?? '') . ($old['budget'] ?? '') !== '' || isset($errors['event_date']) || isset($errors['files']) ? ' open' : '' ?>><summary>Add a date, a budget or photos<?= icon('chevron', 18) ?></summary>
        <div class="field"><label for="f-event_date">Event date</label><input id="f-event_date" name="event_date" type="date" value="<?= $v('event_date') ?>"<?= $inv('event_date') ?>><?= $err('event_date') ?></div>
        <div class="field"><label for="f-phone">Mobile number</label><input id="f-phone" name="phone" type="tel" autocomplete="tel" value="<?= $v('phone') ?>"></div>
        <div class="field"><label for="f-budget">Budget</label><input id="f-budget" name="budget" placeholder="For example ₱8,000 or $150" value="<?= $v('budget') ?>"></div>
        <div class="field"><label for="f-files">Photos or a PDF</label><input id="f-files" name="files[]" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" multiple<?= $inv('files') ?>><span class="hint">Up to 3 files, 10 MB each.</span><?= $err('files') ?></div>
      </details>
      <label class="check" id="f-consent"><input type="checkbox" name="consent" value="1"<?= !empty($old['consent']) ? ' checked' : '' ?><?= $inv('consent') ?>><span>Lorcove may email me about this. See the <a href="<?= e(url('/privacy')) ?>">privacy notice</a>.</span></label><?= $err('consent') ?>
      <button class="btn block lg" type="submit">Send my request</button>
    </form>
  </div>
</div>
