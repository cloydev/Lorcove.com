<?php
declare(strict_types=1);

namespace Lorcove\Http;

use Lorcove\Core\HttpError;
use Lorcove\Core\Request;
use Lorcove\Core\Response;
use Lorcove\Core\Session;
use Lorcove\Core\Url;
use Lorcove\Domain\Access;
use Lorcove\Domain\Unlock;
use Lorcove\Domain\Users;

/**
 * The short pages with ads that unlock a free upload (Domain\Unlock): /unlock starts a run and sends the browser to
 * step 1, /unlock/{n} shows a step, POST /unlock/{n} is its Continue button. After the last one the browser goes back to
 * the editor with ?unlocked=photo|video, and the editor opens the file picker.
 */
final class UnlockController extends Controller
{
    private function backTo(string $back, string $kind): Response
    {
        return Response::redirect(Url::main(Unlock::back($back) . '?unlocked=' . (in_array($kind, Unlock::KINDS, true) ? $kind : 'photo')));
    }

    /** Premium and Studio upload without ads, and so does everybody while the owner has the pages switched off. */
    private function free(): bool
    {
        $u = Users::current();
        return Access::tier($u ? (int) $u['id'] : null) === 'free' && Unlock::enabled();
    }

    public function start(Request $r): Response
    {
        $kind = $r->q('kind', 'photo');
        $back = $r->q('back', '/templates');
        if (!$this->free()) return $this->backTo($back, $kind);
        Session::ensure();
        Unlock::start($kind, $back);
        return Response::redirect(Url::main('/unlock/1'));
    }

    public function step(Request $r): Response
    {
        $step = (int) $r->params['step'];
        $s = Unlock::settings();
        $run = Unlock::run();
        if (!$run) return Response::redirect(Url::main('/unlock?back=' . rawurlencode('/templates')));
        if (!$this->free()) return $this->backTo($run['back'], $run['kind']);
        $want = min((int) $run['done'] + 1, $s['steps']);
        if ($step !== $want) return Response::redirect(Url::main('/unlock/' . $want));
        Unlock::shown($step);
        $page = $this->page('Unlock your ' . $run['kind'] . ' · step ' . $step . ' of ' . $s['steps']);
        $page->noindex = true;
        $page->showSponsorFooter = false;
        $page->intro = false;
        $page->bodyClass = 'page-unlock';
        $page->styles[] = 'css/unlock.css';
        $page->scripts[] = 'js/unlock.js';
        $res = $this->view('pages/unlock', ['step' => $step, 'steps' => $s['steps'], 'run' => $run, 'wait' => Unlock::waitLeft($step), 'link' => $s['link'], 'code' => $s['code'], 'perPass' => $s['perPass'], 'minutes' => $s['minutes'],
            'error' => Session::flash('unlock')], $page);
        $res->headers['Cache-Control'] = 'no-store';
        if (Unlock::hasAds()) $res->headers['Content-Security-Policy'] = Unlock::csp(); // only these pages may run the owner's ad tags
        return $res;
    }

    public function next(Request $r): Response
    {
        $step = (int) $r->params['step'];
        $json = $r->wantsJson();
        $run = Unlock::run();
        if (!$run) return $json ? Response::json(['ok' => false, 'error' => ['code' => 'unlock_run', 'message' => 'Start again from your greeting.']], 409) : Response::redirect(Url::main('/templates'));
        if (!$this->free()) { $to = Url::main(Unlock::back($run['back']) . '?unlocked=' . $run['kind']); return $json ? $this->ok(['done' => true, 'next' => $to]) : Response::redirect($to); }
        try {
            $res = Unlock::advance((string) $r->input('run', ''), $step);
        } catch (HttpError $e) {
            if ($json) throw $e;
            Session::flash('unlock', $e->getMessage());
            return Response::redirect(Url::main('/unlock/' . $step));
        }
        $to = $res['done'] ? Url::main(Unlock::back($res['back']) . '?unlocked=' . $res['kind']) : Url::main('/unlock/' . $res['next']);
        return $json ? $this->ok(['done' => $res['done'], 'next' => $to]) : Response::redirect($to);
    }

    /** For the editor: does an upload need the pages, and how many are ready in this browser. */
    public function state(Request $r): Response
    {
        $u = Users::current();
        $paid = Access::tier($u ? (int) $u['id'] : null) !== 'free';
        return $this->ok(['unlock' => $paid ? ['gate' => false, 'left' => 0] + Unlock::state() : Unlock::state()]);
    }
}
