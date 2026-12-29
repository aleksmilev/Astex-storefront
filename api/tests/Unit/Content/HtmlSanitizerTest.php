<?php

namespace Tests\Unit\Content;

use App\Services\Content\HtmlSanitizer;
use Illuminate\Foundation\Application;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class HtmlSanitizerTest extends TestCase
{
    /** @return array<string, array{0: string, 1: string}> */
    public static function cases(): array
    {
        return [
            'script removed with content' => ['<script>alert(1)</script><p>x</p>', '<p>x</p>'],
            'attributes dropped' => ['<p onclick="x" class="y">a</p>', '<p>a</p>'],
            'javascript href dropped' => ['<a href="javascript:alert(1)">x</a>', '<a>x</a>'],
            'data href dropped' => ['<a href="data:text/html;base64,AAAA">x</a>', '<a>x</a>'],
            'relative href kept' => ['<a href="/info/kontakti">k</a>', '<a href="/info/kontakti">k</a>'],
            'anchor href kept' => ['<a href="#faq">k</a>', '<a href="#faq">k</a>'],
            'mailto kept' => ['<a href="mailto:a@b.bg">m</a>', '<a href="mailto:a&#64;b.bg">m</a>'],
            'tel kept' => ['<a href="tel:+3592000000">t</a>', '<a href="tel:&#43;3592000000">t</a>'],
            'https kept' => ['<a href="https://example.bg/x">h</a>', '<a href="https://example.bg/x">h</a>'],
            'target is not allowed' => ['<a href="/x" target="_blank" onclick="y">h</a>', '<a href="/x">h</a>'],
            'unknown tag unwrapped' => ['<div><strong>a</strong></div>', '<strong>a</strong>'],
            'span and font unwrapped' => ['<p><span style="color:red">a</span><font>b</font></p>', '<p>ab</p>'],
            'details kept with open' => ['<details open><summary>Q</summary><p>A</p></details>', '<details open><summary>Q</summary><p>A</p></details>'],
            'headings: h3 kept, h1 unwrapped' => ['<h1>a</h1><h3>b</h3>', 'a<h3>b</h3>'],
            'placeholders preserved' => ['<p>{{phone}} · {{email}}</p>', '<p>{{phone}} · {{email}}</p>'],
            'iframe removed with content' => ['<p>a</p><iframe src="x">inner</iframe>', '<p>a</p>'],
            'style, object, embed removed' => ['<style>p{}</style><object>o</object><embed src="x"><p>a</p>', '<p>a</p>'],
            'img unwrapped to nothing' => ['<p>a<img src="x" onerror="y"></p>', '<p>a</p>'],
            'empty paragraphs trimmed at the ends' => ['<script>x</script><p></p><p>a</p><p> </p>', '<p>a</p>'],
            'table gets tbody from the HTML parser' => ['<table><tr><td>1</td></tr></table>', '<table><tbody><tr><td>1</td></tr></tbody></table>'],
        ];
    }

    #[DataProvider('cases')]
    public function test_clean(string $input, string $expected): void
    {
        $this->assertSame($expected, (new HtmlSanitizer)->clean($input));
    }

    public function test_has_no_state_between_calls(): void
    {
        $s = new HtmlSanitizer;

        $this->assertSame($s->clean('<p onclick="x">a</p>'), $s->clean('<p onclick="x">a</p>'));
        $this->assertSame('<p>b</p>', $s->clean('<p>b</p>'));
    }

    public function test_resolves_as_a_singleton(): void
    {
        $app = new Application;
        $app->singleton(HtmlSanitizer::class);

        $this->assertSame($app->make(HtmlSanitizer::class), $app->make(HtmlSanitizer::class));
    }
}
