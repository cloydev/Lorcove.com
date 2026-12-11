<?php
declare(strict_types=1);

namespace Lorcove\Domain;

/** The transport may have delivered the message but did not confirm it. */
final class MailAmbiguous extends \RuntimeException {}
