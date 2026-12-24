'use strict';
const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const M = require('../../js/markdown.js');

const HOSTILE = '<img src=x onerror="alert(1)">';

describe('escaping', () => {
  test('escapeHtml covers text and quoted attributes, and takes any value', () => {
    assert.equal(M.escapeHtml('<a href="x">&'), '&lt;a href=&quot;x&quot;&gt;&amp;');
    assert.equal(M.escapeHtml(null), 'null');
    assert.equal(M.escapeHtml(3), '3');
  });

  const places = { paragraph: HOSTILE, heading: '# ' + HOSTILE, list: '- ' + HOSTILE, bold: `**${HOSTILE}**`, italic: `*${HOSTILE}*`,
    code: '`' + HOSTILE + '`', 'js block': '```js\n' + HOSTILE + '\n```', 'text block': '```text\n' + HOSTILE + '\n```', 'string in a block': '```js\n"' + HOSTILE + '"\n// ' + HOSTILE + '\n```' };
  for (const [name, source] of Object.entries(places)) {
    test(`html in a ${name} stays text`, () => assert.doesNotMatch(M.renderMarkdown(source), /<img|onerror="/));
  }

  test('the private marker character cannot fetch a code span or block', () => {
    assert.equal(M.renderInline('\uE0000\uE000 `a`'), '0 <code>a</code>');
    assert.equal(M.renderMarkdown('\uE000CODE0\uE000'), '<p>CODE0</p>');
    assert.doesNotMatch(M.renderInline('\uE0009\uE000'), /undefined/);
  });
});

describe('emphasis', () => {
  const cases = [
    ['*word*', '<em>word</em>'],
    ['a *few words* here', 'a <em>few words</em> here'],
    ['(*so*), "*x*".', '(<em>so</em>), &quot;<em>x</em>&quot;.'],
    ['**bold**', '<strong>bold</strong>'],
    ['**bold** and *italic*', '<strong>bold</strong> and <em>italic</em>'],
    ['a * b * c', 'a * b * c'],
    ['a*b*c', 'a*b*c'],
    ['2 * 3 = 6', '2 * 3 = 6'],
    ['** not bold **', '** not bold **'],
    ['one * star', 'one * star'],
    ['snake_case_name', 'snake_case_name'],
    ['`a * b * c`', '<code>a * b * c</code>'],
    ['`**x**`', '<code>**x**</code>'],
    ['**`x` is** y', '<strong><code>x</code> is</strong> y'],
    ['*uses `x*y`*', '<em>uses <code>x*y</code></em>'],
    ['`<div>`', '<code>&lt;div&gt;</code>'],
    ['`a` `b` 1 `c`', '<code>a</code> <code>b</code> 1 <code>c</code>'],
    ['*a* *b*', '<em>a</em> <em>b</em>'],
    ['a lone ` tick', 'a lone ` tick'],
  ];
  for (const [source, html] of cases) test(source, () => assert.equal(M.renderInline(source), html));
});

describe('blocks', () => {
  test('nothing renders as nothing', () => {
    for (const empty of ['', null, undefined, '\n\n']) assert.equal(M.renderMarkdown(empty), '');
  });
  test('headings, paragraphs and lists', () => {
    assert.equal(M.renderMarkdown('# A\ntext\nmore\n\n- x\n- y\n1. z'),
      '<h2>A</h2><p>text more</p><ul><li>x</li><li>y</li><li>z</li></ul>');
    assert.equal(M.renderMarkdown('1. x\n2. y'), '<ol><li>x</li><li>y</li></ol>');
  });
  test('markdown inside a code block is left alone', () => {
    const html = M.renderMarkdown('```text\n# no\n- no\n**no** `no`\n```');
    assert.match(html, /<code># no\n- no\n\*\*no\*\* `no`<\/code>/);
  });
  test('a block without a language is JavaScript, and an unclosed one still ends', () => {
    assert.match(M.renderMarkdown('```\nlet a\n```'), /<span>javascript<\/span>.*tok-kw/);
    assert.match(M.renderMarkdown('```js\nlet a'), /let a/);
  });
  test('highlighting never changes the code', () => {
    const code = 'async function f(a) { /* x */ return `<${a}>` + "\\"" + 1_000.5; } // end\nconst B = () => <Foo.Bar x={1} />;';
    const text = M.highlightJs(code).replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    assert.equal(text, code);
  });
});

describe('lesson bodies', () => {
  test('a first heading that repeats the title is dropped and the rest move up', () => {
    assert.equal(M.renderLessonBody({ title: 'The `this` rules', body: '# The this rules\n\n## Part\ntext' }), '<h2>Part</h2><p>text</p>');
  });
  test('any other first heading stays', () => {
    assert.equal(M.renderLessonBody({ title: 'A', body: '# B\n## C' }), '<h2>B</h2><h3>C</h3>');
  });
  test('comments in code are not headings', () => {
    assert.match(M.renderLessonBody({ title: 'A', body: '# A\n## C\n```text\n## keep\n```' }), /<h2>C<\/h2>.*## keep/s);
  });
  test('a missing body is empty', () => assert.equal(M.renderLessonBody({ title: 'A' }), ''));
});
