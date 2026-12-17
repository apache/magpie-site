import { test, expect, gotoInTheme } from './fixtures.mjs';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { measureLayout } from './layout.mjs';
import { measurePuzzles } from './puzzles.mjs';
import { measureDesign } from './design.mjs';
import { mkdir } from 'node:fs/promises';

if (!process.env.MAGPIE_TEST_MANIFEST) throw new Error('Use npm run test:browser so tests own a fresh build and server.');
const manifest = JSON.parse(readFileSync(process.env.MAGPIE_TEST_MANIFEST, 'utf8'));
const widths = [320, 375, 600, 800, 801, 1150, 1151, 1440, 1524, 1920];
const checkAccessibility = async page => {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
  expect(result.violations.map(v => ({ id:v.id, nodes:v.nodes.map(n => ({ target:n.target, summary:n.failureSummary })) }))).toEqual([]);
};
test('footer links include service marks and the Apache Magpie LinkedIn page', async ({ page }) => {
  await page.goto('/');
  const footer = page.locator('.site-footer');
  const exploreLinks = footer.locator('.footer-column').first().locator('a');
  await expect(exploreLinks).toHaveCount(6);
  await expect(exploreLinks.locator('.footer-link-icon')).toHaveCount(6);
  const linkedin = footer.getByRole('link', { name: 'LinkedIn' });
  await expect(linkedin).toHaveAttribute('href', 'https://www.linkedin.com/company/apache-magpie/');
  await expect(linkedin).toHaveAttribute('target', '_blank');
  await expect(linkedin).toHaveAttribute('rel', 'noreferrer');
  await expect(linkedin.locator('img')).toHaveAttribute('src', '/service-logos/linkedin.svg');
  await expect(footer.getByRole('link', { name: 'Discord' }).locator('img')).toHaveAttribute('src', '/service-logos/discord.svg');
  for (const src of await footer.locator('a[href^="https://"] img').evaluateAll(images => [...new Set(images.map(image => image.getAttribute('src')))])) {
    expect((await page.request.get(src)).status(), src).toBe(200);
  }
});
const checkLayout = async page => {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await expect.poll(() => page.evaluate(measureLayout), { message:'Layout must settle without overflow or misaligned shared components' }).toEqual([]);
  expect(await page.evaluate(measureDesign),'Shared visual rules must hold on every page and state').toEqual([]);
  expect(await page.evaluate(measurePuzzles),'Process pieces must mate through Magpie').toEqual([]);
};
// Each route test declares its page: select-tests.mjs runs it only when that
// page's output changed, and fixtures.mjs holds it to the declaration. This
// one breaks it on purpose, so a guard that stops catching it fails the run.
test('a route test that opens a page it does not declare fails', { annotation:{ type:'route', description:'/brand/' } }, async ({ page }) => {
  test.fail(true, 'declares /brand/ but also opens /');
  await page.goto('/brand/');
  await page.goto('/');
});
for (const { route } of manifest.pages) test('responsive and accessible ' + route, { annotation:{ type:'route', description:route } }, async ({ page }) => {
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  const response = await page.goto(route);
  expect(response.headers()['x-magpie-build']).toBe(manifest.token);
  // Layout and accessibility checks scale with the page. The longest docs page
  // (secure-agent-setup, ~400 KB) needs more than the default budget on a
  // one-CPU runner; every other route keeps it, so a stuck page still fails.
  test.slow((await response.body()).length > 300_000, 'a very long page');
  await page.evaluate(() => document.fonts.ready);
  for (const width of widths) {
    await page.setViewportSize({ width, height:900 });
    await checkLayout(page);
  }
  // Both themes and narrow/desktop structures on every generated HTML route.
  for (const width of [375, 1280]) for (const theme of ['light','dark']) {
    await page.setViewportSize({ width, height:900 });
    await gotoInTheme(page, route, theme);
    await page.evaluate(() => document.fonts.ready);
    await checkLayout(page);
    await checkAccessibility(page);
  }
  expect(failures).toEqual([]);
});

test('all carousel and tab states, keyboard, long copy and text zoom', async ({ page }) => {
  await page.goto('/');
  for (const width of [320, 800, 801, 1280, 1920]) {
    await page.setViewportSize({ width, height:1000 });
    const checkColumns = async (panel,baseline) => {
      const offsets = await panel.locator('.workflow-checklist > li:first-child > svg').evaluateAll(icons => icons.map(icon => icon.getBoundingClientRect().left-icon.closest('.workflow-card').getBoundingClientRect().left));
      expect(offsets.length).toBeGreaterThan(0);
      if (baseline.length) {
        expect(offsets).toHaveLength(baseline.length);
        offsets.forEach((offset,i) => expect(Math.abs(offset-baseline[i]),'Checklist markers must keep their column between stages').toBeLessThan(1));
      }
      else baseline.push(...offsets);
    };
    const heroColumns = [];
    for (const [index,dot] of (await page.locator('.reel-dot').all()).entries()) {
      if(width<=1100) await page.getByLabel('Try an example').selectOption(String(index));
      else await dot.click(); await expect(dot).toHaveAttribute('aria-pressed','true'); await checkLayout(page);
      await checkColumns(page.locator('.reel-slide:not([inert])'),heroColumns);
    }
    for (const name of ['Software lifecycle phases','Security lifecycle phases']) {
      if(width<=1100) {
        const scene=page.locator(name.startsWith('Software')?'.software-lifecycle':'.security-walkthrough');
        for(const row of await scene.locator('.mobile-workflow').all()) {
          await row.locator(':scope > summary').click();
          await expect(row.locator('.mobile-workflow-body')).toBeVisible();
          await checkLayout(page);
        }
        continue;
      }
      const tabs = page.getByRole('tablist', { name }).getByRole('tab');
      const columns = [];
      const states = await tabs.all();
      for (const tab of states) {
        await tab.click(); await expect(tab).toHaveAttribute('aria-selected','true'); await checkLayout(page);
        const panel = page.locator('#'+await tab.getAttribute('aria-controls'));
        await checkColumns(panel,columns);
        if (name === 'Software lifecycle phases') await expect(panel.locator('.workflow-card .workflow-card-heading > .card-badge > svg')).toHaveCount(3);
      }
      await tabs.last().press('Home'); await expect(tabs.first()).toBeFocused();
      await tabs.first().press('ArrowRight'); await expect(tabs.nth(1)).toBeFocused();
      await tabs.nth(1).press('End'); await expect(tabs.last()).toBeFocused();
    }
  }
  await expect(page.locator('.reel-window')).toHaveAttribute('aria-live','polite');
  await page.setViewportSize({ width:1280, height:1000 });
  await page.evaluate(() => {
    document.querySelector('.reel-slide:not([inert]) .workflow-card-title').textContent = 'A very long maintenance task with unbreakable identifiers: VeryLongProjectAndMaintenanceWorkflowIdentifier';
    const list = document.querySelector('.reel-slide:not([inert]) .workflow-checklist');
    list.append(list.firstElementChild.cloneNode(true));
    document.documentElement.style.fontSize = '200%';
  });
  await checkLayout(page);
  await page.setViewportSize({ width:320, height:900 });
  await checkLayout(page);
});

test('documentation search, no results, retry, focus and mobile navigation', async ({ page }) => {
  await page.setViewportSize({ width:320, height:900 });
  await page.goto('/docs/');
  const browse = page.getByRole('button', { name:'Browse documentation' });
  await browse.click(); await expect(browse).toHaveAttribute('aria-expanded','true');
  await expect(page.locator('.docs-main')).toHaveAttribute('inert','');
  await checkAccessibility(page);
  await page.keyboard.press('Escape'); await expect(browse).toBeFocused();
  const search = page.getByRole('button', { name:/Search docs/ });
  await search.click(); await expect(page.getByRole('dialog')).toBeVisible();
  await checkAccessibility(page);
  await page.keyboard.press('Shift+Tab'); await expect(page.getByRole('dialog').locator(':focus')).toHaveCount(1);
  await page.getByRole('searchbox').focus();
  await page.getByRole('searchbox').fill('zzzz-nothing-here');
  await expect(page.locator('.search-status')).toContainText('No pages found');
  await page.getByRole('searchbox').fill('security');
  await expect(page.locator('.search-results a')).not.toHaveCount(0);
  await page.getByRole('searchbox').press('ArrowDown');
  await expect(page.locator('.search-results a').first()).toBeFocused();
  await page.keyboard.press('Escape'); await expect(search).toBeFocused();
  await page.reload();
  await page.route('**/search-index.json', route => route.fulfill({ status:503, body:'Unavailable' }));
  await search.click(); await expect(page.locator('.search-status')).toContainText('temporarily unavailable');
  await page.keyboard.press('Escape'); await page.unroute('**/search-index.json');
  await search.click(); await expect(page.locator('.search-results a')).not.toHaveCount(0);
});

test('installation variants, clipboard and persistent theme', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read','clipboard-write']);
  await page.goto('/start/');
  const select = page.getByLabel('Which agent do you use?');
  await expect(select).toBeEnabled();
  for (const value of await select.locator('option').evaluateAll(nodes => nodes.map(n => n.value))) {
    await select.selectOption(value);
    await page.getByRole('button', { name:'Copy installation commands' }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe((await page.locator('.install-code code').textContent()).trim());
    await checkLayout(page);
  }
  await page.getByRole('button', { name:'Switch to dark mode' }).click(); await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
});

test('charts: all metrics, periods, data table and keyboard', async ({ page }) => {
  await page.goto('/stories/airflow/');
  const metric = page.getByLabel('Chart metric');
  for (const value of await metric.locator('option').evaluateAll(nodes => nodes.map(n => n.value))) for (const period of ['Monthly','Quarterly']) {
    await metric.selectOption(value); await page.getByRole('button', { name:period, exact:true }).click();
    await page.locator('.airflow-chart').press('Home');
    await expect(page.locator('.chart-readout strong')).toBeVisible();
    await checkLayout(page);
  }
  await page.getByText('View data table', { exact:true }).click(); await expect(page.locator('.chart-data table')).toBeVisible();
});

test('terminal simulation: decisions, form, busy state and restart', async ({ page }) => {
  await page.goto('/demo/');
  await page.getByRole('button', { name:'security', exact:true }).click();
  for (let step = 0; step < 4; step++) {
    await page.getByRole('button', { name:'details', exact:true }).click();
    await page.getByRole('button', { name:'reject', exact:true }).click();
    await expect(page.getByRole('log')).toContainText('kept as a draft');
    await page.getByRole('button', { name:'approve', exact:true }).click();
    if (step < 3) await page.getByRole('button', { name:'next', exact:true }).click();
  }
  await expect(page.getByRole('log')).toContainText('walkthrough complete');
  await page.getByRole('button', { name:'Restart demo' }).click();
  await page.getByRole('textbox', { name:'Command or request' }).fill('triage PRs');
  await page.getByRole('textbox', { name:'Command or request' }).press('Enter');
  await expect(page.getByRole('textbox')).toBeDisabled();
  await expect(page.getByRole('button', { name:'approve', exact:true })).toBeEnabled();
  await page.getByRole('button', { name:'approve', exact:true }).click();
  await expect(page.getByRole('log')).toContainText('Simulated approval recorded');
});

// One test per width and theme: 48 serial page loads in a single test outran
// its timeout on a loaded runner, and separate tests also spread across shards.
for (const width of [375,1440]) for (const theme of ['light','dark']) test(`visual review artifacts at ${width}px in ${theme}`, async ({ page }) => {
  await mkdir('.builds/visual',{recursive:true});
  await page.setViewportSize({width,height:1000});
  for (const route of ['/','/docs/','/docs/security/readme/','/start/','/tools/','/architecture/','/resources/','/downloads/','/brand/','/stories/airflow/','/demo/','/404']) {
    await gotoInTheme(page, route, theme);
    await page.evaluate(() => document.fonts.ready); await checkLayout(page);
    await page.screenshot({path:`.builds/visual/${route.replaceAll('/','-') || 'home'}-${width}-${theme}.png`});
  }
});

test('keyboard skip link and visible focus', async ({ page }) => {
  await page.goto('/'); await page.keyboard.press('Tab');
  const skip = page.getByRole('link',{name:'Skip to content'});
  await expect(skip).toBeFocused();
  expect(await skip.evaluate(el => parseFloat(getComputedStyle(el).outlineWidth))).toBeGreaterThanOrEqual(2);
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
});

test('shared control hover, keyboard focus and disabled presentation across page families', async ({page}) => {
  for (const route of ['/','/start/','/docs/security/readme/','/stories/airflow/','/demo/']) {
    await page.goto(route);
    const buttons = page.locator('main .button:visible');
    expect(await buttons.count()).toBeGreaterThan(0);
    for (const button of await buttons.all()) {
      await button.hover();
      await checkLayout(page);
      if (await button.isEnabled()) {
        await button.focus();
        expect(await button.evaluate(el => getComputedStyle(el).outlineStyle)).toBe('solid');
        expect(await button.evaluate(el => parseFloat(getComputedStyle(el).outlineWidth))).toBeGreaterThanOrEqual(2);
      } else {
        expect(await button.evaluate(el => getComputedStyle(el).cursor)).toBe('default');
        expect(await button.evaluate(el => getComputedStyle(el).opacity)).toBe('0.5');
      }
    }
  }
});

test('all process families share mating puzzle edges across responsive layouts', async ({page}) => {
  await page.goto('/');
  for (const width of [375,1000,1524]) {
    await page.setViewportSize({width,height:1000});
    if(width>1100) await page.getByRole('tablist',{name:'Software lifecycle phases',exact:true}).getByRole('tab',{name:'Pull request review',exact:true}).click();
    for (const selector of ['.reel-slide:not([inert]) .reel-flow','.lifecycle-detail .lifecycle-flow','.card-flow']) {
      for (const flow of await page.locator(selector).all()) {
        await expect(flow).toHaveClass(/puzzle-flow/);
        await expect(flow.locator(':scope > .workflow-card')).toHaveCount(selector === '.card-flow' ? 2 : 3);
      }
    }
    await checkLayout(page);
  }
});

test('homepage growth, protection layers and learning paths', async ({ page }) => {
  await page.goto('/');
  const growth = await page.locator('.airflow-chart-story').evaluate(figure => {
    const sample = selector => {
      const path = figure.querySelector(selector), length = path.getTotalLength();
      return Array.from({length:81}, (_,i) => {
        const {x,y} = path.getPointAtLength(length*i/80); return {x,y};
      });
    };
    return {incoming:sample('.incoming-line'), history:sample('.manual-history'), projected:sample('.without-line')};
  });
  for (const points of Object.values(growth)) for (let i=1;i<points.length;i++) {
    expect(points[i].x).toBeGreaterThan(points[i-1].x);
    expect(points[i-1].y-points[i].y).toBeGreaterThan(.1);
  }
  const slope = (a,b) => (a.y-b.y)/(b.x-a.x);
  expect(slope(growth.history.at(-2),growth.history.at(-1))).toBeCloseTo(slope(growth.projected[0],growth.projected[1]),3);
  await expect(page.locator('.isolation-open .card-badge svg')).toBeVisible();
  for (const phase of await page.locator('.chart-phases > div').all()) await expect(phase.locator(':scope > .card-badge')).toHaveCount(1);
  await expect(page.locator('.isolation-protected .protection-layer')).toHaveCount(4);
  await expect(page.locator('.isolation-protected')).toHaveAttribute('data-card-tone','result');
  await expect(page.locator('.section-followup p')).toHaveCount(0);
  await expect(page.locator('.example-quote')).toHaveCSS('font-style','italic');
  await expect(page.locator('.example-quote')).not.toContainText(/[“”]/);
  await expect(page.locator('.protection-layer .protection-layer .protection-layer .protection-layer .protected-workspace')).toBeVisible();
  await expect(page.locator('.learning-grid a')).toHaveCount(3);
  await expect(page.locator('.learning-grid .learning-path')).toHaveCount(3);
  await expect(page.locator('.learning-grid .surface-card')).toHaveCount(3);
  await expect(page.locator('.learning-grid .workflow-card-heading > .card-badge')).toHaveCount(3);
  await expect(page.locator('.learning-grid .flow-arrow')).toHaveCount(0);
  await expect(page.locator('.learning-intro img')).toBeVisible();
  for (const flow of await page.locator('.reel-flow,.lifecycle-flow').all()) {
    expect(await flow.locator(':scope > .workflow-card').evaluateAll(cards => cards.map(card => card.dataset.cardTone))).toEqual(['manual','prepared','result']);
  }
  for (const card of await page.locator('.isolation-side').all()) await expect(card.locator('.workflow-card-body > :first-child')).toHaveClass('agent-diagram');
  await expect(page.locator('.project-fit .workflow-card .workflow-card-heading > .card-badge > svg')).toHaveCount(2);
  // Repository health groups hardening, optimizing for agents and CI time, as
  // the docs sidebar does, directly after agent isolation: one slide each.
  const sectionOrder = await page.locator('main > section[id]').evaluateAll(nodes => nodes.map(node => node.id));
  const isolation = sectionOrder.indexOf('agent-isolation');
  expect(sectionOrder.slice(isolation, isolation + 3)).toEqual(['agent-isolation','repository-health','project-rules']);
  await expect(page.locator('.home-navigation a[href="#repository-health"]')).toHaveCount(1);
  const health = page.locator('#repository-health');
  await expect(health.locator('h2')).toHaveText('Repository health');
  await expect(health.getByRole('tablist',{name:'Repository health tasks'}).getByRole('tab')).toHaveText(['1Harden the repository','2Optimize for agents','3Cut your CI time']);
  for (const [index, [id, title]] of [['repo-hardening','Harden the repository, not just the agent'],['optimize-for-agents','Optimize for agents'],['cut-ci-time','Cut your CI time']].entries()) {
    await expect(health.locator(`#${id} h3`)).toHaveText(title);
    await expect(health.locator(`#health-task-${index} .lifecycle-flow > .workflow-card`)).toHaveCount(3);
  }
  // CI time is its own task, not a step of optimizing for agents.
  await expect(health.locator('#optimize-for-agents, #health-task-1')).not.toContainText(['CI time','CI time']);
  // Each task keeps its anchor: arriving on one shows that task, without
  // scrolling the slides sideways; a later anchor switches task, and the
  // reader can still move on from it.
  const healthTabs = health.getByRole('tab');
  await page.goto('/#cut-ci-time');
  await expect(healthTabs.nth(2)).toHaveAttribute('aria-selected','true');
  await expect(health.locator('#cut-ci-time h3')).toBeVisible();
  await expect(health.locator('#cut-ci-time h3')).toBeInViewport();
  expect(await health.locator('.sequence-window').evaluate(el => el.scrollLeft)).toBe(0);
  await page.evaluate(() => { location.hash = '#repo-hardening'; });
  await expect(healthTabs.nth(0)).toHaveAttribute('aria-selected','true');
  await healthTabs.nth(1).click();
  await expect(healthTabs.nth(1)).toHaveAttribute('aria-selected','true');
  await expect(health.locator('#optimize-for-agents h3')).toBeVisible();
  await expect(page.locator('.case-layout .security-walkthrough')).toHaveCount(1);
  const articleOrder = await page.locator('.case-layout').evaluate(el => [...el.children].map(child => child.className));
  expect(articleOrder).toEqual(['case-intro','case-evidence','case-quote','case-walkthrough']);
  // The walkthrough continues the Airflow testimonial rather than opening a new section.
  await expect(page.locator('#security-example-title')).toHaveText('What Magpie does for security in Airflow');
  await expect(page.locator('.case-walkthrough')).toHaveCSS('border-top-width','0px');
  await expect(page.locator('#airflow > .container > h2')).toHaveCount(1);
  await expect(page.locator('#airflow')).toHaveAccessibleName('Who’s using Magpie');
  await expect(page.locator('.case-intro p')).toHaveText('Airflow maintainers use Magpie to investigate security reports and prepare fixes.');
  await expect(page.locator('.case-quote :is(h2,h3,a)')).toHaveCount(0);
  const portrait = page.locator('.case-quote .quote-person img');
  await portrait.scrollIntoViewIfNeeded();
  await expect(portrait).toBeVisible();
  await expect(portrait).toHaveCSS('filter','none');
  await expect.poll(() => portrait.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  const dataLink = page.locator('.airflow-chart-story .chart-note a');
  await expect(dataLink).toHaveAttribute('href','/stories/airflow');
  await expect(dataLink.locator('.cta-arrow')).toHaveCount(1);
});

test('Grow offers both contributor families on desktop and mobile', async ({ page }) => {
  await page.goto('/');
  for (const width of [1440, 375]) {
    await page.setViewportSize({width, height:1000});
    let links;
    if (width > 1100) {
      await page.getByRole('tab', {name:'Grow', exact:true}).click();
      links = page.locator('.software-lifecycle .sequence-navigation-middle');
    } else {
      const row = page.locator('.software-lifecycle .mobile-workflow').filter({has:page.locator('summary strong', {hasText:'Grow'})});
      await row.locator('summary').click();
      links = row.locator('.mobile-workflow-body');
    }
    for (const [name, href] of [
      ['Mentoring', '/docs/mentoring/readme'],
      ['Committer readiness and onboarding', '/docs/contributor-growth/readme'],
    ]) {
      const link = links.getByRole('link', {name, exact:true});
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', href);
      await expect(link).toHaveAttribute('target', '_blank');
    }
    await expect.poll(() => page.evaluate(measureLayout)).toEqual([]);
  }
});

// One test per viewport and theme. Each captures every homepage section and its
// interactive states, which as a single test overran the per-test timeout on a
// one-CPU runner; split, the shards can also spread them.
for (const width of [375,1440,1524]) for (const theme of ['light','dark']) {
  test(`homepage visuals at ${width} in ${theme}`, async ({ page }) => {
    await mkdir('.builds/visual',{recursive:true});
    await page.setViewportSize({width,height:1000});
    await gotoInTheme(page,'/',theme);
    await page.evaluate(() => document.fonts.ready); await checkLayout(page);
    for (const section of ['#airflow','#how-it-works','#project-rules','#learning']) await expect(page.locator(section)).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
    const separators = await page.locator('.redesign-home > section + section').evaluateAll(nodes => nodes.map(node => {
      const style = getComputedStyle(node,'::before');
      return [style.borderTopWidth,style.borderTopStyle,style.borderTopColor,style.width];
    }));
    expect(separators.length).toBeGreaterThan(4);
    expect(new Set(separators.map(style => JSON.stringify(style))).size).toBe(1);
    expect(separators[0].slice(0,2)).toEqual(['1px','solid']);
    await expect(page.locator('.case-quote')).toHaveCSS('text-align','left');
    const successAccent = await page.locator('.layer-label svg').first().evaluate(el => getComputedStyle(el).color);
    await expect(page.locator('.time-line')).toHaveCSS('stroke',successAccent);
    await expect(page.locator('.saved-time-area')).toHaveCSS('fill',successAccent);
    await expect(page.locator('.saved-time-label')).toHaveCSS('fill',successAccent);
    for (const mark of await page.locator('.magpie-toolkit:visible > use').all()) {
      await expect(mark).toHaveCSS('fill',await mark.evaluate(el => getComputedStyle(el.parentElement).color));
      await expect(mark).toHaveCSS('stroke','none');
    }
    await expect(page.locator('.case-layout')).toHaveAccessibleName('Airflow maintainers use Magpie to investigate security reports and prepare fixes.');
    const introStyle = await page.locator('.security-walkthrough .lifecycle-heading p').first().evaluate(el => {
      const style = getComputedStyle(el);
      return Object.fromEntries(['font-family','font-size','font-weight','line-height','letter-spacing'].map(property => [property,style.getPropertyValue(property)]));
    });
    for (const [property,value] of Object.entries(introStyle)) await expect(page.locator('.case-intro p')).toHaveCSS(property,value);
    for (const [name,selector] of [['hero','.hero'],['airflow','#airflow'],['story',width<=1100?'.security-walkthrough .mobile-workflows':'.story-comparison'],['isolation','.isolation-comparison'],['health','.repository-health'],['project','.project-fit'],['learning','.learn-skills']]) {
      // Hide only fixed chrome while capturing a tall section: otherwise the
      // header is composited across its middle. Geometry checks run unmodified.
      await page.locator(selector).first().screenshot({path:`.builds/visual/home-${name}-${width}-${theme}.png`,style:'.site-header, .site-header *, .skip-link { visibility:hidden; }'});
    }
    for (const [index,name] of [[1,'review'],[4,'contributor'],[5,'dependencies']]) {
      if(width<=1100) await page.getByLabel('Try an example').selectOption(String(index));
      else await page.locator('.reel-dot').nth(index).click();
      await checkLayout(page);
      await page.locator('.hero').screenshot({path:`.builds/visual/home-hero-${name}-${width}-${theme}.png`,style:'.site-header, .site-header *, .skip-link { visibility:hidden; }'});
    }
    for (const name of ['Pull request review','Grow']) {
      if(width<=1100) await page.locator('.software-lifecycle .mobile-workflow > summary').filter({has:page.locator('strong',{hasText:name})}).click();
      else await page.getByRole('tablist',{name:'Software lifecycle phases',exact:true}).getByRole('tab',{name,exact:true}).click();
      await checkLayout(page);
      await page.locator('.choose-work').screenshot({path:`.builds/visual/home-lifecycle-${name.toLowerCase()}-${width}-${theme}.png`,style:'.site-header, .site-header *, .skip-link { visibility:hidden; }'});
    }
    if(width<=1100) {
      for(const [index,row] of (await page.locator('.security-walkthrough .mobile-workflow').all()).entries()) {
        await row.locator(':scope > summary').click();
        await checkLayout(page);
        await row.screenshot({path:`.builds/visual/home-story-${index}-${width}-${theme}.png`});
      }
      return;
    }
    for (const tab of await page.getByRole('tablist',{name:'Security lifecycle phases'}).getByRole('tab').all()) {
      await tab.click();
      await expect(tab).toHaveAttribute('aria-selected','true');
      await checkLayout(page);
      const stage = (await tab.textContent()).trim().toLowerCase();
      await page.locator('.security-scene[aria-hidden=false]').screenshot({path:`.builds/visual/home-story-${stage}-${width}-${theme}.png`,style:'.site-header, .site-header *, .skip-link { visibility:hidden; }'});
    }
  });
}
