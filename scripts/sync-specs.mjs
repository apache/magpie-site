#!/usr/bin/env node
// Publish the spec-loop's specs (tools/spec-loop/specs/ in apache/magpie) as
// docs pages under /docs/specs/, the way scripts/sync-docs.sh publishes docs/.
// Their relative links are rewritten afterwards with the other docs, from where
// they really live (see published-dirs.mjs).
//
// A spec's frontmatter (title, status, kind, mode, source, acceptance) is part
// of what it says, so the page shows it as a YAML block after the title, as
// markdown-frontmatter.mjs does for docs. It is not left as frontmatter: the
// spec-loop's validator reads it line by line, and several specs carry
// acceptance items that are not valid YAML ("a floor, never a ceiling: it
// does…"), which Astro's content loader would reject, failing the whole build.
// The title is the spec's own H1, or its `title:` when it has none.
//
// Usage: node scripts/sync-specs.mjs <magpie-root> <docs-dir>
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { PUBLISHED_DIRS } from "./published-dirs.mjs";

// The frontmatter block, wherever it sits among the leading licence comments.
const FRONTMATTER = /^((?:\s*<!--[\s\S]*?-->)*\s*)(---\r?\n([\s\S]*?)\r?\n---)\r?\n/;

/**
 * Offset just past the document's title line, or -1 when it has none: the
 * first "# " line outside code fences, before any "## " section. A "# " line
 * inside a fence is a shell comment, and one after the first section is not
 * the title.
 */
function titleEnd(text) {
  let fence = null;
  let offset = 0;
  for (const line of text.split("\n")) {
    const end = offset + line.length;
    offset = end + 1;
    const marker = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
    if (fence) {
      if (marker && marker[0] === fence[0] && marker.length >= fence.length) fence = null;
      continue;
    }
    if (marker) fence = marker;
    else if (/^# \S/.test(line)) return end;
    else if (/^## /.test(line)) return -1;
  }
  return -1;
}

/** A spec's text with its frontmatter shown as a YAML block under its title. */
export function frontmatterAsBlock(text) {
  const m = text.match(FRONTMATTER);
  if (!m) return text;
  const [whole, before, block, yaml] = m;
  const rest = text.slice(whole.length);
  const shown = `\`\`\`yaml\n${block}\n\`\`\`\n`;
  const at = titleEnd(rest);
  if (at >= 0) return `${before}${rest.slice(0, at)}\n\n${shown}${rest.slice(at)}`;
  const title = yaml.match(/^title:\s*(.+?)\s*$/m)?.[1].replace(/^(["'])(.*)\1$/, "$2");
  return `${before}${title ? `# ${title}\n\n` : ""}${shown}${rest}`;
}

function main() {
  const root = process.argv[2];
  const docsDir = process.argv[3];
  if (!root || !docsDir) {
    console.error("usage: sync-specs.mjs <magpie-root> <docs-dir>");
    process.exit(1);
  }
  for (const { site, repo } of PUBLISHED_DIRS) {
    const from = path.join(root, repo);
    if (!fs.existsSync(from)) {
      console.log(`⚠ no ${repo}/ in framework checkout; /docs/${site}/* will be missing`);
      continue;
    }
    const to = path.join(docsDir, site);
    fs.mkdirSync(to, { recursive: true });
    let count = 0;
    for (const name of fs.readdirSync(from).sort()) {
      if (!name.endsWith(".md")) continue;
      // Names are kept, as for docs/: routes are lowercased by the content
      // loader (README.md is /docs/specs/readme), and "Edit on GitHub" needs
      // the real name.
      const text = fs.readFileSync(path.join(from, name), "utf8");
      fs.writeFileSync(path.join(to, name), frontmatterAsBlock(text));
      count += 1;
    }
    console.log(`✓ published ${count} file(s) from ${repo}/ → /docs/${site}/`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
