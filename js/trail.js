'use strict';
/*
 * The lake, and the footprints between the houses. They depend on where the
 * houses end up, so they are drawn after layout and again when the map resizes.
 */

const STEP = 17; // px between footprints

function lakeShape({ x, y, rx, ry }, width, shore) {
  const points = Array.from({ length: 13 }, (_, i) => {
    const angle = (i / 12) * 2 * Math.PI;
    const wobble = 1 + 0.13 * Math.sin(3 * angle + 1) + 0.06 * Math.sin(5 * angle);
    return {
      x: (width * x) / 100 + Math.cos(angle) * (rx + shore) * wobble,
      y: y + Math.sin(angle) * (ry + shore) * wobble,
    };
  });
  return smoothPath(points, true);
}

/** Pairs of boot marks along `path` between two distances. */
function footprints(path, start, end, color) {
  const step = STEP * Math.sign(end - start);
  let html = '';
  for (let i = 1; i < Math.abs(end - start) / STEP - 1; i++) {
    const here = path.getPointAtLength(start + i * step);
    const ahead = path.getPointAtLength(start + i * step + Math.sign(step));
    const angle = Math.atan2(ahead.y - here.y, ahead.x - here.x);
    const side = i % 2 ? 5 : -5;
    const x = (here.x - Math.sin(angle) * side).toFixed(1), y = (here.y + Math.cos(angle) * side).toFixed(1);
    html += `<ellipse cx="${x}" cy="${y}" rx="5.4" ry="3" fill="${color}" transform="rotate(${((angle * 180) / Math.PI).toFixed(0)} ${x} ${y})" data-step="${i}"/>`;
  }
  return html;
}

/**
 * Draws the trail inside `stage`. `getState` returns { reached, target }, as
 * positions in the module list: footprints lead to the module in progress, and
 * on to the open one (or -1). Returns { draw, destroy }.
 */
function mountTrail(stage, lake, getState) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const houses = [...stage.querySelectorAll('.places [data-scenery]')];
  let frame = 0;
  let walkedTo = -1;

  function draw() {
    cancelAnimationFrame(frame);
    const old = stage.querySelector('.trail');
    if (old) old.remove();
    // Narrow screens show the houses as a list, which has no trail.
    if (getComputedStyle(stage).getPropertyValue('--is-map').trim() !== '1') return;

    const base = stage.getBoundingClientRect();
    const doors = houses.map((house) => {
      const box = house.getBoundingClientRect();
      return { x: box.left - base.left + box.width * 0.38, y: box.bottom - base.top };
    });
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    // How far along the trail each door is: the length of the trail that ends there,
    // measured on the whole trail because its last curve depends on the next door.
    path.setAttribute('d', smoothPath(doors));
    const length = doors.length > 1 ? path.getTotalLength() : 0;
    const stops = doors.map((door) => {
      let best = 0, nearest = Infinity;
      for (let at = 0; at <= length && length > 0; at += 4) {
        const point = path.getPointAtLength(at);
        const distance = Math.hypot(point.x - door.x, point.y - door.y);
        if (distance < nearest) { nearest = distance; best = at; }
      }
      return best;
    });

    const { reached, target } = getState();
    const walks = target >= 0 && target !== reached;
    const shapes = (shore, ice, print) =>
      `<path d="${lakeShape(lake, stage.offsetWidth, 16)}" fill="${shore}"/><path d="${lakeShape(lake, stage.offsetWidth, 0)}" fill="${ice}"/>` +
      footprints(path, stops[0], stops[reached], print) +
      (walks ? `<g class="walk">${footprints(path, stops[reached], stops[target], print)}</g>` : '');
    stage.insertAdjacentHTML('afterbegin',
      `<svg class="trail" aria-hidden="true" width="${stage.offsetWidth}" height="${stage.offsetHeight}">` +
      `<g>${shapes('#b9d1db', '#c8dce4', '#94aaa9')}</g><g class="at-night">${shapes('#143640', '#1a4350', '#0f2b2d')}</g></svg>`);

    if (walks && target !== walkedTo && !reducedMotion.matches) {
      const marks = stage.querySelectorAll('.walk [data-step]');
      const pace = Math.min(55, 1800 / (marks.length / 2));
      for (const mark of marks) {
        mark.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 90, delay: Number(mark.dataset.step) * pace, fill: 'backwards' });
      }
    }
    walkedTo = target;
  }

  // The first call comes right after observe(), so this also does the first drawing.
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  });
  observer.observe(stage);

  return {
    draw,
    destroy() {
      observer.disconnect();
      cancelAnimationFrame(frame);
    },
  };
}
