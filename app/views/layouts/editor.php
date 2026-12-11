<?php
/** @var Lorcove\Core\PageMeta $page @var string $content */
?><!doctype html>
<html lang="en" data-base="<?= e(Lorcove\Core\Url::base()) ?>">
<head>
<?= Lorcove\Core\View::partial('partials/head', ['page' => $page]) ?>
</head>
<body class="<?= e($page->bodyClass) ?>">
<a class="skip" href="#ed-main">Skip to the editor</a>
<?= $content ?>
<?php foreach ($page->data as $id => $data) echo json_script($id, $data), "\n"; ?>
</body>
</html>
