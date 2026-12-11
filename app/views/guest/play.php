<?php
/**
 * A published Fun page. Until the tap only the cover is there; js/play.js runs the game in .pl-stage and, at the end,
 * shows a copy of .pl-end (play again, share, make your own, report).
 * @var array $def @var array $draft (public) @var array $link @var array $occ @var array $cast @var bool $isFree
 * @var array $photos @var string $formToken @var ?array $sponsor
 */
use Lorcove\Core\Url;
use Lorcove\Core\View;
use Lorcove\Domain\Links;
use Lorcove\Domain\Templates;
$game = $def['play']['game'];
$here = fn(string $end) => Url::module($link['occasion'], '/' . Url::segment($link['slug']) . '/' . $end);
$quick = $isFree ? (Templates::definition($def['id'])['quick'] ?? []) : []; // what a new page asks today, whichever version this one was made with
$texts = array_values(array_filter($quick, fn($q) => empty($q['choices'])));
?>
<div class="pl-root pl-<?= e($game) ?>" id="play" data-state="cover" data-game="<?= e($game) ?>">
  <?= View::partial('guest/play-cover', ['def' => $def, 'cast' => $cast, 'photos' => $photos]) ?>
  <div class="pl-stage"></div>
  <div class="pl-fx" aria-hidden="true"></div>
  <button type="button" class="pl-sound" data-sound aria-pressed="false" aria-label="Turn the music on" hidden><i></i><i></i><i></i><i></i></button>
  <noscript><p class="pl-noscript">This surprise needs JavaScript. Turn it on and open the link again.</p></noscript>
  <div class="pl-end" hidden>
    <div class="pl-row">
      <button class="pl-btn ghost" type="button" data-again><span>Play again</span></button>
      <button class="pl-btn ghost" type="button" data-share data-url="<?= e(Links::url($link)) ?>"><span>Share</span></button>
    </div>
    <?php if ($quick): ?>
    <form class="pl-make" method="post" action="<?= e($here('make')) ?>" data-quick aria-label="Make your own, free">
      <p class="pl-make-t">Make one for your person. Free.</p>
      <input type="hidden" name="token" value="<?= e($formToken) ?>"><p class="hp" aria-hidden="true"><label>Leave this empty <input name="website" tabindex="-1" autocomplete="off"></label></p>
      <div class="pl-names"><?php foreach ($texts as $q): ?><input name="names[<?= e($q['field']) ?>]" data-name="<?= e($q['field']) ?>" aria-label="<?= e($q['label']) ?>" required maxlength="24" autocomplete="off" placeholder="<?= e($q['placeholder']) ?>" enterkeyhint="next"><?php endforeach ?></div>
      <button class="pl-btn go" type="submit"><span>Create my link</span></button>
      <p class="err" role="alert" hidden></p>
    </form>
    <?php elseif ($isFree): ?>
    <p class="pl-more"><a class="pl-btn" href="<?= e(url('/create/' . $def['id'])) ?>"><span>Make your own</span></a></p>
    <?php endif ?>
    <?php if ($sponsor): ?>
    <aside class="pl-sponsor" aria-label="Sponsored"><a href="<?= e($sponsor['url']) ?>" rel="sponsored noopener" target="_blank" data-sponsor="<?= (int) $sponsor['id'] ?>" data-placement="greeting_end"><img src="<?= e($sponsor['logo']) ?>" alt="" width="28" height="28" loading="lazy"><span><b>WaizEarn.com</b> <?= e($sponsor['headline']) ?></span><small>Sponsored</small></a></aside>
    <?php endif ?>
    <p class="pl-foot"><a href="<?= e(url('/')) ?>">Made with Lorcove</a><button type="button" data-report>Report</button><a href="<?= e(url('/privacy')) ?>">Privacy</a></p>
  </div>
</div>
<dialog class="pl-dialog" id="report-dialog" aria-labelledby="report-title">
  <form method="dialog" data-report-form data-url="<?= e($here('report')) ?>" data-token="<?= e($formToken) ?>">
    <h2 id="report-title">Report this page</h2>
    <p>Tell us if it uses your photo or work without permission, shares private details, or is abusive.</p>
    <label>Reason<select name="reason"><option value="rights">Uses my photo or work</option><option value="privacy">Shares private information</option><option value="abuse">Abusive or harmful</option><option value="other">Something else</option></select></label>
    <label>Details<textarea name="details" rows="3" maxlength="1000"></textarea></label>
    <label>Your email, if you want a reply<input type="email" name="contact" maxlength="190"></label>
    <p class="err" role="alert" hidden></p>
    <div class="pl-row"><button class="pl-btn ghost" value="cancel" formnovalidate><span>Cancel</span></button><button class="pl-btn" type="submit" value="send"><span>Send report</span></button></div>
  </form>
</dialog>
