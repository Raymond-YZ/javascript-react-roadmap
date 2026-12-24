'use strict';
/*
 * Where things stand on each track's map. No DOM, so Node can load it too.
 * The map is up to 1280px wide: x is a percentage of its width, y is in pixels.
 */

const MAPS = {
  javascript: {
    // module id: [x, y, house width]
    places: {
      'js-types': [43, 262, 112],
      'js-closures': [66, 74, 100],
      'js-this': [77, 350, 126],
      'js-prototypes': [47, 560, 106],
      'js-event-loop': [9, 560, 118],
      'js-async': [23, 900, 108],
      'js-modules': [58, 930, 122],
    },
    lake: { x: 90, y: 760, rx: 190, ry: 92 },
    trees: [[60, 210, 66], [84.5, 60, 82], [91, 130, 58], [70, 480, 74], [36, 610, 80], [2, 700, 64], [27.5, 650, 60], [14, 1010, 82], [42, 850, 58], [77.6, 1000, 76], [82, 1070, 60]],
  },
  react: {
    places: {
      'react-mental-model': [47, 90, 116],
      'react-hooks': [74, 210, 108],
      'react-reconciliation': [50, 440, 122],
      'react-performance': [14, 560, 112],
      'react-state': [30, 880, 120],
      'react-capstone': [64, 860, 118],
    },
    lake: { x: 86, y: 640, rx: 170, ry: 96 },
    trees: [[66.6, 80, 80], [91, 190, 70], [92, 330, 58], [40, 400, 62], [6, 520, 78], [32.5, 700, 60], [22, 1000, 80], [52, 1010, 66], [83, 900, 84], [88, 990, 60], [58.5, 830, 56]],
  },
};
const MAP_HEIGHT = 1190;

// Modules without a hand-placed spot get rows of their own below the map.
const ROW_HEIGHT = 330;
const ROW_SPOTS = [[6, 40, 112], [30, 0, 104], [53, 60, 118], [76, 20, 108]];

function layoutMap(track, mods) {
  const map = MAPS[track];
  const spots = {};
  let extra = 0;
  for (const mod of mods) {
    if (Object.prototype.hasOwnProperty.call(map.places, mod.id)) {
      const [x, y, size] = map.places[mod.id];
      spots[mod.id] = { x, y, size };
    } else {
      const [x, y, size] = ROW_SPOTS[extra % ROW_SPOTS.length];
      const row = Math.floor(extra / ROW_SPOTS.length);
      spots[mod.id] = { x, y: MAP_HEIGHT + 10 + row * ROW_HEIGHT + y, size };
      extra++;
    }
  }
  const height = MAP_HEIGHT + Math.ceil(extra / ROW_SPOTS.length) * ROW_HEIGHT;
  return { spots, height, lake: map.lake, trees: map.trees.map(([x, y, size]) => ({ x, y, size })) };
}

/** JavaScript is a village of cabins and React one of cottages. A capstone is the chapel. */
function houseKind(mod) {
  if (/-capstone$/.test(mod.id)) return 'chapel';
  return mod.track === 'react' ? 'cottage' : 'cabin';
}

/** A smooth line through points, as an svg path. A closed one ends at its first point, without a corner there. */
function smoothPath(points, closed = false) {
  if (points.length === 0) return '';
  const at = (x, y) => x.toFixed(1) + ' ' + y.toFixed(1);
  const pull = 0.19;
  let d = 'M' + at(points[0].x, points[0].y);
  for (let i = 0; i < points.length - 1; i++) {
    const from = points[i], to = points[i + 1];
    const before = points[i - 1] || (closed ? points[points.length - 2] : from);
    const after = points[i + 2] || (closed ? points[1] : to);
    d += 'C' + at(from.x + (to.x - before.x) * pull, from.y + (to.y - before.y) * pull) + ' ' +
      at(to.x - (after.x - from.x) * pull, to.y - (after.y - from.y) * pull) + ' ' + at(to.x, to.y);
  }
  return d;
}

if (typeof module !== 'undefined') {
  module.exports = { MAPS, MAP_HEIGHT, layoutMap, houseKind, smoothPath };
}
