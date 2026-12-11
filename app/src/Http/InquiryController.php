<?php
declare(strict_types=1);

namespace Lorcove\Http;

use Lorcove\Core\Clock;
use Lorcove\Core\Crypto;
use Lorcove\Core\DB;
use Lorcove\Core\HttpError;
use Lorcove\Core\PageMeta;
use Lorcove\Core\RateLimit;
use Lorcove\Core\Request;
use Lorcove\Core\Response;
use Lorcove\Core\Str;
use Lorcove\Core\Url;
use Lorcove\Core\View;
use Lorcove\Domain\Audit;
use Lorcove\Domain\GuestView;
use Lorcove\Domain\Inquiries;
use Lorcove\Domain\Mail;
use Lorcove\Domain\Media;
use Lorcove\Domain\Occasions;
use Lorcove\Domain\Projects;
use Lorcove\Domain\Templates;
use Lorcove\Domain\Users;

final class InquiryController extends Controller
{
    public function submit(Request $r): Response
    {
        if (!RateLimit::hit('inquiry:' . Crypto::fingerprint($r->ip()), 5, 3600)) {
            return $this->formPage($r, ['form' => 'You have sent several requests in the last hour. Email contact@lorcove.com instead.'], 429);
        }
        $res = Inquiries::submit($r->fields(), $r->files, Users::current(), Crypto::fingerprint($r->ip()));
        if ($res['errors']) return $this->formPage($r, $res['errors'], 422);
        Mail::flushAfterResponse();
        return Response::redirect(Url::main('/custom/thanks/' . $res['inquiry']['reference']), 303);
    }

    private function formPage(Request $r, array $errors, int $status): Response
    {
        $page = $this->page('Custom design', 'custom');
        $page->scripts[] = 'js/forms.js';
        return $this->view('pages/custom', ['occasions' => Occasions::all(), 'errors' => $errors, 'old' => $r->fields()], $page, 'layouts/site', $status);
    }

    public function apiSubmit(Request $r): Response
    {
        RateLimit::enforce('inquiry:' . Crypto::fingerprint($r->ip()), 5, 3600);
        $res = Inquiries::submit($r->fields(), [], Users::current(), Crypto::fingerprint($r->ip()));
        if ($res['errors']) throw HttpError::bad('Please check the highlighted fields.', ['fields' => $res['errors']]);
        Mail::flushAfterResponse();
        return $this->ok(['reference' => $res['inquiry']['reference']], 201);
    }

    public function thanks(Request $r): Response
    {
        $inq = DB::one('SELECT reference, name, email, occasion FROM inquiries WHERE reference = :r', ['r' => $r->params['ref']]);
        if (!$inq) throw HttpError::notFound();
        $page = $this->page('Request received', 'custom');
        $page->noindex = true;
        return $this->view('pages/custom-thanks', ['inq' => $inq], $page);
    }

    /** Private, revocable, expiring review proof tied to one project revision. */
    public function proof(Request $r): Response
    {
        $proof = $this->liveProof($r->params['token']);
        $snap = json_decode($proof['snapshot'], true);
        $def = Templates::definition($snap['templateId'], (int) $snap['templateVersion']);
        $page = new PageMeta();
        $page->title('Design proof');
        $page->noindex = true;
        array_push($page->styles, 'css/guest.css', 'css/story.css');
        $page->scripts[] = 'js/proof.js';
        $page->data['lc-proof'] = GuestView::payload($def, $snap['draft'], null, ['mode' => 'proof', 'mediaBase' => Url::base() . '/proof/' . $r->params['token'] . '/media/']);
        return Response::html(View::render('pages/proof', ['proof' => $proof, 'def' => $def, 'token' => $r->params['token'], 'decided' => $proof['decision'] !== null], 'layouts/site', $page))
            ->header('X-Robots-Tag', 'noindex, nofollow');
    }

    /** Uploads shown in a proof: only those in its snapshot, only while the proof link is live. */
    public function proofMedia(Request $r): Response
    {
        $proof = $this->liveProof($r->params['token']);
        $snap = json_decode($proof['snapshot'], true);
        $def = Templates::definition($snap['templateId'], (int) $snap['templateVersion']);
        if (!in_array($r->params['media'], Projects::uploadRefs($def, $snap['draft']), true)) throw HttpError::notFound();
        $m = DB::one("SELECT * FROM media WHERE public_id = :p AND status = 'ready'", ['p' => $r->params['media']]) ?? throw HttpError::notFound();
        return Media::stream($r, $m, $r->params['variant'], false);
    }

    public function proofDecision(Request $r): Response
    {
        $proof = $this->liveProof($r->params['token']);
        if ($proof['decision'] !== null) return Response::redirect(Url::main('/proof/' . $r->params['token']), 303);
        $decision = $r->input('decision') === 'accept' ? 'accepted' : 'changes';
        $note = Str::cleanMultiline($r->text('note'), 2000);
        DB::tx(function () use ($proof, $decision, $note) {
            DB::update('proofs', ['decision' => $decision, 'decision_note' => $note ?: null, 'decided_at' => Clock::sql()], ['id' => $proof['id']]);
            if ($proof['inquiry_id']) DB::insert('inquiry_events', ['inquiry_id' => $proof['inquiry_id'], 'actor' => 'client', 'action' => 'proof.' . $decision, 'note' => $note ?: null, 'created_at' => Clock::sql()]);
            Audit::log('client', null, 'proof.' . $decision, 'proof', (string) $proof['id'], $note ?: null);
        });
        // Acceptance records a decision only; publishing stays a separate, deliberate staff action.
        Mail::queue('proof-decision:' . $proof['id'], Mail::internalTo(), 'Proof ' . $decision . ' · #' . $proof['id'], "The client marked proof #{$proof['id']} as $decision.\n\n$note", null, 'proof', (int) $proof['id']);
        Mail::flushAfterResponse();
        return Response::redirect(Url::main('/proof/' . $r->params['token']), 303);
    }

    private function liveProof(string $token): array
    {
        $proof = DB::one('SELECT * FROM proofs WHERE token_hash = :h', ['h' => Crypto::hash($token)]);
        if (!$proof || $proof['revoked_at'] !== null) throw new HttpError(410, 'proof_unavailable', 'This proof link is no longer available. Ask the studio for a new one.');
        if (Clock::fromSql($proof['expires_at']) < Clock::now()) throw new HttpError(410, 'proof_expired', 'This proof link has expired. Ask the studio for a fresh one.');
        return $proof;
    }
}
