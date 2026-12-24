'use strict';
const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const P = require('../../js/progress.js');

const makeModule = (id, lessons, exercises, extra = {}) => ({
  id,
  lessons: Array.from({ length: lessons }, (_, i) => ({ id: `${id}-l${i + 1}` })),
  exercises: Array.from({ length: exercises }, (_, i) => ({ id: `${id}-e${i + 1}` })),
  ...extra,
});
const EMPTY = { lessons: {}, exercises: {}, ui: { track: 'javascript' }, updatedAt: null };

describe('reading saved progress', () => {
  test('the storage key never changes', () => assert.equal(P.STORAGE_KEY, 'jsreact.progress.v1'));

  test('the format of the old app loads unchanged', () => {
    const saved = { lessons: { a: true }, exercises: { b: true }, ui: { track: 'react' }, updatedAt: '2025-01-01T00:00:00.000Z' };
    assert.deepEqual(P.parseStored(JSON.stringify(saved)), saved);
    assert.deepEqual(P.parseBackup(JSON.stringify(saved, null, 2)), saved);
  });

  for (const text of [null, undefined, '', '{', 'null', '[]', '7', '"text"', '{}', '{"lessons":null}', '{"lessons":[1],"exercises":"x","ui":5}', '{"ui":{"track":["react"]}}']) {
    test(`unreadable storage ${JSON.stringify(text)} counts as no progress`, () => {
      assert.deepEqual(P.parseStored(text), EMPTY);
    });
  }

  test('ids with a false value are not done, and ids the curriculum lost are kept', () => {
    const p = P.parseStored('{"lessons":{"a":false,"b":0,"gone":1},"exercises":{}}');
    assert.deepEqual(p.lessons, { gone: true });
  });

  test('names from Object.prototype are neither tracks nor finished items', () => {
    for (const name of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
      assert.equal(P.isTrack(name), false, name);
      assert.equal(P.isDone(P.emptyProgress(), 'lesson', name), false, name);
      assert.equal(P.parseStored(JSON.stringify({ ui: { track: name } })).ui.track, 'javascript');
    }
  });

  test('a hostile __proto__ key pollutes nothing', () => {
    const p = P.parseBackup('{"lessons":{"__proto__":{"evil":true}},"exercises":{},"__proto__":{"evil":true}}');
    assert.equal({}.evil, undefined);
    assert.equal(p.evil, undefined);
    assert.equal(p.lessons.evil, undefined);
    assert.equal(P.isDone(p, 'lesson', 'evil'), false);
  });

  test('unknown fields and odd values are dropped', () => {
    const p = P.parseBackup('{"lessons":{},"exercises":{},"ui":{"track":"rust","x":1},"updatedAt":{"x":1},"extra":"<b>"}');
    assert.deepEqual(p, EMPTY);
  });

  for (const text of ['', 'not json', 'null', '[]', '{}', '"x"', '{"lessons":{}}', '{"exercises":{}}', '{"lessons":[],"exercises":{}}', '{"lessons":null,"exercises":null}', '{"lessons":"a","exercises":{}}']) {
    test(`the backup ${JSON.stringify(text)} is refused`, () => assert.throws(() => P.parseBackup(text)));
  }
});

describe('changing and counting progress', () => {
  test('emptyProgress keeps a valid track only', () => {
    assert.equal(P.emptyProgress('react').ui.track, 'react');
    assert.equal(P.emptyProgress('vue').ui.track, 'javascript');
  });

  test('lessons and exercises with the same id are separate', () => {
    const p = P.emptyProgress();
    P.setDone(p, 'lesson', 'same', true);
    assert.equal(P.isDone(p, 'lesson', 'same'), true);
    assert.equal(P.isDone(p, 'exercise', 'same'), false);
    P.setDone(p, 'lesson', 'same', false);
    assert.deepEqual(p.lessons, {});
  });

  test('a whole module goes on and off and leaves others alone', () => {
    const a = makeModule('a', 4, 4), b = makeModule('b', 4, 4), p = P.emptyProgress();
    P.setDone(p, 'lesson', 'b-l1', true);
    P.setModuleDone(p, a, true);
    assert.equal(P.moduleStats(a, p).complete, true);
    P.setModuleDone(p, a, false);
    assert.equal(P.moduleStats(a, p).done, 0);
    assert.equal(P.moduleStats(b, p).lessonsDone, 1);
  });

  test('a module with nothing in it is never complete', () => {
    assert.equal(P.moduleStats(makeModule('a', 0, 0), P.emptyProgress()).complete, false);
  });

  test('statsOf adds up, and unknown ids do not count', () => {
    const p = P.emptyProgress();
    P.setModuleDone(p, makeModule('a', 2, 1), true);
    P.setDone(p, 'lesson', 'gone', true);
    const s = P.statsOf([makeModule('a', 2, 1, { estimatedMinutes: 30 }), makeModule('b', 1, 2)], p);
    assert.deepEqual([s.modules, s.modulesDone, s.total, s.done, s.pct, s.mins], [2, 1, 6, 3, 50, 30]);
  });

  test('100% means everything, and no modules is 0%', () => {
    const mod = makeModule('a', 300, 0), p = P.emptyProgress();
    P.setModuleDone(p, mod, true);
    assert.equal(P.statsOf([mod], p).pct, 100);
    P.setDone(p, 'lesson', 'a-l1', false);
    assert.equal(P.statsOf([mod], p).pct, 99);
    assert.equal(P.statsOf([], p).pct, 0);
  });

  test('firstIncomplete goes lessons first, module by module', () => {
    const mods = [makeModule('a', 1, 1), makeModule('b', 1, 1)], p = P.emptyProgress();
    const next = (kinds) => { const n = P.firstIncomplete(mods, p, kinds); return n && n.item.id; };
    assert.equal(next(), 'a-l1');
    assert.equal(next(['exercise']), 'a-e1');
    P.setDone(p, 'lesson', 'a-l1', true);
    assert.equal(next(), 'a-e1');
    P.setModuleDone(p, mods[0], true);
    assert.equal(next(), 'b-l1');
    P.setModuleDone(p, mods[1], true);
    assert.equal(next(), null);
  });

  test('neighbours cross modules and stop at the ends', () => {
    const mods = [makeModule('a', 2, 0), makeModule('b', 1, 0)];
    const ids = (id) => { const { prev, next } = P.neighbours(mods, 'lesson', id); return [prev && prev.id, next && next.id]; };
    assert.deepEqual(ids('a-l1'), [null, 'a-l2']);
    assert.deepEqual(ids('a-l2'), ['a-l1', 'b-l1']);
    assert.deepEqual(ids('b-l1'), ['a-l2', null]);
    assert.deepEqual(ids('nope'), [null, null]);
  });
});

describe('windowsLit', () => {
  const lit = (mod, done, spareFirst) => {
    const p = P.emptyProgress();
    for (const id of done) P.setDone(p, id.includes('-l') ? 'lesson' : 'exercise', id, true);
    return P.windowsLit(mod, p, spareFirst).map(Number).join('');
  };

  test('four lessons light one window each, whatever the order', () => {
    const mod = makeModule('a', 4, 4);
    assert.equal(lit(mod, []), '0000');
    assert.equal(lit(mod, ['a-l3']), '0010');
    assert.equal(lit(mod, ['a-l1', 'a-l4']), '1001');
    assert.equal(lit(mod, ['a-e1', 'a-e2', 'a-e3', 'a-e4']), '0000');
  });

  test('three lessons: the spare window waits for every exercise', () => {
    const mod = makeModule('a', 3, 2);
    assert.equal(lit(mod, ['a-l1', 'a-l2', 'a-l3']), '1110');
    assert.equal(lit(mod, ['a-e1']), '0000');
    assert.equal(lit(mod, ['a-e1', 'a-e2']), '0001');
  });

  test('three lessons in the chapel: the tower window is first', () => {
    const mod = makeModule('a', 3, 2);
    assert.equal(lit(mod, ['a-l1'], true), '0100');
    assert.equal(lit(mod, ['a-e1', 'a-e2'], true), '1000');
  });

  test('spare windows light with the lessons when there are no exercises', () => {
    assert.equal(lit(makeModule('a', 2, 0), ['a-l1']), '1000');
    assert.equal(lit(makeModule('a', 2, 0), ['a-l1', 'a-l2']), '1111');
  });

  test('more than four lessons share windows', () => {
    const mod = makeModule('a', 6, 0);
    assert.equal(lit(mod, ['a-l1']), '0000');
    assert.equal(lit(mod, ['a-l1', 'a-l2']), '1000');
    assert.equal(lit(mod, ['a-l3']), '0100');
  });

  for (let count = 0; count <= 13; count++) {
    test(`${count} lessons: four windows, dark at first, all lit when complete, and no window goes dark on the way`, () => {
      const mod = makeModule('a', count, 1), p = P.emptyProgress();
      assert.deepEqual(P.windowsLit(mod, p), [false, false, false, false]);
      let before = 0;
      for (const l of mod.lessons) {
        P.setDone(p, 'lesson', l.id, true);
        const now = P.windowsLit(mod, p).filter(Boolean).length;
        assert.ok(now >= before);
        before = now;
      }
      P.setDone(p, 'exercise', 'a-e1', true);
      assert.deepEqual(P.windowsLit(mod, p), [true, true, true, true]);
    });
  }
});
