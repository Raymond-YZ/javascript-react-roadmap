'use strict';
const { test, expect, modules, progressWith, moduleById } = require('./app.js');

test.describe('addresses', () => {
  const pages = [
    ['', 'JavaScript', 'Roadmap'],
    ['#/', 'JavaScript', 'Roadmap'],
    ['#/track/javascript', 'JavaScript', 'Roadmap'],
    ['#/track/react', 'React', 'Roadmap'],
    ['#/module/react-hooks', 'React', 'Roadmap'],
    ['#/lesson/js-types-typeof', 'typeof Quirks & the Type Landscape', 'Roadmap'],
    ['#/exercise/js-types-ex1', 'Coercion puzzles: predict the output', 'Practice'],
    ['#/practice', 'Practice', 'Practice'],
    ['#/progress', 'Your progress', 'Progress'],
  ];
  for (const [hash, heading, tab] of pages) {
    test(`${hash || 'no hash'} opens ${heading}`, async ({ app, page }) => {
      await app.open(hash, heading);
      await expect(page.locator('.sections a[aria-current]')).toHaveText(tab);
      await expect(page).toHaveTitle(/ · JS \+ React Roadmap$/);
    });
  }

  test('every module, lesson and exercise address opens the right thing', async ({ app, page }) => {
    test.slow();
    await app.open();
    for (const mod of modules) {
      await app.go('#/module/' + mod.id);
      await expect(page.locator('#sheet h2')).toHaveText(mod.title);
      for (const kind of ['lesson', 'exercise']) {
        for (const item of mod[kind + 's']) {
          await app.go(`#/${kind}/${item.id}`);
          await expect(page.locator('h1')).toHaveText(item.title);
          await expect(page.locator(`[data-action="toggle-${kind}"]`)).toHaveAttribute('data-id', item.id);
        }
      }
    }
  });

  test('an unknown track shows the current one, as before', async ({ app }) => {
    await app.seed(progressWith({ track: 'react' }));
    await app.open('#/track/rust', 'React');
    expect((await app.saved()).ui.track).toBe('react');
  });

  for (const hash of ['#/nothing', '#/module/nope', '#/lesson/nope', '#/exercise/nope', '#/module/constructor', '#/lesson/%E0%A4%A', '#/module/%3Cimg%20src=x%3E', '#nothing']) {
    test(`${hash} says not found and leads back`, async ({ app, page }) => {
      await app.open(hash, 'Not found');
      await page.getByRole('link', { name: 'Back to the roadmap' }).click();
      await expect(page.locator('h1')).toHaveText('JavaScript');
    });
  }

  test('back and forward go through pages, tracks and open modules', async ({ app, page }) => {
    await app.open('#/', 'JavaScript');
    await page.locator('.places [data-place="js-types"]').click();
    await expect(page.locator('#sheet h2')).toHaveText(moduleById('js-types').title);
    await page.locator('#sheet .rows a').first().click();
    await expect(page.locator('h1')).toHaveText('typeof Quirks & the Type Landscape');
    await page.goBack();
    await expect(page.locator('#sheet h2')).toHaveText(moduleById('js-types').title);
    await page.goBack();
    await expect(page.locator('#sheet')).toBeHidden();
    await page.goForward();
    await expect(page.locator('#sheet h2')).toBeVisible();
    await page.goForward();
    await expect(page.locator('h1')).toHaveText('typeof Quirks & the Type Landscape');
  });

  test('the track switch changes the map and is remembered', async ({ app, page }) => {
    await app.open('#/', 'JavaScript');
    await page.locator('.track-switch').getByRole('link', { name: 'React' }).click();
    await expect(page.locator('h1')).toHaveText('React');
    await expect(page.locator('.places .place')).toHaveCount(6);
    await expect(page.locator('.track-switch a[aria-current]')).toHaveText('React');
    await app.open('#/', 'React');
  });

  test('every page can be reached from the page itself', async ({ app, page }) => {
    await app.open('#/', 'JavaScript');
    await page.locator('.intro .button').click();
    await expect(page.locator('h1')).toHaveText('typeof Quirks & the Type Landscape');
    await page.locator('.pager .next').click();
    await expect(page.locator('h1')).toHaveText('== vs === and the Abstract Equality Algorithm');
    await page.locator('.pager .previous').click();
    await expect(page.locator('h1')).toHaveText('typeof Quirks & the Type Landscape');
    await page.locator('.crumb a').click();
    await expect(page.locator('#sheet h2')).toHaveText(moduleById('js-types').title);
    await page.locator('#topbar').getByRole('link', { name: 'Practice' }).click();
    await page.locator('.rows a').first().click();
    await expect(page.locator('h1')).toHaveText('Coercion puzzles: predict the output');
  });
});
