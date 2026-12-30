import DOMPurify from 'dompurify';

/** The server allow-list (`HtmlSanitizer::ALLOWED_TAGS`, general plan §6.6). */
export const INFO_ALLOWED_TAGS = [
  'p',
  'a',
  'ul',
  'ol',
  'li',
  'strong',
  'em',
  'br',
  'h3',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'details',
  'summary',
];

/** Links: http, https, mailto, tel, relative and `#` only (no `javascript:`, `data:`, `ftp:` …). */
const ALLOWED_URI = /^(?:(?:https?|mailto|tel):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i;

// The server allows `open` on `details` only; DOMPurify's attribute list is global.
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.nodeName !== 'DETAILS' && node.hasAttribute?.('open')) {
    node.removeAttribute('open');
  }
});

/**
 * Cleans info page HTML for the live preview, like the server does when it stores it (the server stays
 * authoritative). Unknown tags are unwrapped and keep their text; script/style content is dropped.
 */
export function sanitizeInfoHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: INFO_ALLOWED_TAGS,
    ALLOWED_ATTR: ['href', 'open'],
    ALLOWED_URI_REGEXP: ALLOWED_URI,
    KEEP_CONTENT: true,
  });
}
