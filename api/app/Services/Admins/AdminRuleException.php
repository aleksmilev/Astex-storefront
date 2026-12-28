<?php

namespace App\Services\Admins;

use RuntimeException;

/** A business rule about admin accounts was violated; the message is Bulgarian and safe to show. */
class AdminRuleException extends RuntimeException {}
