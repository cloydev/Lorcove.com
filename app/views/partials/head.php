<?php
/** @var Lorcove\Core\PageMeta $page */
use Lorcove\Core\Url;
$canonical = $page->canonical;
$ogTitle = $page->ogTitle ?? $page->title;
$ogDesc = $page->ogDescription ?? $page->description;
?>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title><?= e($page->title) ?></title>
<meta name="description" content="<?= e($page->description) ?>">
<?php if ($page->noindex): ?><meta name="robots" content="noindex, nofollow"><?php endif ?>
<?php if ($canonical): ?><link rel="canonical" href="<?= e($canonical) ?>"><?php endif ?>
<meta name="theme-color" content="<?= e($page->themeColor) ?>">
<?php if (!$page->module): /* guest pages on occasion hosts stay cookie-free; their forms use signed tokens */ ?><meta name="csrf-token" content="<?= e(csrf_token()) ?>"><?php endif ?>
<?php if (!$page->module) { try { $monetag = Lorcove\Domain\Unlock::settings()['meta']; } catch (Throwable) { $monetag = ''; } if ($monetag !== '') echo '<meta name="monetag" content="' . e($monetag) . '">', "\n"; /* Monetag's site verification, when the owner pasted its code */ } ?>
<meta property="og:site_name" content="Lorcove">
<meta property="og:type" content="<?= e($page->ogType) ?>">
<meta property="og:title" content="<?= e($ogTitle) ?>">
<meta property="og:description" content="<?= e($ogDesc) ?>">
<?php if ($canonical): ?><meta property="og:url" content="<?= e($canonical) ?>"><?php endif ?>
<?php if ($page->ogImage): ?>
<meta property="og:image" content="<?= e($page->ogImage) ?>">
<?php if ($page->ogImageWidth): ?><meta property="og:image:width" content="<?= (int) $page->ogImageWidth ?>"><meta property="og:image:height" content="<?= (int) $page->ogImageHeight ?>"><?php endif ?>
<meta name="twitter:card" content="summary_large_image">
<?php endif ?>
<link rel="icon" href="<?= e(asset('brand/favicon-32.png')) ?>" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="<?= e(asset('brand/icon-180.png')) ?>">
<link rel="preload" href="<?= e(asset('fonts/google-sans-flex.woff2')) ?>" as="font" type="font/woff2" crossorigin>
<script src="<?= e(asset('js/compat.js')) ?>" defer></script><?php /* older phones: units and functions they lack; modern browsers leave at once */ ?>
<?php if (!$page->module): ?><link rel="manifest" href="<?= e(Url::base()) ?>/manifest.webmanifest"><?php endif ?>
<?php foreach ($page->preloads as $pl): ?>
<link rel="preload" href="<?= e($pl['href']) ?>" as="<?= e($pl['as']) ?>"<?= isset($pl['type']) ? ' type="' . e($pl['type']) . '"' : '' ?><?= isset($pl['media']) ? ' media="' . e($pl['media']) . '"' : '' ?><?= isset($pl['imagesrcset']) ? ' imagesrcset="' . e($pl['imagesrcset']) . '"' : '' ?><?= isset($pl['imagesizes']) ? ' imagesizes="' . e($pl['imagesizes']) . '"' : '' ?><?= isset($pl['fetchpriority']) ? ' fetchpriority="' . e($pl['fetchpriority']) . '"' : '' ?><?= ($pl['as'] ?? '') === 'font' ? ' crossorigin' : '' ?>>
<?php endforeach ?>
<?php foreach ($page->styles as $css): ?>
<link rel="stylesheet" href="<?= e(asset($css)) ?>">
<?php endforeach ?>
<?php foreach ($page->scripts as $js): ?>
<script type="module" src="<?= e(asset($js)) ?>"></script>
<?php endforeach ?>
<?php foreach (Lorcove\Core\Assets::modules($page->scripts) as $js): ?>
<link rel="modulepreload" href="<?= e(asset($js)) ?>">
<?php endforeach ?>
<?php if ($page->googleSignIn): ?><script src="https://accounts.google.com/gsi/client?hl=en" async></script><?php endif ?>
<?php foreach ($page->extraHead as $line) echo $line, "\n"; ?>
