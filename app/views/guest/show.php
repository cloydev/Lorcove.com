<?php
/**
 * A published greeting or invitation. @var array $def @var array $draft (public) @var array $link @var array $occ
 * @var ?array $sponsor @var bool $isFree @var array $media @var string $formToken @var string $cover @var array $story
 * Until the guest taps "Tap to open" only the cover is there; what is under it appears with the opening (.g-root.opened).
 */
use Lorcove\Core\Url;
use Lorcove\Domain\Fit;
use Lorcove\Domain\Links;
use Lorcove\Domain\Text;
$film = $def['scene']['film']; $fp = $def['scene']['focus']['portrait']; $fl = $def['scene']['focus']['landscape'];
$isInvite = ($occ['kind'] ?? '') === 'invitation';
$who = ''; // the first of these that has a name: "for Lola Remy", else "from Jeo"
foreach ((array) ($def['ctaWho'] ?? ($isInvite ? '' : '{recipient}')) as $line) if ($who === '') $who = Text::fill($def, $draft, $line, [], true);
$a = fn(string $p) => art($def['art']['dir'] . '/' . $p);
$here = fn(string $end) => Url::module($link['occasion'], '/' . Url::segment($link['slug']) . '/' . $end);
$quick = $isFree ? ($def['quick'] ?? []) : [];
?>
<div class="g-root" data-paper="<?= e($story['paper']) ?>" style="<?= e(Text::themeStyle($def, $draft)) ?>--stage-bg:<?= e($def['art']['stageBg']) ?>;--stage-ink:<?= e($def['art']['stageInk'] ?? '#ffffff') ?>">
<section class="stage" id="stage" data-state="closed" aria-label="<?= e($def['art']['alt']) ?>">
  <div class="scene" style="--a-p:<?= (float) $film['aspect']['portrait'] ?>;--a-l:<?= (float) $film['aspect']['landscape'] ?>;--fx-p:<?= $fp[0] ?>;--fy-p:<?= $fp[1] ?>;--fw-p:<?= $fp[2] ?>;--fh-p:<?= $fp[3] ?>;--fx-l:<?= $fl[0] ?>;--fy-l:<?= $fl[1] ?>;--fw-l:<?= $fl[2] ?>;--fh-l:<?= $fl[3] ?>">
    <i class="bleed t" aria-hidden="true"></i><i class="bleed b" aria-hidden="true"></i><i class="bleed l" aria-hidden="true"></i><i class="bleed r" aria-hidden="true"></i>
    <picture>
      <source media="(min-aspect-ratio: 1/1)" srcset="<?= e($a("$cover--landscape--960.webp")) ?> 960w, <?= e($a("$cover--landscape--1920.webp")) ?> 1920w" sizes="100vw">
      <img class="poster" src="<?= e($a("$cover--portrait--720.webp")) ?>" srcset="<?= e($a("$cover--portrait--360.webp")) ?> 360w, <?= e($a("$cover--portrait--720.webp")) ?> 720w, <?= e($a("$cover--portrait--1080.webp")) ?> 1080w" sizes="100vw" alt="" fetchpriority="high" decoding="async">
    </picture>
    <div class="prints" aria-hidden="true"><?php foreach ($def['scene']['slots'] as $key => $slot): $rect = Text::slotRect($slot, $draft); $p = $rect['portrait']; $l = $rect['landscape']; $lines = Text::slotLines($def, $draft, $slot); ?>
      <div class="slot<?= ($draft['layout']['align'] ?? 'center') === 'left' ? ' align-left' : '' ?>" data-slot="<?= e($key) ?>"
           style="--sx-p:<?= $p[0] ?>;--sy-p:<?= $p[1] ?>;--sw-p:<?= $p[2] ?>;--sh-p:<?= $p[3] ?>;--sx-l:<?= $l[0] ?>;--sy-l:<?= $l[1] ?>;--sw-l:<?= $l[2] ?>;--sh-l:<?= $l[3] ?>;--fit0-p:<?= Fit::of($def, $draft, $lines, $p, 'portrait') ?>;--fit0-l:<?= Fit::of($def, $draft, $lines, $l, 'landscape') ?>;--name-scale:<?= (float) ($draft['layout']['scale'] ?? 1) ?>;opacity:<?= $slot['pose'] === 'closed' ? 1 : 0 ?>">
        <?php foreach ($lines as $ln): ?><p class="ln <?= e($ln['style']) ?>"><?= e($ln['text']) ?></p><?php endforeach ?>
      </div>
    <?php endforeach ?></div>
  </div>
  <div class="loading-veil" aria-hidden="true"><span></span></div>
  <div class="stage-cta">
    <?php if (!isset($def['scene']['slots']['cover'])): ?><p class="to"><?= e($def['coverEyebrow'] ?? 'A greeting for you') ?><?php if ($who !== ''): ?><b><?= e($who) ?></b><?php endif ?></p><?php endif ?>
    <a class="btn-open" href="#content" data-open><i><?= icon('play', 22) ?></i><span>Tap to open</span></a>
  </div>
  <button type="button" class="skip-btn" data-skip hidden>Skip</button>
  <a class="scroll-cue" href="#content"><?= icon('chevron', 20) ?><span><?= $isInvite ? 'See the details' : 'Read it' ?></span></a>
</section>
<button type="button" class="g-tune" data-sound aria-pressed="false" aria-label="Turn the music on" hidden><i></i><i></i><i></i><i></i></button>

<div class="g-sections" id="content" tabindex="-1">
  <div class="g-col">
    <h1 class="sr-only"><?= e(Text::fill($def, $draft, $def['srTitle'] ?? ($isInvite ? '{coverEyebrow}' : '{greetingText|A greeting}'))) ?></h1>
    <?= Lorcove\Core\View::partial('guest/blocks', ['blocks' => $def['blocks'] ?? [], 'def' => $def, 'draft' => $draft, 'media' => $media, 'link' => $link, 'occ' => $occ, 'formToken' => $formToken, 'story' => $story]) ?>
    <section class="g-end" aria-label="Watch again and make your own">
      <div class="row">
        <button class="g-btn light" type="button" data-replay-end><?= icon('replay', 20) ?>Watch again</button>
        <button class="g-btn light" type="button" data-share data-url="<?= e(Links::url($link)) ?>"><?= icon('share', 20) ?>Share</button>
      </div>
      <?php if ($quick): /* a name and "Create": the guest's own page of this design, live at once, and its link to copy */ ?>
      <form class="g-make" method="post" action="<?= e($here('make')) ?>" data-quick aria-label="Make your own, free">
        <input type="hidden" name="token" value="<?= e($formToken) ?>"><p class="hp" aria-hidden="true"><label>Leave this empty <input name="website" tabindex="-1" autocomplete="off"></label></p>
        <div class="names n<?= count($quick) ?>"><?php foreach ($quick as $q): ?><input name="names[<?= e($q['field']) ?>]" data-name="<?= e($q['field']) ?>" aria-label="<?= e($q['label']) ?>" required maxlength="40" autocomplete="<?= count($quick) > 1 || $isInvite ? 'off' : 'given-name' ?>" placeholder="<?= e(preg_replace('/^Your partner/', 'Partner', $q['placeholder'])) ?>" enterkeyhint="go"><?php endforeach ?></div>
        <button class="g-btn solid go" type="submit"><span>Create</span></button>
        <p class="err" role="alert" hidden></p>
      </form>
      <?php elseif ($isFree): ?>
      <div class="g-more"><a class="g-btn solid" href="<?= e(url('/create/' . $def['id'])) ?>">Make your own</a></div>
      <?php endif ?>
      <?php if ($sponsor): ?>
      <aside class="g-sponsor" aria-label="Sponsored"><a href="<?= e($sponsor['url']) ?>" rel="sponsored noopener" target="_blank" data-sponsor="<?= (int) $sponsor['id'] ?>" data-placement="greeting_end"><img src="<?= e($sponsor['logo']) ?>" alt="" width="34" height="34" loading="lazy"><span><b>WaizEarn.com</b><?= e($sponsor['headline']) ?></span><small>Sponsored</small></a></aside>
      <?php endif ?>
    </section>
  </div>
</div>
<footer class="g-foot">
  <a class="made" href="<?= e(url('/')) ?>"><img src="<?= e(asset('brand/mark-96.webp')) ?>" alt="" width="24" height="31" loading="lazy">Made with Lorcove</a>
  <div><button type="button" data-report>Report this page</button><button type="button" data-simple aria-pressed="false">Simple view</button><a href="<?= e(url('/privacy')) ?>">Privacy</a></div>
</footer>
<dialog class="g-dialog" id="report-dialog" aria-labelledby="report-title">
  <form method="dialog" data-report-form data-url="<?= e($here('report')) ?>" data-token="<?= e($formToken) ?>">
    <h2 id="report-title">Report this page</h2>
    <p>Tell us if it uses your photo or work without permission, shares private details, or is abusive.</p>
    <label>Reason<select name="reason"><option value="rights">Uses my photo or work</option><option value="privacy">Shares private information</option><option value="abuse">Abusive or harmful</option><option value="other">Something else</option></select></label>
    <label>Details<textarea name="details" rows="3" maxlength="1000"></textarea></label>
    <label>Your email, if you want a reply<input type="email" name="contact" maxlength="190"></label>
    <p class="err" role="alert" hidden></p>
    <div class="row"><button class="g-btn" value="cancel" formnovalidate>Cancel</button><button class="g-btn solid" type="submit" value="send">Send report</button></div>
  </form>
</dialog>
</div>
