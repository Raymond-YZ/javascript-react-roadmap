'use strict';
const { test, expect, moduleById } = require('./app.js');

test('hints and solution open and close, each on its own', async ({ app, page }) => {
  await app.open('#/exercise/js-types-ex1');
  for (const [name, id] of [['hints', '#hints'], ['solution', '#solution']]) {
    const show = page.getByRole('button', { name: new RegExp('^Show ' + name) });
    await expect(page.locator(id)).toBeHidden();
    await expect(show).toHaveAttribute('aria-expanded', 'false');
    await show.click();
    await expect(page.locator(id)).toBeVisible();
    const hide = page.getByRole('button', { name: new RegExp('^Hide ' + name) });
    await expect(hide).toHaveAttribute('aria-expanded', 'true');
    await hide.click();
    await expect(page.locator(id)).toBeHidden();
  }
});

test('copy puts the exact code on the clipboard and says so', async ({ app, page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const { exercises } = require('../../curriculum/modules/js-types.json');
  await app.open('#/exercise/js-types-ex1');
  const button = page.locator('h2:has-text("Starter code") + .code button');
  await button.click();
  await expect(button).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(exercises[0].starterCode);
  await expect(button).toHaveText('Copy');
});

test('copy still works without the clipboard API', async ({ app, page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await app.open('#/exercise/js-types-ex1');
  await page.locator('.code button').first().click();
  await expect(page.locator('.code button').first()).toHaveText('Copied');
});

test.describe('when files fail to load', () => {
  test.use({ expectedErrors: [[/Failed to load resource/], { option: true }] });

  test('no curriculum: an error page, and Try again recovers', async ({ app, page }) => {
    await page.route('**/curriculum/index.json', (r) => r.fulfill({ status: 500, body: '' }));
    await app.open('', "The curriculum couldn't load");
    await expect(page.locator('.problem')).toContainText('HTTP 500');
    await page.unroute('**/curriculum/index.json');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.locator('h1')).toHaveText('JavaScript');
  });

  test('no connection for a module: an error page, other pages work, and a new visit recovers', async ({ app, page }) => {
    await page.route('**/modules/js-types.json', (r) => r.abort());
    await app.open('#/lesson/js-types-typeof', "This page couldn't load");
    await app.go('#/practice');
    await expect(page.locator('h1')).toHaveText('Practice');
    await page.unroute('**/modules/js-types.json');
    await page.goBack();
    await expect(page.locator('h1')).toHaveText('typeof Quirks & the Type Landscape');
  });

  test('a module file that is not JSON gives the error page', async ({ app, page }) => {
    await page.route('**/modules/js-types.json', (r) => r.fulfill({ body: '<html>' }));
    await app.open('#/lesson/js-types-typeof', "This page couldn't load");
    await expect(page.locator('html html')).toHaveCount(0);
  });
});

test('a slow page never replaces a newer one', async ({ app, page }) => {
  await app.open('#/', 'JavaScript');
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  await page.route('**/modules/js-types.json', async (r) => { await held; await r.continue(); });
  const asked = page.waitForRequest('**/modules/js-types.json');
  await app.go('#/lesson/js-types-typeof');
  await asked;
  await app.go('#/progress');
  await expect(page.locator('h1')).toHaveText('Your progress');
  const answered = page.waitForResponse('**/modules/js-types.json');
  release();
  await (await answered).finished();
  await page.waitForTimeout(100);
  await expect(page.locator('h1')).toHaveText('Your progress');
});

test('rapid navigation ends on the last page, with one layer of snow', async ({ app, page }) => {
  await app.open('#/', 'JavaScript');
  await page.evaluate(() => {
    for (const h of ['#/module/js-types', '#/lesson/js-types-typeof', '#/practice', '#/track/react', '#/module/js-this', '#/exercise/js-types-ex1', '#/', '#/lesson/react-hooks-usestate']) location.hash = h;
  });
  await expect(page.locator('h1')).toHaveText(moduleById('react-hooks').lessons[0].title);
  await expect(page.locator('.snow-layer')).toHaveCount(1);
});

test('a new page starts at the top with focus on its heading', async ({ app, page }) => {
  await app.open('#/lesson/js-types-typeof');
  await page.locator('.pager .next').click();
  await expect(page.locator('h1')).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(0);
});
