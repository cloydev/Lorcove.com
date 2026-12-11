<?php
declare(strict_types=1);

namespace Lorcove\Http;

use Lorcove\Core\Clock;
use Lorcove\Core\Config;
use Lorcove\Core\Crypto;
use Lorcove\Core\DB;
use Lorcove\Core\HttpError;
use Lorcove\Core\RateLimit;
use Lorcove\Core\Request;
use Lorcove\Core\Response;
use Lorcove\Core\Session;
use Lorcove\Core\Str;
use Lorcove\Core\Url;
use Lorcove\Domain\Emails;
use Lorcove\Domain\GoogleAuth;
use Lorcove\Domain\Mail;
use Lorcove\Domain\Users;

final class AuthController extends Controller
{
    /** Only same-site paths are accepted as a post-login destination. */
    private function next(Request $r): string
    {
        $n = $r->text('next', $r->q('next'));
        if ($n === '') $n = $r->q('next', '');
        $n = Url::strip($n);
        return preg_match('#^/(?!/)[A-Za-z0-9/_\-?=&.%]*$#', $n) ? $n : '/studio';
    }

    private function authPage(string $view, string $title, Request $r, array $data = [], int $status = 200): Response
    {
        Session::ensure(); // forms need a session-bound CSRF token
        $page = $this->page($title);
        $page->noindex = true;
        $page->showSponsorFooter = false;
        $page->bodyClass = 'page-auth';
        $page->styles[] = 'css/auth.css';
        $page->scripts[] = 'js/auth.js';
        if (GoogleAuth::enabled()) { $page->googleSignIn = true; $page->data['lc-google'] = ['clientId' => Config::str('google.client_id')]; }
        return $this->view($view, $data + ['next' => $this->next($r), 'errors' => [], 'old' => [], 'google' => GoogleAuth::enabled(), 'claim' => $r->q('claim')], $page, 'layouts/site', $status);
    }

    public function signinForm(Request $r): Response
    {
        if (Users::current()) return Response::redirect(Url::main($this->next($r)));
        return $this->authPage('pages/auth/signin', 'Sign in', $r);
    }

    public function signin(Request $r): Response
    {
        $email = Users::normalizeEmail($this->str($r, 'email', 190));
        $password = $r->text('password');
        $bucket = 'signin:' . Crypto::fingerprint($r->ip()) . ':' . Crypto::fingerprint($email);
        if (!RateLimit::hit($bucket, 8, 900)) {
            return $this->authPage('pages/auth/signin', 'Sign in', $r, ['errors' => ['form' => 'Too many attempts. Wait 15 minutes or reset your password.'], 'old' => ['email' => $email]], 429);
        }
        $u = Users::byEmail($email);
        if (!$u || !$u['password_hash'] || !password_verify($password, $u['password_hash']) || $u['status'] !== 'active') {
            return $this->authPage('pages/auth/signin', 'Sign in', $r, ['errors' => ['form' => 'That email and password do not match an account.'], 'old' => ['email' => $email]], 422);
        }
        if (password_needs_rehash($u['password_hash'], PASSWORD_DEFAULT)) DB::update('users', ['password_hash' => password_hash($password, PASSWORD_DEFAULT)], ['id' => $u['id']]);
        Users::login($u);
        return Response::redirect(Url::main($this->next($r)));
    }

    public function signupForm(Request $r): Response
    {
        if (Users::current()) return Response::redirect(Url::main($this->next($r)));
        return $this->authPage('pages/auth/signup', 'Create your account', $r);
    }

    public function signup(Request $r): Response
    {
        $name = Str::clean($this->str($r, 'name', 120), 120);
        $email = Users::normalizeEmail($this->str($r, 'email', 190));
        $password = $r->text('password');
        $errors = [];
        if (mb_strlen($name) < 2) $errors['name'] = 'Enter your name.';
        if (!Users::validEmail($email)) $errors['email'] = 'Enter a valid email address.';
        if (strlen($password) < 10) $errors['password'] = 'Use at least 10 characters.';
        if (!$r->input('terms')) $errors['terms'] = 'Please agree to the terms and privacy notice.';
        if (!$errors && Users::byEmail($email)) $errors['email'] = 'An account with this email already exists. Sign in instead.';
        if (!RateLimit::hit('signup:' . Crypto::fingerprint($r->ip()), 6, 3600)) $errors['form'] = 'Too many sign-ups from this connection. Try again later.';
        if ($errors) return $this->authPage('pages/auth/signup', 'Create your account', $r, ['errors' => $errors, 'old' => ['name' => $name, 'email' => $email]], 422);
        $u = Users::create($email, $password, $name);
        Emails::verify($u, Users::issueToken((int) $u['id'], 'verify_email', 60 * 24 * 3));
        Mail::flushAfterResponse();
        Users::login($u);
        Session::flash('notice', 'Welcome! We sent a link to ' . $email . ' to confirm your email.');
        return Response::redirect(Url::main($this->next($r)));
    }

    public function signout(Request $r): Response
    {
        Users::logout();
        return Response::redirect(Url::main('/'));
    }

    public function forgotForm(Request $r): Response { return $this->authPage('pages/auth/forgot', 'Reset your password', $r); }

    public function forgot(Request $r): Response
    {
        $email = Users::normalizeEmail($this->str($r, 'email', 190));
        if (RateLimit::hit('forgot:' . Crypto::fingerprint($r->ip()), 6, 3600) && Users::validEmail($email)) {
            $u = Users::byEmail($email);
            if ($u && $u['status'] === 'active') { Emails::reset($u, Users::issueToken((int) $u['id'], 'reset_password', 60)); Mail::flushAfterResponse(); }
        }
        // Same answer whether or not the account exists.
        return $this->authPage('pages/auth/forgot', 'Reset your password', $r, ['sent' => true, 'old' => ['email' => $email]]);
    }

    public function resetForm(Request $r): Response
    {
        return $this->authPage('pages/auth/reset', 'Choose a new password', $r, ['token' => $r->params['token']]);
    }

    public function reset(Request $r): Response
    {
        $password = $r->text('password');
        if (strlen($password) < 10) return $this->authPage('pages/auth/reset', 'Choose a new password', $r, ['token' => $r->params['token'], 'errors' => ['password' => 'Use at least 10 characters.']], 422);
        $row = Users::consumeToken($r->params['token'], 'reset_password');
        if (!$row) return $this->authPage('pages/auth/reset', 'Choose a new password', $r, ['token' => $r->params['token'], 'errors' => ['form' => 'This reset link has expired or was already used. Request a new one.']], 410);
        DB::update('users', ['password_hash' => password_hash($password, PASSWORD_DEFAULT), 'updated_at' => Clock::sql(), 'email_verified_at' => DB::value('SELECT COALESCE(email_verified_at, :n) FROM users WHERE id = :id', ['n' => Clock::sql(), 'id' => $row['user_id']])], ['id' => $row['user_id']]);
        Users::login(Users::find((int) $row['user_id']));
        Session::flash('notice', 'Your password was changed.');
        return Response::redirect(Url::main('/studio'));
    }

    public function verify(Request $r): Response
    {
        $row = Users::consumeToken($r->params['token'], 'verify_email');
        if (!$row) { Session::flash('notice', 'That confirmation link expired. Send a new one from your account.'); return Response::redirect(Url::main('/studio/account')); }
        DB::update('users', ['email_verified_at' => Clock::sql(), 'updated_at' => Clock::sql()], ['id' => $row['user_id']]);
        if (!Users::current()) Users::login(Users::find((int) $row['user_id']));
        Session::flash('notice', 'Email confirmed. The video that comes with your free account is ready to use.');
        return Response::redirect(Url::main('/studio'));
    }

    public function resendVerification(Request $r): Response
    {
        $u = Users::require();
        if ($u['email_verified_at']) return $this->ok(['already' => true]);
        RateLimit::enforce('verify-resend:' . $u['id'], 4, 3600);
        Emails::verify($u, Users::issueToken((int) $u['id'], 'verify_email', 60 * 24 * 3));
        Mail::flushAfterResponse();
        return $this->ok(['sent' => true]);
    }

    /** Google Identity Services credential (ID token) → verified on the server, associated by `sub`. */
    public function google(Request $r): Response
    {
        RateLimit::enforce('google:' . Crypto::fingerprint($r->ip()), 20, 900);
        $claims = GoogleAuth::verify($r->text('credential'));
        $current = Users::current();
        $bySub = DB::one('SELECT * FROM users WHERE google_sub = :s', ['s' => $claims['sub']]);
        if ($bySub) {
            if ($current && (int) $current['id'] !== (int) $bySub['id']) throw HttpError::conflict('google_linked_elsewhere', 'That Google account is already connected to a different Lorcove account.');
            Users::login($bySub);
            return $this->ok(['next' => Url::main($this->next($r))]);
        }
        $byEmail = Users::byEmail($claims['email']);
        if ($current) {
            // Signed in already: connecting Google to this account is proof of ownership.
            DB::update('users', ['google_sub' => $claims['sub'], 'avatar_url' => $claims['picture'], 'updated_at' => Clock::sql()], ['id' => $current['id']]);
            return $this->ok(['next' => Url::main($this->next($r)), 'linked' => true]);
        }
        if ($byEmail) {
            throw HttpError::conflict('email_exists', 'An account with this email already exists. Sign in with your password once, then connect Google from your account page.');
        }
        if (!$claims['email_verified']) throw HttpError::bad('Google has not verified this email address.');
        $u = Users::create($claims['email'], null, $claims['name'] ?: explode('@', $claims['email'])[0], $claims['sub'], true);
        if ($claims['picture']) DB::update('users', ['avatar_url' => $claims['picture']], ['id' => $u['id']]);
        Users::login(Users::find((int) $u['id']));
        return $this->ok(['next' => Url::main($this->next($r)), 'created' => true]);
    }
}
