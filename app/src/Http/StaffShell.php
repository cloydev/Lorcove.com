<?php
declare(strict_types=1);

namespace Lorcove\Http;

use Lorcove\Core\HttpError;
use Lorcove\Core\Request;
use Lorcove\Core\Response;
use Lorcove\Core\Session;
use Lorcove\Core\Url;
use Lorcove\Core\View;
use Lorcove\Domain\Audit;
use Lorcove\Domain\StaffAuth;

/**
 * LOCAL DEVELOPMENT staff shell. The production admin lives inside the WaizEarn
 * dashboard; this shell exists so the same admin app can be exercised locally.
 * It is unavailable when APP_ENV=production or STAFF_LOCAL_LOGIN is off.
 */
final class StaffShell extends Controller
{
    public function index(Request $r): Response
    {
        if (!StaffAuth::localShellEnabled()) throw HttpError::notFound();
        Session::ensure();
        $signedIn = Session::get('staff_ref') !== null;
        return Response::html(View::partial('staff/shell', ['signedIn' => $signedIn]))->header('X-Robots-Tag', 'noindex');
    }

    public function login(Request $r): Response
    {
        if (!StaffAuth::localShellEnabled()) throw HttpError::notFound();
        Session::regenerate();
        Session::put('staff_ref', 'local:owner');
        Audit::log('staff:local:owner', 'owner', 'staff.local_login', 'staff', 'local:owner', 'Local development shell');
        return Response::redirect(Url::main('/staff'));
    }

    public function logout(Request $r): Response
    {
        Session::forget('staff_ref');
        return Response::redirect(Url::main('/staff'));
    }
}
