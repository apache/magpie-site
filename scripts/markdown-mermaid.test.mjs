import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from 'cheerio';
import { markdownToHtml } from 'satteri';
import { mermaidDiagrams } from './markdown-mermaid.mjs';

const render = source => markdownToHtml(source, { mdastPlugins: [mermaidDiagrams] }).html;
const source = 'flowchart TD\n    A["a <b>"] -->|pass| B{ok?}\n    classDef t fill:#fff3cd,color:#000\n    class A t';

test('a mermaid fence becomes a figure with a light and a dark SVG and its source', () => {
  const $ = load(render('Intro\n\n```mermaid\n' + source + '\n```\n'));
  const figure = $('figure.mermaid-diagram');
  assert.equal(figure.length, 1);
  for (const variant of ['light', 'dark']) {
    const svg = figure.find(`.mermaid-diagram-${variant} > svg`);
    assert.equal(svg.length, 1, variant);
    assert.equal(svg.attr('role'), 'img');
    assert.match(svg.attr('aria-label'), /Mermaid source/);
  }
  // The two copies must differ only in theme, never in ids that could collide.
  assert.equal(figure.find('[id]').length, 0);
  assert.notEqual(figure.find('.mermaid-diagram-light').html(), figure.find('.mermaid-diagram-dark').html());
  // Authored classDef colours survive; the source is kept, verbatim, as text.
  assert.match(figure.html(), /fill="#fff3cd"/);
  assert.equal(figure.find('details.mermaid-diagram-source pre code').text(), source);
  assert.equal($('pre code.language-mermaid').length, 0);
});

test('an accTitle names the SVG itself, so no generic label is added', () => {
  const $ = load(render('```mermaid\nflowchart TD\n    accTitle: Release steps\n    A --> B\n```\n'));
  assert.equal($('.mermaid-diagram-light svg').attr('aria-label'), undefined);
  assert.match($('.mermaid-diagram-light svg').html(), /<title[^>]*>Release steps<\/title>/);
});

test('a diagram Mermaid cannot draw stays visible as source', () => {
  const broken = '```mermaid\nflowchart TD\n    A --> (((\n```\n';
  const warn = console.warn; console.warn = () => {};
  try { assert.equal(render(broken), markdownToHtml(broken).html); }
  finally { console.warn = warn; }
});

test('other code fences are untouched', () => {
  const plain = '```yaml\nkey: value\n```\n\n```\nplain\n```\n';
  assert.equal(render(plain), markdownToHtml(plain).html);
});
