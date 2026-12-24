'use strict';
const { describe, test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const loadApp = require('./load-app.js');

const HOSTILE = '"><img src=x onerror=alert(1)>';
const hostileModule = (id, track) => ({
  id, track, title: HOSTILE + id, tagline: HOSTILE, estimatedMinutes: 60,
  lessons: [{ id: 'l' + HOSTILE + id, title: HOSTILE, minutes: HOSTILE, body: HOSTILE, comparisonNote: HOSTILE, keyPoints: [HOSTILE] }],
  exercises: [{ id: 'e' + HOSTILE + id, title: HOSTILE, difficulty: HOSTILE, prompt: HOSTILE, starterCode: HOSTILE, solution: HOSTILE, hints: [HOSTILE] }],
});

let run;
beforeEach(() => {
  run = loadApp(['js/progress.js', 'js/markdown.js', 'js/map.js', 'js/views.js'], {
    state: { curriculum: { modules: [hostileModule('a' + HOSTILE, 'javascript'), hostileModule('b', 'react')] }, view: {}, track: 'javascript' },
  });
  run('state.progress = emptyProgress()');
});

const PAGES = {
  roadmap: 'viewRoadmap("javascript").html',
  'module page': 'viewModule(state.curriculum.modules[0]).html',
  'module sheet': 'moduleSheet(state.curriculum.modules[0])',
  lesson: 'viewLesson(state.curriculum.modules[0], state.curriculum.modules[0].lessons[0]).html',
  exercise: 'viewExercise(state.curriculum.modules[0], state.curriculum.modules[0].exercises[0]).html',
  practice: 'viewPractice().html',
  progress: 'viewProgress().html',
  'not found': `viewNotFound(${JSON.stringify(HOSTILE)}).html`,
  'load error': `viewLoadError("Problem", ${JSON.stringify(HOSTILE)}).html`,
};

describe('curriculum text and ids are escaped', () => {
  for (const [name, code] of Object.entries(PAGES)) {
    test(name, () => {
      const html = run(code);
      assert.doesNotMatch(html, /<img/);
      assert.doesNotMatch(html, /undefined|\[object|NaN/);
      assert.equal((html.match(/<h1/g) || []).length, name === 'module sheet' ? 0 : 1);
    });
  }
  test('every live part', () => {
    const texts = run(`Object.keys(LIVE).map((name) => LIVE[name](name === 'track-bar' ? 'react' : state.curriculum.modules[0].id))`);
    for (const html of texts) assert.doesNotMatch(html, /<img|undefined|NaN/);
  });
  test('addresses in links decode back to the id', () => {
    const [, id] = run('itemRow("lesson", state.curriculum.modules[0].lessons[0])').match(/href="#\/lesson\/([^"]*)"/);
    assert.equal(decodeURIComponent(id.replace(/&amp;/g, '&')), run('state.curriculum.modules[0].lessons[0].id'));
  });
});

describe('words', () => {
  test('durations', () => {
    assert.equal(run('duration(89)'), 'about 89 minutes');
    assert.equal(run('duration(90)'), 'about 2 hours');
    assert.equal(run('duration(80 * 60)'), 'about 80 hours');
    assert.equal(run('plural(1, "lesson")'), '1 lesson');
  });
  test('optional parts of lessons and exercises can be missing', () => {
    const bare = '{ id: "x", title: "X" }';
    const lesson = run(`viewLesson(state.curriculum.modules[0], ${bare}).html`);
    const exercise = run(`viewExercise(state.curriculum.modules[0], ${bare}).html`);
    for (const html of [lesson, exercise]) assert.doesNotMatch(html, /undefined|Java comparison|Key takeaways|Starter code|Show hints/);
  });
  test('next up: a next step while there is one, then the done message', () => {
    assert.match(run('LIVE["next-up"]()'), /Next lesson/);
    run('state.curriculum.modules.forEach((m) => setModuleDone(state.progress, m, true))');
    assert.match(run('LIVE["next-up"]()'), /This track is done/);
    assert.match(run('LIVE["next-exercise"]()'), /Every exercise is done/);
    assert.equal(run('LIVE["module-continue"](state.curriculum.modules[0].id)'), '');
  });
  test('a track with no modules, and a curriculum with none, still give pages', () => {
    run('state.curriculum.modules = state.curriculum.modules.slice(1)');
    for (const code of ['viewRoadmap("javascript")', 'viewPractice()', 'viewProgress()']) assert.doesNotMatch(run(code + '.html'), /undefined|NaN/);
    run('state.curriculum.modules = []');
    for (const code of ['viewRoadmap("react")', 'viewPractice()', 'viewProgress()']) assert.doesNotMatch(run(code + '.html'), /undefined|NaN/);
  });
});
