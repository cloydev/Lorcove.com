<?php
/** @var string $reason @var ?array $occ */
[$title, $text] = [
    'missing' => ['We could not find this page', 'The link may be mistyped. Ask the person who sent it for the latest one.'],
    'unpublished' => ['This page is taking a break', 'Its maker took it offline for now. If you expected it, ask them to put it back.'],
    'expired' => ['This page has ended', 'Its time online is over. The maker still has their copy in Lorcove.'],
    'revoked' => ['This page was removed', 'If you think this is a mistake, write to contact@lorcove.com.'],
][$reason] ?? ['This page is not available', 'Please check with the person who shared it.'];
?>
<main class="g-lost">
  <img src="<?= e(asset('brand/mark-256.webp')) ?>" alt="Lorcove" width="118" height="152">
  <h1><?= e($title) ?></h1>
  <p><?= str_replace('contact@lorcove.com', '<a href="mailto:contact@lorcove.com">contact@lorcove.com</a>', e($text)) ?></p>
  <a class="go" href="<?= e($occ ? module_url($occ['key']) : url('/')) ?>">Make your own</a>
</main>
