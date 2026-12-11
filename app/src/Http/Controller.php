<?php
declare(strict_types=1);

namespace Lorcove\Http;

use Lorcove\Core\PageMeta;
use Lorcove\Core\Request;
use Lorcove\Core\Response;
use Lorcove\Core\View;
use Lorcove\Domain\Access;
use Lorcove\Domain\Users;

abstract class Controller
{
    protected function page(string $title, string $nav = ''): PageMeta
    {
        $p = new PageMeta();
        $p->title($title);
        $p->nav = $nav;
        return $p;
    }

    protected function view(string $template, array $data, PageMeta $page, string $layout = 'layouts/site', int $status = 200): Response
    {
        $user = Users::current();
        $data += ['user' => $user, 'access' => $user ? Access::state($user) : null];
        $flash = \Lorcove\Core\Session::flash('notice');
        if ($flash) $page->data['lc-flash'] = ['message' => $flash];
        return Response::html(View::render($template, $data, $layout, $page), $status);
    }

    protected function ok(array $data = [], int $status = 200): Response { return Response::json(['ok' => true] + $data, $status); }

    protected function str(Request $r, string $key, int $max = 500): string
    {
        $v = $r->input($key, '');
        return is_string($v) ? mb_substr(trim($v), 0, $max) : '';
    }
}
