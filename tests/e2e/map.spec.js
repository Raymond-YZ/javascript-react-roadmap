'use strict';
const { test, expect, modules, moduleById, progressWith } = require('./app.js');

const place = (page, id) => page.locator(`.places [data-place="${id}"]`);
const snowballs = (page) => page.locator('.snowball, .snow-bit, .snow-splat, [data-lit]');

test.describe('opening a house', () => {
  for (const how of ['click on the house', 'click on the plate', 'keyboard']) {
    test(`${how} opens the module and throws nothing`, async ({ app, page }) => {
      await app.open('#/', 'JavaScript');
      const link = place(page, 'js-event-loop');
      if (how === 'keyboard') { await link.focus(); await page.keyboard.press('Enter'); }
      else await link.locator(how.endsWith('house') ? '.scenery' : '.plate').click();
      await expect(page.locator('#sheet h2')).toHaveText(moduleById('js-event-loop').title);
      await expect(page.locator('#sheet h2')).toBeFocused();
      await expect(page).toHaveURL(/#\/module\/js-event-loop$/);
      await expect(link).toHaveAttribute('aria-current', 'true');
      await expect(snowballs(page)).toHaveCount(0);
    });
  }

  for (const how of ['Escape', 'the close button']) {
    test(`${how} closes it and focus goes back to the house`, async ({ app, page }) => {
      await app.open('#/module/js-this', 'JavaScript');
      if (how === 'Escape') await page.keyboard.press('Escape');
      else await page.locator('#sheet .close').click();
      await expect(page.locator('#sheet')).toBeHidden();
      await expect(place(page, 'js-this')).toBeFocused();
      await expect(page).toHaveTitle(/^JavaScript/);
    });
  }
});

// The panel must neither hide its own house nor leave parts of the intro beside it.
for (const width of [1181, 1280, 1440, 1700, 1920, 2560]) {
  test(`${width}px wide: an open panel leaves its house in view and no part of the intro around it`, async ({ app, page }) => {
    await page.setViewportSize({ width, height: 900 });
    await app.open('#/', 'JavaScript');
    const sides = new Set();
    for (const mod of modules) {
      await app.go('#/module/' + mod.id);
      await expect(page.locator('#sheet h2')).toHaveText(mod.title);
      const seen = await page.evaluate((id) => {
        const sheet = document.getElementById('sheet').getBoundingClientRect();
        const crosses = (box) => box.width > 0 && box.left < sheet.right && box.right > sheet.left;
        const house = document.querySelector(`.places [data-place="${id}"]`).getBoundingClientRect();
        // Sideways only: the panel stays put while the map scrolls under it.
        const parts = [...document.querySelectorAll('.intro > *, .intro a')].filter((el) => {
          const style = getComputedStyle(el);
          return style.visibility === 'visible' && !style.clipPath.includes('50%') && crosses(el.getBoundingClientRect());
        });
        return { side: document.getElementById('sheet').classList.contains('on-left') ? 'left' : 'right',
          coversHouse: crosses(house), covered: parts.map((el) => el.tagName + el.className) };
      }, mod.id);
      expect(seen.covered, mod.id).toEqual([]);
      expect(seen.coversHouse, mod.id).toBe(false);
      sides.add(seen.side);
    }
    if (width < 2560) expect([...sides].sort()).toEqual(['left', 'right']);
  });
}

test('the intro behind a panel cannot take focus, the page keeps its h1, and closing brings the intro back', async ({ app, page }) => {
  await app.open('#/module/js-this', 'JavaScript');
  await expect(page.getByRole('heading', { level: 1, name: 'JavaScript' })).toHaveCount(1);
  const focusable = await page.locator('.intro a').evaluateAll((links) => links.filter((a) => { a.focus(); return document.activeElement === a; }).length);
  expect(focusable).toBe(0);
  await page.locator('#sheet .close').click();
  await expect(page.locator('.intro .button')).toBeVisible();
  await expect(page.locator('.intro h1')).toHaveCSS('clip-path', 'none');
});

test('resizing the window keeps the open panel off its house', async ({ app, page }) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await app.open('#/module/js-modules', 'JavaScript');
  await page.setViewportSize({ width: 1200, height: 900 });
  await expect.poll(() => page.evaluate(() => {
    const sheet = document.getElementById('sheet').getBoundingClientRect();
    const house = document.querySelector('.places [data-place="js-modules"]').getBoundingClientRect();
    return house.left < sheet.right && house.right > sheet.left;
  })).toBe(false);
});

test('closing a panel brings its house back into the window', async ({ app, page }) => {
  await app.open('#/module/js-types', 'JavaScript');
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect(place(page, 'js-types')).not.toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(place(page, 'js-types')).toBeFocused();
  await expect(place(page, 'js-types')).toBeInViewport({ ratio: 1 });
});

test('closing a panel does not scroll when its house is in the window', async ({ app, page }) => {
  await app.open('#/module/js-prototypes', 'JavaScript');
  await page.evaluate(() => scrollTo(0, 250));
  await page.keyboard.press('Escape');
  await expect(place(page, 'js-prototypes')).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(250);
});

test.describe('the keyboard and an open panel', () => {
  const focusedPlace = (page) => page.evaluate(() => document.activeElement.dataset.place || document.activeElement.className);
  /** Houses that Tab reaches, and whether the panel hid any of them completely at that moment. */
  async function walk(page) {
    await page.evaluate(() => { scrollTo(0, 0); document.querySelector('h1').focus({ preventScroll: true }); });
    const reached = [], hidden = [];
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab');
      const now = await page.evaluate(() => {
        const a = document.activeElement, sheet = document.getElementById('sheet');
        if (sheet.contains(a) || a.closest('.last') || a === document.body) return null;
        if (!a.dataset.place) return { };
        const b = a.getBoundingClientRect(), s = sheet.getBoundingClientRect();
        return { id: a.dataset.place, hidden: !sheet.hidden && b.left >= s.left && b.right <= s.right && b.top >= s.top && b.bottom <= s.bottom };
      });
      if (!now) break;
      if (now.id) reached.push(now.id);
      if (now.hidden) hidden.push(now.id);
    }
    return { reached, hidden };
  }

  test('Shift+Tab from its heading goes to the houses, and Tab leads out to the last panel', async ({ app, page }) => {
    await app.open('#/module/js-prototypes', 'JavaScript');
    await expect(page.locator('#sheet h2')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    expect(moduleById(await focusedPlace(page))).toBeTruthy();
    await page.locator('#sheet a').last().focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('.last .button')).toBeFocused();
  });

  test('Tab skips houses the panel covers, until it closes', async ({ app, page }) => {
    await app.open('#/module/js-prototypes', 'JavaScript');
    const open = await walk(page);
    expect(open.hidden).toEqual([]);
    expect(open.reached).toContain('js-prototypes');
    expect(open.reached).not.toContain('js-this');
    await page.keyboard.press('Escape');
    await expect(place(page, 'js-prototypes')).toBeFocused();
    expect((await walk(page)).reached).toHaveLength(7);
  });

  test('a resize that uncovers a house brings it back', async ({ app, page }) => {
    await app.open('#/module/js-prototypes', 'JavaScript');
    await expect(place(page, 'js-this')).toHaveAttribute('tabindex', '-1');
    await page.setViewportSize({ width: 2560, height: 900 });
    await expect(place(page, 'js-this')).not.toHaveAttribute('tabindex');
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(place(page, 'js-this')).toHaveAttribute('tabindex', '-1');
  });
});

/** The colors along a line that leaves `locator` to the left, as relative luminance. */
async function luminanceOutside(page, locator, distance) {
  const box = await locator.boundingBox();
  const shot = await page.screenshot({ animations: 'disabled', clip: { x: Math.round(box.x) - distance, y: Math.round(box.y + box.height / 2), width: distance, height: 1 } });
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob());
    const canvas = new OffscreenCanvas(image.width, 1).getContext('2d');
    canvas.drawImage(image, 0, 0);
    const line = [...canvas.getImageData(0, 0, image.width, 1).data];
    const part = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    return Array.from({ length: image.width }, (_, i) => 0.2126 * part(line[i * 4]) + 0.7152 * part(line[i * 4 + 1]) + 0.0722 * part(line[i * 4 + 2]));
  }, shot.toString('base64'));
}
const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

test('the focus ring and the outline of the open house stand out at every time of day', async ({ app, page }) => {
  await app.open('#/module/js-prototypes', 'JavaScript');
  const link = place(page, 'js-prototypes');
  for (const [dusk, night] of [[0, 0], [0.3, 0], [0.62, 0], [0.62, 0.25], [0.62, 0.5], [0.62, 0.75], [0.62, 1]]) {
    await page.locator('#view').evaluate((el, [d, n]) => { el.style.setProperty('--dusk', d); el.style.setProperty('--night', n); }, [dusk, night]);
    for (const [what, target] of [['open', link.locator('.plate')], ['focus', link]]) {
      if (what === 'focus') { await page.locator('#throw').focus(); await page.keyboard.press('Shift+Tab'); await link.focus(); }
      const line = await luminanceOutside(page, target, 14);
      const best = Math.max(...line.slice(4).map((c) => contrast(c, line[0])));
      expect(best, `${what} ring at dusk ${dusk}, night ${night}`).toBeGreaterThanOrEqual(3);
      expect(Math.max(...line.slice(4)) - Math.min(...line.slice(4)), 'two tones').toBeGreaterThan(0.5);
    }
  }
});

test('houses beside a lesson get the same focus ring', async ({ app, page }) => {
  await app.open('#/lesson/js-types-equality');
  await page.locator('#footer a').focus();
  await page.keyboard.press('Shift+Tab');
  const link = page.locator('.next-door .place').last();
  await expect(link).toBeFocused();
  await expect.poll(() => page.locator('#view').evaluate((el) => el.style.getPropertyValue('--night'))).toBe('1');
  const line = await luminanceOutside(page, link, 14);
  expect(Math.max(...line.slice(4).map((c) => contrast(c, line[0])))).toBeGreaterThanOrEqual(3);
});

test('leaving a page takes its listeners and observers along', async ({ app, page }) => {
  await page.addInitScript(() => {
    window.observing = new Set();
    window.ResizeObserver = class extends ResizeObserver {
      observe(...args) { window.observing.add(this); super.observe(...args); }
      disconnect() { window.observing.delete(this); super.disconnect(); }
    };
    // Counted where they are made: a leftover listener would throw into a snow layer that is no longer on the page.
    window.thrown = 0;
    const { append } = Element.prototype;
    Element.prototype.append = function (...nodes) {
      window.thrown += nodes.filter((n) => n.classList?.contains('snowball')).length;
      append.apply(this, nodes);
    };
  });
  await app.open('#/', 'JavaScript');
  for (const [hash, heading] of [['#/track/react', 'React'], ['#/practice', 'Practice'], ['#/track/javascript', 'JavaScript'], ['#/progress', 'Your progress'], ['#/', 'JavaScript']]) {
    await app.go(hash);
    await expect(page.locator('h1')).toHaveText(heading);
  }
  expect(await page.evaluate(() => window.observing.size)).toBe(1);
  await page.mouse.click(700, 120);
  await expect(page.locator('.snow-splat')).toHaveCount(1);
  expect(await page.evaluate(() => window.thrown)).toBe(1);
  await app.go('#/practice');
  await expect(page.locator('h1')).toHaveText('Practice');
  expect(await page.evaluate(() => window.observing.size)).toBe(0);
});

test.describe('snowballs', () => {
  const start = progressWith({ lessons: ['js-types-typeof'] });
  // An empty corner of a house's box is not the house, so tests aim at its wall.
  async function clickHouse(page, house) {
    await house.scrollIntoViewIfNeeded();
    const box = await house.boundingBox();
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.6);
  }

  test('a hit lights every window for a while and changes no progress', async ({ app, page }) => {
    await app.seed(start);
    await app.open('#/practice', 'Practice');
    const house = page.locator('.strip [data-house="js-types"]');
    await clickHouse(page, house);
    await expect(page.locator('.snowball')).toHaveCount(1);
    await expect(house).toHaveAttribute('data-lit', 'true');
    await expect(house.locator('.window-4')).toHaveCSS('opacity', '1');
    await expect(house.locator('.full')).toHaveCSS('opacity', '0');
    await expect(page.locator('#message')).toContainText('Your progress is unchanged');
    expect(await app.windows('js-types')).toBe('1000');
    await expect(house).not.toHaveAttribute('data-lit', { timeout: 8000 });
    await expect(house.locator('.window-4')).toHaveCSS('opacity', '0');
    await expect(house.locator('.window-1')).toHaveCSS('opacity', '1');
    expect(await app.saved()).toEqual(start);
    await expect(page.locator('.snowball, .snow-bit')).toHaveCount(0);
  });

  test('open snow gets a splat, and panels and links get nothing', async ({ app, page }) => {
    await app.open('#/practice', 'Practice');
    await page.locator('.columns h2').first().click();
    await expect(page.locator('.snowball')).toHaveCount(0);
    await page.mouse.click(760, 110);
    await expect(page.locator('.snow-splat')).toHaveCount(1);
  });

  test('the button works from the keyboard and never changes progress', async ({ app, page }) => {
    await app.seed(start);
    await app.open('#/', 'JavaScript');
    await page.locator('#throw').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.places [data-lit]')).toHaveCount(1);
    await page.keyboard.press('Space');
    await expect(page.locator('.places [data-lit]')).toHaveCount(2);
    await expect(page.locator('#throw')).toBeFocused();
    await expect(page).toHaveURL(/#?\/?$/);
    expect(await app.saved()).toEqual(start);
  });

  test('with nothing in view the button says so', async ({ app, page }) => {
    await page.setViewportSize({ width: 390, height: 500 });
    await app.open('#/lesson/js-types-typeof');
    await page.locator('.prose').evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY + 400));
    await page.locator('#throw').click();
    await expect(page.locator('#message')).toBeInViewport();
    await expect(page.locator('#message')).toContainText('No house or tree in view');
  });

  test('leaving while a snowball flies leaves nothing behind', async ({ app, page }) => {
    await app.open('#/', 'JavaScript');
    await page.locator('#throw').click();
    await page.locator('#topbar').getByRole('link', { name: 'Progress' }).click();
    await page.waitForTimeout(800);
    await expect(snowballs(page)).toHaveCount(0);
    await expect(page.locator('#message')).toBeEmpty();
  });

  test('ten quick throws and a resize in between settle down again', async ({ app, page }) => {
    await app.open('#/', 'JavaScript');
    for (let i = 0; i < 5; i++) await page.locator('#throw').click();
    await page.setViewportSize({ width: 1000, height: 800 });
    for (let i = 0; i < 5; i++) await page.locator('#throw').click();
    await expect(page.locator('.snowball, .snow-bit')).toHaveCount(0);
  });
});

test.describe('day and night', () => {
  const night = (page) => page.locator('#view').evaluate((el) => Number(getComputedStyle(el).getPropertyValue('--night')));
  const toBottom = (page) => page.evaluate(() => scrollTo(0, document.body.scrollHeight));

  for (const hash of ['#/', '#/track/react', '#/practice', '#/progress', '#/lesson/js-types-typeof', '#/exercise/js-types-ex1']) {
    test(`${hash} is day at the top and night at the bottom`, async ({ app, page }) => {
      await app.open(hash);
      expect(await night(page)).toBe(0);
      await toBottom(page);
      await expect.poll(() => night(page)).toBe(1);
    });
  }

  // Where the bottom of the page comes before the last panel would have brought the night.
  for (const [width, height, hash] of [[1440, 2400, '#/practice'], [1024, 1366, '#/'], [1024, 1366, '#/progress'], [2560, 1440, '#/progress']]) {
    test(`${hash} still turns to night in a ${width}x${height} window, once its heading is gone`, async ({ app, page }) => {
      await page.setViewportSize({ width, height });
      await app.open(hash);
      expect(await night(page)).toBe(0);
      const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      const shown = () => page.evaluate(() => {
        const view = document.getElementById('view');
        const bar = document.getElementById('topbar').getBoundingClientRect().bottom;
        return { changing: Number(view.style.getPropertyValue('--dusk')) > 0, text: view.querySelector('[data-day-ends]').getBoundingClientRect().bottom > bar + 1 };
      });
      for (let y = 0; y <= max; y += Math.max(5, max / 60)) {
        await page.evaluate((to) => new Promise((done) => { scrollTo(0, to); requestAnimationFrame(() => requestAnimationFrame(done)); }), y);
        const { changing, text } = await shown();
        expect(changing && text, 'at ' + y).toBe(false);
      }
      await toBottom(page);
      await expect.poll(() => night(page)).toBe(1);
    });
  }

  for (const [width, height, hash] of [[2560, 1440, '#/'], [1440, 2400, '#/'], [1440, 2400, '#/progress']]) {
    test(`${hash} stays day in a ${width}x${height} window, where its heading never leaves`, async ({ app, page }) => {
      await page.setViewportSize({ width, height });
      await app.open(hash);
      await toBottom(page);
      await page.waitForTimeout(200);
      expect(await night(page)).toBe(0);
      await expect(page.locator('#view')).toHaveAttribute('style', /--dusk: 0;/);
    });
  }

  test.describe('with reduced motion', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });
    test('it stays day, nothing flies, and a throw still lights a house', async ({ app, page }) => {
      await app.open('#/', 'JavaScript');
      await page.locator('#throw').click();
      await expect(page.locator('[data-lit]')).toHaveCount(1);
      expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
      await expect(page.locator('.snowball, .snow-bit')).toHaveCount(0);
      await app.go('#/module/js-modules');
      await expect(page.locator('.trail .walk').first()).toBeAttached();
      expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
      await toBottom(page);
      await page.waitForTimeout(200);
      expect(await night(page)).toBe(0);
    });
  });
});

test('footprints lead to the module in progress and on to the open one', async ({ app, page }) => {
  await app.seed(progressWith({ mods: ['js-types', 'js-closures'] }));
  await app.open('#/', 'JavaScript');
  await expect(page.locator('.trail ellipse').first()).toBeAttached();
  await expect(page.locator('.trail .walk')).toHaveCount(0);
  await place(page, 'js-async').click();
  await expect(page.locator('.trail .walk ellipse').first()).toBeAttached();
  await expect(page.locator('.trail')).toHaveCount(1);
  await expect(place(page, 'js-this')).toHaveClass(/is-here/);
});

test('footprints reach the last house when the track is done', async ({ app, page }) => {
  await app.seed(progressWith({ mods: modules.filter((m) => m.track === 'javascript').map((m) => m.id) }));
  await app.open('#/', 'JavaScript');
  await expect(page.locator('.trail ellipse').first()).toBeAttached();
  const distance = await page.evaluate(() => {
    const door = document.querySelector('.places [data-house="js-modules"]').getBoundingClientRect();
    const prints = [...document.querySelectorAll('.trail > g:first-of-type > ellipse')].map((el) => el.getBoundingClientRect());
    return Math.min(...prints.map((p) => Math.hypot(p.x - (door.x + door.width * 0.38), p.y - door.bottom)));
  });
  expect(distance).toBeLessThan(60);
});

test('modules without a place on the map get a house and open', async ({ app, page }) => {
  const extra = Array.from({ length: 5 }, (_, i) => ({ id: 'js-new-' + i, title: `A brand new module with a rather long title, number ${i}`, tagline: '', track: 'javascript', estimatedMinutes: 30,
    lessons: Array.from({ length: 7 }, (_, n) => ({ id: `js-new-${i}-${n}`, title: 'Lesson ' + n, minutes: 5 })), exercises: [] }));
  await page.route('**/curriculum/index.json', (r) => r.fulfill({ json: { version: 1, modules: [...modules, ...extra] } }));
  await app.open('#/', 'JavaScript');
  await expect(page.locator('.places .place')).toHaveCount(12);
  const overlaps = await page.locator('.places .place').evaluateAll((els) => {
    const boxes = els.map((el) => el.getBoundingClientRect());
    const last = document.querySelector('.last').getBoundingClientRect();
    return boxes.flatMap((a, i) => [
      ...boxes.slice(i + 1).filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom).map(() => 'house ' + i),
      ...(a.bottom > last.top + 60 ? ['bottom ' + i] : []),
    ]);
  });
  expect(overlaps).toEqual([]);
  await place(page, 'js-new-4').click();
  await expect(page.locator('#sheet h2')).toHaveText(extra[4].title);
});

test('the ground repeats without a seam', async ({ app, page }) => {
  await app.open('#/', 'JavaScript');
  for (const ground of ['--ground-day', '--ground-night']) {
    // How often each edge of the picture changes color, from top to bottom.
    const [left, right] = await page.evaluate(async (name) => {
      const image = new Image();
      image.src = document.getElementById('view').style.getPropertyValue(name).slice(5, -2);
      await image.decode();
      const canvas = Object.assign(document.createElement('canvas'), { width: 1400, height: 1500 });
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(image, 0, 0);
      return [0, 1399].map((x) => {
        const { data } = context.getImageData(x, 0, 1, 1500);
        const marks = [];
        for (let y = 1; y < 1500; y++) {
          const isLand = (row) => Math.abs(data[row * 4] - data[0]) < 6;
          if (isLand(y - 1) && !isLand(y)) marks.push(y);
        }
        return marks;
      });
    }, ground);
    expect(left.length).toBeGreaterThan(0);
    expect(right.length).toBe(left.length);
    left.forEach((y, i) => expect(Math.abs(y - right[i])).toBeLessThanOrEqual(3));
  }
});
