'use strict';
const { test, expect, modules, moduleById, progressWith } = require('./app.js');

const PAGES = ['#/', '#/track/react', '#/module/js-types', '#/lesson/js-types-equality', '#/exercise/js-types-ex1', '#/practice', '#/progress', '#/nope'];

for (const [width, height] of [[1440, 900], [1024, 768], [720, 450], [390, 844], [320, 640]]) {
  test(`${width}px wide: nothing is cut off sideways and the navigation works`, async ({ app, page }) => {
    await page.setViewportSize({ width, height });
    await app.seed(progressWith({ mods: ['js-types'] }));
    for (const hash of PAGES) {
      await app.open(hash);
      for (const fold of await page.locator('[data-action="toggle-fold"]').all()) await fold.click();
      expect(await app.sidewaysScroll(), hash).toBe(0);
      // The page clips what sticks out, so text and controls are checked one by one.
      const cut = await page.locator('h1, h2, h3, p, a, button, .plate, .panel, .sheet:not([hidden]), .code').evaluateAll((els) => els.filter((el) => {
        const box = el.getBoundingClientRect();
        return box.width > 1 && !el.closest('.visually-hidden') && el.id !== 'message' && (box.left < -1 || box.right > innerWidth + 1);
      }).map((el) => el.outerHTML.slice(0, 80)));
      expect(cut, hash).toEqual([]);
    }
    const bar = page.locator('#topbar');
    for (const [name, heading] of [['Practice', 'Practice'], ['Progress', 'Your progress'], ['Roadmap', 'JavaScript']]) {
      await bar.getByRole('link', { name, exact: true }).click();
      await expect(page.locator('h1')).toHaveText(heading);
    }
    await expect(page.locator('#throw')).toBeInViewport({ ratio: 1 });
  });
}

test('1180px is a list with module pages, 1181px is a map with panels', async ({ app, page }) => {
  const panel = page.locator('#sheet h2'), title = moduleById('js-this').title;
  await page.setViewportSize({ width: 1181, height: 900 });
  await app.open('#/module/js-this', 'JavaScript');
  await expect(panel).toHaveText(title);
  await expect(page.locator('.trail')).toBeAttached();
  await page.setViewportSize({ width: 1180, height: 900 });
  await expect(page.locator('h1')).toHaveText(title);
  await expect(page.locator('#sheet')).toHaveCount(0);
  await page.setViewportSize({ width: 1181, height: 900 });
  await expect(panel).toHaveText(title);
});

test('the map turns into a list in module order, and its houses lead to pages', async ({ app, page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await app.open('#/', 'JavaScript');
  await expect(page.locator('.trail')).toHaveCount(0);
  const tops = await page.locator('.places .place').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  await page.locator('.places [data-place="js-types"]').click();
  await expect(page.locator('h1')).toHaveText(moduleById('js-types').title);
  await page.locator('[data-action="toggle-module"]').click();
  await expect(page.locator('#houses-lit')).toHaveText('1 of 13 houses lit');
  await page.locator('.crumb a').click();
  await expect(page.locator('h1')).toHaveText('JavaScript');
});

test('the top bar fits on one row or two, also when everything is done', async ({ app, page }) => {
  await app.seed(progressWith({ mods: modules.map((m) => m.id) }));
  await app.open('#/practice', 'Practice');
  await expect(page.locator('#houses-lit')).toHaveText('13 of 13 houses lit');
  for (const width of [1440, 1000, 920, 861, 860, 720, 500, 390, 360]) {
    await page.setViewportSize({ width, height: 800 });
    const bar = await page.evaluate(() => {
      const box = (s) => document.querySelector('#topbar ' + s).getBoundingClientRect();
      const row = (a, b) => box(a).top < box(b).bottom && box(b).top < box(a).bottom;
      return {
        height: document.getElementById('topbar').offsetHeight,
        fits: ['.brand', '.sections', '.tally', '#throw'].every((s) => box(s).left >= 0 && box(s).right <= innerWidth),
        throwBesideBrand: row('.brand', '#throw'),
        tallyBesideSections: row('.sections', '.tally'),
      };
    });
    expect(bar, width + 'px').toEqual({ height: expect.any(Number), fits: true, throwBesideBrand: true, tallyBesideSections: true });
    expect(bar.height, width + 'px').toBeLessThanOrEqual(122); // scroll-padding-top in styles.css
  }
});

test('a tagline lines up with its heading', async ({ app, page }) => {
  for (const width of [390, 720, 860]) {
    await page.setViewportSize({ width, height: 800 });
    await app.open('#/module/js-this');
    const left = (s) => page.locator(s).evaluate((el) => el.getBoundingClientRect().left);
    expect(await left('.tagline'), width + 'px').toBe(await left('h1'));
  }
});

test('long words in titles wrap inside their boxes', async ({ app, page }) => {
  const long = structuredClone(modules);
  long[0].title = 'useSyncExternalStoreWithSelectorAndMuchMore';
  long[0].lessons[0].title = 'useSyncExternalStoreWithSelectorAndMuchMoreInOneVeryLongIdentifier';
  await page.route('**/curriculum/index.json', (r) => r.fulfill({ json: { version: 1, modules: long } }));
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 800 });
    for (const hash of ['#/', '#/module/js-types', '#/lesson/js-types-equality', '#/practice', '#/progress']) {
      await app.open(hash);
      const spills = await page.locator('h1, h2, h3, p, .button, .plate, .row-name, .pager a').evaluateAll((els) =>
        els.filter((el) => el.offsetParent && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline').map((el) => el.outerHTML.slice(0, 80)));
      expect(spills, `${hash} at ${width}px`).toEqual([]);
      expect(await page.locator('.places .plate').evaluateAll((els) => els.filter((el) => el.offsetWidth > el.closest('.place').offsetWidth).length)).toBe(0);
    }
  }
});
