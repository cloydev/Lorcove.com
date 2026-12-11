<?php
declare(strict_types=1);

namespace Lorcove\Http;

use Lorcove\Core\HttpError;
use Lorcove\Core\Request;
use Lorcove\Core\Response;
use Lorcove\Domain\Link;

/**
 * /api/link/* — the WaizEarn dashboard's "Connect Lorcove" button (see Domain\Link).
 *   POST pair   {code}  unsigned: Lorcove itself collects the keys from the WaizEarn address in its settings
 *   GET  status         signed by a WaizEarn admin: what works, what a set-up would do
 *   POST setup  {}      signed by a WaizEarn admin: missing tables, design catalogue, asset version (only adds)
 */
final class LinkApi extends Controller
{
    public function handle(Request $r): Response
    {
        $action = (string) ($r->params['action'] ?? '');
        $post = $r->method === 'POST';
        if ($action === 'pair') {
            if (!$post) throw new HttpError(405, 'method', 'Use POST.');
            $data = Link::pair($r->text('code'));
        } elseif ($action === 'status') {
            Link::authorize($r, 'link.status');
            $data = Link::status();
        } elseif ($action === 'setup') {
            if (!$post) throw new HttpError(405, 'method', 'Use POST.');
            $data = Link::setup(Link::authorize($r, 'link.setup'));
        } else {
            throw HttpError::notFound('Unknown link action.');
        }
        return Response::json(['ok' => true, 'data' => $data], 200, ['Cache-Control' => 'no-store']);
    }
}
