'use strict';
const { test, expect, moduleById, progressWith } = require('./app.js');

/** A second tab on the same saved progress. */
async function secondTab(page, hash) {
  const tab = await page.context().newPage();
  await tab.goto('/index.html' + hash);
  await expect(tab.locator('h1')).toHaveCount(1);
  return tab;
}
/** Stops the page hearing about changes in other tabs, like one the browser has frozen. */
const freeze = (page) => page.addInitScript(() => window.addEventListener('storage', (ev) => ev.stopImmediatePropagation(), true));
const mark = (page, kind) => page.locator(`[data-action="toggle-${kind}"]`).click();

test.describe('a tab that missed changes', () => {
  test.beforeEach(({ page }) => freeze(page));

  for (const [what, hash] of [['a React lesson', '#/lesson/react-hooks-usestate'], ['a React module', '#/module/react-hooks'], ['the React track', '#/track/react']]) {
    test(`opening ${what} keeps lessons marked in another tab`, async ({ app, page }) => {
      await app.open('#/', 'JavaScript');
      const other = await secondTab(page, '#/lesson/js-types-typeof');
      await mark(other, 'lesson');
      await app.go(hash);
      await expect.poll(async () => (await app.saved()).ui.track).toBe('react');
      expect((await app.saved()).lessons).toEqual({ 'js-types-typeof': true });
    });
  }

  for (const [kind, hash] of [['lesson', '#/lesson/js-this-rules'], ['exercise', '#/exercise/js-types-ex1'], ['module', '#/module/js-closures']]) {
    test(`marking a ${kind} adds to what another tab saved, and shows it`, async ({ app, page }) => {
      await app.open(hash);
      const other = await secondTab(page, '#/lesson/js-types-typeof');
      await mark(other, 'lesson');
      await other.goto('/index.html#/track/react');
      await mark(page, kind);
      const saved = await app.saved();
      expect(saved.lessons['js-types-typeof']).toBe(true);
      expect(Object.keys({ ...saved.lessons, ...saved.exercises }).length).toBe(kind === 'module' ? 9 : 2);
      expect(saved.ui.track).toBe('react');
      await expect(page.locator(`[data-action="toggle-${kind}"]`)).toHaveText(/^✓/);
    });
  }

  test('the button does what it says when another tab was faster', async ({ app, page }) => {
    await app.open('#/lesson/js-types-typeof');
    await mark(await secondTab(page, '#/lesson/js-types-typeof'), 'lesson');
    await mark(page, 'lesson');
    expect((await app.saved()).lessons).toEqual({ 'js-types-typeof': true });
    await expect(page.locator('[data-action="toggle-lesson"]')).toHaveText('✓ Lesson complete');
  });

  test('a reset in another tab stays a reset', async ({ app, page }) => {
    await app.seed(progressWith({ mods: ['js-types'] }));
    await app.open('#/lesson/js-this-rules');
    const other = await secondTab(page, '#/progress');
    other.once('dialog', (d) => d.accept());
    await other.getByRole('button', { name: 'Reset all progress' }).click();
    await mark(page, 'lesson');
    expect((await app.saved()).lessons).toEqual({ 'js-this-rules': true });
  });
});

test('changes in another tab show up in place, on this tab\'s own track', async ({ app, page }) => {
  await app.open('#/', 'JavaScript');
  await page.evaluate(() => { scrollTo(0, 300); document.querySelector('.places a').dataset.same = 'yes'; });
  await page.locator('.places [data-place="js-prototypes"]').focus();
  const other = await secondTab(page, '#/module/js-types');
  await mark(other, 'module');
  await expect(page.locator('#houses-lit')).toHaveText('1 of 13 houses lit');
  expect(await app.windows('js-types', '.places')).toBe('1111');
  await expect(page.locator('.trail ellipse').first()).toBeAttached(); // the footprints moved on to the second house
  await other.goto('/index.html#/lesson/react-hooks-usestate');
  await mark(other, 'lesson');
  await expect(page.locator('#overall')).toHaveText('9% done');
  await expect(page.locator('.intro .button')).toContainText(moduleById('js-closures').lessons[0].title);
  await expect(page.locator('[data-same="yes"]')).toHaveCount(1);
  await expect(page.locator('.places [data-place="js-prototypes"]')).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(300);
  await page.locator('.places [data-place="js-this"]').press('Enter');
  await expect(page.locator('#sheet h2')).toHaveText(moduleById('js-this').title);
  await expect(page.locator('h1')).toHaveText('JavaScript');
});

test('a full storage keeps this tab\'s progress in memory', async ({ app, page }) => {
  await app.seed(progressWith({ lessons: ['js-types-typeof'] }));
  await page.addInitScript(() => { Storage.prototype.setItem = function (key) { if (key.startsWith('jsreact')) throw new DOMException('full', 'QuotaExceededError'); }; });
  await app.open('#/lesson/js-types-equality');
  await mark(page, 'lesson');
  await app.go('#/exercise/react-hooks-ex1');
  await expect(page.locator('[data-action="toggle-exercise"]')).toBeVisible();
  await mark(page, 'exercise');
  await app.go('#/progress');
  await expect(page.locator('[data-live="progress-count"]')).toContainText('2 of 51 lessons and 1 of 53 exercises');
});
