import { test, expect } from './fixtures.mjs';

if (!process.env.MAGPIE_TEST_MANIFEST) throw new Error('Use npm run test:browser so tests own a fresh build and server.');

// Upstream process docs draw their flow as Mermaid. scripts/markdown-mermaid.mjs
// renders each diagram at build time, once per theme; the page must show the
// copy for the current theme, follow the theme toggle, and keep the drawing
// inside the docs column.
const pages = ['/docs/release-management/process', '/docs/security/process'];

for (const [name, viewport] of [['desktop', { width:1280, height:900 }], ['phone', { width:375, height:800 }]]) {
  test(`Mermaid diagrams render as SVG, follow the theme toggle and fit the docs column (${name})`, { annotation:pages.map(route => ({ type:'route', description:route })) }, async ({ page }) => {
    await page.setViewportSize(viewport);
    for (const route of pages) {
      await page.goto(route);
      await expect(page.locator('pre[data-language="mermaid"]'), route).toHaveCount(0);
      const figures = page.locator('.docs-prose figure.mermaid-diagram');
      await expect(figures, route).toHaveCount(2);
      const shown = async variant => page.evaluate(v => [...document.querySelectorAll('figure.mermaid-diagram')].map(figure => {
        const svg = figure.querySelector(`.mermaid-diagram-${v} svg`), other = figure.querySelector(`.mermaid-diagram-${v === 'light' ? 'dark' : 'light'} svg`);
        const box = svg.getBoundingClientRect(), column = figure.getBoundingClientRect();
        return { visible:box.width > 0 && box.height > 0, otherHidden:other.getBoundingClientRect().width === 0, fits:box.left >= column.left - 1 && box.right <= column.right + 1, named:Boolean(svg.getAttribute('aria-label') || svg.querySelector('title')) };
      }), variant);
      const expected = { visible:true, otherHidden:true, fits:true, named:true };
      await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
      expect(await shown('light'), `${route} light`).toEqual([expected, expected]);
      // Through the real control, not by setting the attribute.
      await page.locator('.theme-toggle:visible').first().click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
      expect(await shown('dark'), `${route} dark`).toEqual([expected, expected]);
      await page.locator('.theme-toggle:visible').first().click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
      // The source stays available, folded, as the diagram's text alternative.
      const source = figures.first().locator('details.mermaid-diagram-source');
      await expect(source.locator('pre')).toBeHidden();
      await source.locator('summary').click();
      await expect(source.locator('pre')).toContainText(/^(flowchart|stateDiagram)/);
    }
  });
}
