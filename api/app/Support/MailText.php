<?php

namespace App\Support;

/**
 * Visitor-written text inside Markdown mail views. Markdown characters are escaped so a message cannot
 * add links, images or formatting to an email that staff read; line breaks are kept.
 */
final class MailText
{
    public static function plain(?string $text): string
    {
        $text = trim((string) $text);

        if ($text === '') {
            return '';
        }

        $escaped = preg_replace('/([\\\\`*_\[\]()<>#|~])/u', '\\\\$1', $text) ?? $text;

        return str_replace(["\r\n", "\r", "\n"], "  \n", $escaped);
    }

    /** A single table cell: no line breaks, pipes escaped. */
    public static function cell(?string $text): string
    {
        return trim(str_replace(["\r\n", "\r", "\n"], ' ', self::plain($text)));
    }
}
