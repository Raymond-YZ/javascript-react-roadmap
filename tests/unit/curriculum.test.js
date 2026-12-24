'use strict';
const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { TRACKS } = require('../../js/progress.js');
const { renderInline, renderMarkdown, renderLessonBody, highlightJs } = require('../../js/markdown.js');

const dir = path.join(__dirname, '../../curriculum');
const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
const full = (id) => JSON.parse(fs.readFileSync(path.join(dir, 'modules', id + '.json'), 'utf8'));

const textOf = (html) => html.replace(/<[^>]+>/g, '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

function assertNoStrayMarkers(html, where) {
  const words = html.replace(/<pre[\s\S]*?<\/pre>/g, '').replace(/<code>[\s\S]*?<\/code>/g, 'code').replace(/<[^>]+>/g, '');
  const stray = words.match(/.{0,30}(\*\*|`|\uE000|(^|\s)\*\S|\S\*(\s|$)|(^|\s)#{1,6} |\]\(http).{0,30}/);
  assert.equal(stray && stray[0], null, where);
}

test('there is one module file for each module in the index', () => {
  const files = fs.readdirSync(path.join(dir, 'modules')).map((f) => f.replace(/\.json$/, '')).sort();
  assert.deepEqual(files, index.modules.map((m) => m.id).sort());
});

test('ids are unique in the whole curriculum, and every track is known', () => {
  for (const kind of ['lessons', 'exercises']) {
    const ids = index.modules.flatMap((m) => m[kind].map((x) => x.id));
    assert.equal(new Set(ids).size, ids.length, kind);
  }
  for (const m of index.modules) assert.ok(Object.keys(TRACKS).includes(m.track), m.id);
});

for (const entry of index.modules) {
  describe(entry.id, () => {
    const mod = full(entry.id);

    test('the index matches the module file', () => {
      const pick = (list, keys) => list.map((x) => Object.fromEntries(keys.map((k) => [k, x[k]])));
      for (const key of ['id', 'title', 'tagline', 'estimatedMinutes']) assert.deepEqual(entry[key], mod[key], key);
      assert.deepEqual(entry.lessons, pick(mod.lessons, ['id', 'title', 'minutes']));
      assert.deepEqual(entry.exercises, pick(mod.exercises, ['id', 'title', 'difficulty']));
    });

    test('every string renders without stray markers', () => {
      for (const l of mod.lessons) {
        assert.ok(l.body.trim() && l.title.trim(), l.id);
        assertNoStrayMarkers(renderLessonBody(l), l.id + ' body');
        assertNoStrayMarkers(renderMarkdown(l.comparisonNote), l.id + ' comparison');
        for (const k of l.keyPoints || []) assertNoStrayMarkers(renderInline(k), l.id + ' takeaway');
      }
      for (const e of mod.exercises) {
        assert.ok(e.solution.trim() && e.title.trim(), e.id);
        assertNoStrayMarkers(renderMarkdown(e.prompt), e.id + ' prompt');
        for (const h of e.hints || []) assertNoStrayMarkers(renderInline(h), e.id + ' hint');
        for (const code of [e.solution, e.starterCode || '']) assert.equal(textOf(highlightJs(code)), code, e.id + ' code');
      }
      // Titles and taglines are shown as plain text, so markdown in them would show.
      for (const text of [mod.title, mod.tagline, ...mod.lessons.map((l) => l.title), ...mod.exercises.map((e) => e.title)]) {
        assert.doesNotMatch(text, /\*\*|`/, text);
      }
    });
  });
}
