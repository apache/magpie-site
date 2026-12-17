import mermaid from 'mermaid';

// Upstream docs draw process diagrams in ```mermaid fences. Left alone, Shiki
// highlights them as code and readers see the diagram source. Mermaid 13
// renders without a DOM, so each fence becomes static SVG at build time: no
// browser in the build, no Mermaid JavaScript on the page.
//
// The site theme is a runtime toggle (html[data-theme]), and a static SVG has
// one theme, so each diagram is rendered twice and CSS shows the matching one.
// Mermaid's SVG has no element ids or url(#…) references, so the two copies
// cannot collide. The source stays on the page, folded, as the diagram's text
// alternative. This runs on mdast, before Shiki splits code into spans.

const THEMES = { light: 'default', dark: 'dark' };

// renderSync draws only diagram types and themes that are already loaded, and
// satteri's visitors are synchronous, so load them all once, up front. Some
// registered ids are not drawable diagram types; preload them one by one so
// those few refuse alone. A type that is still missing fails its render below.
await Promise.allSettled([
  mermaid.preload({ themes: Object.values(THEMES) }),
  ...mermaid.getRegisteredDiagramsMetadata().map(({ id }) => mermaid.preload({ types: [id] })),
]);

const escapeHtml = value => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// The SVG is role="img". Without an accTitle in the source it has no
// accessible name, so point readers to the source below it.
const LABEL = 'Diagram. Its Mermaid source follows under “Diagram source”.';
const named = svg => (/^<svg\b[^>]*\saria-label(?:ledby)?=/.test(svg) || /<title\b/.test(svg) ? svg : svg.replace(/^<svg\b/, `<svg aria-label="${escapeHtml(LABEL)}"`));

/**
 * The figure for one diagram, or undefined when Mermaid cannot draw it.
 * @param {string} source
 */
export function renderMermaid(source) {
  const copies = Object.entries(THEMES).map(([variant, theme]) => {
    const { svg } = mermaid.renderSync(source, { config: { theme } });
    return `<div class="mermaid-diagram-${variant}">${named(svg)}</div>`;
  });
  return `<figure class="mermaid-diagram">${copies.join('')}`
    + `<details class="mermaid-diagram-source"><summary>Diagram source</summary><pre><code>${escapeHtml(source)}</code></pre></details></figure>`;
}

export const mermaidDiagrams = ({ fileURL } = {}) => ({
  name: 'magpie-mermaid-diagrams',
  code(node, ctx) {
    if (node.lang?.toLowerCase() !== 'mermaid') return;
    let html;
    try { html = renderMermaid(node.value); }
    catch (error) {
      // Upstream content is not ours to fix at build time: keep the source
      // visible, as before, and say which diagram failed. check-built reports
      // any diagram that still reaches a page as source.
      console.warn(`⚠ mermaid diagram not rendered${fileURL ? ` in ${fileURL.pathname}` : ''}: ${error.shortMessage ?? error.message}`);
      return;
    }
    ctx.replaceNode(node, { type: 'html', value: html });
  },
});
