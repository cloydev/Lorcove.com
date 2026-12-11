<?php
$unlock = Lorcove\Domain\Unlock::settings();
$uploads = $unlock['enabled'] ? "Add photos and videos of your own, no account needed. Each upload unlocks after {$unlock['steps']} short pages with ads, which keep Lorcove free." : 'Add photos and videos of your own, no account needed.';
$faq = [
    ['How do I make a greeting?', 'Pick a design, type your name and tap Create. Your link is ready to send. To change more, choose “Use this design” and edit it on the card itself.'],
    ['What does the other person need?', 'Nothing. They tap your link in Messenger, Viber or any chat, and it opens in their browser. No app and no account.'],
    ['Can I change it after I sent it?', 'Yes. The link stays the same and shows your changes. If you made it without an account, keep the private link you got, or move it into a free account from My studio.'],
    ['What does my link look like?', 'On Free it is your name with a short random ending, such as birthday.lorcove.com/from-alex-k7m2/greeting. With Premium you write it yourself: wedding.lorcove.com/jeo-&-ghelee/invitation.'],
    ['How long does my link stay up?', 'You see the date before you publish. The end of a plan never shortens a link that is already live.'],
    ['What is free?', "Every design, weddings and christenings too: your name, or the couple’s or the child’s, the date and the place. {$uploads} The design itself stays as you see it."],
    ['What do Premium and Studio add?', 'Premium: uploads without ads, your own link, words, colors, lettering and music, “To” with their name, effects, saved drafts and RSVPs. Studio adds every look of every design, more effects and the RSVP spreadsheet. During the beta our team gives Premium and Studio access on request. There is no free trial.'],
    ['Will it work on an older phone?', 'Yes. The page shows the finished card first and loads the film only when it is needed. With Simple view, or with motion turned off on the phone, the card is already open.'],
    ['Who sees the replies to my invitation?', 'Only you, in My studio. Guests never see the list.'],
    ['How do I remove a page or report one?', 'Take your own page offline or delete it in My studio. Anyone can tap “Report this page” at the end of a page, or write to contact@lorcove.com.'],
];
?>
<div class="wrap page narrow">
  <div class="page-head"><h1>Quick answers</h1></div>
  <div class="faq"><?php foreach ($faq as $i => [$q, $a]): ?><details<?= $i ? '' : ' open' ?>><summary><?= e($q) ?></summary><p><?= e($a) ?></p></details><?php endforeach ?></div>
  <p class="after">Still stuck? <a href="mailto:contact@lorcove.com">contact@lorcove.com</a></p>
</div>
