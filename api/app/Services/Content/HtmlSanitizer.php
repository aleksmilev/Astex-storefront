<?php

namespace App\Services\Content;

use Symfony\Component\HtmlSanitizer\HtmlSanitizer as SymfonySanitizer;
use Symfony\Component\HtmlSanitizer\HtmlSanitizerAction;
use Symfony\Component\HtmlSanitizer\HtmlSanitizerConfig;

/**
 * Cleans admin-authored HTML (info pages) with the allow-list of general plan §6.6.
 * script/style/iframe/object/embed go with their content, every other unknown tag is unwrapped (children kept),
 * and all attributes are dropped except `href` on links (http, https, mailto, tel, site-relative, `#`) and
 * `open` on `details`. Stateless: safe as a singleton.
 */
class HtmlSanitizer
{
    public const ALLOWED_TAGS = ['p', 'a', 'ul', 'ol', 'li', 'strong', 'em', 'br', 'h3', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'details', 'summary'];

    public const DROPPED_TAGS = ['script', 'style', 'iframe', 'object', 'embed'];

    public const MAX_LENGTH = 12000;

    private SymfonySanitizer $sanitizer;

    public function __construct()
    {
        // Unknown tags are blocked (unwrapped, children kept); the library's own default would drop them with content.
        $config = (new HtmlSanitizerConfig)->defaultAction(HtmlSanitizerAction::Block);

        foreach (self::ALLOWED_TAGS as $tag) {
            $config = $config->allowElement($tag);
        }

        foreach (self::DROPPED_TAGS as $tag) {
            $config = $config->dropElement($tag);
        }

        $this->sanitizer = new SymfonySanitizer(
            $config
                ->allowAttribute('href', 'a')
                ->allowAttribute('open', 'details')
                ->allowLinkSchemes(['http', 'https', 'mailto', 'tel'])
                ->allowRelativeLinks()
                ->withMaxInputLength(self::MAX_LENGTH)
        );
    }

    public function clean(string $html): string
    {
        $clean = $this->sanitizer->sanitize($html);

        // Empty paragraphs left at either end by removed content.
        $clean = preg_replace('/\A(?:\s*<p>\s*<\/p>)+/u', '', $clean);
        $clean = preg_replace('/(?:<p>\s*<\/p>\s*)+\z/u', '', $clean);

        return trim($clean);
    }
}
