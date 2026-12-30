import { sanitizeInfoHtml } from './info-sanitizer';

describe('sanitizeInfoHtml', () => {
  it('removes scripts and event handlers, styles and unknown attributes', () => {
    const out = sanitizeInfoHtml(
      '<p onclick="x()" style="color:red" class="a">Привет<script>alert(1)</script></p><style>p{}</style>',
    );
    expect(out).toBe('<p>Привет</p>');
  });

  it('drops images but keeps text of unknown wrappers', () => {
    expect(sanitizeInfoHtml('<img src=x onerror=y><div><span>текст</span></div>')).toBe('текст');
  });

  it('keeps the whole allow-list including details and summary', () => {
    const html =
      '<h3>З</h3><ul><li><strong>a</strong> <em>b</em></li></ul><ol><li>c</li></ol><p>x<br>y</p>' +
      '<table><thead><tr><th>h</th></tr></thead><tbody><tr><td>d</td></tr></tbody></table>' +
      '<details><summary>В</summary><p>О</p></details>';
    expect(sanitizeInfoHtml(html)).toBe(html);
  });

  it('keeps href on links for http, https, mailto, tel, relative and anchors', () => {
    for (const href of [
      'https://a.bg/x',
      'http://a.bg',
      'mailto:a@b.bg',
      'tel:+3592',
      '/info/kontakti',
      '#how',
    ]) {
      expect(sanitizeInfoHtml(`<a href="${href}">l</a>`)).toBe(`<a href="${href}">l</a>`);
    }
  });

  it('drops dangerous or unlisted link schemes', () => {
    for (const href of ['javascript:alert(1)', 'data:text/html,x', 'ftp://a.bg', 'callto:123']) {
      expect(sanitizeInfoHtml(`<a href="${href}">l</a>`)).toBe('<a>l</a>');
    }
  });

  it('allows the open attribute on details only as the server does', () => {
    expect(sanitizeInfoHtml('<details open><summary>s</summary></details>')).toContain('open');
    expect(sanitizeInfoHtml('<p open title="t">x</p>')).toBe('<p>x</p>');
  });
});
