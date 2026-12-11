<?php
/**
 * What is under the stage. Mirrored by public/assets/js/renderer/content.js, which draws the same markup in the preview and the editor.
 * @var array $blocks @var array $def @var array $draft @var array $media @var ?array $link @var array $occ @var ?string $formToken @var array $story
 */
use Lorcove\Core\Url;
use Lorcove\Domain\GuestView;
use Lorcove\Domain\Story;
use Lorcove\Domain\Text;

$visible = fn(?string $section) => $section === null || ($draft['sections'][$section] ?? true);
$page = fn(array $b) => Story::attrs($story, $b) . ' data-kind="' . e($b['type']) . '"';
$mediaItem = function (?array $ref) use ($media) {
    if (!$ref || ($ref['source'] ?? 'none') === 'none') return null;
    return $ref['source'] === 'stock' ? ($media['stock'][$ref['id']] ?? null) : ($media['uploads'][$ref['id']] ?? null);
};
$figure = function (?array $item, ?array $ref, string $alt = '', string $sizes = '(min-width: 700px) 560px, 88vw') {
    if (!$item) return '';
    $pos = isset($ref['focal']) ? ($ref['focal'][0] * 100) . '% ' . ($ref['focal'][1] * 100) . '%' : '50% 50%';
    if ($item['kind'] === 'video') return '<figure class="g-figure"><video src="' . e($item['url']) . '"' . (!empty($item['poster']) ? ' poster="' . e($item['poster']) . '"' : '') . ' playsinline muted loop controls preload="none"' . (!empty($item['width']) && !empty($item['height']) ? ' width="' . (int) $item['width'] . '" height="' . (int) $item['height'] . '"' : '') . ' style="object-position:' . e($pos) . '" aria-label="' . e($alt ?: 'Video') . '"></video></figure>';
    return '<figure class="g-figure"><img src="' . e($item['url']) . '"' . (!empty($item['srcset']) ? ' srcset="' . e($item['srcset']) . '" sizes="' . e($sizes) . '"' : '') . ' alt="' . e($alt) . '" loading="lazy" decoding="async" style="object-position:' . e($pos) . '"' . (!empty($item['width']) ? ' width="' . (int) $item['width'] . '" height="' . (int) $item['height'] . '"' : '') . '></figure>';
};
$mapUrl = function (array $venue): ?string {
    if (!empty($venue['hidden']) || empty($venue['name'])) return null;
    return !empty($venue['map']) ? $venue['map'] : 'https://www.google.com/maps/search/?api=1&query=' . rawurlencode(trim($venue['name'] . ' ' . ($venue['address'] ?? '')));
};
$order = $draft['blockOrder'] ?? [];
$pos = fn(array $b) => ($i = array_search($b['id'] ?? '', $order, true)) === false ? 99 : $i;
if ($order && !isset($nested)) usort($blocks, fn($a, $b) => $pos($a) <=> $pos($b));
$icsUrl = $link ? Url::module($link['occasion'], '/' . Url::segment($link['slug']) . '/calendar.ics') : null;

foreach ($blocks as $b):
    if (!$visible($b['section'] ?? null)) continue;
    switch ($b['type']):

    case 'names': ?>
      <section class="g-card g-names"<?= $page($b) ?>>
        <?php if (!empty($b['kicker']) && ($k = Text::fill($def, $draft, $b['kicker'])) !== ''): ?><p class="g-lead"><?= e($k) ?></p><?php endif ?>
        <h2 class="g-title big"><?= e(Text::fill($def, $draft, $b['names'])) ?></h2>
        <?php if (!empty($b['sub'])): ?><p class="g-body"><?= e(Text::fill($def, $draft, $b['sub'])) ?></p><?php endif ?>
        <?php if (!empty($b['date']) && ($d = Text::fill($def, $draft, $b['date'], [], true)) !== ''): ?><p class="g-date"><?= e($d) ?></p><?php endif ?>
      </section>
    <?php break;

    case 'countdown':
      $cd = $draft['fields'][$b['field']] ?? null;
      $ct = GuestView::countdownText($cd);
      if (!$ct) break; ?>
      <section class="g-card g-count"<?= $page($b) ?> data-countdown data-utc="<?= e($cd['utc']) ?>" aria-live="off">
        <?php if (!$ct['passed']): ?>
          <p class="g-lead"><?= e(Text::fill($def, $draft, $b['kicker'] ?? 'Counting down')) ?></p>
          <div class="tiles" role="timer" aria-label="<?= e($ct['days'] . ' days to go') ?>">
            <div class="tile"><b data-u="d"><?= $ct['days'] ?></b><span>Days</span></div><div class="tile"><b data-u="h">--</b><span>Hours</span></div><div class="tile"><b data-u="m">--</b><span>Minutes</span></div><div class="tile"><b data-u="s">--</b><span>Seconds</span></div>
          </div>
          <p class="when"><?= e($ct['when']) ?>, <?= e($ct['zone']) ?> time</p>
        <?php endif ?>
        <p class="arrived" data-arrived<?= $ct['passed'] ? '' : ' hidden' ?>><?= e(Text::fill($def, $draft, $b['arrived'] ?? 'It is time!')) ?><?php if (!empty($b['arrivedNote'])): ?><small><?= e(Text::fill($def, $draft, $b['arrivedNote'])) ?></small><?php endif ?></p>
      </section>
    <?php break;

    case 'message':
      $body = Text::value($def, $draft, $b['body'] ?? '');
      $ref = isset($b['media']) && $visible($b['mediaSection'] ?? null) ? ($draft['fields'][$b['media']] ?? null) : null;
      $item = $mediaItem($ref);
      $title = Text::fill($def, $draft, $b['title'] ?? '');
      if ($title === '' && $body === '' && !$item) break;
      if ($title === '') $title = Text::fill($def, $draft, $b['kicker'] ?? ''); ?>
      <section class="g-card g-message"<?= $page($b) ?>>
        <?php if ($title !== ''): ?><h2 class="g-title"><?= e($title) ?></h2><?php endif ?>
        <?php if ($body !== ''): ?><p class="g-body"><?= e($body) ?></p><?php endif ?>
        <?= $figure($item, $ref, $b['mediaAlt'] ?? '') ?>
      </section>
    <?php break;

    case 'film': // a video or picture; renderer/story.js puts it inside the design's 3D scene (a storybook, a camera, a theatre …)
      $pick = fn(?string $f) => $f && (($r = $draft['fields'][$f] ?? null)['source'] ?? 'none') !== 'none' ? $r : null;
      $ref = $pick($b['field'] ?? null) ?? $pick($b['or'] ?? null);
      $item = $mediaItem($ref);
      $say = function (mixed $list) use ($def, $draft): string { foreach ((array) $list as $x) if (($t = Text::fill($def, $draft, $x, [], true)) !== '') return $t; return ''; };
      $lead = $say($b['lead'] ?? []); $words = Text::value($def, $draft, $b['words'] ?? '');
      if (!$item && $lead === '' && $words === '') break; ?>
      <section class="g-book"<?= $page($b) ?> aria-label="<?= e($b['alt'] ?? 'Video') ?>">
        <?= $figure($item, $ref, $b['alt'] ?? '') ?>
        <?php if ($lead !== ''): ?><h2 class="g-title"><?= e($lead) ?></h2><?php endif ?><?php if (!$item && $words !== ''): ?><p class="g-body"><?= e($words) ?></p><?php endif ?>
      </section>
    <?php break;

    case 'details':
      $rows = [];
      foreach ($b['items'] as $it) {
          $lines = [];
          if (!empty($it['event'])) { $ev = $draft['fields'][$it['event']] ?? null; if (!empty($ev['local'])) { $lines[] = Text::event($ev, 'date'); $lines[] = Text::event($ev, 'time'); } }
          $venue = !empty($it['venue']) ? ($draft['fields'][$it['venue']] ?? null) : null;
          if ($venue && empty($venue['hidden']) && !empty($venue['name'])) { $lines[] = $venue['name']; if (!empty($venue['address'])) $lines[] = $venue['address']; }
          if (!empty($it['text'])) { $t = Text::fill($def, $draft, $it['text'], [], true); if ($t !== '') $lines[] = $t; }
          if ($lines) $rows[] = ['it' => $it, 'lines' => $lines, 'map' => $venue ? $mapUrl($venue) : null];
      }
      if (!$rows) break; ?>
      <section class="g-card g-details"<?= $page($b) ?> id="details" aria-labelledby="details-title">
        <h2 class="g-title" id="details-title"><?= e($b['title'] ?? 'The details') ?></h2>
        <div class="g-event"><?php foreach ($rows as $r): ?>
          <div class="item"><span class="ico"><?= icon($r['it']['icon'] ?? 'calendar', 24) ?></span><div>
            <h3><?= e($r['it']['label']) ?></h3>
            <?php foreach ($r['lines'] as $ln): ?><p><?= e($ln) ?></p><?php endforeach ?>
            <?php if ($r['map']): ?><a class="g-btn" href="<?= e($r['map']) ?>" target="_blank" rel="noopener"><?= icon('venue', 20) ?>Open map</a><?php endif ?>
          </div></div>
        <?php endforeach ?></div>
        <?php if ($icsUrl && !empty($b['calendar'])): ?><div class="g-actions"><a class="g-btn solid" href="<?= e($icsUrl) ?>" download><?= icon('calendar', 20) ?>Add to calendar</a></div><?php endif ?>
      </section>
    <?php break;

    case 'gallery':
      $items = array_filter(array_map(fn($ref) => [$ref, $mediaItem($ref)], $draft['fields'][$b['field']] ?? []), fn($p) => $p[1] !== null);
      if (!$items) break; ?>
      <section class="g-card g-gallery"<?= $page($b) ?>>
        <h2 class="g-title"><?= e($b['title'] ?? 'Gallery') ?></h2>
        <div class="g-shots"><?php foreach ($items as [$ref, $item]) echo $figure($item, $ref, '', '(min-width: 700px) 280px, 44vw'); ?></div>
      </section>
    <?php break;

    case 'rsvp':
      $cfg = $draft['rsvp'] ?? [];
      if (empty($cfg['enabled'])) break; ?>
      <section class="g-card g-rsvp"<?= $page($b) ?> id="rsvp" aria-labelledby="rsvp-title">
        <h2 class="g-title" id="rsvp-title"><?= e(Text::fill($def, $draft, $b['title'] ?? 'Will you join us?')) ?></h2>
        <?php if (!empty($cfg['deadline'])): ?><p class="g-body">Kindly reply by <?= e((new DateTimeImmutable($cfg['deadline']))->format('F j, Y')) ?>.</p><?php endif ?>
        <form class="g-form" data-rsvp novalidate>
          <input type="hidden" name="token" value="<?= e((string) $formToken) ?>">
          <label>Your name<input name="name" autocomplete="name" required maxlength="120"></label>
          <fieldset><legend>Will you attend?</legend><div class="choices"><label><input type="radio" name="attending" value="yes" required>Joyfully yes</label><label><input type="radio" name="attending" value="no">Sadly no</label></div></fieldset>
          <label data-party>Number of guests, including you<select name="partySize"><?php for ($i = 1; $i <= (int) ($cfg['maxParty'] ?? 4); $i++): ?><option value="<?= $i ?>"><?= $i ?></option><?php endfor ?></select></label>
          <?php if (!empty($cfg['contact'])): ?><label>Email or phone (optional)<input name="contact" autocomplete="email" maxlength="190"></label><?php endif ?>
          <label>Message for the hosts (optional)<textarea name="message" rows="3" maxlength="600"></textarea></label>
          <p class="err" role="alert" hidden></p>
          <button class="g-btn solid" type="submit"><?= icon('rsvp', 20) ?>Send reply</button>
          <p class="fine">Only the hosts see replies.</p>
        </form>
        <div class="g-done" data-rsvp-done hidden></div>
      </section>
    <?php break;

    case 'signature':
      $name = isset($b['text']) ? Text::fill($def, $draft, $b['text'], [], true) : Text::value($def, $draft, $b['name'] ?? 'sender');
      if ($name === '') break; ?>
      <section class="g-card g-sign"<?= $page($b) ?>><p><?= e($b['lead'] ?? 'With love,') ?></p><strong><?= e($name) ?></strong></section>
    <?php break;

    case 'tabs': ?>
      <section class="g-tabs" data-tabs>
        <div role="tablist" aria-label="<?= e($b['label'] ?? 'Greetings') ?>"><?php foreach ($b['tabs'] as $i => $tab): ?><button role="tab" type="button" id="tab-<?= e($tab['id']) ?>" aria-controls="panel-<?= e($tab['id']) ?>" aria-selected="<?= $i === 0 ? 'true' : 'false' ?>" tabindex="<?= $i === 0 ? '0' : '-1' ?>"><?= e($tab['label']) ?></button><?php endforeach ?></div>
        <?php foreach ($b['tabs'] as $i => $tab): ?>
          <div role="tabpanel" id="panel-<?= e($tab['id']) ?>" aria-labelledby="tab-<?= e($tab['id']) ?>"<?= $i === 0 ? '' : ' hidden' ?>><?= Lorcove\Core\View::partial('guest/blocks', ['blocks' => $tab['blocks'], 'def' => $def, 'draft' => $draft, 'media' => $media, 'link' => $link, 'occ' => $occ, 'formToken' => $formToken, 'story' => $story, 'nested' => true]) ?></div>
        <?php endforeach ?>
      </section>
    <?php break;
    endswitch;
endforeach;
