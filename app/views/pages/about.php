<?php
/** @var array $occasions @var array $templates */
use Lorcove\Core\View;
?>
<div class="wrap page two">
  <div><h1>Invitations you can almost touch</h1>
    <p class="lede">Lorcove is a small studio in the Philippines. We build envelopes, ribbons, lanterns and gift boxes as real 3D models, light them like a photographer would, and film them opening with your name inside.</p>
    <ul class="marks">
      <li><?= icon('birthday', 22) ?><div><b>Greetings</b><span>Birthdays, Christmas and New Year, ready in a minute.</span></div></li>
      <li><?= icon('wedding', 22) ?><div><b>Invitations</b><span>Weddings and christenings with the date, the map, the calendar and replies.</span></div></li>
      <li><?= icon('spark', 22) ?><div><b>Custom designs</b><span>Made for one person and online for a full year.</span></div></li>
    </ul>
    <p class="row-do"><a class="btn lg" href="<?= e(url('/templates')) ?>">See the designs</a></p></div>
  <?php if ($templates) echo View::partial('partials/template-card', ['t' => $templates[min(2, count($templates) - 1)], 'eager' => true, 'level' => 'h2']); ?>
</div>
<section class="wrap page"><h2>Every occasion has its own address</h2><p class="lede">So people can read who it is from before they open it.</p><div class="tiles"><?php foreach ($occasions as $k => $o) echo View::partial('partials/occasion', ['key' => $k, 'o' => $o]); ?></div></section>
<section class="wrap page two"><div><h2>Made for any phone</h2><p class="lede">A single picture loads first, then the film. On a slow line, or with motion turned off, guests see the finished card at once. Nothing plays sound until they ask.</p></div><div><h2>Private by default</h2><p class="lede">Guest pages are never listed in search engines and set no tracking cookies. What you hide stays out of the page, its link preview and its calendar file. Only you see the replies.</p></div></section>
