<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Url;
use Lorcove\Core\View;

/** Transactional email bodies: responsive HTML + plain text, with the wordmark as a PNG (many mail apps cannot show WebP). */
final class Emails
{
    /** @return array{0: string, 1: string} [text, html] */
    public static function render(string $heading, array $paragraphs, ?array $button = null, string $footer = ''): array
    {
        $text = $heading . "\n\n" . implode("\n\n", $paragraphs) . ($button ? "\n\n" . $button['label'] . ': ' . $button['url'] : '') . "\n\n— Lorcove Studio · contact@lorcove.com" . ($footer ? "\n$footer" : '');
        $html = View::partial('emails/layout', ['heading' => $heading, 'paragraphs' => $paragraphs, 'button' => $button, 'footer' => $footer,
            'logo' => Url::absolute(Url::asset('brand/lorcove-email.png'))]);
        return [$text, $html];
    }

    public static function verify(array $user, string $token): void
    {
        $url = Url::main('/verify/' . $token);
        [$text, $html] = self::render('Confirm your email', ['Hi ' . (Users::publicView($user)['name'] ?? 'there') . ', tap the button to confirm this address for your Lorcove account. It unlocks the video that comes with a free account.'],
            ['label' => 'Confirm email', 'url' => $url], 'If you did not create a Lorcove account, you can ignore this message.');
        Mail::queue('verify:' . $user['id'] . ':' . substr(hash('sha256', $token), 0, 12), $user['email'], 'Confirm your Lorcove email', $text, $html, 'user', (int) $user['id']);
    }

    public static function reset(array $user, string $token): void
    {
        $url = Url::main('/reset/' . $token);
        [$text, $html] = self::render('Reset your password', ['Someone asked to reset the password for this Lorcove account. The link works once and expires in 60 minutes.'],
            ['label' => 'Choose a new password', 'url' => $url], 'If this was not you, ignore this email; your password stays the same.');
        Mail::queue('reset:' . $user['id'] . ':' . substr(hash('sha256', $token), 0, 12), $user['email'], 'Reset your Lorcove password', $text, $html, 'user', (int) $user['id']);
    }
}
