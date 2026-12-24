'use strict';
/*
 * Markdown and syntax colours for lesson text. No DOM, so Node can load it too.
 * Everything that comes from the curriculum is escaped here first.
 */

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Code spans, bold and italics. Code is set aside first, because bold and
// italic text often has code inside it.
function renderInline(src) {
  const codes = [];
  return escapeHtml(src)
    .replace(/\uE000/g, '')
    .replace(/`([^`\n]+)`/g, (m, code) => '\uE000' + (codes.push(code) - 1) + '\uE000')
    .replace(/\*\*(?=[^\s*])([^*]*[^\s*])\*\*/g, '<strong>$1</strong>')
    // The stars must hug the words and stand outside them, so "a * b * c" and "a*b*c" stay as they are.
    .replace(/(^|[^\w*])\*(?=[^\s*])([^*]*[^\s*])\*(?![\w*])/g, '$1<em>$2</em>')
    .replace(/\uE000(\d+)\uE000/g, (m, n) => '<code>' + codes[+n] + '</code>');
}

function renderMarkdown(src) {
  if (!src) return '';
  const codeBlocks = [];
  const text = String(src).replace(/\uE000/g, '').replace(/```(\w*)\n([\s\S]*?)```/g, (m, lang, code) => {
    codeBlocks.push({ lang: (lang || 'javascript').toLowerCase(), code: code.replace(/\n$/, '') });
    return '\uE000CODE' + (codeBlocks.length - 1) + '\uE000';
  });
  const lines = text.split('\n');
  let html = '';
  let i = 0;
  const isCode = (l) => /^\uE000CODE\d+\uE000$/.test(l);
  const isList = (l) => /^(- |\d+\. )/.test(l);
  const isHead = (l) => /^#{1,3} /.test(l);
  while (i < lines.length) {
    const line = lines[i];
    if (isCode(line)) {
      const b = codeBlocks[+line.match(/\d+/)[0]];
      html += codeHtml(b.code, b.lang);
      i++;
    } else if (isHead(line)) {
      const level = line.match(/^#+/)[0].length;
      html += '<h' + (level + 1) + '>' + renderInline(line.replace(/^#{1,3} /, '')) + '</h' + (level + 1) + '>';
      i++;
    } else if (isList(line)) {
      const ordered = /^\d+\. /.test(line);
      const items = [];
      while (i < lines.length && isList(lines[i])) {
        items.push(renderInline(lines[i].replace(/^(- |\d+\. )/, '')));
        i++;
      }
      const tag = ordered ? 'ol' : 'ul';
      html += '<' + tag + '><li>' + items.join('</li><li>') + '</li></' + tag + '>';
    } else if (line.trim() === '') {
      i++;
    } else {
      const parts = [];
      while (i < lines.length && lines[i].trim() !== '' && !isHead(lines[i]) && !isList(lines[i]) && !isCode(lines[i])) {
        parts.push(lines[i]);
        i++;
      }
      html += '<p>' + renderInline(parts.join(' ')) + '</p>';
    }
  }
  return html;
}

/* ---------------- JS syntax highlighting ---------------- */

const JS_TOKEN = new RegExp(
  '(//[^\\n]*|/\\*[\\s\\S]*?\\*/)' +
  '|(`(?:[^`\\\\]|\\\\.)*`|"(?:[^"\\\\\\n]|\\\\.)*"|\'(?:[^\'\\\\\\n]|\\\\.)*\')' +
  '|\\b(const|let|var|function|return|if|else|for|while|do|class|extends|new|import|from|export|default|async|await|try|catch|finally|throw|switch|case|break|continue|typeof|instanceof|in|of|this|super|static|get|set|yield|delete|void|null|undefined|true|false)\\b' +
  '|(\\b\\d[\\d_]*(?:\\.\\d+)?\\b)' +
  '|\\b(console|require|module|exports|process|JSON|Object|Array|Promise|Map|Set|WeakMap|WeakSet|Symbol|Reflect|Proxy|Error|TypeError|RangeError|document|window|localStorage|fetch|setTimeout|clearTimeout|setInterval|requestAnimationFrame|URL|URLSearchParams|FormData|AbortController)\\b' +
  '|(</?[A-Za-z][A-Za-z0-9.]*)' +
  '|([A-Za-z_$][\\w$]*)',
  'g'
);

function highlightJs(code) {
  let out = '';
  let last = 0;
  let expectFnName = false;
  JS_TOKEN.lastIndex = 0;
  let m;
  while ((m = JS_TOKEN.exec(code)) !== null) {
    out += escapeHtml(code.slice(last, m.index));
    const tok = m[0];
    if (m[1]) out += '<span class="tok-com">' + escapeHtml(tok) + '</span>';
    else if (m[2]) out += '<span class="tok-str">' + escapeHtml(tok) + '</span>';
    else if (m[3]) {
      out += '<span class="tok-kw">' + escapeHtml(tok) + '</span>';
      if (tok === 'function') expectFnName = true;
    }
    else if (m[4]) out += '<span class="tok-num">' + escapeHtml(tok) + '</span>';
    else if (m[5]) out += '<span class="tok-bi">' + escapeHtml(tok) + '</span>';
    else if (m[6]) out += '<span class="tok-tag">' + escapeHtml(tok) + '</span>';
    else if (m[7]) {
      if (expectFnName) {
        out += '<span class="tok-fn">' + escapeHtml(tok) + '</span>';
        expectFnName = false;
      } else {
        out += escapeHtml(tok);
      }
    }
    last = m.index + tok.length;
    if (tok.length === 0) JS_TOKEN.lastIndex++;
  }
  out += escapeHtml(code.slice(last));
  return out;
}

function codeHtml(code, lang) {
  const jsish = /^(js|javascript|jsx|ts|typescript)$/.test(lang);
  const body = jsish ? highlightJs(code) : escapeHtml(code);
  return (
    '<div class="code"><div class="code-bar"><span>' + escapeHtml(lang) +
    '</span><button type="button" data-action="copy">Copy</button></div>' +
    '<pre tabindex="0"><code>' + body + '</code></pre></div>'
  );
}

/* ---------------- lesson bodies ---------------- */

// Many lessons open with a heading that repeats the page title. This drops it,
// and moves the headings under it up a level so the outline has no gap.
function renderLessonBody(lesson) {
  const plain = (s) => s.replace(/`/g, '').trim();
  const body = String(lesson.body || '');
  const [first, ...rest] = body.split('\n');
  const repeats = /^# /.test(first) && plain(first.slice(2)) === plain(lesson.title);
  const text = repeats ? rest.join('\n') : body;
  if (/^# /m.test(withoutCode(text))) return renderMarkdown(text);
  return renderMarkdown(text.split(/(```[\s\S]*?```)/).map((part, i) => (i % 2 ? part : part.replace(/^##/gm, '#'))).join(''));
}

const withoutCode = (text) => text.replace(/```[\s\S]*?```/g, '');

if (typeof module !== 'undefined') {
  module.exports = { escapeHtml, renderInline, renderMarkdown, highlightJs, codeHtml, renderLessonBody };
}
