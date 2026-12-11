<?php
/** @var array $templates @var array $occasions @var ?array $sponsor @var array $hero */
use Lorcove\Core\View;
$inUse = array_unique(array_column($templates, 'occasion'));
$art = fn(string $p) => art($hero['dir'] . '/' . $p);
$wedding = array_values(array_filter($templates, fn($t) => $t['occasion'] === 'wedding'))[0] ?? null;
$small = fn(int $i) => '<img src="' . e(explode(' ', $templates[$i % count($templates)]['gallery']['srcset'])[0]) . '" alt="" width="288" height="360" loading="lazy">';
?>
<section class="hero wrap">
  <div class="hero-copy">
    <h1>Make every invite <span class="shine">feel personal.</span></h1>
    <p class="lede">Animated invitations and greetings, made to share.</p>
    <p class="hero-do"><a class="btn lg" href="<?= e(url('/templates')) ?>">Explore templates<?= icon('arrow', 22, 'ic go') ?></a><a class="btn lg secondary" href="<?= e(url('/custom')) ?>"><?= icon('inquiry', 22, 'ic only-phone') ?>Custom design</a></p>
  </div>
  <div class="hero-art" data-hero data-w="<?= (int) $hero['film'] ?>" style="--tint:<?= e($hero['tint']) ?>">
    <div class="hero-scene">
      <picture><img class="hero-still" src="<?= e($art('still--landscape--960.webp')) ?>" srcset="<?= e($art('still--landscape--960.webp')) ?> 960w, <?= e($art('still--landscape--1920.webp')) ?> 1920w" sizes="(min-width: 1000px) 58vw, 128vw" width="1920" height="1080" alt="An open lilac envelope with a glass birthday card and a glass ribbon" fetchpriority="high"></picture>
      <div class="hero-ink" data-ink><div class="hero-words" data-words hidden><b>Happy birthday!</b><i></i><span>From <span data-from>Alex</span></span></div>
      </div><div class="hero-ink"><div class="hero-aside" data-aside hidden><b>Let’s celebrate!</b></div></div>
    </div>
    <a class="pill hero-play" href="<?= e($hero['previewUrl']) ?>" data-preview="<?= e($hero['id']) ?>"<?= $hero['music'] ? ' data-music="' . e($hero['music']) . '"' : '' ?>><?= icon('play', 22) ?>Play preview</a>
    <span class="hero-tag">Birthday greeting</span>
  </div>
  <form class="quick" data-quick="<?= e($hero['id']) ?>" action="<?= e($hero['createUrl']) ?>" method="get">
    <label for="quick-name">Put your name on it</label>
    <div><input id="quick-name" name="sender" data-name="sender" maxlength="40" autocomplete="given-name" placeholder="Your name" enterkeyhint="go"><button class="btn" type="submit"><span>Create</span></button></div>
    <p class="err" role="alert" hidden></p>
  </form>
</section>

<section class="wrap find" aria-labelledby="find-title">
  <div class="find-head">
    <h2 id="find-title">Find your next celebration</h2>
    <form class="search" role="search" action="<?= e(url('/templates')) ?>"><?= icon('search', 24) ?><input type="search" name="q" placeholder="Search templates" aria-label="Search templates" data-search></form>
  </div>
  <div class="find-bar">
    <div class="chips" role="group" aria-label="Occasion"><button class="chip" type="button" aria-pressed="true" data-filter="">All</button><?php foreach ($occasions as $k => $o) if ($k !== 'holidays' && in_array($k, $inUse, true)) echo '<button class="chip" type="button" aria-pressed="false" data-filter="' . e($k) . '">' . e($o['label']) . '</button>'; /* a Christmas and New Year design is found under both */ ?></div>
    <a class="link" href="<?= e(url('/templates')) ?>">View all<?= icon('arrow', 22, 'ic go') ?></a>
  </div>
  <div class="deck" data-deck data-cards><?php foreach ($templates as $i => $t) echo View::partial('partials/template-card', ['t' => $t, 'eager' => $i < 2]); ?><?= View::partial('partials/custom-card') ?></div>
  <p class="none" data-none hidden>No design matches that yet. <a href="<?= e(url('/custom')) ?>">Ask for a custom design</a></p>
</section>

<section class="wrap own" aria-labelledby="own-title" data-in>
  <div class="own-copy">
    <h2 id="own-title">Your names, in the link too.</h2>
    <p class="urlbar" data-urls aria-label="For example wedding.lorcove.com/jeo-&-ghelee/invitation"><?= icon('lock', 18) ?><span aria-hidden="true" data-url>wedding.lorcove.com/jeo-&amp;-ghelee/invitation</span></p>
    <p class="lede">For weddings and christenings: date, place, map, calendar and RSVP, all in one page your guests open with a tap.</p>
    <p><a class="btn secondary" href="<?= e(module_url('wedding')) ?>">See weddings<?= icon('arrow', 20, 'ic go') ?></a></p>
  </div>
  <?php if ($wedding) echo View::partial('partials/template-card', ['t' => $wedding]); ?>
</section>

<section class="wrap how" aria-labelledby="how-title">
  <h2 id="how-title">Three moves, and it is sent</h2>
  <ol>
    <li data-in><div class="how-art a1" aria-hidden="true"><i><?= $small(0) ?></i><i><?= $small(1) ?></i><i><?= $small(2) ?></i></div><h3>Swipe to a design</h3><p>It plays inside its card.</p></li>
    <li data-in><div class="how-art a2" aria-hidden="true"><div><span>Your name</span><b>Alex</b><em>Create</em></div></div><h3>Type your name</h3><p>Add a photo if you like.</p></li>
    <li data-in><div class="how-art a3" aria-hidden="true"><i>What are you up to?</i><u><?= $small(0) ?><span>A little something for you<small>birthday.lorcove.com</small></span></u></div><h3>Send the link</h3><p>They open it and see your name.</p></li>
  </ol>
</section>

<section class="wrap" data-in><div class="band">
  <span class="band-mark"><img src="<?= e(asset('brand/mark-640.webp')) ?>" alt="" width="498" height="640" loading="lazy"></span>
  <div><h2>One of a kind, just for you.</h2><p>Tell us the story. We design the opening, the motion and the music around it, and host it for a full year.</p><p class="band-do"><a class="btn white" href="<?= e(url('/custom')) ?>">Ask for a custom design</a><a class="btn glass" href="mailto:contact@lorcove.com">contact@lorcove.com</a></p></div>
</div></section>
<?php if ($sponsor): ?><section class="wrap sp-row" aria-label="Partner"><?= View::partial('partials/sponsor', ['sponsor' => $sponsor]) ?></section><?php endif ?>
