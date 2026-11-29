import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { markdownToHtml } from 'satteri';
import { leadingFrontmatter, frontmatterBlock } from './markdown-frontmatter.mjs';

const block = '---\n# SPDX-License-Identifier: Apache-2.0\nskill: <skill-name>\nprofile: asf\n---';

test('leading frontmatter is returned verbatim, comments and delimiters included', () => {
  assert.equal(leadingFrontmatter(`${block}\n\n# Title\n`), block);
  assert.equal(leadingFrontmatter('---\n---\nBody'), '---\n---');
  assert.equal(leadingFrontmatter('# Title\n\n---\nkey: value\n---\n'), undefined);
  assert.equal(leadingFrontmatter('<!-- SPDX -->\n---\nkey: value\n---\n'), undefined);
});

test('a file with frontmatter shows it as a YAML block after its title; others are untouched', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'magpie-frontmatter-'));
  try {
    const withFm = join(dir, 'template.md'), plain = join(dir, 'plain.md');
    const body = '<!-- licence -->\n\n# Template\n\nIntro.\n';
    await writeFile(withFm, `${block}\n\n${body}`);
    await writeFile(plain, body);
    const shown = markdownToHtml(body, { fileURL: pathToFileURL(withFm), mdastPlugins: [frontmatterBlock] }).html;
    assert.match(shown, /<h1>Template<\/h1>\s*<pre><code class="language-yaml">---\n# SPDX-License-Identifier: Apache-2.0\nskill: &lt;skill-name&gt;\nprofile: asf\n---\n?<\/code><\/pre>\s*<p>Intro/);
    const untouched = markdownToHtml(body, { fileURL: pathToFileURL(plain), mdastPlugins: [frontmatterBlock] }).html;
    assert.equal(untouched, markdownToHtml(body).html);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
