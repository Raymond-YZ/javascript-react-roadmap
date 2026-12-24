'use strict';
/*
 * The snowy village: scenery, nightfall and snowballs. mountVillage() is the
 * only thing this file shares. Finished lessons light a house's windows one by
 * one through the classes lit-1 to lit-4 (see styles.css). A snowball only
 * makes them glow for a few seconds.
 */

const mountVillage = (() => {
  const TREE = {
    day: { lit: '#7d9f90', shaded: '#557a6c', snow: '#fff', shadedSnow: '#cfdcde' },
    night: { lit: '#2f6460', shaded: '#1b4041', snow: '#dfe9e6', shadedSnow: '#9dbab8' },
  };
  const HOUSES = {
    cabin: {
      day: { wall: '#c9a08b', shaded: '#a57f6c', roof: '#6d4c47', snow: '#fff', glass: '#3f4f57' },
      night: { wall: '#47706f', shaded: '#305456', roof: '#143133', snow: '#eef4f2', glass: '#0f2628' },
    },
    cottage: {
      day: { wall: '#93abb3', shaded: '#738d97', roof: '#43545c', snow: '#fff', glass: '#33434b' },
      night: { wall: '#666a6e', shaded: '#494f55', roof: '#1c2c30', snow: '#eef4f2', glass: '#0f2628' },
    },
    chapel: {
      day: { wall: '#d3bda6', shaded: '#b39b83', roof: '#6d4c47', snow: '#fff', glass: '#3f4f57' },
      night: { wall: '#567c7a', shaded: '#38605f', roof: '#143133', snow: '#eef4f2', glass: '#0f2628' },
    },
  };
  const WINDOW_LIGHT = '#ffd05f';
  const VIEW_BOX = {
    tree: '0 0 120 200',
    cabin: '0 0 150 130',
    cottage: '0 0 150 130',
    chapel: '0 -14 130 184',
  };

  const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
  const fallingSnow = (shapes) => `<g data-falling-snow>${shapes}</g>`;

  /** A fir of five overlapping tiers, lit from the left, with snow on each tier. */
  function drawTree(time) {
    const c = TREE[time];
    const tiers = 5;
    const gap = 176 / (tiers + 1.1);
    const height = gap * 1.95;
    let svg = path('M55 176h10v20H55z', '#5b4a40');
    for (let i = tiers - 1; i >= 0; i--) {
      const top = 6 + i * gap;
      const half = 13 + (i + 1) * (40 / tiers);
      const bottom = top + height;
      const at = (across, down) => `${(60 + across * half).toFixed(1)} ${(top + down * height).toFixed(1)}`;
      const side = (s) =>
        `M${at(0, 0)}C${at(s * 0.22, 0.5)} ${at(s * 0.62, 0.82)} ${at(s, 1)}` +
        `Q${60 + s * 0.45 * half} ${bottom + 5} 60 ${bottom + 1}z`;
      svg += path(side(-1), c.lit) + path(side(1), c.shaded);
      svg += fallingSnow(
        path(
          `M60 ${top - 1}C${at(-0.22, 0.5)} ${at(-0.62, 0.82)} ${59 - half} ${bottom + 0.5}` +
            `C${at(-0.7, 0.92)} ${at(-0.55, 0.9)} ${at(-0.42, 0.74)}S${at(-0.12, 0.62)} ${at(0, 0.53)}z`,
          c.snow,
        ) +
          path(
            `M60 ${top - 1}C${at(0.22, 0.5)} ${at(0.5, 0.74)} ${at(0.72, 0.86)}` +
              `C${at(0.5, 0.86)} ${at(0.35, 0.62)} ${at(0, 0.53)}z`,
            c.shadedSnow,
          ),
      );
    }
    return svg;
  }

  const CABIN_WINDOWS = ['M28 84h13v18H28z', 'M72 84h13v18H72z', 'M103 82h18v20h-18z', 'M48 50h16v16H48z'];
  const CABIN_BARS = [
    'M34.5 84v18M28 93h13',
    'M78.5 84v18M72 93h13',
    'M112 82v20M103 92h18',
    'M56 50v16M48 58h16',
  ];
  const CHAPEL_WINDOWS = [
    'M26 104q6-12 12 0v18H26z',
    'M60 112q6-11 12 0v26H60z',
    'M82 112q6-11 12 0v26H82z',
    'M102 112q6-11 12 0v26h-12z',
  ];

  function drawCabin(c) {
    return (
      path('M84 0h13v30H84z', c.shaded) +
      path('M20 62h72v62H20z', c.wall) +
      path('M92 62h40v62H92z', c.shaded) +
      path('M56 22 92 66H20z', c.wall) +
      path('M56 20h46l38 46H94z', c.roof) +
      path('M56 20 14 70', 'none', `stroke="${c.roof}" stroke-width="5"`) +
      path('M48 92h17v32H48z', c.shaded) +
      CABIN_WINDOWS.map((d) => path(d, c.glass)).join('') +
      path(CABIN_BARS.join(''), 'none', `stroke="${c.wall}" stroke-width="1.6"`) +
      fallingSnow(
        path('M82-6h17v7H82z', c.snow) +
          path('M55 15h48q5 0 8 4l28 34q-6 8-13 2-8 7-15 0-9 6-15-2-6 2-9-3L58 23 17 70l-5-5z', c.snow),
      )
    );
  }

  function drawChapel(c) {
    return (
      path('M46 92h74v74H46z', c.shaded) +
      path('M46 92 58 66h50l14 28z', c.roof) +
      path('M14 74h36v92H14z', c.wall) +
      path('M32 6 52 76H12z', c.roof) +
      path('M32 2v-9', 'none', `stroke="${c.roof}" stroke-width="2"`) +
      `<circle cx="32" cy="-8" r="2.6" fill="${c.snow}"/>` +
      CHAPEL_WINDOWS.map((d) => path(d, c.glass)).join('') +
      path('M25 142h14v24H25z', c.shaded) +
      fallingSnow(
        path('M46 90 58 62h50l15 30q-6 5-12 0-7 5-13 0-7 5-13 0-7 5-13 0-6 4-12-1z', c.snow) +
          path('M32 2 42 40q-4 5-8 0-5 5-11-2z', c.snow),
      )
    );
  }

  /**
   * The lights are in separate groups, because each finished lesson lights one window:
   * .window-1 to .window-4, and .full for the light on the snow and the chimney smoke.
   */
  function drawLights(kind) {
    const windows = kind === 'chapel' ? CHAPEL_WINDOWS : CABIN_WINDOWS;
    const halo = `stroke="${WINDOW_LIGHT}" stroke-width="9" stroke-linejoin="round" opacity=".3"`;
    const bars = (i) =>
      kind === 'chapel' ? '' : path(CABIN_BARS[i], 'none', 'stroke="#8a6a3c" stroke-width="1.6"');
    const smoke =
      kind === 'chapel'
        ? path(
            'M112 58q-7-9 1-16t0-18',
            'none',
            'stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".75"',
          )
        : path(
            'M91-12q-7-9 1-16t0-18',
            'none',
            'stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".75"',
          );
    return (
      `<g class="glow full"><ellipse cx="70" cy="${kind === 'chapel' ? 166 : 126}" rx="76" ry="9" fill="#ffcf6b" opacity=".6"/>${smoke}</g>` +
      windows
        .map(
          (d, i) =>
            `<g class="glow window-${i + 1}">${path(d, WINDOW_LIGHT, halo)}${path(d, WINDOW_LIGHT)}${bars(i)}</g>`,
        )
        .join('')
    );
  }

  function sceneryMarkup(kind) {
    const draw = (time) => {
      if (kind === 'tree') return drawTree(time);
      return kind === 'chapel' ? drawChapel(HOUSES.chapel[time]) : drawCabin(HOUSES[kind][time]);
    };
    const lights = kind === 'tree' ? '' : drawLights(kind);
    return `<svg viewBox="${VIEW_BOX[kind]}" focusable="false">${draw('day')}<g class="at-night">${draw('night')}</g>${lights}</svg>`;
  }

  /**
   * Snowfields and contour lines, as a tile that repeats every 1400 x 1500 px. Each shape is also
   * drawn one tile to either side, so lines that leave the tile go on in the next one.
   */
  function groundPicture({ land, field, contour }) {
    const blob = (cx, cy, rx, ry, phase) => {
      const points = Array.from({ length: 12 }, (_, i) => {
        const angle = (i / 12) * 2 * Math.PI;
        const wobble = 1 + 0.12 * Math.sin(3 * angle + phase) + 0.07 * Math.sin(5 * angle + 2 * phase);
        return [cx + Math.cos(angle) * rx * wobble, cy + Math.sin(angle) * ry * wobble];
      });
      return [0, -1400, 1400].map((shift) => outline(points.map(([x, y]) => [x + shift, y]))).join('');
    };
    const outline = (points) => {
      const middle = (a, b) => `${((a[0] + b[0]) / 2).toFixed(0)} ${((a[1] + b[1]) / 2).toFixed(0)}`;
      return `M${middle(points[11], points[0])}${points
        .map((p, i) => `Q${p[0].toFixed(0)} ${p[1].toFixed(0)} ${middle(p, points[(i + 1) % 12])}`)
        .join('')}z`;
    };
    const rings = [1.16, 1.34, 1.54].map(
      (s) => blob(1120, 300, 215 * s, 125 * s, 1) + blob(250, 840, 200 * s, 95 * s, 4),
    );
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="1500">` +
      path('M0 0h1400v1500H0z', land) +
      path(blob(1120, 300, 215, 125, 1) + blob(250, 840, 200, 95, 4) + blob(1030, 1230, 170, 110, 2), field) +
      path(rings.join(''), 'none', `stroke="${contour}" stroke-width="1.2"`) +
      `</svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }

  const GROUND_DAY = { land: '#e6ecea', field: '#d3dfda', contour: '#c2d0cd' };
  const GROUND_NIGHT = { land: '#19403f', field: '#1f494b', contour: '#2f6061' };

  const FLIGHT_MS = 480;
  const GLOW_MS = 5000;
  const SHORTEST_DUSK = 48; // px of scroll
  const clamp = (value) => Math.min(1, Math.max(0, value));

  /**
   * Draws the scenery inside `map`, turns day into night on scroll and throws snowballs on click.
   * Inside `map`: [data-scenery="tree|cabin|cottage|chapel"], [data-day-ends] on the last text that sits
   * straight on the snow, and [data-night-by] on the last panel.
   * onHouseHit gets the house a snowball lit, and onNoTarget runs when a throw finds nothing in view.
   * topCover returns how many pixels at the top of the window are covered, so text there is out of sight.
   * Returns { throwAtHouse, destroy }.
   */
  function mountVillage(map, { onHouseHit, onNoTarget, topCover = () => 0 } = {}) {
    const stop = new AbortController();
    const { signal } = stop;
    const running = new Set();
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const layer = document.createElement('div');
    layer.className = 'snow-layer';
    layer.setAttribute('aria-hidden', 'true');
    map.append(layer);
    map.style.setProperty('--ground-day', groundPicture(GROUND_DAY));
    map.style.setProperty('--ground-night', groundPicture(GROUND_NIGHT));

    const scenery = [...map.querySelectorAll('[data-scenery]')];
    for (const item of scenery) {
      item.classList.add('scenery');
      item.setAttribute('aria-hidden', 'true');
      item.innerHTML = sceneryMarkup(item.dataset.scenery);
    }

    const animate = (element, keyframes, options, onFinish) => {
      const animation = element.animate(keyframes, options);
      running.add(animation);
      animation.oncancel = () => running.delete(animation);
      animation.onfinish = () => {
        running.delete(animation);
        onFinish?.();
      };
    };

    // ---- Day into night. It finishes between the two markers, so no text sits on ground that is changing.
    const dayEnds = map.querySelector('[data-day-ends]');
    const nightBy = map.querySelector('[data-night-by]');
    let shown = -1;
    let frame = 0;
    const updateNight = () => {
      frame = 0;
      if (!dayEnds || !nightBy) return;
      const start = scrollY + dayEnds.getBoundingClientRect().bottom - topCover();
      const beforeLastPanel = scrollY + nightBy.getBoundingClientRect().top - innerHeight * 0.8;
      const bottom = document.documentElement.scrollHeight - innerHeight;
      // Night is complete at the bottom of the page at the latest. In a very tall window the
      // text may never leave, or only just, and then the page stays in daylight.
      const end = Math.min(Math.max(beforeLastPanel, start + SHORTEST_DUSK), bottom);
      // 50 steps, so the whole map isn't repainted on every pixel of scroll.
      const progress =
        reducedMotion.matches || end - start < SHORTEST_DUSK
          ? 0
          : Math.round(clamp((scrollY - start) / (end - start)) * 50) / 50;
      if (progress === shown) return;
      shown = progress;
      const fade = clamp((progress - 0.36) / 0.36);
      map.style.setProperty('--dusk', Math.min(0.62, progress * 1.9));
      map.style.setProperty('--night', fade * fade * (3 - 2 * fade));
    };
    const requestNight = () => (frame ||= requestAnimationFrame(updateNight));
    addEventListener('scroll', requestNight, { passive: true, signal });
    addEventListener('resize', requestNight, { signal });
    reducedMotion.addEventListener('change', requestNight, { signal });
    updateNight();

    // ---- Snowballs
    /** A hit makes the windows glow for a few seconds. Only finished lessons light them for good. */
    const glowTimers = new Map();
    function lightHouse(house) {
      clearTimeout(glowTimers.get(house));
      house.dataset.lit = 'true';
      glowTimers.set(
        house,
        setTimeout(() => delete house.dataset.lit, GLOW_MS),
      );
      onHouseHit?.(house);
    }

    function shake(item) {
      const isHouse = item.dataset.scenery !== 'tree';
      const moves = isHouse
        ? [{ transform: 'none' }, { transform: 'translateY(3px) scaleY(.96)' }, { transform: 'none' }]
        : [0, 5, -4, 2, 0].map((degrees) => ({ transform: `rotate(${degrees}deg)` }));
      animate(item.firstElementChild, moves, { duration: isHouse ? 280 : 620 });
      item.querySelectorAll('[data-falling-snow]').forEach((snow, index) => {
        for (const animation of snow.getAnimations()) animation.cancel();
        const fallen = `translateY(${34 + (index % 5) * 7}px)`;
        animate(
          snow,
          [
            { transform: 'none', opacity: 1 },
            { transform: fallen, opacity: 0, offset: 0.12, easing: 'step-end' },
            { transform: 'none', opacity: 0, offset: 0.75 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 5200, delay: (index % 5) * 50, easing: 'ease-in' },
        );
      });
    }

    function splash(x, y) {
      for (let i = 0; i < 9; i++) {
        const bit = Object.assign(document.createElement('i'), { className: 'snow-bit' });
        layer.append(bit);
        const angle = (i / 9) * 2 * Math.PI + 0.4;
        const distance = 20 + ((i * 37) % 23);
        const scale = 0.5 + ((i * 13) % 7) / 8;
        const end = `translate(${x + Math.cos(angle) * distance}px, ${y + Math.sin(angle) * distance * 0.8 + 14}px)`;
        animate(
          bit,
          [
            { transform: `translate(${x}px, ${y}px) scale(${scale})`, opacity: 1 },
            { transform: `${end} scale(${scale * 0.3})`, opacity: 0 },
          ],
          { duration: 420 + i * 22, easing: 'cubic-bezier(.1,.7,.4,1)' },
          () => bit.remove(),
        );
      }
    }

    function leaveSplat(x, y) {
      const blob = 'M9 19q-6-5 1-8 1-8 9-6 6-6 12 0 9-1 8 7 8 4 2 10 0 9-9 7-7 6-13 1-10 2-10-11z';
      const splat = Object.assign(document.createElement('i'), { className: 'snow-splat' });
      splat.innerHTML = `<svg viewBox="0 0 46 38">${path(blob, '#8fabb8', 'transform="translate(0 3)" opacity=".75"')}${path(blob, '#fff')}</svg>`;
      splat.style.cssText = `left:${x}px;top:${y}px;rotate:${Math.random() * 360}deg`;
      splat.addEventListener('animationend', () => splat.remove(), { once: true });
      layer.append(splat);
    }

    function throwAt(clientX, clientY, item) {
      // Measured now, so the ball still lands in the right place if the page scrolls under it.
      const box = layer.getBoundingClientRect();
      const x = clientX - box.left;
      const y = clientY - box.top;
      const isHouse = item && item.dataset.scenery !== 'tree';
      const land = () => {
        if (isHouse) lightHouse(item);
        if (item && !reducedMotion.matches) shake(item);
        else if (!isHouse) leaveSplat(x, y);
      };
      if (reducedMotion.matches) return land();

      const startX = box.width / 2 + (x - box.width / 2) * 0.35;
      const startY = innerHeight - box.top + 30;
      const peakY = Math.min(startY, y) - Math.max(60, innerHeight * 0.1);
      // Two elements, so sideways movement stays even while the height speeds up and slows down.
      const ball = Object.assign(document.createElement('i'), { className: 'snowball' });
      const snow = document.createElement('b');
      ball.append(snow);
      layer.append(ball);
      animate(ball, [{ transform: `translateX(${startX}px)` }, { transform: `translateX(${x}px)` }], {
        duration: FLIGHT_MS,
        fill: 'forwards',
      });
      animate(
        snow,
        [
          { transform: `translateY(${startY}px) scale(1.9)`, easing: 'cubic-bezier(.2,.6,.45,1)' },
          {
            transform: `translateY(${peakY}px) scale(1.15)`,
            offset: 0.62,
            easing: 'cubic-bezier(.55,0,.9,.6)',
          },
          { transform: `translateY(${y}px) scale(.75)` },
        ],
        { duration: FLIGHT_MS, fill: 'forwards' },
        () => {
          ball.remove();
          land();
          splash(x, y);
        },
      );
    }

    map.addEventListener(
      'click',
      (event) => {
        // Panels and controls stay for reading and clicking.
        if (
          event.defaultPrevented ||
          event.target.closest('.panel, .sheet, a, button, input, select, textarea, label')
        )
          return;
        if (String(getSelection()) !== '') return;
        throwAt(event.clientX, event.clientY, event.target.closest('[data-scenery]'));
      },
      { signal },
    );

    /** For a button, so the snowballs also work from the keyboard. Picks an unlit house on screen first. */
    function throwAtHouse() {
      const onScreen = scenery.flatMap((item) => {
        const box = item.getBoundingClientRect();
        const x = box.left + box.width / 2;
        const y = box.top + box.height * 0.6;
        const isReachable =
          box.width > 0 && document.elementFromPoint(x, y)?.closest('[data-scenery]') === item;
        return isReachable ? [{ item, x, y }] : [];
      });
      const unlit = onScreen.filter(
        ({ item }) =>
          item.dataset.scenery !== 'tree' && item.dataset.lit !== 'true' && !('full' in item.dataset),
      );
      const choices = unlit.length > 0 ? unlit : onScreen;
      const target = choices[Math.floor(Math.random() * choices.length)];
      if (target) throwAt(target.x, target.y, target.item);
      else onNoTarget?.();
    }

    function destroy() {
      stop.abort();
      cancelAnimationFrame(frame);
      for (const timer of glowTimers.values()) clearTimeout(timer);
      for (const animation of [...running]) animation.cancel();
      layer.remove();
    }

    return { throwAtHouse, destroy };
  }

  return mountVillage;
})();
