import { test, expect } from './fixtures.mjs';
import { mkdir } from 'node:fs/promises';
import { measureLayout } from './layout.mjs';

const route = { annotation:{ type:'route', description:'/wrapped' } };
const card = { login:'octo-cat', name:'Octo Cat', avatar:'', htmlUrl:'https://github.com/octo-cat', year:2026, merged:30, reviews:12, title:'Magpie community builder' };

// Stands in for the Python runtime: these tests cover the card, not Pyodide.
const unwrap = async page => {
  await page.route('**/pyodide/pyodide.js', request => request.fulfill({ contentType:'text/javascript',
    body:`window.loadPyodide = async () => ({ runPythonAsync:async () => {}, globals:{ get:() => async () => ${JSON.stringify(JSON.stringify(card))} } });` }));
  await page.goto('/wrapped');
  await page.getByLabel('GitHub handle').fill(card.login);
  await page.getByRole('button', { name:'Unwrap my year' }).click();
  await expect(page.locator('#wrapped-result')).toBeVisible();
};

test('Copy image to share puts the card on the clipboard as a PNG', route, async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await unwrap(page);
  const copy = page.locator('#wrapped-copy');
  await expect(copy).toHaveText('Copy image to share');
  await copy.click();
  await expect(copy).toHaveText('Copied, now paste it');
  const image = await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read();
    const bitmap = await createImageBitmap(await item.getType('image/png'));
    const canvas = Object.assign(document.createElement('canvas'), { width:bitmap.width, height:bitmap.height });
    const context = canvas.getContext('2d');
    context.drawImage(bitmap, 0, 0);
    const pixels = new Uint32Array(context.getImageData(0, 0, bitmap.width, bitmap.height).data.buffer);
    return { width:bitmap.width, height:bitmap.height, colours:new Set(pixels).size };
  });
  expect(image).toMatchObject({ width:1080, height:1080 });
  expect(image.colours, 'The card is drawn, not blank').toBeGreaterThan(50);
  await expect(copy).toHaveText('Copy image to share');
});

test('Copy image to share points to Save image when the browser cannot copy', route, async ({ page }) => {
  await page.addInitScript(() => { navigator.clipboard.write = () => Promise.reject(new Error('Denied')); });
  await unwrap(page);
  const copy = page.locator('#wrapped-copy');
  await copy.click();
  await expect(copy).toHaveText('Use Save image instead');
  const download = page.waitForEvent('download');
  await page.locator('#wrapped-save').click();
  expect((await download).suggestedFilename()).toBe('magpie-wrapped-octo-cat-2026.png');
});

test('the card actions fit at phone and desktop widths', route, async ({ page }) => {
  await mkdir('.builds/visual', { recursive:true });
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height:1100 });
    await unwrap(page);
    expect(await page.evaluate(measureLayout)).toEqual([]);
    await page.locator('.wrapped-card').screenshot({ path:`.builds/visual/wrapped-card-${width}.png` });
  }
});
