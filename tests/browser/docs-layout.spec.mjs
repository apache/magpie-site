import {test, expect, gotoInTheme} from './fixtures.mjs';
import {measureLayout} from './layout.mjs';
import {measureDesign} from './design.mjs';
import {mkdir} from 'node:fs/promises';
import {readFileSync} from 'node:fs';

test('documentation shares the site grid, card anatomy and reading rhythm', async ({page}) => {
  await mkdir('.builds/visual',{recursive:true});
  for (const width of [320,375,801,1151,1440,2076]) for (const theme of ['light','dark']) {
    await page.setViewportSize({width,height:1100});
    await gotoInTheme(page,'/docs',theme); await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(measureLayout)).toEqual([]);
    expect(await page.evaluate(measureDesign)).toEqual([]);
    await expect(page.locator('.docs-card-grid .workflow-card-heading > .card-badge > svg')).toHaveCount(4);
    const gap = await page.locator('.docs-overview-section').first().evaluate(el => parseFloat(getComputedStyle(el).marginTop));
    expect(gap).toBe(width <= 800 ? 32 : 64);
    await page.screenshot({path:`.builds/visual/docs-overview-${width}-${theme}.png`});
    if (width === 375) {
      await page.getByRole('button',{name:'Browse documentation',exact:true}).click();
      await expect(page.locator('#docs-sidebar')).toBeVisible();
      expect(await page.evaluate(measureLayout)).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('button',{name:'Browse documentation',exact:true})).toBeFocused();
    }
  }
  await page.goto('/docs/setup/secure-agent-setup');
  expect(await page.evaluate(measureLayout)).toEqual([]);
});

test('the framework overview, upstream docs/index.md, is published at /docs/about', async ({page}) => {
  const response = await page.goto('/docs/about/');
  expect(response.status()).toBe(200);
  await expect(page.locator('main h1')).toHaveText('What is Apache Magpie?');
  // Concepts opens with it, labelled by its own title, and marks it current.
  const concepts = page.locator('#docs-sidebar details').filter({has: page.locator('> summary', {hasText: /^Concepts$/})});
  const first = concepts.locator('> ul > li > a').first();
  await expect(first).toHaveText('What is Apache Magpie?');
  await expect(first).toHaveAttribute('href', '/docs/about');
  await expect(first).toHaveAttribute('aria-current', 'page');
  // Renaming the route must not break the way back to the upstream file.
  await expect(page.locator('a.suggest-change')).toHaveAttribute('href', 'https://github.com/apache/magpie/edit/main/docs/index.md');
  const twin = await (await page.request.get('/docs/about.md')).text();
  expect(twin).toMatch(/^# What is Apache Magpie\?\n/);
  expect(twin).toContain('Rendered page: https://magpie.apache.org/docs/about/');
  expect(twin).toContain('Source: https://github.com/apache/magpie/blob/main/docs/index.md');
  expect(await (await page.request.get('/llms.txt')).text()).toContain('(https://magpie.apache.org/docs/about.md)');
  // The docs landing links it once, and the old overview URLs lead to it.
  await page.goto('/docs');
  await expect(page.locator('main a[href="/docs/about"]')).toHaveCount(1);
  for (const old of ['/docs/index', '/docs/index.md', '/skills/index']) {
    await page.goto(old);
    await expect(page).toHaveURL(/\/docs\/about\/?$/);
  }
});

test('heading links reveal their icon on hover and keyboard focus without moving text', async ({page}) => {
  await page.goto('/#agent-isolation');
  const link=page.locator('#setup-utilities-title a'), icon=link.locator('svg');
  await page.mouse.move(0,0);
  await expect(icon).toHaveCSS('opacity','0');
  const before=await link.boundingBox();
  const alignment = await link.evaluate(el => {
    const title=el.querySelector('span').getBoundingClientRect(), owner=el.parentElement.getBoundingClientRect();
    return Math.abs((title.left+title.right-owner.left-owner.right)/2);
  });
  expect(alignment,'The icon must not reserve space in the centered title').toBeLessThan(1);
  await link.hover(); await expect(icon).toHaveCSS('opacity','1');
  expect(await link.boundingBox()).toEqual(before);
  await page.mouse.move(0,0); await link.focus();
  await expect(icon).toHaveCSS('opacity','1');
});

test.describe('touch heading links', () => {
  test.use({hasTouch:true,isMobile:true,viewport:{width:375,height:900}});
  test('permalinks remain discoverable without hover', async ({page}) => {
    await page.goto('/#agent-isolation');
    await expect(page.locator('#setup-utilities-title a svg')).toHaveCSS('opacity','1');
  });
});

test('Install, then the repository health tasks, lead the Repository health section of the sidebar', async ({page}) => {
  const tasks = [['Harden your repository','/docs/repo-health/harden-your-repository'],['Optimize for agents','/docs/repo-health/optimize-for-agents'],['Cut your CI time','/docs/repo-health/cut-ci-time']];
  await page.goto('/docs/repo-health/readme');
  // No separate section for them, and the family's section is named for its plugin.
  await expect(page.locator('#docs-sidebar summary', {hasText: /^Repository (tasks|maintenance)$/})).toHaveCount(0);
  const section = page.locator('#docs-sidebar details').filter({has: page.locator('> summary', {hasText: /^Repository health$/})});
  const rows = section.locator(':scope > ul > li > a');
  await expect(rows.first()).toHaveAttribute('href', '/docs/repo-health/install');
  for (const [index, [, href]] of tasks.entries()) await expect(rows.nth(index + 1)).toHaveAttribute('href', href);
  for (const [title, href] of tasks) {
    await section.getByRole('link', {name: title, exact: true}).click();
    await expect(page).toHaveURL(new RegExp(`${href}/?$`));
    await expect(page.locator('main h1')).toHaveText(title);
    await expect(page.locator(`#docs-sidebar a[href="${href}"]`)).toHaveAttribute('aria-current', 'page');
    // Site-owned pages have no Markdown twin, so they offer no "Copy page".
    await expect(page.locator('.copy-page')).toHaveCount(0);
    await expect(page.locator('.copy-block')).toHaveCount(1);
    for (const id of ['why','what-you-get','ask-your-agent','skills','try-these-first']) await expect(page.locator(`main h2#${id}`)).toHaveCount(1);
    // Every skill the page names has a command to try and example runs to look at.
    const names = await page.locator('main h2#skills + ul > li > a > code').allTextContents();
    const commands = await page.locator('main h2#try-these-first + p + ul > li > code').allTextContents();
    expect(commands.map(command => command.replace(/^\/magpie-[a-z-]+:/, ''))).toEqual(names);
    for (const link of await page.locator('main h2#try-these-first ~ p a').all()) expect(await link.getAttribute('href')).toMatch(/^\/docs\/[a-z-]+\/install#try-these-first$/);
  }
});

test('every section with an Install page lists it directly below its Overview', async ({page}) => {
  await page.goto('/docs/repo-health/readme');
  const orders = await page.locator('#docs-sidebar details').evaluateAll(sections => sections.map(section => ({
    section: section.querySelector(':scope > summary').textContent.trim(),
    rows: [...section.querySelectorAll(':scope > ul > li > a')].map(a => a.getAttribute('href')),
  })).filter(({rows}) => rows.some(href => href.endsWith('/install'))));
  // Every plugin family has one, so this must not pass vacuously.
  expect(orders.length).toBeGreaterThan(8);
  for (const {section, rows} of orders) expect(rows[0], section).toMatch(/\/install$/);
});

test('the old repository task addresses redirect to their new pages', async ({page}) => {
  await page.goto('/docs/tasks/cut-ci-time/');
  await expect(page).toHaveURL(/\/docs\/repo-health\/cut-ci-time\/?$/);
  await page.goto('/docs/tasks/');
  await expect(page).toHaveURL(/\/docs\/repo-health\/readme\/?$/);
});

test('optimize for agents links each of its skills to that skill', async ({page}) => {
  await page.goto('/docs/repo-health/optimize-for-agents/');
  const skills = page.locator('main h2#skills + ul > li > a');
  // CI time has its own task; it is not part of optimizing for agents.
  await expect(skills).toHaveText(['prepare-for-agents','optimize-agents-md','optimize-skill']);
  for (const name of ['prepare-for-agents','optimize-agents-md','optimize-skill']) {
    const link = skills.filter({hasText: new RegExp(`^${name}$`)});
    await expect(link).toHaveAttribute('href', `https://github.com/apache/magpie/blob/main/plugins/magpie-utilities/skills/${name}/SKILL.md`);
    await expect(link).toHaveAttribute('target', '_blank');
  }
  // One statement per paragraph in the lead.
  await expect(page.locator('main .docs-lead > p')).toHaveCount(3);
});

test('harden your repository lists every measure by area, each linking to its check', async ({page}) => {
  const data = JSON.parse(readFileSync('src/data/hardening.json', 'utf8'));
  const measures = data.areas.flatMap(area => area.categories.flatMap(category => category.measures));
  for (const width of [375,1440]) {
    await page.setViewportSize({width,height:1000});
    await page.goto('/docs/repo-health/harden-your-repository');
    const section = page.locator('#what-it-checks ~ section');
    await expect(section.locator('h3')).toHaveText(data.areas.map(area => area.label));
    const links = section.locator('li > a');
    await expect(links).toHaveText(measures.map(measure => measure.id));
    for (const [index, measure] of measures.entries()) {
      await expect(links.nth(index)).toHaveAttribute('href', measure.href);
      await expect(section.locator('li').nth(index)).toContainText(measure.title);
    }
    await expect(links.first()).toHaveAttribute('target', '_blank');
    await expect(page.locator('.docs-toc a[href="#what-it-checks"]')).toHaveText('What it checks');
    expect(await page.evaluate(measureLayout)).toEqual([]);
    expect(await page.evaluate(measureDesign)).toEqual([]);
  }
  await page.goto('/docs/repo-health/optimize-for-agents');
  await expect(page.locator('#what-it-checks')).toHaveCount(0);
});
