import {test,expect} from './fixtures.mjs';
import {mkdir} from 'node:fs/promises';
import {measureLayout} from './layout.mjs';

// Above 1100px the layers are drawn as bands, each attempt stopping in the band of
// the layer that refuses it; narrower screens list each attempt with that layer.
// The layout checker verifies the geometry (see its fixture in checkers.spec).
test('each hidden instruction stops at its layer at every width and theme',async({page})=>{
  await mkdir('.builds/visual',{recursive:true});
  await page.goto('/#agent-isolation');
  for (const width of [320,375,801,1100,1101,1440]) for (const theme of ['light','dark']) {
    await page.setViewportSize({width,height:1100});
    await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
    const wide=width>1100;
    await expect(page.locator('.defense-head')).toBeVisible({visible:wide});
    await expect(page.locator('.attempt-path').first()).toBeVisible({visible:wide});
    // Wide screens keep the layer name for screen readers only: a clipped box.
    for (const stop of await page.locator('.attempt-stop').all()) {
      const box=await stop.boundingBox();
      if (wide) expect(box.width).toBeLessThanOrEqual(1); else expect(box.width).toBeGreaterThan(100);
    }
    expect(await page.evaluate(measureLayout)).toEqual([]);
    await page.locator('#agent-isolation').screenshot({path:`.builds/visual/isolation-layers-${width}-${theme}.png`,style:'.site-header,.skip-link{visibility:hidden}'});
  }
});

test('screen readers hear which layer stopped each attempt',async({page})=>{
  await page.setViewportSize({width:1440,height:1000});
  await page.goto('/#agent-isolation');
  const list=page.getByRole('list',{name:'What a hidden instruction can reach'});
  await expect(list.getByRole('listitem')).toHaveCount(6);
  await expect(list.getByRole('listitem').nth(1)).toContainText('Stopped by Sandbox');
  await expect(list.getByRole('listitem').last()).toContainText('Reaches your project');
});
