'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const loadApp = require('./load-app.js');

const run = loadApp(['js/map.js', 'js/trail.js'], { straight: { getPointAtLength: (at) => ({ x: at, y: 0 }) } });
const marks = (html) => [...html.matchAll(/cx="([-\d.]+)".*?data-step="(\d+)"/g)].map((m) => [Number(m[1]), Number(m[2])]);

test('footprints go from start to end, in either direction', () => {
  const there = marks(run('footprints(straight, 0, 170, "#000")'));
  const back = marks(run('footprints(straight, 170, 0, "#000")'));
  assert.equal(there.length, 8);
  assert.equal(back.length, 8);
  assert.deepEqual(there[0], [17, 1]);
  assert.deepEqual(back[0], [153, 1]);
});

test('no footprints between a door and itself', () => assert.equal(run('footprints(straight, 50, 50, "#000")'), ''));

test('the lake is a closed shape without a corner', () => {
  for (const track of ['javascript', 'react']) {
    const d = run(`lakeShape(MAPS.${track}.lake, 1280, 0)`);
    assert.doesNotMatch(d, /NaN/);
    const n = d.match(/-?[\d.]+/g).map(Number);
    const angle = (x, y) => Math.atan2(y, x);
    assert.ok(Math.abs(angle(n[2] - n[0], n[3] - n[1]) - angle(n.at(-2) - n.at(-4), n.at(-1) - n.at(-3))) < 0.05);
    assert.equal(d.match(/^M([-\d. ]+)C/)[1], d.match(/([-\d.]+ [-\d.]+)$/)[1]);
  }
});
