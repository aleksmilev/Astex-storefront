<?php

namespace App\Support;

use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Support\Facades\Crypt;

/**
 * A short-lived, tamper-proof pointer to one order for the confirmation page, so a reload works without a login.
 * The payload `{order_id, exp}` is encrypted with the app key.
 */
final class ConfirmationToken
{
    public const TTL_SECONDS = 7200;

    public static function make(int $orderId): string
    {
        return Crypt::encryptString(json_encode(['order_id' => $orderId, 'exp' => now()->timestamp + self::TTL_SECONDS], JSON_THROW_ON_ERROR));
    }

    /** The order id, or null for anything invalid or expired. */
    public static function orderId(string $token): ?int
    {
        try {
            $payload = json_decode(Crypt::decryptString($token), true, 8, JSON_THROW_ON_ERROR);
        } catch (DecryptException|\JsonException) {
            return null;
        }

        if (! is_array($payload) || ! is_int($payload['order_id'] ?? null) || ! is_int($payload['exp'] ?? null)) {
            return null;
        }

        return $payload['exp'] >= now()->timestamp ? $payload['order_id'] : null;
    }
}
