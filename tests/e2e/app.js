'use strict';
const base = require('@playwright/test');

const KEY = 'jsreact.progress.v1';
const { modules } = require('../../curriculum/index.json');

/**
 * `app` opens addresses and reads the state of the page. Every test also fails if the
 * page logs an error or warning, unless the test lists it in `expectedErrors`.
 */
const test = base.test.extend({
  expectedErrors: [[], { option: true }],
  app: async ({ page, expectedErrors }, use) => {
    const problems = [];
    const note = (text) => { if (!expectedErrors.some((e) => e.test(text))) problems.push(text); };
    page.on('pageerror', (e) => note(String(e)));
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) note(m.text()); });
    await use({
      /** Opens an address as a new visit. */
      async open(hash = '', heading) {
        await page.goto('about:blank');
        await page.goto('/index.html' + hash);
        if (heading) await base.expect(page.locator('h1')).toHaveText(heading);
        else await base.expect(page.locator('h1')).toHaveCount(1);
      },
      /** Changes the address in the open page, like a link or a typed address. */
      go: (hash) => page.evaluate((h) => { location.hash = h; }, hash),
      seed: (progress) => page.addInitScript(([key, text]) => {
        if (location.protocol === 'about:' || sessionStorage.getItem('seeded')) return;
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem(key, text);
      }, [KEY, typeof progress === 'string' ? progress : JSON.stringify(progress)]),
      saved: () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY),
      /** The lit windows of a module's house, such as '1000'. */
      windows: (id, scope = '') => page.locator(`${scope} [data-house="${id}"]`).first().evaluate((el) =>
        [1, 2, 3, 4].map((n) => Number(el.classList.contains('lit-' + n))).join('')),
      sidewaysScroll: () => page.evaluate(() => {
        scrollTo(200, scrollY);
        const moved = Math.max(scrollX, document.documentElement.scrollWidth - document.documentElement.clientWidth);
        scrollTo(0, scrollY);
        return moved;
      }),
    });
    base.expect(problems, 'errors and warnings in the console').toEqual([]);
  },
});

const moduleById = (id) => modules.find((m) => m.id === id);
/** Progress in the format of the old app, with whole modules or single ids done. */
function progressWith({ mods = [], lessons = [], exercises = [], track = 'javascript' }) {
  const record = (ids) => Object.fromEntries(ids.map((id) => [id, true]));
  return {
    lessons: record([...mods.flatMap((id) => moduleById(id).lessons.map((l) => l.id)), ...lessons]),
    exercises: record([...mods.flatMap((id) => moduleById(id).exercises.map((e) => e.id)), ...exercises]),
    ui: { track },
    updatedAt: '2025-06-01T08:00:00.000Z',
  };
}

module.exports = { test, expect: base.expect, KEY, modules, moduleById, progressWith };
