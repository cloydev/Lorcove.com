<?php
/**
 * Every Lorcove email: one white card on lilac, the wordmark, one button. Tables and inline styles, because mail apps ignore most CSS.
 * @var string $heading
 * @var array $paragraphs
 * @var ?array $button
 * @var string $footer
 * @var string $logo
 */
?>
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title><?= e($heading) ?></title></head>
<body style="margin:0;padding:0;background:#f1edfb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0717;-webkit-font-smoothing:antialiased">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1edfb;padding:28px 12px">
  <tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e6defa;border-radius:24px;overflow:hidden">
      <tr><td style="height:6px;line-height:6px;font-size:0;background:#6f31ec;background-image:linear-gradient(90deg,#b58cff,#6f31ec 55%,#4a1bb3)">&nbsp;</td></tr>
      <tr><td style="padding:26px 30px 4px"><img src="<?= e($logo) ?>" alt="Lorcove" width="125" height="48" style="display:block;border:0;width:125px;height:48px"></td></tr>
      <tr><td style="padding:18px 30px 10px">
        <h1 style="margin:0 0 16px;font-size:26px;line-height:1.2;font-weight:700;letter-spacing:-.01em;color:#0b0717"><?= e($heading) ?></h1>
        <?php foreach ($paragraphs as $p): ?><p style="margin:0 0 14px;font-size:16px;line-height:1.6;color:#3a3352;white-space:pre-line"><?= e($p) ?></p><?php endforeach ?>
        <?php if ($button): ?>
          <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 18px"><tr><td style="border-radius:14px;background:#6f31ec;background-image:linear-gradient(135deg,#8a52fb,#5c23d0)">
            <a href="<?= e($button['url']) ?>" style="display:inline-block;padding:14px 26px;border-radius:14px;color:#ffffff;font-size:16px;font-weight:600;text-decoration:none"><?= e($button['label']) ?></a>
          </td></tr></table>
          <p style="margin:0 0 14px;font-size:13px;line-height:1.5;color:#6b6584;word-break:break-all">Or open: <a href="<?= e($button['url']) ?>" style="color:#5c23d0"><?= e($button['url']) ?></a></p>
        <?php endif ?>
      </td></tr>
      <tr><td style="padding:6px 30px 26px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="border-top:1px solid #efeafb;padding-top:14px;font-size:13px;line-height:1.55;color:#6b6584">
          <?php if ($footer): ?><p style="margin:0 0 6px"><?= e($footer) ?></p><?php endif ?>
          <p style="margin:0">Lorcove Studio · <a href="mailto:contact@lorcove.com" style="color:#5c23d0;text-decoration:none">contact@lorcove.com</a></p>
        </td></tr></table>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>
