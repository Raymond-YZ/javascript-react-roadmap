'use strict';
const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { MAPS, MAP_HEIGHT, layoutMap, houseKind, smoothPath } = require('../../js/map.js');
const { modules } = require('../../curriculum/index.json');

// What a house takes up on the map: the plate is 204px wide (.place in styles.css), and
// a house of the widest size with a three-line plate stays under 215px high.
const PLACE_WIDTH = 204, PLACE_HEIGHT = 215;
const boxes = (layout, stage) => Object.entries(layout.spots).map(([id, s]) => ({ id, x: (stage * s.x) / 100, y: s.y }));
function assertApart(layout, stage) {
  const all = boxes(layout, stage);
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => {
    const apart = Math.abs(a.x - b.x) >= PLACE_WIDTH || Math.abs(a.y - b.y) >= PLACE_HEIGHT;
    assert.ok(apart, `${a.id} and ${b.id} overlap on a ${stage}px map`);
  }));
}
const invented = (n) => Array.from({ length: n }, (_, i) => ({ id: 'new-' + i, track: 'javascript' }));

describe('layoutMap', () => {
  for (const track of Object.keys(MAPS)) {
    const mods = modules.filter((m) => m.track === track);
    test(`${track}: every module has a hand-placed spot, and every spot a module`, () => {
      assert.deepEqual(Object.keys(MAPS[track].places).sort(), mods.map((m) => m.id).sort());
    });
    for (const stage of [1117, 1280]) {
      test(`${track}: houses stay apart and on a ${stage}px map, also with 9 new modules`, () => {
        const layout = layoutMap(track, [...mods, ...invented(9)]);
        assert.equal(Object.keys(layout.spots).length, mods.length + 9);
        assertApart(layout, stage);
        for (const box of boxes(layout, stage)) {
          assert.ok(box.x >= 0 && box.x + PLACE_WIDTH <= stage + 32, box.id + ' leaves the map sideways');
          assert.ok(box.y >= 0 && box.y + PLACE_HEIGHT <= layout.height, box.id + ' leaves the map at the bottom');
        }
      });
    }
  }

  test('new modules get rows of four below the map, and the map grows', () => {
    const top = (n) => layoutMap('react', invented(n));
    assert.equal(top(0).height, MAP_HEIGHT);
    assert.equal(top(4).height, top(1).height);
    assert.ok(top(5).height > top(4).height);
    for (const spot of Object.values(top(9).spots)) assert.ok(spot.y > MAP_HEIGHT);
  });

  test('an id from Object.prototype gets an automatic spot', () => {
    const { spots } = layoutMap('javascript', [{ id: 'constructor' }]);
    assert.ok(Number.isFinite(spots.constructor.x) && spots.constructor.y > MAP_HEIGHT);
  });
});

test('houseKind follows the track, and a capstone is the chapel', () => {
  assert.equal(houseKind({ id: 'js-x', track: 'javascript' }), 'cabin');
  assert.equal(houseKind({ id: 'react-x', track: 'react' }), 'cottage');
  assert.equal(houseKind({ id: 'js-capstone', track: 'javascript' }), 'chapel');
  assert.equal(houseKind({ id: 'capstone-notes', track: 'react' }), 'cottage');
});

test('smoothPath passes through every point', () => {
  assert.equal(smoothPath([]), '');
  assert.equal(smoothPath([{ x: 1, y: 2 }]), 'M1.0 2.0');
  const d = smoothPath([{ x: 0, y: 0 }, { x: 10, y: 5 }, { x: 20, y: 0 }]);
  assert.match(d, /^M0\.0 0\.0C.* 10\.0 5\.0C.* 20\.0 0\.0$/);
  assert.doesNotMatch(d, /NaN/);
});

test('a closed path has no corner where it ends', () => {
  const d = smoothPath([{ x: 10, y: 0 }, { x: 0, y: 10 }, { x: -10, y: 0 }, { x: 0, y: -10 }, { x: 10, y: 0 }], true);
  const n = d.match(/-?[\d.]+/g).map(Number);
  const leaving = [n[2] - n[0], n[3] - n[1]], arriving = [n.at(-2) - n.at(-4), n.at(-1) - n.at(-3)];
  assert.deepEqual(leaving.map((v) => v.toFixed(1)), arriving.map((v) => v.toFixed(1)));
});
