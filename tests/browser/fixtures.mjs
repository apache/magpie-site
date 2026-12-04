import { test as base, expect } from '@playwright/test';

export { expect };

// page.clock.install() alone keeps fake time running at wall-clock speed, so on
// a loaded runner an autoplay tick can fire between two steps of a test and
// advance the hero once more than the test drove it. Pausing right after the
// install leaves fastForward/runFor as the only way time moves. Call before
// page.goto: clock calls are replayed into every new document.
export const installPausedClock = async page => {
  const start = Date.UTC(2026, 0, 1);
  await page.clock.install({time: start});
  await page.clock.pauseAt(start + 1000);
};

// Opens a route in a theme by storing the preference before the page loads.
// Setting it after goto and reloading straight away can abort an island's
// still-loading script, which runtimeHealth then reports as a failure. Init
// scripts run in the order they were added, so a later theme overrides an
// earlier one and a test can still switch themes between visits.
export const gotoInTheme = async (page, route, theme) => {
  await page.addInitScript(theme => localStorage.setItem('magpie-theme', theme), theme);
  const response = await page.goto(route);
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  return response;
};

export const test = base.extend({
  heroRandom: [0, {option:true}],
  heroStart: [async ({page, heroRandom}, use) => {
    await page.addInitScript(value => { Math.random = () => value; }, heroRandom);
    await use();
  }, {auto:true}],
  runtimeHealth:[async ({page}, use) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    // Astro catches import/hydration failures and logs them; pageerror alone
    // misses those failures, leaving apparently healthy but inert SSR markup.
    page.on('console', message => {
      if (message.type() === 'error' && /astro-island|hydrat|Invalid hook|React error|dynamically imported module/i.test(message.text())) errors.push(message.text());
    });
    page.on('requestfailed', request => {
      if (request.resourceType() === 'script') errors.push(`${request.url()}: ${request.failure()?.errorText}`);
    });
    await use();
    expect(errors, 'No failed scripts, hydration errors or uncaught browser errors').toEqual([]);
  }, {auto:true}],
  // A test with `route` annotations runs only when one of those pages changed
  // (scripts/quality/select-tests.mjs), so it must not depend on any other:
  // opening one fails it, and the declaration cannot drift from the test.
  declaredRoutes:[async ({page}, use, testInfo) => {
    const declared = testInfo.annotations.filter(a => a.type === 'route').map(a => a.description);
    const opened = new Set();
    if (declared.length) page.on('framenavigated', frame => {
      const url = new URL(frame.url());
      if (frame === page.mainFrame() && url.protocol.startsWith('http')) opened.add(url.pathname);
    });
    await use();
    const same = path => path.replace(/\/index\.html$/, '/').replace(/\/?$/, '/');
    const undeclared = [...opened].filter(path => !declared.some(route => same(route) === same(path)));
    expect(undeclared, 'A test with route annotations opens only the pages it declares').toEqual([]);
  }, {auto:true}],
});
