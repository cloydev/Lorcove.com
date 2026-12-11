<?php
declare(strict_types=1);

namespace Lorcove\Core;

/**
 * Plain PHP templates. A page template receives $page (PageMeta) plus its data,
 * echoes its body, and is wrapped by a layout that reads $page for <head>.
 */
final class View
{
    public static function render(string $template, array $data = [], ?string $layout = 'layouts/site', ?PageMeta $page = null): string
    {
        $page ??= new PageMeta();
        $content = self::partial($template, $data + ['page' => $page]);
        if ($layout === null) return $content;
        return self::partial($layout, $data + ['page' => $page, 'content' => $content]);
    }

    public static function partial(string $template, array $data = []): string
    {
        $file = LC_APP . '/views/' . $template . '.php';
        if (!is_file($file)) throw new \RuntimeException("View not found: $template");
        extract($data, EXTR_SKIP);
        ob_start();
        try {
            include $file;
        } catch (\Throwable $e) {
            ob_end_clean();
            throw $e;
        }
        return (string) ob_get_clean();
    }
}
