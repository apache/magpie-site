import { test, expect, installPausedClock } from './fixtures.mjs';
import { measureLayout } from './layout.mjs';

export function criticalProgressionTests() {
  for(const viewport of [{width:1524,height:1180},{width:1440,height:900},{width:1280,height:800},{width:1366,height:768}]) test(`both walkthroughs retain wheel progression at ${viewport.width} × ${viewport.height}`,async({page})=>{
    await page.setViewportSize(viewport);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.goto('/');
    await expect(page.locator('astro-island[ssr][client=load]')).toHaveCount(0);
    await page.evaluate(()=>document.fonts.ready);
    for(const name of ['security','software']) {
      const scene=page.locator(`.${name}-workbench`).locator('..'), tabs=scene.getByRole('tab');
      await expect(scene).toHaveAttribute('data-scroll-driven','true');
      // Enter from ordinary page scrolling before touching any stage control.
      await page.mouse.move(viewport.width-10,viewport.height/2);
      await page.mouse.wheel(0,await scene.evaluate((el,height)=>el.getBoundingClientRect().top-height/3,viewport.height));
      await expect(tabs.first()).toHaveAttribute('aria-selected','true');
      await page.mouse.wheel(0,600);
      await expect(tabs.first()).toHaveAttribute('aria-selected','false');
      await tabs.first().click(); const start=await page.evaluate(()=>scrollY);
      await tabs.last().click(); const end=await page.evaluate(()=>scrollY);
      const step=(end-start)/5;
      expect(step).toBeGreaterThan(0);
      await tabs.first().click();
      await page.mouse.move(viewport.width-10,viewport.height/2);
      for(const index of [1,2,3,4,5,4,3,2,1,0]) {
        await page.mouse.wheel(0,index>Number((await scene.getByRole('tab',{selected:true}).getAttribute('id')).split('-').at(-1))?step:-step);
        await expect(tabs.nth(index)).toHaveAttribute('aria-selected','true');
        await expect(scene.getByRole('tablist')).toBeInViewport({ratio:1});
        await expect(scene.locator('[role=tabpanel]:not([inert])')).toBeInViewport({ratio:1});
        if(viewport.height===1180) await expect(scene.locator('.lifecycle-heading')).toBeInViewport({ratio:1});
      }
      expect(await scene.locator('.sequence-window').evaluate(el=>el.scrollLeft)).toBe(0);
      await tabs.first().focus();
      await page.keyboard.press('End');
      await expect(tabs.last()).toHaveAttribute('aria-selected','true');
      await expect(scene.getByRole('tablist')).toBeInViewport({ratio:1});
      await expect.poll(()=>page.evaluate(measureLayout)).toEqual([]);
      await page.screenshot({path:`.builds/visual/progression-${name}-${viewport.width}-${viewport.height}.png`});
    }
  });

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

  test('critical progression: arrows follow the visible sequence without clicking it first', async ({page}) => {
    const widgets = [
      ['.workflow-reel','.reel-dot','aria-pressed'],
      ['.security-workbench .workflow-sequence-content','[role=tab]','aria-selected'],
      ['.software-workbench .workflow-sequence-content','[role=tab]','aria-selected'],
    ];
    for (const mode of [{width:1524,height:1495,motion:'no-preference'},{width:1524,height:700,motion:'no-preference'},{width:1280,height:900,motion:'reduce'}]) {
      await page.setViewportSize({width:mode.width,height:mode.height});
      await page.emulateMedia({reducedMotion:mode.motion});
      await page.goto('/');
      await expect(page.locator('astro-island[ssr][client=load]')).toHaveCount(0);
      expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
      for (const [selector,control,attribute] of widgets) {
        const panel = page.locator(selector), controls = panel.locator(control);
        await page.mouse.move(mode.width-10,mode.height/2);
        await page.mouse.wheel(0,await panel.evaluate(el => el.getBoundingClientRect().top-120));
        await expect.poll(() => panel.evaluate(el => {
          const r = el.getBoundingClientRect();
          return (Math.min(innerHeight,r.bottom)-Math.max(80,r.top))/Math.min(innerHeight-80,r.height);
        })).toBeGreaterThan(.5);
        // Read the selection only once scrolling has stopped: on a slow runner
        // the wheel scroll can still be landing when the widget is in view,
        // and in a scroll-driven sequence it moves the selection as it lands.
        await page.evaluate(() => new Promise(resolve => {
          let last = scrollY, still = 0;
          const frame = () => {
            if (scrollY === last) still += 1; else { still = 0; last = scrollY; }
            if (still >= 10) resolve(); else requestAnimationFrame(frame);
          };
          requestAnimationFrame(frame);
        }));
        const before = await controls.evaluateAll((nodes,attribute) => nodes.findIndex(el => el.getAttribute(attribute) === 'true'),attribute);
        const next = (before+1) % await controls.count();
        await page.keyboard.press('ArrowRight');
        await expect(controls.nth(next)).toHaveAttribute(attribute,'true');
        await page.keyboard.press('ArrowLeft');
        await expect(controls.nth(before)).toHaveAttribute(attribute,'true');
        // Scrolling to the next widget intentionally leaves focus in the old
        // one. An offscreen control must not keep ownership of arrow keys.
      }
      const lifecycle = page.locator('.software-workbench [role=tab][aria-selected=true]');
      const selected = await lifecycle.getAttribute('id');
      await page.evaluate(() => {
        const field = document.createElement('input');
        field.id = 'keyboard-edit-fixture'; field.value = 'abcd';
        field.style.cssText = 'position:fixed;top:100px;left:20px;z-index:100';
        document.body.append(field);
      });
      const field = page.locator('#keyboard-edit-fixture');
      await field.focus();
      await field.evaluate(el => el.setSelectionRange(0,0));
      await field.press('ArrowRight');
      expect(await field.evaluate(el => el.selectionStart)).toBe(1);
      await expect(lifecycle).toHaveAttribute('id',selected);
      await field.evaluate(el => el.remove());
      // Focus must not introduce an unrelated scroll-driven stage change.
      const scrollBeforeFocus=await page.evaluate(()=>scrollY);
      await page.locator('.theme-toggle').evaluate(el=>el.focus({preventScroll:true}));
      expect(await page.evaluate(()=>scrollY)).toBe(scrollBeforeFocus);
      await page.keyboard.press('ArrowRight');
      await expect(lifecycle).toHaveAttribute('id',selected);
    }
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
      for(const index of [5,8,0]) {
        await picker.selectOption(String(index));
        await expect(page.locator('.reel-slide:not([inert])')).toHaveAttribute('aria-label',new RegExp(`^${index+1} of 9:`));
      }
    });
  });

  // One scene's stage controls, three ways: each its own test, so none of them
  // runs the whole sequence alone, which on the dev server on a one-CPU runner
  // took up to two minutes and ran out of time.
  for (const [selector,name] of [['.software-lifecycle','Software lifecycle phases'],['.security-walkthrough','Security lifecycle phases']]) {
    const open = async page => {
      await page.setViewportSize({width:1524,height:1495});
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.goto('/');
      await expect(page.locator('astro-island[ssr][client=load]')).toHaveCount(0);
      const scene = page.locator(selector), tabs = scene.getByRole('tablist',{name}).getByRole('tab');
      const count = await tabs.count();
      expect(count).toBeGreaterThan(1);
      await expect(scene).toHaveAttribute('data-scroll-driven','true');
      const selected = async index => {
        await expect(tabs.nth(index)).toHaveAttribute('aria-selected','true');
        await expect(scene.locator('[role=tabpanel]:not([inert])')).toHaveCount(1);
        await expect(scene.locator('[role=tabpanel]:not([inert])')).toHaveAttribute('id',await tabs.nth(index).getAttribute('aria-controls'));
        await expect(scene.locator('[role=tabpanel]:not([inert])')).toBeVisible();
        if (await scene.getAttribute('data-scroll-layout') === 'full') {
          const title = scene.locator('.lifecycle-heading > :is(h2,h3)');
          await expect(title).toBeInViewport({ratio:1});
          expect(await title.evaluate(el => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(80);
        }
        if (selector === '.software-lifecycle') {
          const panel = scene.locator('[role=tabpanel]:not([inert])');
          expect(await panel.locator('.workflow-card').evaluateAll(nodes => nodes.map(el => el.dataset.cardTone))).toEqual(['manual','prepared','result']);
          await expect(panel.locator('.card-badge')).toHaveCount(3);
          const destinations = [
            [['Triage issues','/docs/issue-management/readme#triage-issues']],
            [['Reproduce and fix an issue','/docs/issue-management/readme#reproduce-and-fix-an-issue']],
            [['Review a pull request','/docs/pr-management/readme#review-a-pull-request']],
            [['Prepare an ASF release','/docs/release-management/readme']],
            [['Audit and fix repository problems','/docs/repo-health/readme']],
            [['Mentoring','/docs/mentoring/readme'],['Committer readiness and onboarding','/docs/contributor-growth/readme']],
          ][index];
          const links = scene.locator('.sequence-navigation-middle a');
          await expect(links).toHaveText(destinations.map(([label])=>label));
          for (const [position,[,href]] of destinations.entries()) {
            await expect(links.nth(position)).toHaveAttribute('target','_blank');
            await expect(links.nth(position)).toHaveAttribute('href',href);
          }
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
      // The same keys work from the stage content, not only its tab button.
      await scene.locator('[role=tabpanel]:not([inert])').focus();
      await expect(scene.locator('[role=tabpanel]:not([inert])')).toBeFocused();
      await page.keyboard.press('ArrowLeft'); await selected(count-1);
      await expect(tabs.last()).toBeFocused();
      await scene.locator('[role=tabpanel]:not([inert])').focus();
      await page.keyboard.press('ArrowRight'); await selected(0);
      await expect(tabs.first()).toBeFocused();
      await page.keyboard.press('Shift+ArrowRight'); await selected(0);
      const controlName = selector === '.security-walkthrough' ? 'security stage' : 'workflow';
      const previous = scene.getByRole('button',{name:`Previous ${controlName}`,exact:true});
      const next = scene.getByRole('button',{name:new RegExp(`^Next ${controlName}`)});
      await expect(previous).toBeDisabled();
      for (let i=1;i<count;i++) { await next.click(); await selected(i); }
      await expect(next).toBeDisabled();
      for (let i=count-2;i>=0;i--) { await previous.click(); await selected(i); }
    });

    test(`critical progression: ${name}, wheel scrolling`, async ({page}) => {
      const {tabs, count, selected} = await open(page);
      // Actual wheel scrolling must reveal every stage, then reverse cleanly.
      await tabs.first().click();
      const start = await page.evaluate(() => scrollY);
      await tabs.last().click();
      const end = await page.evaluate(() => scrollY);
      const step = (end-start)/(count-1);
      expect(step).toBeGreaterThan(0);
      await tabs.first().click();
      await page.mouse.move(1500,800);
      for (let i=1;i<count;i++) { await page.mouse.wheel(0,step); await selected(i); }
      for (let i=count-2;i>=0;i--) { await page.mouse.wheel(0,-step); await selected(i); }
    });

    test(`critical progression: ${name}, responsive modes`, async ({page}) => {
      const {scene, tabs, count, selected} = await open(page);
      for (const mode of [{width:320,height:900,motion:'no-preference'},{width:1524,height:500,motion:'no-preference'},{width:1524,height:1495,motion:'reduce'}]) {
        await page.setViewportSize({width:mode.width,height:mode.height});
        await page.emulateMedia({reducedMotion:mode.motion});
        await expect(scene).toHaveAttribute('data-scroll-driven','false');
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
        await scene.locator('[role=tabpanel]:not([inert])').focus();
        await page.keyboard.press('ArrowRight'); await selected(0);
        await page.keyboard.press('End'); await selected(count-1);
        await page.keyboard.press('Home'); await selected(0);
        await expect.poll(() => page.evaluate(measureLayout)).toEqual([]);
      }
    });
  }
}
