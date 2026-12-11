<?php
declare(strict_types=1);

// Front controller. On Hostinger the app lives one level above public_html:
//   domains/lorcove.com/{app,storage,database,bin,.env}  and  public_html = this folder.
require dirname(__DIR__) . '/app/bootstrap.php';

// A file the web server did not serve itself (an occasion subdomain whose folder only forwards here).
if (Lorcove\Core\StaticFiles::serve()) return;

Lorcove\Core\App::handle(Lorcove\Core\Request::capture())->send();
