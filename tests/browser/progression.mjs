import { test, expect, installPausedClock } from './fixtures.mjs';
import { measureLayout } from './layout.mjs';

export function criticalProgressionTests() {
  for (const [name, nextHeading] of [['security','#choose-work-title'],['software','#setup-utilities-title']]) test(`${name} card-area wheel keeps its axis and requires the cards to fit`, async ({page}) => {
    await page.setViewportSize({width:1524,height:1180});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto('/');
    await expect(page.locator('astro-island[ssr][client=load]')).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    const workbench = page.locator(`.${name}-workbench`);
    const cards = workbench.locator('.sequence-content');
    const tabs = workbench.getByRole('tab');
    const position = () => page.evaluate(() => scrollY);
    const input = await page.context().newCDPSession(page);

    await cards.evaluate(el => scrollBy({top:el.getBoundingClientRect().bottom-innerHeight-64,behavior:'instant'}));
    const row = await cards.boundingBox();
    const x = row.x+row.width/2, y = row.y+row.height/2;
    expect(row.y+row.height).toBeGreaterThan(1180);
    await page.mouse.move(x,y);
    const before = await position();
    const start = Date.now()/1000;
    const wheel = (deltaY,timestamp) => input.send('Input.dispatchMouseEvent',{type:'mouseWheel',x,y,deltaX:0,deltaY,timestamp});
    await wheel(120,start);
    await expect.poll(position).toBeGreaterThanOrEqual(before+119);
    await expect(tabs.first()).toHaveAttribute('aria-selected','true');
    await expect(cards).toBeInViewport({ratio:1});
    await wheel(40,start+.02);
    await expect.poll(position).toBeGreaterThanOrEqual(before+159);
    await expect(tabs.first()).toHaveAttribute('aria-selected','true');

    await page.waitForTimeout(240);
    const fullyVisible = await position();
    await page.mouse.wheel(0,360);
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected','true');
    expect(Math.abs(await position()-fullyVisible)).toBeLessThanOrEqual(1);

    await cards.evaluate(el => {
      const headerBottom = document.querySelector('.site-header').getBoundingClientRect().bottom;
      scrollBy({top:el.getBoundingClientRect().top-headerBottom+64,behavior:'instant'});
    });
    const clipped = await cards.boundingBox();
    await page.mouse.move(clipped.x+clipped.width/2,clipped.y+clipped.height/2);
    await page.waitForTimeout(240);
    const beforeReverse = await position();
    await page.mouse.wheel(0,-120);
    await expect.poll(position).toBeLessThanOrEqual(beforeReverse-119);
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected','true');

    const remaining = await workbench.evaluate(el => el.getBoundingClientRect().bottom);
    await page.mouse.move(1514,680);
    await page.mouse.wheel(0,Math.max(120,remaining-160));
    await expect(page.locator(nextHeading)).toBeInViewport();
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected','true');
  });

  for (const viewport of [{width:1524,height:1180},{width:1440,height:900},{width:1280,height:800},{width:1366,height:768}]) {
    test(`both walkthroughs show their controls and cards at ${viewport.width} × ${viewport.height}`, async ({page}) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.goto('/');
      await expect(page.locator('astro-island[ssr][client=load]')).toHaveCount(0);
      await page.evaluate(() => document.fonts.ready);
      for (const name of ['security','software','repository-health']) {
        const workbench = page.locator(`.${name}-workbench`);
        const controls = workbench.getByRole('tablist');
        const currentPanel = workbench.locator('[role=tabpanel]:not([inert])');
        await controls.evaluate(el => {
          const header = document.querySelector('.site-header').getBoundingClientRect().bottom;
          scrollBy({top:el.getBoundingClientRect().top-header-16,behavior:'instant'});
        });
        const y = await page.evaluate(() => scrollY);
        const tab = await controls.getByRole('tab').last().boundingBox();
        await page.mouse.click(tab.x+tab.width/2,tab.y+tab.height/2);
        await expect(controls.getByRole('tab').last()).toHaveAttribute('aria-selected','true');
        await expect(controls).toBeInViewport({ratio:1});
        await expect(currentPanel).toBeInViewport({ratio:1});
        await expect(workbench.getByRole('button',{name:/^Previous/})).toBeInViewport({ratio:1});
        expect(await page.evaluate(() => scrollY)).toBe(y);
        expect(await workbench.locator('.sequence-window').evaluate(el => el.scrollLeft)).toBe(0);
        await expect.poll(() => page.evaluate(measureLayout)).toEqual([]);
        if (viewport.height === 1180) {
          await workbench.locator('.lifecycle-heading').evaluate(el => el.scrollIntoView({block:'center',behavior:'instant'}));
          await expect(workbench.locator('.lifecycle-heading')).toBeInViewport({ratio:1});
          await workbench.evaluate(el => scrollBy({top:el.getBoundingClientRect().top-110,behavior:'instant'}));
        }
        await page.screenshot({path:`.builds/visual/progression-${name}-${viewport.width}-${viewport.height}.png`});
      }
    });
  }

  test('critical progression: content changes animate subtly and respect reduced motion', async ({page}) => {
    await page.setViewportSize({width:1440,height:1000});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.goto('/');
    await expect(page.locator('astro-island[ssr][client=load]')).toHaveCount(0);
    // Record every transition as it starts, rather than polling for one: a
    // 150-400ms transition can start and end between two polls on a slow
    // runner, or start after a short poll has given up.
    await page.evaluate(() => {
      window.startedTransitions = [];
      document.addEventListener('transitionrun', event => {
        for (const animation of event.target.getAnimations()) {
          if (animation.transitionProperty === event.propertyName) window.startedTransitions.push({target:event.target, property:animation.transitionProperty, duration:animation.effect.getTiming().duration});
        }
      }, {capture:true});
    });
    const opacityTransitions = active => page.evaluate(active => window.startedTransitions.filter(t => t.target.matches(active) && t.property === 'opacity').map(t => ({property:t.property, duration:t.duration})), active);
    for (const [controls,active,state] of [
      ['.reel-dot','#hero-question > [aria-hidden=false]','aria-pressed'],
      ['.security-workbench [role=tab]','.security-prompts > [aria-hidden=false]','aria-selected'],
    ]) {
      await page.locator(controls).first().click();
      await page.evaluate(() => { window.startedTransitions = []; });
      await page.locator(controls).nth(1).click();
      await expect.poll(async () => (await opacityTransitions(active)).filter(t => t.duration >= 150 && t.duration <= 400).length).toBeGreaterThan(0);
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.evaluate(() => { window.startedTransitions = []; });
      await page.locator(controls).nth(2).click();
      // Check once the new content is showing, not while the previous change
      // may still be fading: nothing may start for it.
      await expect(page.locator(controls).nth(2)).toHaveAttribute(state,'true');
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      expect(await opacityTransitions(active)).toEqual([]);
      expect(await page.locator(active).evaluate(el => el.getAnimations().length)).toBe(0);
      await page.emulateMedia({reducedMotion:'no-preference'});
    }
  });

  test.describe('hero keyboard ownership', () => {
    test.use({heroRandom:0.5});
    test('critical progression: the visible hero retains its keyboard shortcuts', async ({page}) => {
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.goto('/');
      await expect(page.locator('astro-island[ssr][client=load]')).toHaveCount(0);
      const hero = page.locator('.workflow-reel');
      const dots = hero.locator('.reel-dot');
      // The non-default stage proves the post-hydration selection effect ran.
      await expect(dots.nth(Math.floor(0.5 * await dots.count()))).toHaveAttribute('aria-pressed','true');
      await page.evaluate(() => document.fonts.ready);
      await hero.evaluate(el => el.scrollIntoView({block:'center',behavior:'instant'}));
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
      const before = await dots.evaluateAll(nodes => nodes.findIndex(el => el.getAttribute('aria-pressed') === 'true'));
      await page.keyboard.press('ArrowRight');
      await expect(dots.nth((before+1) % await dots.count())).toBeFocused();
      await page.keyboard.press('ArrowLeft');
      await expect(dots.nth(before)).toHaveAttribute('aria-pressed','true');

      await hero.evaluate(el => {
        const field = document.createElement('input');
        field.id = 'keyboard-edit-fixture';
        field.value = 'abcd';
        el.append(field);
      });
      const field = hero.locator('#keyboard-edit-fixture');
      await field.focus();
      await field.evaluate(el => el.setSelectionRange(0,0));
      await page.keyboard.press('ArrowRight');
      expect(await field.evaluate(el => el.selectionStart)).toBe(1);
      await expect(dots.nth(before)).toHaveAttribute('aria-pressed','true');
      await field.evaluate(el => el.remove());

      await page.locator('.theme-toggle').evaluate(el => el.focus({preventScroll:true}));
      await page.keyboard.press('ArrowRight');
      await expect(dots.nth(before)).toHaveAttribute('aria-pressed','true');
    });
  });

  test('critical progression: every hero slide, autoplay loop, hover, focus and manual selection', async ({page}) => {
    await page.setViewportSize({width:1440,height:1100});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await installPausedClock(page);
    await page.goto('/');
    await expect(page.locator('astro-island[ssr][client=load]')).toHaveCount(0);
    const reel = page.locator('.reel-window'), dots = page.locator('.reel-dot');
    const region = page.getByRole('region',{name:'Nine ways maintainers use Magpie'});
    await expect(reel).toHaveAttribute('aria-live','off');
    const count = await dots.count();
    expect(count).toBeGreaterThan(1);
    const targets = await dots.evaluateAll(nodes => nodes.map(el => ({left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right,width:el.getBoundingClientRect().width})));
    expect(targets.every(r => r.width >= 44)).toBe(true);
    expect(targets.slice(1).every((r,i) => r.left-targets[i].right >= 11.5)).toBe(true);
    await expect(page.locator('.example-navigation button')).toHaveCount(count);
    const selected = async index => {
      await expect(dots.nth(index)).toHaveAttribute('aria-pressed','true');
      await expect(page.locator('.reel-slide:not([inert])')).toHaveCount(1);
      await expect(page.locator('.reel-slide:not([inert])')).toHaveAttribute('aria-label',new RegExp(`^${index+1} of ${count}:`));
      await expect(page.locator('#hero-question > [aria-hidden=false]')).toHaveCount(1);
    };
    for (let i=1;i<=count;i++) { await page.clock.fastForward(8100); await selected(i%count); }
    await reel.hover(); await expect(reel).toHaveAttribute('aria-live','polite');
    await page.clock.fastForward(16000); await selected(0);
    await page.mouse.move(0,0); await expect(reel).toHaveAttribute('aria-live','off');
    await page.clock.fastForward(8100); await selected(1);
    await region.focus(); await expect(reel).toHaveAttribute('aria-live','polite');
    await page.clock.fastForward(16000); await selected(1);
    await page.keyboard.press('Shift+Tab'); await expect(reel).toHaveAttribute('aria-live','off');
    await page.clock.fastForward(8100); await selected(2);
    await page.emulateMedia({reducedMotion:'reduce'});
    await expect(reel).toHaveAttribute('aria-live','polite');
    await page.clock.fastForward(16000); await selected(2);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await expect(reel).toHaveAttribute('aria-live','off');
    await page.clock.fastForward(8100); await selected(3);
    await region.focus(); await page.keyboard.press('ArrowRight'); await selected(4);
    await page.locator('#hero-title').click(); await page.mouse.move(0,0);
    await expect(reel).toHaveAttribute('aria-live','polite');
    await page.clock.fastForward(16000); await selected(4);
    for (let i=0;i<count;i++) { await dots.nth(i).click(); await selected(i); }
    await region.getByRole('button',{name:'Next use case',exact:true}).click(); await selected(0);
    await region.getByRole('button',{name:'Previous use case',exact:true}).click(); await selected(count-1);
    await page.locator('#hero-title').click(); await page.mouse.move(0,0);
    await page.clock.fastForward(16000); await selected(count-1);
    await dots.first().focus(); await page.keyboard.press('Enter'); await selected(0);
    await page.keyboard.press('Tab'); await page.keyboard.press('Space'); await selected(1);
    // Manual selection stays stopped after both hover and keyboard focus leave,
    // including when the system motion preference changes later.
    await page.locator('#hero-title').click(); await page.mouse.move(0,0);
    await expect(reel).toHaveAttribute('aria-live','polite');
    await page.clock.fastForward(16000); await selected(1);
    await region.focus(); await page.keyboard.press('Home'); await selected(0);
    for (let i=1;i<=count;i++) {
      await page.keyboard.press('ArrowRight'); await selected(i%count);
      await expect(dots.nth(i%count)).toBeFocused();
    }
    await page.keyboard.press('ArrowLeft'); await selected(count-1);
    await page.keyboard.press('Home'); await selected(0);
    await page.keyboard.press('End'); await selected(count-1);
    await page.keyboard.press('Shift+ArrowRight'); await selected(count-1);
    await page.locator('#hero-title').click(); await page.mouse.move(0,0);
    await page.clock.fastForward(16000); await selected(count-1);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await expect(reel).toHaveAttribute('aria-live','polite');
    await page.clock.fastForward(16000); await selected(count-1);
  });

  test.describe('touch example controls', () => {
    test.use({hasTouch:true, isMobile:true, viewport:{width:430,height:932}});
    test('critical progression: phone examples change only on request', async ({page}) => {
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.clock.install();
      await page.goto('/');
      await expect(page.locator('astro-island[ssr][client=load]')).toHaveCount(0);
      const picker = page.getByLabel('Try an example');
      await picker.tap();
      await picker.selectOption('2');
      await page.locator('#hero-title').tap();
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.clock.fastForward(24000);
      await expect(picker).toHaveValue('2');
      await expect(page.locator('.reel-window')).toHaveAttribute('aria-live','polite');
      const total = await picker.locator('option').count();
      for(const index of [5,8,0]) {
        await picker.selectOption(String(index));
        await expect(page.locator('.reel-slide:not([inert])')).toHaveAttribute('aria-label',new RegExp(`^${index+1} of ${total}:`));
      }
    });
  });

  test.describe('walkthrough touch input', () => {
    test.use({hasTouch:true, isMobile:true});
    for (const width of [430,1440]) test(`touch scroll and zoom stay native at ${width}px`, async ({page}) => {
      await page.setViewportSize({width,height:920});
      await page.goto('/');
      await expect(page.locator('astro-island[ssr][client=load]')).toHaveCount(0);
      const input = await page.context().newCDPSession(page);
      const touch = (type, touchPoints) => input.send('Input.dispatchTouchEvent',{type,touchPoints});
      const position = () => page.evaluate(() => scrollY);
      const center = async target => {
        await target.evaluate(el => el.scrollIntoView({block:'center',behavior:'instant'}));
        const {x,y,width,height} = await target.boundingBox();
        return {x:Math.round(x+width/2), y:Math.round(y+height/2)};
      };
      for (const selector of ['.security-walkthrough','.software-lifecycle','.repository-health-sequence']) {
        const scene = page.locator(selector);
        const narrow = width <= 1100;
        const summaries = scene.locator('.mobile-workflow > summary');
        const tabs = scene.getByRole('tab');
        const control = (narrow ? summaries : tabs).first();
        if (narrow) await control.tap();
        const card = narrow ? scene.locator('.mobile-workflow[open] .mobile-workflow-body').first() : scene.locator('[role=tabpanel]:not([inert]) .workflow-card').first();
        const stillFirst = () => narrow ? expect(scene.locator('.mobile-workflow').first()).toHaveAttribute('open','') : expect(tabs.first()).toHaveAttribute('aria-selected','true');
        for (const target of [card,control]) {
          const point = await center(target);
          const y = await position();
          await touch('touchStart',[point]);
          for (const distance of [24,60,110,160,220]) {
            await touch('touchMove',[{x:point.x,y:point.y-distance}]);
          }
          await touch('touchEnd',[]);
          await expect.poll(position).toBeGreaterThan(y+100);
          await stillFirst();
        }

        const point = await center(control);
        const fingers = distance => [{x:point.x-distance,y:point.y,id:0},{x:point.x+distance,y:point.y,id:1}];
        await touch('touchStart',fingers(24));
        for (const distance of [35,50,70,90]) await touch('touchMove',fingers(distance));
        await touch('touchEnd',[]);
        await expect.poll(() => page.evaluate(() => visualViewport.scale)).toBeGreaterThan(1.2);
        await stillFirst();
        await input.send('Emulation.setPageScaleFactor',{pageScaleFactor:1});
        await (narrow ? summaries : tabs).nth(1).tap();
        if (narrow) {
          const open = scene.locator('.mobile-workflow').nth(1);
          await expect(open).toHaveAttribute('open','');
          const point = await center(open.locator('.mobile-workflow-body').first());
          await page.mouse.move(point.x,point.y);
          const y = await position();
          await page.mouse.wheel(0,160);
          await expect.poll(position).toBeGreaterThanOrEqual(y+159);
          await expect(open).toHaveAttribute('open','');
        } else {
          await expect(tabs.nth(1)).toHaveAttribute('aria-selected','true');
        }
      }
    });
  });

  // One scene's stage controls, three ways: each its own test, so none of them
  // runs the whole sequence alone, which on the dev server on a one-CPU runner
  // took up to two minutes and ran out of time.
  for (const [selector,name] of [['.software-lifecycle','Software lifecycle phases'],['.security-walkthrough','Security lifecycle phases'],['.repository-health-sequence','Repository health tasks']]) {
    const open = async page => {
      await page.setViewportSize({width:1524,height:1495});
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.goto('/');
      await expect(page.locator('astro-island[ssr][client=load]')).toHaveCount(0);
      const scene = page.locator(selector), tabs = scene.getByRole('tablist',{name}).getByRole('tab');
      const count = await tabs.count();
      expect(count).toBeGreaterThan(1);
      const selected = async index => {
        await expect(tabs.nth(index)).toHaveAttribute('aria-selected','true');
        await expect(scene.locator('[role=tabpanel]:not([inert])')).toHaveCount(1);
        await expect(scene.locator('[role=tabpanel]:not([inert])')).toHaveAttribute('id',await tabs.nth(index).getAttribute('aria-controls'));
        await expect(scene.locator('[role=tabpanel]:not([inert])')).toBeVisible();
        if (selector === '.software-lifecycle') {
          const panel = scene.locator('[role=tabpanel]:not([inert])');
          expect(await panel.locator('.workflow-card').evaluateAll(nodes => nodes.map(el => el.dataset.cardTone))).toEqual(['manual','prepared','result']);
          await expect(panel.locator('.card-badge')).toHaveCount(3);
          const destinations = [
            [['Triage issues','/docs/issue-management/readme#triage-issues']],
            [['Reproduce and fix an issue','/docs/issue-management/readme#reproduce-and-fix-an-issue']],
            [['Review a pull request','/docs/pr-management/readme#review-a-pull-request']],
            [['Prepare an ASF release','/docs/release-management/readme']],
            [['Audit and fix repository problems','/docs/repo-health/readme'],['Harden your repository','/docs/repo-health/harden-your-repository']],
            [['Mentoring','/docs/mentoring/readme'],['Committer readiness and onboarding','/docs/contributor-growth/readme']],
          ][index];
          const links = scene.locator('.sequence-navigation-middle a');
          await expect(links).toHaveText(destinations.map(([label])=>label));
          for (const [position,[,href]] of destinations.entries()) {
            await expect(links.nth(position)).toHaveAttribute('target','_blank');
            await expect(links.nth(position)).toHaveAttribute('href',href);
          }
        }
        if (selector === '.repository-health-sequence') {
          const panel = scene.locator('[role=tabpanel]:not([inert])');
          expect(await panel.locator('.workflow-card').evaluateAll(nodes => nodes.map(el => el.dataset.cardTone))).toEqual(['manual','prepared','result']);
          const [id, title, label, href] = [
            ['repo-hardening','Harden the repository, not just the agent','Harden your repository','/docs/repo-health/harden-your-repository'],
            ['optimize-for-agents','Optimize for agents','Optimize your repository','/docs/repo-health/optimize-for-agents'],
            ['cut-ci-time','Cut your CI time','Cut your CI time','/docs/repo-health/cut-ci-time'],
          ][index];
          await expect(scene.locator('.health-prompts > [aria-hidden=false]')).toHaveAttribute('id', id);
          await expect(scene.locator(`#${id} h3`)).toHaveText(title);
          await expect(scene.locator(`#${id} h3`)).toBeVisible();
          const links = scene.locator('.sequence-navigation-middle a');
          await expect(links).toHaveText([label]);
          await expect(links).toHaveAttribute('href', href);
          await expect(links).toHaveAttribute('target','_blank');
        }
      };
      return {scene, tabs, count, selected};
    };

    test(`critical progression: ${name}, all controls and keyboard`, async ({page}) => {
      const {scene, tabs, count, selected} = await open(page);
      for (let i=0;i<count;i++) { await tabs.nth(i).click(); await selected(i); }
      await tabs.last().press('Home'); await selected(0); await expect(tabs.first()).toBeFocused();
      for (let i=1;i<count;i++) { await page.keyboard.press('ArrowRight'); await selected(i); await expect(tabs.nth(i)).toBeFocused(); }
      await page.keyboard.press('ArrowRight'); await selected(0);
      await page.keyboard.press('ArrowLeft'); await selected(count-1);
      await page.keyboard.press('Home'); await selected(0);
      const panel = scene.locator('[role=tabpanel]:not([inert])');
      await panel.focus();
      await expect(panel).toBeFocused();
      await page.keyboard.press('ArrowLeft');
      await selected(0);
      await expect(panel).toBeFocused();
      await page.keyboard.press('End');
      await expect.poll(() => page.evaluate(() => scrollY+innerHeight)).toBeGreaterThanOrEqual(await page.evaluate(() => document.documentElement.scrollHeight-1));
      await selected(0);
      await tabs.first().focus();
      await page.keyboard.press('Shift+ArrowRight');
      await selected(0);
      const controlName = {'.security-walkthrough':'security stage','.repository-health-sequence':'task'}[selector] ?? 'workflow';
      const previous = scene.getByRole('button',{name:`Previous ${controlName}`,exact:true});
      const next = scene.getByRole('button',{name:new RegExp(`^Next ${controlName}`)});
      await expect(previous).toBeDisabled();
      for (let i=1;i<count;i++) { await next.click(); await selected(i); }
      await expect(next).toBeDisabled();
      for (let i=count-2;i>=0;i--) { await previous.click(); await selected(i); }
      await next.focus();
      const y = await page.evaluate(() => scrollY);
      await page.keyboard.press('End');
      await selected(count-1);
      await expect(previous).toBeFocused();
      await expect(previous).toBeInViewport({ratio:1});
      expect(await previous.evaluate(el => el.matches(':focus-visible'))).toBe(true);
      await page.keyboard.press('Home');
      await selected(0);
      await expect(next).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(y);

      await tabs.nth(1).focus();
      await page.keyboard.press('Enter');
      await selected(1);
      await page.evaluate(() => scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
      await page.keyboard.press('Home');
      await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
      await selected(1);

      await page.setViewportSize({width:1160,height:500});
      await tabs.nth(2).click();
      await tabs.nth(2).evaluate(el => scrollBy({top:el.getBoundingClientRect().bottom-innerHeight-12,behavior:'instant'}));
      await page.keyboard.press('ArrowRight');
      const after = 3 % count;
      await selected(after);
      await expect(tabs.nth(after)).toBeFocused();
      await expect(tabs.nth(after)).toBeInViewport({ratio:1});
    });

    test(`critical progression: ${name}, wheel on controls`, async ({page}) => {
      const {scene, tabs, count, selected} = await open(page);
      const cards = scene.locator('.sequence-content');
      const position = () => page.evaluate(() => scrollY);
      const park = async () => {
        await cards.evaluate(el => el.scrollIntoView({block:'center',behavior:'instant'}));
        await tabs.first().hover();
        await expect(cards).toBeInViewport({ratio:1});
      };
      const separateGesture = () => page.waitForTimeout(240);
      await park();
      let y = await position();
      await page.mouse.wheel(0,-120);
      await expect.poll(position).toBeLessThanOrEqual(y-119);
      await selected(0);

      await park();
      await separateGesture();
      y = await position();
      // Supply hardware timestamps so runner latency cannot split this burst.
      const input = await page.context().newCDPSession(page);
      const point = await tabs.first().boundingBox();
      const start = Date.now()/1000;
      for (const [index,deltaY] of [110,75,35,12].entries()) {
        await input.send('Input.dispatchMouseEvent',{
          type:'mouseWheel',x:point.x+point.width/2,y:point.y+point.height/2,
          deltaX:0,deltaY,timestamp:start+index*.02,
        });
      }
      await selected(1);
      expect(await position()).toBe(y);
      for (let index=2; index<count; index++) {
        if (index===count-1) await scene.evaluate(el => el.style.setProperty('--motion-slide','10s'));
        await separateGesture();
        await page.mouse.wheel(0,100);
        await selected(index);
        expect(await position()).toBe(y);
      }
      const track = scene.locator('.sequence-track');
      const sliding = () => track.evaluate(el => el.getAnimations().some(animation => animation.transitionProperty==='transform' && animation.playState==='running'));
      await expect.poll(sliding).toBe(true);
      // Finish the slide before the next outward event moves the document.
      await page.mouse.wheel(0,120);
      await expect.poll(position).toBeGreaterThanOrEqual(y+119);
      expect(await sliding()).toBe(false);
      await selected(count-1);
      await scene.evaluate(el => el.style.removeProperty('--motion-slide'));

      await park();
      y = await position();
      for (let index=count-2; index>=1; index--) {
        await separateGesture();
        await page.mouse.wheel(0,-100);
        await selected(index);
        expect(await position()).toBe(y);
      }

      const nextButton = scene.getByRole('button',{name:/^Next/});
      await nextButton.hover();
      await separateGesture();
      y = await position();
      await page.mouse.wheel(0,120);
      await selected(2);
      expect(await position()).toBe(y);
      const button = await nextButton.boundingBox();
      const gap = {x:button.x-8,y:button.y+button.height/2};
      await page.mouse.move(gap.x,gap.y);
      // A browser may keep dispatching a gesture to the original button.
      const uncancelled = await nextButton.evaluate((el,{x,y}) => el.dispatchEvent(new WheelEvent('wheel',{
        bubbles:true,cancelable:true,clientX:x,clientY:y,deltaY:120,
      })),gap);
      expect(uncancelled).toBe(true);
      await page.mouse.wheel(0,120);
      await expect.poll(position).toBeGreaterThanOrEqual(y+119);
      await selected(2);

      await park();
      await page.evaluate(() => {
        window.addEventListener('wheel', event => {
          document.body.dataset.modifiedWheelPrevented = String(event.defaultPrevented);
        }, {once:true});
      });
      await page.keyboard.down('Control');
      await page.mouse.wheel(0,120);
      await page.keyboard.up('Control');
      await expect(page.locator('body')).toHaveAttribute('data-modified-wheel-prevented','false');
      await selected(2);
      await park();
      for (const index of [1,0]) {
        await separateGesture();
        await page.mouse.wheel(0,-100);
        await selected(index);
      }
      y = await position();
      await page.mouse.wheel(0,-120);
      await expect.poll(position).toBeLessThanOrEqual(y-119);
      await selected(0);
    });

    test(`critical progression: ${name}, responsive modes`, async ({page}) => {
      const {scene, tabs, count, selected} = await open(page);
      for (const mode of [{width:320,height:900,motion:'no-preference'},{width:1524,height:500,motion:'no-preference'},{width:1524,height:1495,motion:'reduce'}]) {
        await page.setViewportSize({width:mode.width,height:mode.height});
        await page.emulateMedia({reducedMotion:mode.motion});
        if(mode.width<=1100) {
          const rows=scene.locator('.mobile-workflow');
          for(let i=0;i<count;i++) {
            await rows.nth(i).locator(':scope > summary').click();
            await expect(scene.locator('.mobile-workflow[open]')).toHaveCount(1);
            await expect(rows.nth(i).locator('.mobile-workflow-body')).toBeVisible();
          }
          await expect.poll(() => page.evaluate(measureLayout)).toEqual([]);
          continue;
        }
        for (let i=0;i<count;i++) { await tabs.nth(i).click(); await selected(i); }
        await tabs.last().focus();
        await page.keyboard.press('ArrowRight'); await selected(0);
        await page.keyboard.press('End'); await selected(count-1);
        await page.keyboard.press('Home'); await selected(0);
        await expect.poll(() => page.evaluate(measureLayout)).toEqual([]);
      }
    });
  }
}
