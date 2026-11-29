import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Astro's content loader consumes a document's leading YAML frontmatter as
// page metadata, so neither the rendered page nor the Markdown twin (built
// from entry.body) would contain it. For docs whose frontmatter is part of
// the content, such as the pilot-report template the validator reads, the
// block has to stay visible and copyable.

/**
 * The verbatim frontmatter block (from the opening `---` to the closing
 * `---`, delimiters included) at the very top of a Markdown file, or
 * undefined when the file does not open with one.
 * @param {string} text
 * @returns {string | undefined}
 */
export function leadingFrontmatter(text) {
  return /^---\r?\n(?:[\s\S]*?\r?\n)?---(?=\r?\n|$)/.exec(text.replace(/^﻿/, ''))?.[0];
}

/**
 * Show a document's frontmatter as a YAML code block after its opening H1
 * (or at the top when it has none). Documents without frontmatter skip the
 * plugin entirely.
 * @param {{ fileURL?: URL }} ctx
 */
export const frontmatterBlock = ({ fileURL }) => {
  if (fileURL?.protocol !== 'file:' || !fileURL.pathname.endsWith('.md')) return null;
  let block;
  try { block = leadingFrontmatter(readFileSync(fileURLToPath(fileURL), 'utf8')); } catch { return null; }
  if (!block) return null;
  return {
    name: 'magpie-frontmatter-block',
    before(root, ctx) {
      const code = { type: 'code', lang: 'yaml', value: block };
      const title = root.children.find(node => node.type === 'heading' && node.depth === 1);
      if (title) ctx.insertAfter(title, code);
      else ctx.prependChild(root, code);
    },
  };
};
