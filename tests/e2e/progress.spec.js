'use strict';
const fs = require('node:fs');
const { test, expect, KEY, modules, progressWith } = require('./app.js');

const LESSON = '#/lesson/js-types-equality';
const file = (text) => ({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });

test('progress saved by the old app loads', async ({ app, page }) => {
  await app.seed(progressWith({ mods: ['react-hooks', 'react-capstone'], lessons: ['react-state-colocation', 'gone'], track: 'react' }));
  await app.open('', 'React');
  expect(await app.windows('react-hooks', '.places')).toBe('1111');
  await expect(page.locator('.places [data-house="react-hooks"]')).toHaveAttribute('data-full', '');
  expect(await app.windows('react-capstone', '.places')).toBe('1111');
  await expect(page.locator('#houses-lit')).toHaveText('2 of 13 houses lit');
});

for (const text of ['{broken', '[]', 'null', '{"lessons":[1],"exercises":7,"ui":null}']) {
  test(`unreadable saved progress ${text} starts empty and can be saved over`, async ({ app, page }) => {
    await app.seed(text);
    await app.open(LESSON);
    await page.locator('[data-action="toggle-lesson"]').click();
    expect((await app.saved()).lessons).toEqual({ 'js-types-equality': true });
  });
}

test('a lesson lights its own window, survives a reload and goes off again', async ({ app, page }) => {
  await app.open(LESSON);
  const button = page.locator('[data-action="toggle-lesson"]');
  await expect(button).toHaveText('Mark lesson complete');
  await button.click();
  await expect(button).toHaveText('✓ Lesson complete');
  expect(await app.windows('js-types')).toBe('0100');
  await page.reload();
  await expect(button).toHaveText('✓ Lesson complete');
  await app.go('#/');
  await expect(page.locator('h1')).toHaveText('JavaScript');
  expect(await app.windows('js-types', '.places')).toBe('0100');
  await expect(page.locator('.places [data-house="js-types"] .window-2')).toHaveCSS('opacity', '1');
  await expect(page.locator('.places [data-house="js-types"] .window-1')).toHaveCSS('opacity', '0');
  await app.go(LESSON);
  await button.click();
  expect(await app.windows('js-types')).toBe('0000');
  expect((await app.saved()).lessons).toEqual({});
});

test('exercises light the tower of the chapel, and the last lesson adds the smoke', async ({ app, page }) => {
  const capstone = modules.find((m) => m.id === 'react-capstone');
  await app.seed(progressWith({ lessons: capstone.lessons.slice(1).map((l) => l.id), exercises: capstone.exercises.slice(1).map((e) => e.id), track: 'react' }));
  await app.open('#/exercise/' + capstone.exercises[0].id);
  expect(await app.windows('react-capstone')).toBe('0011');
  await page.locator('[data-action="toggle-exercise"]').click();
  expect(await app.windows('react-capstone')).toBe('1011');
  await app.go('#/lesson/' + capstone.lessons[0].id);
  await page.locator('[data-action="toggle-lesson"]').click();
  await expect(page.locator('[data-house="react-capstone"]').first()).toHaveAttribute('data-full', '');
  await page.reload();
  await expect(page.locator('[data-house="react-capstone"]').first()).toHaveAttribute('data-full', '');
});

test('"I already know this" fills the house, survives a reload and toggles off', async ({ app, page }) => {
  await app.open('#/module/js-closures');
  const button = page.locator('[data-action="toggle-module"]');
  await expect(button).toHaveText('I already know this, mark it complete');
  await button.click();
  await expect(button).toHaveText('✓ Module complete');
  await expect(page.locator('#sheet .tick.on')).toHaveCount(8);
  await expect(page.locator('#houses-lit')).toHaveText('1 of 13 houses lit');
  await page.reload();
  await expect(button).toHaveText('✓ Module complete');
  expect(await app.windows('js-closures', '.places')).toBe('1111');
  await button.click();
  expect(await app.windows('js-closures', '.places')).toBe('0000');
  await expect(page.locator('.places [data-house="js-closures"]')).not.toHaveAttribute('data-full');
});

test('everything done reads 100% and offers a review', async ({ app, page }) => {
  await app.seed(progressWith({ mods: modules.map((m) => m.id) }));
  await app.open();
  await expect(page.locator('#overall')).toHaveText('100% done');
  await expect(page.locator('.last h2')).toHaveText('This track is done');
  await app.go('#/practice');
  await expect(page.locator('.finish h2')).toHaveText('Every exercise is done');
});

for (const [kind, hash] of [['lesson', LESSON], ['exercise', '#/exercise/js-types-ex2'], ['module', '#/module/js-types']]) {
  test(`marking a ${kind} complete keeps the reader's place, focus and open parts`, async ({ app, page }) => {
    await app.open(hash);
    if (kind === 'exercise') await page.getByRole('button', { name: /Show hints/ }).click();
    const button = page.locator(`[data-action="toggle-${kind}"]`);
    await button.scrollIntoViewIfNeeded();
    const scrolled = () => page.evaluate(() => scrollY + (document.getElementById('sheet')?.scrollTop ?? 0));
    const place = async () => Math.round((await button.boundingBox()).y);
    await button.focus();
    const before = await place();
    expect(await scrolled()).toBeGreaterThan(0);
    await page.keyboard.press('Enter');
    await expect(button).toHaveText(/^✓/);
    await page.waitForTimeout(300);
    expect(Math.abs((await place()) - before)).toBeLessThanOrEqual(1);
    await expect(button).toBeFocused();
    if (kind === 'exercise') await expect(page.locator('#hints')).toBeVisible();
  });
}

test.describe('backups', () => {
  const start = progressWith({ mods: ['js-types'], lessons: ['js-this-rules'], track: 'react' });

  test('an export goes back in after a reset', async ({ app, page }) => {
    await app.seed(start);
    await app.open('#/progress', 'Your progress');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export progress' }).click()]);
    expect(download.suggestedFilename()).toMatch(/^js-react-roadmap-progress-\d{4}-\d\d-\d\d\.json$/);
    const text = fs.readFileSync(await download.path(), 'utf8');
    expect(JSON.parse(text)).toEqual(start);
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Reset all progress' }).click();
    await expect(page.locator('#overall')).toHaveText('0% done');

    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Import backup' }).click()]);
    await chooser.setFiles(file(text));
    await expect(page.locator('#import-msg')).toHaveText('Backup restored.');
    await expect(page.locator('#houses-lit')).toHaveText('1 of 13 houses lit');
    const { updatedAt, ...saved } = await app.saved();
    expect({ ...saved, updatedAt: start.updatedAt }).toEqual(start);
    await page.reload();
    await expect(page.locator('#houses-lit')).toHaveText('1 of 13 houses lit');
  });

  for (const text of ['not json', '{}', '[]', '{"lessons":[],"exercises":[]}', '{"lessons":{"a":true}}', '']) {
    test(`the file ${JSON.stringify(text)} is refused and changes nothing`, async ({ app, page }) => {
      await app.seed(start);
      await app.open('#/progress', 'Your progress');
      const before = await app.saved();
      await page.locator('#import-file').setInputFiles(file(text));
      await expect(page.locator('#import-msg')).toContainText('Nothing was changed');
      expect(await app.saved()).toEqual(before);
      await expect(page.locator('#houses-lit')).toHaveText('1 of 13 houses lit');
      // The same file can be picked again, and a good one still works after a bad one.
      await page.locator('#import-file').setInputFiles(file('{"lessons":{},"exercises":{}}'));
      await expect(page.locator('#import-msg')).toHaveText('Backup restored.');
    });
  }

  test('html in a backup never becomes part of the page', async ({ app, page }) => {
    await app.open('#/progress', 'Your progress');
    await page.locator('#import-file').setInputFiles(file('{"lessons":{"<img src=x>":true},"exercises":{},"ui":{"track":"<img src=x>"}}'));
    await expect(page.locator('#import-msg')).toHaveText('Backup restored.');
    await expect(page.locator('img')).toHaveCount(0);
  });

  test('reset asks first: cancel keeps everything, accept clears it and keeps the track', async ({ app, page }) => {
    await app.seed(start);
    await app.open('#/progress', 'Your progress');
    const reset = page.getByRole('button', { name: 'Reset all progress' });
    page.once('dialog', (d) => d.dismiss());
    await reset.click();
    expect((await app.saved()).lessons).toEqual(start.lessons);
    page.once('dialog', (d) => d.accept());
    await reset.click();
    await expect(page.locator('#overall')).toHaveText('0% done');
    expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBeNull();
    await app.go('#/');
    await expect(page.locator('h1')).toHaveText('React');
  });
});

test('without storage the app works, and progress lasts until the page closes', async ({ app, page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } }));
  await app.open(LESSON);
  await page.locator('[data-action="toggle-lesson"]').click();
  await app.go('#/progress');
  await expect(page.locator('[data-live="progress-count"]')).toContainText('1 of 51 lessons');
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Reset all progress' }).click();
  await expect(page.locator('#overall')).toHaveText('0% done');
});
