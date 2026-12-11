<?php
/** @var Lorcove\Core\PageMeta $page @var string $content */
?><!doctype html>
<html lang="en" data-base="<?= e(Lorcove\Core\Url::base()) ?>">
<head>
<?= Lorcove\Core\View::partial('partials/head', ['page' => $page]) ?>
<?php if ($page->intro): ?><script src="<?= e(asset('js/intro-gate.js')) ?>"></script><?php endif ?>
</head>
<body class="<?= e($page->bodyClass) ?>">
<?php if ($page->intro) echo Lorcove\Core\View::partial('partials/intro'); ?>
<a class="skip" href="#main">Skip to content</a>
<?= Lorcove\Core\View::partial('partials/header', ['page' => $page]) ?>
<main id="main" tabindex="-1">
<?= $content ?>
</main>
<?= Lorcove\Core\View::partial('partials/footer', ['page' => $page]) ?>
<?php foreach ($page->data as $id => $data) echo json_script($id, $data), "\n"; ?>
</body>
</html>
