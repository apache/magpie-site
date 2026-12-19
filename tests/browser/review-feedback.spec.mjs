import { test, expect, installPausedClock } from './fixtures.mjs';
import { measureLayout } from './layout.mjs';

for (const seed of [.55,.999]) test.describe(`hero visit seeded ${seed}`, () => {
  test.use({heroRandom:seed});
  test('random initial example advances from its visible state', async ({page}) => {
    await page.setViewportSize({width:1440,height:1100});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await installPausedClock(page);
    await page.goto('/');
    await expect(page.locator('astro-island[ssr][client=load]')).toHaveCount(0);
    const dots = page.locator('.reel-dot'), count = await dots.count();
    const initial = Math.floor(seed * count);
    await expect(dots.nth(initial)).toHaveAttribute('aria-pressed','true');
    await expect(page.locator('.reel-slide:not([inert])')).toHaveAttribute('aria-label',new RegExp(`^${initial+1} of ${count}:`));
    await page.clock.fastForward(8100);
    await expect(dots.nth((initial+1)%count)).toHaveAttribute('aria-pressed','true');
    await page.getByRole('button',{name:'Next use case',exact:true}).click();
    await page.clock.fastForward(16000);
    await expect(dots.nth((initial+2)%count)).toHaveAttribute('aria-pressed','true');
  });
});

test('section menu and heading links work with keyboard, queries and history', async ({page}) => {
  for (const width of [320,375,1440]) {
    await page.setViewportSize({width,height:900});
    await page.goto('/?source=review#overview');
    const menu = page.locator('.home-navigation'), summary = menu.locator('summary');
    const header = page.locator('.header-inner');
    expect(await header.evaluate(el => el.getBoundingClientRect().height)).toBeLessThanOrEqual(width < 801 ? 72 : 80);
    await summary.focus(); await page.keyboard.press('Enter');
    await expect(menu).toHaveAttribute('open','');
    const links = menu.locator('a[href^="#"]');
    await expect(links).toHaveCount(8);
    for (const link of await links.all()) {
      const hash = await link.getAttribute('href');
      await expect(page.locator(hash)).toHaveCount(1);
    }
    await page.keyboard.press('Escape'); await expect(summary).toBeFocused();
    await expect(menu).not.toHaveAttribute('open');
    await summary.click();
    await menu.getByRole('link',{name:'Security and isolation',exact:true}).click();
    await expect(page).toHaveURL(/\?source=review#agent-isolation$/);
    await expect(menu).not.toHaveAttribute('open');
    await expect(page.locator('#agent-isolation')).toBeFocused();
    await expect(page.locator('#agent-isolation .section-heading a')).toHaveAttribute('href','#agent-isolation');
    await page.goBack(); await expect(page).toHaveURL(/\?source=review#overview$/);
    await page.goForward(); await expect(page).toHaveURL(/\?source=review#agent-isolation$/);
    await summary.click(); await page.locator('#agent-isolation .section-heading').click();
    await expect(menu).not.toHaveAttribute('open');
  }
});

test('security layers show each attempt stopped at its own layer, one line per attempt', async ({page}) => {
  await page.goto('/#agent-isolation');
  await expect(page.locator('#agent-isolation .workflow-card')).toHaveCount(1);
  await expect(page.locator('#agent-isolation')).not.toContainText('Hawaii');
  for (const width of [375,801,1101,1440]) {
    await page.setViewportSize({width,height:1000});
    const attempts=page.locator('.defense-attempt');
    await expect(attempts).toHaveCount(6);
    await expect(attempts.filter({has:page.locator('.lucide-x')})).toHaveCount(5);
    await expect(attempts.last()).toHaveAttribute('data-outcome','allowed');
    expect(await page.evaluate(measureLayout)).toEqual([]);
    for (const text of await page.locator('.attempt-text, .defense-layer-name').all()) {
      if (await text.isVisible()) expect(await text.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
    if (width > 1100) {
      await expect(page.locator('.defense-layer-name')).toHaveText(['Clean environment','Sandbox','Egress','Action guard','Your approval','Your project']);
      // Every marker stops one layer further in than the one above it.
      const centers=await attempts.locator('.attempt-marker > svg').evaluateAll(nodes => nodes.map(el => { const r=el.getBoundingClientRect(); return (r.left+r.right)/2; }));
      for (let i=1;i<centers.length;i++) expect(centers[i]).toBeGreaterThan(centers[i-1]);
      // Short rows: each attempt and its result take one line apiece, and the
      // card's quote takes one line.
      const lines = el => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
      for (const text of await page.locator('.attempt-text > *').all()) expect(await text.evaluate(lines)).toBe(1);
      expect(await page.locator('.isolation-protected > .workflow-card-emphasis').evaluate(lines)).toBe(1);
    }
    await expect(page.locator('.security-scene .workflow-card-heading').filter({hasText:'Good old days'})).toHaveCount(6);
  }
});
