import {test,expect} from './fixtures.mjs';
import {mkdir} from 'node:fs/promises';

// The bottom bird takes off once, the first time it is in view: it looks back,
// turns its head, crouches and flies, and rests on the flying pose. Under
// reduced motion it is the flying pose throughout, and so is the brand asset.
// scripts/gen-magpie-takeoff.test.mjs checks the frames themselves.
const DURATION = 5.6;
const state = svg => svg.evaluate(el => ({
  takeoff: el.dataset.takeoff,
  paused: el.animationsPaused(),
  time: el.getCurrentTime(),
  motion: getComputedStyle(el.querySelector('.takeoff-motion')).display !== 'none',
  still: getComputedStyle(el.querySelector('.takeoff-still')).display !== 'none',
}));
const seek = (svg, seconds) => svg.evaluate((el, seconds) => { el.pauseAnimations(); el.setCurrentTime(seconds); }, seconds);
// The body's drawn box, as the animation has it at this moment.
const body = svg => svg.evaluate(el => { const {x, y, width, height} = el.querySelector('.takeoff-motion path').getBoundingClientRect(); return {x, y, width, height}; });

test('the bottom magpie takes off once, when first scrolled into view', async ({page}) => {
  await mkdir('.builds/visual',{recursive:true});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.setViewportSize({width:1280,height:900});
  await page.goto('/');
  const svg = page.locator('#get-started .invitation-bird svg');
  // Out of view it waits on the first frame.
  expect(await state(svg)).toMatchObject({takeoff:'ready', paused:true, time:0, motion:true, still:false});
  await page.waitForTimeout(300);
  expect((await state(svg)).time).toBe(0);
  await svg.scrollIntoViewIfNeeded();
  await expect(svg).toHaveAttribute('data-takeoff','play');
  expect(await state(svg)).toMatchObject({paused:false, motion:true, still:false});
  await expect.poll(async () => (await state(svg)).time).toBeGreaterThan(.2);
  // It moves: the head turns, then the wings rise above the head and the legs tuck in.
  await seek(svg, 0);
  const back = await body(svg);
  await seek(svg, DURATION * .4);
  const standing = await body(svg);
  await seek(svg, DURATION);
  const flying = await body(svg);
  expect(Math.abs(standing.y - back.y) + Math.abs(standing.height - back.height)).toBeGreaterThan(2);
  expect(flying.y).toBeLessThan(standing.y - 5);
  await svg.screenshot({path:'.builds/visual/magpie-takeoff-last-frame.png'});
  const lastFrame = await svg.screenshot();
  // It ends on the still flying pose, drawn exactly like the last frame.
  await seek(svg, DURATION - .2);
  await svg.evaluate(el => el.unpauseAnimations());
  await expect(svg).toHaveAttribute('data-takeoff','done');
  expect(await state(svg)).toMatchObject({paused:true, motion:false, still:true});
  expect((await svg.screenshot()).equals(lastFrame)).toBe(true);
  // It does not play again on a later visit to the same spot.
  await page.evaluate(() => scrollTo(0,0));
  await svg.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  expect(await state(svg)).toMatchObject({takeoff:'done', paused:true, motion:false, still:true});
  await page.locator('#get-started').screenshot({path:'.builds/visual/magpie-takeoff-section.png'});
});

test('under reduced motion the magpie only ever shows the flying pose, as it ends', async ({page}) => {
  await page.setViewportSize({width:1280,height:900});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  const svg = page.locator('#get-started .invitation-bird svg');
  expect(await state(svg)).toMatchObject({takeoff:'done', paused:true, motion:false, still:true});
  await svg.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  expect(await state(svg)).toMatchObject({takeoff:'done', paused:true, motion:false, still:true});
  // Turning reduced motion on mid-flight lands the bird at rest too.
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/');
  await svg.scrollIntoViewIfNeeded();
  await expect(svg).toHaveAttribute('data-takeoff','play');
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(svg).toHaveAttribute('data-takeoff','done');
  expect(await state(svg)).toMatchObject({paused:true, motion:false, still:true});
});

test('with reduced motion nothing on the homepage animates while scrolling through it', async ({page}) => {
  await page.setViewportSize({width:1280,height:900});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= height; y += 450) {
    await page.evaluate(y => scrollTo(0,y), y);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const running = await page.evaluate(() => [
      ...document.getAnimations().filter(a => a.playState === 'running').map(a => a.animationName ?? a.transitionProperty ?? a.constructor.name),
      // SVG <animate> timelines are not in document.getAnimations().
      ...[...document.querySelectorAll('svg')].filter(svg => svg.querySelector('animate') && !svg.animationsPaused()).map(svg => `svg ${svg.getAttribute('class')}`),
    ]);
    expect(running, `at scroll ${y}`).toEqual([]);
  }
});

test('the take-off is a brand asset that plays once and rests on the flying pose', async ({page}) => {
  await page.goto('/brand');
  const entry = page.locator('#bird .brand-grid > div').filter({hasText:'Take-off'});
  await expect(entry.locator('img')).toHaveAttribute('src','/brand/magpie-takeoff.svg');
  await expect(entry.getByRole('link',{name:/Animated SVG/})).toHaveAttribute('href','/brand/magpie-takeoff.svg');

  const asset = page.locator('svg.magpie-takeoff');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/brand/magpie-takeoff.svg');
  expect(await state(asset)).toMatchObject({motion:false, still:true});

  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/brand/magpie-takeoff.svg');
  expect(await state(asset)).toMatchObject({paused:false, motion:true, still:false});
  // No frame of the take-off is clipped by the asset's own canvas.
  for (let fraction = 0; fraction <= 1.0001; fraction += .04) {
    await seek(asset, DURATION * fraction);
    const overflow = await asset.evaluate(el => {
      // The drawing area is the viewBox as rendered, not the element's box,
      // which fills the whole window when the SVG is opened on its own.
      const m = el.getScreenCTM(), vb = el.viewBox.baseVal;
      const canvas = {left:m.e + vb.x * m.a, top:m.f + vb.y * m.d, right:m.e + (vb.x + vb.width) * m.a, bottom:m.f + (vb.y + vb.height) * m.d};
      const box = el.querySelector('.takeoff-motion').getBoundingClientRect();
      return Math.max(canvas.left - box.left, canvas.top - box.top, box.right - canvas.right, box.bottom - canvas.bottom);
    });
    expect(overflow, `at ${fraction.toFixed(2)}`).toBeLessThanOrEqual(1);
  }
});
