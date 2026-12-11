<?php
declare(strict_types=1);

namespace Lorcove\Http;

use Lorcove\Core\DB;
use Lorcove\Core\HttpError;
use Lorcove\Core\Request;
use Lorcove\Core\Response;
use Lorcove\Domain\Access;
use Lorcove\Domain\Media;
use Lorcove\Domain\Projects;
use Lorcove\Domain\Stock;
use Lorcove\Domain\Users;

final class MediaApi extends Controller
{
    public function stock(Request $r): Response
    {
        return $this->ok(['items' => Stock::list($r->q('kind') ?: null, $r->q('occasion') ?: null)]);
    }

    /**
     * ?project=… is the greeting being edited. Without an account it is also the proof: the private edit key comes in
     * a header, and the photo then belongs to that greeting. ?keep=a,b lists the uploads the greeting goes on using.
     */
    public function upload(Request $r): Response
    {
        $user = Users::current();
        $project = $r->q('project') !== '' ? Projects::authorize($r, $r->q('project'))['project'] : null;
        if (!$user && !$project) $user = Users::require();
        $file = $r->files['file'] ?? null;
        if (!$file) throw HttpError::bad('Choose a file to upload.');
        $kind = $r->q('kind');
        $keep = array_slice(array_filter(explode(',', $r->q('keep')), fn($id) => preg_match('/^[A-Za-z0-9_-]{4,24}$/', $id) === 1), 0, 40);
        $ids = fn(string $q) => array_slice(array_filter(explode(',', $q), fn($id) => preg_match('/^[A-Za-z0-9_-]{4,24}$/', $id) === 1), 0, 40);
        $count = $r->q('count', '-') === '-' ? null : $ids($r->q('count')); // a Fun page: the photos already in this person's row
        $m = Media::upload($user, $file, in_array($kind, ['image', 'video', 'audio'], true) ? $kind : null, $project, $keep, $count);
        $uid = $user ? (int) $user['id'] : null;
        return $this->ok(['media' => Media::client($m, null), 'quota' => $uid ? ['used' => Media::used($uid), 'max' => Media::quota(Access::tier($uid))] : null,
            'free' => Access::freeAllowance($uid ? Users::find($uid) : null)], 201);
    }

    public function index(Request $r): Response
    {
        $user = Users::require();
        return $this->ok(['items' => Media::library((int) $user['id'], true),
            'quota' => ['used' => Media::used((int) $user['id']), 'max' => Media::quota(Access::tier((int) $user['id']))], 'limits' => Media::limits()]);
    }

    /** From the library (signed in), or from one greeting with its private edit key (?project=…). */
    public function delete(Request $r): Response
    {
        $m = DB::one("SELECT * FROM media WHERE public_id = :p AND status = 'ready'", ['p' => $r->params['media']]);
        $project = $r->q('project') !== '' ? Projects::authorize($r, $r->q('project'))['project'] : null;
        $user = $project ? Users::current() : Users::require();
        $mine = $m && ($user && (int) $m['owner_user_id'] === (int) $user['id'] || $project && $m['owner_user_id'] === null && (int) $m['owner_project_id'] === (int) $project['id']);
        if (!$mine) throw HttpError::notFound('That file is not in your library.');
        Media::delete($m);
        return $this->ok();
    }

    /** The creator's own preview of an upload on the main site (editor and studio): their session, or the signed address we gave them. */
    public function serveOwner(Request $r): Response
    {
        $m = DB::one("SELECT * FROM media WHERE public_id = :p AND status = 'ready'", ['p' => $r->params['media']]);
        $user = $m ? Users::current() : null;
        if (!$m || !($user && (int) $m['owner_user_id'] === (int) $user['id']) && !hash_equals(Media::previewToken($m['public_id']), $r->q('t'))) throw HttpError::notFound();
        return Media::stream($r, $m, $r->params['variant'], false);
    }
}
