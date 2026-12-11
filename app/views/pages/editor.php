<?php /** @var array $def @var array $occ @var ?array $play (a Fun page: cast, photos) @var Lorcove\Core\PageMeta $page */ ?>
<div class="ed" id="ed-main" data-template="<?= e($def['id']) ?>">
  <header class="ed-top">
    <a class="ed-back" href="<?= e(url('/templates')) ?>" aria-label="Back to the templates"><?= icon('back', 22) ?></a>
    <div class="ed-title"><strong><?= e($def['name']) ?></strong><span><?= e($occ['label']) ?> <?= e($occ['kind']) ?></span></div>
    <div class="ed-status" role="status" aria-live="polite" data-status></div>
    <div class="ed-actions">
      <button class="icon-btn" type="button" data-undo aria-label="Undo" disabled><?= icon('undo', 22) ?></button>
      <button class="icon-btn" type="button" data-redo aria-label="Redo" disabled><?= icon('redo', 22) ?></button>
      <button class="btn sm ghost ed-hide-sm" type="button" data-save hidden><?= icon('save', 20) ?>Save</button>
      <button class="btn sm secondary ed-hide-sm" type="button" data-preview><?= icon('preview', 20) ?>Preview</button>
      <button class="btn sm ed-hide-sm" type="button" data-publish>Publish</button>
    </div>
  </header>
  <div class="ed-notices"><div class="ed-notice" data-notice hidden></div></div>
  <div class="ed-body">
    <aside class="ed-inspector" id="ed-inspector" aria-label="Edit your <?= e($occ['kind']) ?>">
      <div class="ed-sheet-handle" aria-hidden="true"></div>
      <div class="ed-sheet-head"><h2>Edit</h2><button class="icon-btn" type="button" data-close-sheet aria-label="Close the panel"><?= icon('close', 22) ?></button></div>
      <div class="ed-tabs" role="tablist" aria-label="What to edit" data-tabs></div>
      <div class="ed-panels" data-panels><p class="muted">Loading the editor…</p></div>
    </aside>
    <section class="ed-stage-wrap" aria-label="Live preview">
      <?php if ($play): $game = $def['play']['game']; ?>
      <div class="ed-device" data-device="phone"><div class="ed-screen" data-screen>
        <div class="pl-root pl-<?= e($game) ?>" id="play" data-root data-state="cover" data-game="<?= e($game) ?>">
          <?= Lorcove\Core\View::partial('guest/play-cover', ['def' => $def, 'cast' => $play['cast'], 'photos' => $play['photos']]) ?>
          <div class="pl-stage"></div>
          <div class="pl-fx" aria-hidden="true"></div>
          <div class="pl-end" hidden><div class="pl-row"><button class="pl-btn ghost" type="button" data-again><span>Play again</span></button></div></div>
        </div>
      </div></div>
      <div class="ed-stage-tools" role="toolbar" aria-label="Preview controls">
        <button class="chip" type="button" data-play><?= icon('play', 20) ?>Play it</button>
        <button class="chip" type="button" data-pose>Show the cover</button>
        <button class="chip" type="button" data-device-toggle hidden>Desktop</button>
      <?php else: ?>
      <div class="ed-device" data-device="phone"><div class="ed-screen" data-screen><div class="g-root g-flow" data-root>
        <section class="stage framed" data-stage data-state="settled" aria-label="<?= e($def['art']['alt']) ?>"><div class="scene"><img class="poster" src="<?= e(art($def['art']['dir'] . '/still--portrait--720.webp')) ?>" alt="" decoding="async"></div></section>
        <div class="g-sections"><div class="g-col" data-blocks></div></div>
      </div></div></div>
      <div class="ed-stage-tools" role="toolbar" aria-label="Preview controls">
        <button class="chip" type="button" data-play><?= icon('play', 20) ?>Play</button>
        <button class="chip" type="button" data-pose aria-pressed="false">Show closed</button>
        <button class="chip ed-hide-sm" type="button" data-device-toggle aria-pressed="false"><?= icon('desktop', 20) ?>Desktop</button>
      <?php endif ?>
        <button class="chip" type="button" data-music hidden><?= icon('music', 20) ?><span>Play music</span></button>
      </div>
    </section>
  </div>
  <nav class="ed-mobilebar" aria-label="Editor actions">
    <button type="button" data-open-sheet aria-controls="ed-inspector" aria-expanded="false"><?= icon('edit', 22) ?><span>Edit</span></button>
    <button type="button" data-preview><?= icon('preview', 22) ?><span>Preview</span></button>
    <button type="button" data-publish class="primary"><span>Publish</span></button>
  </nav>
</div>
<noscript><div class="notice warn">The editor needs JavaScript. You can still browse templates and read published pages without it.</div></noscript>
