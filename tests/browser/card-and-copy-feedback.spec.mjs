import {test, expect, gotoInTheme} from './fixtures.mjs';
import {mkdir} from 'node:fs/promises';
import {measureLayout} from './layout.mjs';

test('whole-card links highlight the destination without underlining descriptions', async ({page}) => {
  await page.goto('/docs');
  const card=page.locator('.docs-card').first(), title=card.locator('.workflow-card-title');
  await expect(page.locator('.docs-card .workflow-card-title .card-link-arrow')).toHaveCount(4);
  expect(await page.evaluate(measureLayout)).toEqual([]);
  const titleColor=await title.evaluate(el => getComputedStyle(el).color);
  await card.hover();
  await expect(card).toHaveCSS('text-decoration-line','none');
  await expect(card.locator('p')).toHaveCSS('text-decoration-line','none');
  await expect(title).toHaveCSS('color',titleColor);
  await page.mouse.move(0,0); await card.focus();
  await expect(card).toHaveCSS('outline-style','solid');
  await expect(card).toHaveCSS('outline-width','2px');
  const arrow=card.locator('.card-link-arrow');
  await arrow.evaluate(el=>el.closest('a').append(el));
  expect(await page.evaluate(measureLayout)).toContain('card entry arrow is detached from its title');
  await arrow.evaluate(el=>el.closest('a').querySelector('.card-title-end').append(el));
  // A title that wraps keeps the arrow after its last word (issue seen on the old repository tasks index).
  await title.evaluate(el=>{ el.style.display='inline-block'; el.style.width='11ch'; });
  expect((await title.evaluate(el=>{ const r=document.createRange(); r.selectNodeContents(el); return r.getClientRects().length; }))).toBeGreaterThan(1);
  expect(await page.evaluate(measureLayout)).not.toContain('card entry arrow is detached from its title');
  // The old layout, centring the arrow against the whole wrapped block, is rejected.
  await title.evaluate(el=>{ el.style.display='inline-flex'; el.style.alignItems='center'; el.style.gap='8px'; const end=el.querySelector('.card-title-end'); el.append(el.querySelector('.card-link-arrow')); end.replaceWith(...end.childNodes); });
  expect(await page.evaluate(measureLayout)).toContain('card entry arrow is detached from its title');
  await page.reload(); await page.locator('.docs-card').first().focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/docs\/security\/readme\/?$/);
});

test('copy blocks share a compact layout and copy only their text', async ({page,context}) => {
  await context.grantPermissions(['clipboard-read','clipboard-write']);
  await mkdir('.builds/visual',{recursive:true});
  for (const width of [375,1440]) for (const theme of ['light','dark']) {
    await page.setViewportSize({width,height:1100});
    await gotoInTheme(page,'/start',theme);
    const blocks=page.locator('.install-code,.start-request');
    const styles=await blocks.evaluateAll(nodes => nodes.map(el => {
      const s=getComputedStyle(el); return [s.backgroundColor,s.borderRadius,s.padding];
    }));
    expect(styles.length).toBe(4);
    for (const style of styles) expect(style).toEqual(styles[0]);
    for (const block of await blocks.all()) {
      const content=block.locator('pre,p'), button=block.getByRole('button');
      const a=await content.boundingBox(), b=await button.boundingBox();
      if (width>600) expect(Math.abs(a.y-b.y)).toBeLessThan(1);
      else expect(b.y).toBeGreaterThanOrEqual(a.y+a.height);
      await button.click();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await content.textContent());
      expect(await page.evaluate(measureLayout)).toEqual([]);
    }
    await page.locator('#install-title').evaluate(el => el.scrollIntoView({block:'start'}));
    await page.screenshot({path:`.builds/visual/copy-blocks-${width}-${theme}.png`});
  }
});
